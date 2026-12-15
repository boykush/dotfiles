import { archiveList, emojiButtons, hoursLabel, findPulls, graphemes, heading, isEmoji, pullList, recentList, recentOrder, row, spaceButtons, splitTitle } from "./components.js";
import { DEFAULT_HOURS, HOURS } from "./archive.js";
import { GITHUB, updatePulls } from "./github.js";
import { currentSpace, ownerOf, spacesOf } from "./owners.js";
import { planTidy } from "./tidy.js";

const HUES = [220, 140, 28, 275, 335, 185];
const $ = (id) => document.getElementById(id);
const windowId = (await chrome.windows.getCurrent()).id;
const currentKey = `space:${windowId}`;
chrome.storage.session.set({ [`opened:${windowId}`]: true });
for (const tab of await chrome.tabs.query({ windowId })) chrome.tabs.sendMessage(tab.id, "opened").catch(() => {});

// pins はブックマークとタブの対応。一時的なタブは Chrome の縦タブに任せる。
async function load() {
  const [[root], tabs, state, { pullSpaces, ownerByUrl }] = await Promise.all([
    chrome.bookmarks.getTree(),
    chrome.tabs.query({ windowId }),
    chrome.storage.session.get({ pins: {}, pulls: {}, owners: {}, [currentKey]: null }),
    chrome.storage.local.get({ pullSpaces: {}, ownerByUrl: {} }),
  ]);
  const spaces = spacesOf(root);
  const space = currentSpace(spaces, state[currentKey]);
  const owners = { owners: state.owners, ownerByUrl };
  return { spaces, space, tabs, pins: state.pins, owners, pulls: pullSpaces[space?.id] ? state.pulls : null };
}

function findFolder(node, title) {
  for (const child of node.children ?? []) {
    if (!child.children) continue;
    const found = child.title === title ? child : findFolder(child, title);
    if (found) return found;
  }
}

const editor = $("editor");
const closeEditor = () => { editor.hidden = true; };

async function openEditor(space) {
  const { emoji, name } = splitTitle(space.title);
  editor.dataset.id = space.id;
  editor.elements.emoji.value = emoji;
  editor.elements.name.value = name;
  const { pullSpaces } = await chrome.storage.local.get({ pullSpaces: {} });
  editor.elements.pulls.checked = Boolean(pullSpaces[space.id]);
  editor.hidden = false;
  editor.elements.emoji.focus();
  editor.elements.emoji.select();
}

// 続けて押されたとき、1回目のタブができる前に2回目が探すと2枚開くので、順に処理する。
let queue = Promise.resolve();
const inOrder = (action) => (...args) => { queue = queue.then(() => action(...args)).catch(console.error); };

// 表示が古いまま押されても2枚目を開かないよう、押した時点のタブを見る。
async function openPull(url) {
  const [tab] = findPulls(url, await chrome.tabs.query({ windowId }));
  await (tab ? chrome.tabs.update(tab.id, { active: true }) : chrome.tabs.create({ windowId, url }));
}

// 1つの PR を Files などの別のタブでも開いていることがあり、1枚だけ閉じると行が開いたまま残る。
// マージした直後に閉じることが多いので、一覧から消えるよう取り直す。待つと次の操作が詰まるので待たない。
async function closePull(url) {
  const tabs = findPulls(url, await chrome.tabs.query({ windowId }));
  await chrome.tabs.remove(tabs.map((tab) => tab.id));
  refreshPulls(0);
}

// 対応の記録は再起動や拡張機能の再読み込みで消えるので、同じ URL のタブもそのピンのタブとみなす。
function findPins({ id, url }, tabs, pins) {
  const own = pins[`${windowId}:${id}`];
  const used = new Set(Object.values(pins));
  const same = tabs.filter((tab) => !used.has(tab.id) && (tab.pendingUrl || tab.url) === url);
  return [...tabs.filter((tab) => tab.id === own), ...same];
}

async function currentPins(bookmark) {
  const [tabs, { pins }] = await Promise.all([chrome.tabs.query({ windowId }), chrome.storage.session.get({ pins: {} })]);
  return findPins(bookmark, tabs, pins);
}

async function openPin(bookmark) {
  let [tab] = await currentPins(bookmark);
  if (!tab) {
    tab = await chrome.tabs.create({ windowId, url: bookmark.url });
  } else {
    // 表示中のピンをもう一度押したら、移動した先から元の URL に戻す。
    await chrome.tabs.update(tab.id, tab.active ? { url: bookmark.url } : { active: true });
  }
  const { pins } = await chrome.storage.session.get({ pins: {} });
  await chrome.storage.session.set({ pins: { ...pins, [`${windowId}:${bookmark.id}`]: tab.id } });
}

async function closePin(bookmark) {
  await chrome.tabs.remove((await currentPins(bookmark)).map((tab) => tab.id));
}

const bookmarksIn = (folder) => folder.children.flatMap((node) => node.url ? [node] : bookmarksIn(node));

// ピンのタブは残し、同じ URL のタブを閉じてから、残りをサイトごとのタブグループにまとめる。
async function tidy() {
  const [{ space, tabs, pins }, groups] = await Promise.all([load(), chrome.tabGroups.query({ windowId })]);
  const pinned = new Set((space ? bookmarksIn(space) : []).flatMap((b) => findPins(b, tabs, pins).slice(0, 1)).map((tab) => tab.id));
  const plan = planTidy(tabs, pinned, groups);
  if (plan.close.length) await chrome.tabs.remove(plan.close);
  for (const { title, tabIds, groupId } of plan.group) {
    const id = await chrome.tabs.group({ tabIds, ...(groupId ? { groupId } : { createProperties: { windowId } }) });
    if (!groupId) await chrome.tabGroups.update(id, { title });
  }
  const done = [plan.close.length && `重複 ${plan.close.length} 枚を閉じました`, plan.group.length && `${plan.group.length} グループにまとめました`];
  $("status").textContent = done.filter(Boolean).join("、") || "片付けるタブはありません";
  setTimeout(() => { $("status").textContent = ""; }, 4000);
}
$("tidy").onclick = inOrder(tidy);

async function selectSpace(id) {
  await chrome.storage.session.set({ [currentKey]: id });
  await refreshPulls(MINUTE);
}

// 二本指の横スワイプで隣の Space へ。慣性で続くイベントで2つ進まないよう、途切れるまで次を受けない。
let swipe = { dx: 0, done: false, timer: 0 };
addEventListener("wheel", async (event) => {
  if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
  const nav = $("spaces");
  if (nav.contains(event.target) && nav.scrollWidth > nav.clientWidth) return;
  clearTimeout(swipe.timer);
  swipe.timer = setTimeout(() => { swipe = { dx: 0, done: false, timer: 0 }; }, 200);
  swipe.dx += event.deltaX;
  if (swipe.done || Math.abs(swipe.dx) < 60) return;
  swipe.done = true;
  const { spaces, space } = await load();
  const next = spaces[spaces.indexOf(space) + Math.sign(swipe.dx)];
  if (next) await selectSpace(next.id);
}, { passive: true });

const archive = $("archive");
const hours = archive.querySelector("select");
hours.replaceChildren(...HOURS.map((value) => new Option(hoursLabel(value), value)));
hours.onchange = () => chrome.storage.local.set({ archiveHours: Number(hours.value) });
$("show-archive").onclick = () => {
  archive.hidden = !archive.hidden;
  $("show-archive").setAttribute("aria-pressed", !archive.hidden);
};

// 開き直したものは一覧から外す。また古くなれば閉じられて戻ってくる。
async function reopen(entry) {
  await chrome.tabs.create({ windowId, url: entry.url });
  const { archived } = await chrome.storage.local.get({ archived: [] });
  await chrome.storage.local.set({ archived: archived.filter((e) => e.url !== entry.url) });
}

async function renderArchive() {
  const { archived, archiveHours } = await chrome.storage.local.get({ archived: [], archiveHours: DEFAULT_HOURS });
  hours.value = archiveHours;
  $("archived").replaceChildren(...archiveList(archived, Date.now(), { onOpen: inOrder(reopen) }));
}

let recent = [];
$("recent").onmouseleave = () => refresh();

async function render() {
  renderArchive();
  const { spaces, space, tabs, pins, owners, pulls } = await load();
  $("spaces").replaceChildren(...spaceButtons(spaces, space?.id, selectSpace));
  $("spaces").querySelector("[aria-pressed=true]")?.scrollIntoView({ inline: "nearest", block: "nearest" });
  $("current").textContent = space?.title ?? "";
  $("current").onclick = () => $("editor").hidden ? openEditor(space) : closeEditor();
  if ($("editor").dataset.id !== space?.id) closeEditor();
  if (!space) return;
  document.documentElement.style.setProperty("--hue", HUES[spaces.indexOf(space) % HUES.length]);

  const shown = new Set();
  const pinRow = (bookmark) => {
    const open = findPins(bookmark, tabs, pins);
    open.slice(0, 1).forEach((tab) => shown.add(tab.id));
    const tab = open.find((t) => t.active) ?? open[0];
    return row(bookmark.title, bookmark.url, tab, {
      onOpen: inOrder(() => openPin(bookmark)),
      onClose: inOrder(() => closePin(bookmark)),
    });
  };
  // ブックマークの整理で Favorites が別のフォルダへ移っても、上のアイコン列に出す。
  const favorites = findFolder(space, "Favorites");
  const list = (folder) => folder.children.flatMap((node) => {
    if (node.id === favorites?.id) return [];
    if (node.url) return [pinRow(node)];
    if (!node.children.length) return [];
    return [heading(node.title), ...list(node)];
  });
  const pinned = space.children.find((n) => n.children && n.title === "Pinned");
  const rest = space.children.filter((n) => n !== pinned);
  $("favorites").replaceChildren(...(favorites ? list(favorites) : []));
  const { pullsCollapsed } = await chrome.storage.local.get({ pullsCollapsed: {} });
  const onToggle = (key) => chrome.storage.local.set({ pullsCollapsed: { ...pullsCollapsed, [key]: !pullsCollapsed[key] } });
  $("pulls").replaceChildren(...(pulls ? pullList(pulls, tabs, { onOpen: inOrder(openPull), onClose: inOrder(closePull), collapsed: pullsCollapsed, onToggle }) : []));
  $("pinned").replaceChildren(...(pinned ? list(pinned) : []), ...list({ children: rest }));
  // 閉じると隣のタブが表示中になって先頭へ動くので、マウスが一覧の上にある間は並びを保つ。
  // まだどの Space でも見ていないタブは、どの Space にも出して振り分けてもらう。
  const mine = tabs.filter((tab) => {
    const owner = ownerOf(tab, owners);
    return !shown.has(tab.id) && (owner === space.id || !spaces.some((s) => s.id === owner));
  });
  const ordered = recentOrder(mine, $("recent").matches(":hover") ? recent : []);
  recent = ordered.map((tab) => tab.id);
  $("recent").replaceChildren(...recentList(ordered, {
    onOpen: inOrder((tab) => chrome.tabs.update(tab.id, { active: true })),
    onClose: inOrder((tab) => chrome.tabs.remove(tab.id)),
  }));
}

// 入力欄に続けて選んだときは、後から入れた絵文字だけを残す。
editor.elements.emoji.oninput = (event) => {
  if (!event.isComposing) editor.elements.emoji.value = graphemes(editor.elements.emoji.value).filter(isEmoji).at(-1) ?? "";
};
editor.onsubmit = async (event) => {
  event.preventDefault();
  const title = `${editor.elements.emoji.value} ${editor.elements.name.value.trim()}`.trim();
  if (title) await chrome.bookmarks.update(editor.dataset.id, { title });
  closeEditor();
};
editor.elements.pulls.onchange = async ({ target }) => {
  const { id } = editor.dataset;
  // 許可の確認はクリックの直後でないと出せないので、先に何も待たない。
  if (target.checked && !(await chrome.permissions.request(GITHUB))) {
    target.checked = false;
    return;
  }
  const { pullSpaces } = await chrome.storage.local.get({ pullSpaces: {} });
  await chrome.storage.local.set({ pullSpaces: { ...pullSpaces, [id]: target.checked } });
  await refreshPulls(0);
};
editor.onkeydown = (event) => event.key === "Escape" && closeEditor();
$("emojis").replaceChildren(...emojiButtons((emoji) => {
  editor.elements.emoji.value = emoji;
  editor.requestSubmit();
}));

// ウィンドウごとにパネルがあるので、別のパネルが取ったばかりなら取り直さない。
async function refreshPulls(maxAge) {
  const { pulls } = await load();
  if (pulls && !document.hidden && Date.now() - (pulls.at ?? 0) >= maxAge) await updatePulls();
}
const MINUTE = 60_000;
setInterval(() => refreshPulls(4 * MINUTE), 5 * MINUTE);
document.addEventListener("visibilitychange", () => refreshPulls(MINUTE));

let queued;
const refresh = () => { clearTimeout(queued); queued = setTimeout(render, 50); };

for (const event of [chrome.tabs.onCreated, chrome.tabs.onRemoved, chrome.tabs.onActivated, chrome.tabs.onAttached, chrome.tabs.onDetached,
  chrome.bookmarks.onCreated, chrome.bookmarks.onRemoved, chrome.bookmarks.onChanged,
  chrome.bookmarks.onMoved, chrome.storage.session.onChanged, chrome.storage.local.onChanged]) event.addListener(refresh);
chrome.tabs.onUpdated.addListener((id, { url, title }) => (url || title) && refresh());
render();
refreshPulls(MINUTE);

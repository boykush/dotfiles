import { GITHUB, updatePulls } from "./github.js";

const HUES = [220, 140, 28, 275, 335, 185];
const EMOJIS = ["🛠️", "💻", "⚙️", "🚀", "🧪", "🐛", "📦", "🔧", "💼", "🏢", "📈", "📅", "✉️", "💬", "📝", "📚", "🎓", "💡", "🔍", "🎯",
  "🏠", "👤", "👨‍👩‍👧", "💰", "🛒", "🍳", "💪", "✈️", "🎵", "🎮", "🎨", "📷", "☕", "🌱", "🔥", "⭐", "❤️", "🌙", "🐈", "🐕"];
const $ = (id) => document.getElementById(id);
const windowId = (await chrome.windows.getCurrent()).id;
const currentKey = `space:${windowId}`;
chrome.storage.session.set({ [`opened:${windowId}`]: true });
for (const tab of await chrome.tabs.query({ windowId })) chrome.tabs.sendMessage(tab.id, "opened").catch(() => {});

// pins はブックマークとタブの対応。一時的なタブは Chrome の縦タブに任せる。
async function load() {
  const [[root], tabs, state, { pullSpaces }] = await Promise.all([
    chrome.bookmarks.getTree(),
    chrome.tabs.query({ windowId }),
    chrome.storage.session.get({ pins: {}, pulls: {}, [currentKey]: null }),
    chrome.storage.local.get({ pullSpaces: {} }),
  ]);
  // Chrome にログインすると、ブックマークバーがアカウント用と端末用の2つに分かれる。
  const bars = root.children.filter((node) => node.folderType === "bookmarks-bar");
  const spaces = bars.flatMap((bar) => bar.children).filter((node) => node.children);
  const space = spaces.find((s) => s.id === state[currentKey]) ?? spaces[0];
  return { spaces, space, tabs, pins: state.pins, pulls: pullSpaces[space?.id] ? state.pulls : null };
}

// 絵文字は複数のコードポイントでできていることがあるので、見た目の1文字で区切る。
const graphemes = (text) => [...new Intl.Segmenter().segment(text.trim())].map((part) => part.segment);
const isEmoji = (text) => /^\p{RGI_Emoji}$|\p{Extended_Pictographic}/v.test(text);

function splitTitle(title) {
  const [first = "?"] = graphemes(title);
  const emoji = isEmoji(first) ? first : "";
  const name = title.trim().slice(emoji.length).trim();
  return { emoji, name, icon: first, label: name || title };
}

function findFolder(node, title) {
  for (const child of node.children ?? []) {
    if (!child.children) continue;
    const found = child.title === title ? child : findFolder(child, title);
    if (found) return found;
  }
}

function row(title, url, tab, { onOpen, onClose }) {
  const el = document.createElement("div");
  el.className = "row" + (tab?.active ? " active" : "") + (tab ? "" : " closed");
  el.tabIndex = 0;
  el.title = title;
  const icon = document.createElement("img");
  icon.src = chrome.runtime.getURL(`/_favicon/?pageUrl=${encodeURIComponent(url)}&size=32`);
  const label = document.createElement("span");
  label.className = "title";
  label.textContent = title;
  el.append(icon, label);
  el.onclick = onOpen;
  el.onkeydown = (event) => event.key === "Enter" && event.target === el && onOpen();
  // 閉じた後も場所を残す。消すと、続けて押したときに行を押したことになり、また開いてしまう。
  const close = document.createElement("button");
  close.className = "close";
  close.textContent = "×";
  close.disabled = !tab;
  close.title = tab ? "タブを閉じる" : "";
  const slot = document.createElement("span");
  slot.onclick = (event) => { event.stopPropagation(); if (tab) onClose(); };
  slot.append(close);
  el.append(slot);
  return el;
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

function heading(text) {
  const el = document.createElement("div");
  el.className = "folder";
  el.textContent = text;
  return el;
}

const findPull = (url, tabs) => tabs.find((tab) => {
  const current = tab.pendingUrl || tab.url || "";
  return current.startsWith(url) && !/^\d/.test(current.slice(url.length));
});

// 表示が古いまま押されても2枚目を開かないよう、押した時点のタブを見る。
async function openPull(url) {
  const tab = findPull(url, await chrome.tabs.query({ windowId }));
  await (tab ? chrome.tabs.update(tab.id, { active: true }) : chrome.tabs.create({ windowId, url }));
}

function pullRow({ url, title, ref }, tabs) {
  const tab = findPull(url, tabs);
  const el = row(title, url, tab, {
    onOpen: () => openPull(url),
    onClose: () => chrome.tabs.remove(tab.id),
  });
  const meta = document.createElement("span");
  meta.className = "meta";
  meta.textContent = ref;
  el.title = `${ref} ${title}`;
  el.querySelector(".title").after(meta);
  return el;
}

function pullList(pulls, tabs) {
  const note = (text) => Object.assign(document.createElement("div"), { className: "note", textContent: text });
  if (!pulls.status) return [note("GitHub の PR を読み込み中…")];
  if (pulls.status === "login") {
    return [row("GitHub にログイン", "https://github.com/login", null, {
      onOpen: () => chrome.tabs.create({ windowId, url: "https://github.com/login" }),
    })];
  }
  const failed = pulls.status === "error";
  // 0件でも見出しを出し、依頼がないのか表示が壊れているのかを見分けられるようにする。
  const groups = [["レビュー依頼", pulls.review], ["自分の PR", pulls.mine]].filter(([, items]) => items.length || !failed);
  const list = groups.flatMap(([name, items]) => [heading(`${name} ${items.length}`), ...items.map((item) => pullRow(item, tabs))]);
  if (failed) list.push(note("GitHub の PR を更新できませんでした"));
  return list;
}

async function openPin(bookmark, tab) {
  if (!tab) {
    const created = await chrome.tabs.create({ windowId, url: bookmark.url });
    const { pins } = await chrome.storage.session.get({ pins: {} });
    await chrome.storage.session.set({ pins: { ...pins, [`${windowId}:${bookmark.id}`]: created.id } });
  } else if (tab.active) {
    // 表示中のピンをもう一度押したら、移動した先から元の URL に戻す。
    await chrome.tabs.update(tab.id, { url: bookmark.url });
  } else {
    await chrome.tabs.update(tab.id, { active: true });
  }
}

async function render() {
  const { spaces, space, tabs, pins, pulls } = await load();
  $("spaces").replaceChildren(...spaces.map((s) => {
    const button = document.createElement("button");
    const { icon, label } = splitTitle(s.title);
    button.textContent = icon;
    button.title = label;
    button.setAttribute("aria-label", label);
    button.setAttribute("aria-pressed", s.id === space?.id);
    button.onclick = async () => {
      await chrome.storage.session.set({ [currentKey]: s.id });
      await refreshPulls(MINUTE);
    };
    return button;
  }));
  $("spaces").querySelector("[aria-pressed=true]")?.scrollIntoView({ inline: "nearest", block: "nearest" });
  $("current").textContent = space?.title ?? "";
  $("current").onclick = () => $("editor").hidden ? openEditor(space) : closeEditor();
  if ($("editor").dataset.id !== space?.id) closeEditor();
  if (!space) return;
  document.documentElement.style.setProperty("--hue", HUES[spaces.indexOf(space) % HUES.length]);

  const pinRow = (bookmark) => {
    const tab = tabs.find((t) => t.id === pins[`${windowId}:${bookmark.id}`]);
    return row(bookmark.title, bookmark.url, tab, {
      onOpen: () => openPin(bookmark, tab),
      onClose: () => chrome.tabs.remove(tab.id),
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
  $("pulls").replaceChildren(...(pulls ? pullList(pulls, tabs) : []));
  $("pinned").replaceChildren(...(pinned ? list(pinned) : []), ...list({ children: rest }));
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
$("emojis").replaceChildren(...EMOJIS.map((emoji) => {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = emoji;
  button.onclick = () => { editor.elements.emoji.value = emoji; editor.requestSubmit(); };
  return button;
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

for (const event of [chrome.tabs.onRemoved, chrome.tabs.onActivated, chrome.tabs.onAttached, chrome.tabs.onDetached,
  chrome.bookmarks.onCreated, chrome.bookmarks.onRemoved, chrome.bookmarks.onChanged,
  chrome.bookmarks.onMoved, chrome.storage.session.onChanged, chrome.storage.local.onChanged]) event.addListener(refresh);
chrome.tabs.onUpdated.addListener((id, { url }) => url && refresh());
render();
refreshPulls(MINUTE);

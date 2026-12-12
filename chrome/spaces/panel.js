const HUES = [220, 140, 28, 275, 335, 185];
const $ = (id) => document.getElementById(id);
const windowId = (await chrome.windows.getCurrent()).id;
const currentKey = `space:${windowId}`;
chrome.storage.session.set({ [`opened:${windowId}`]: true });
for (const tab of await chrome.tabs.query({ windowId })) chrome.tabs.sendMessage(tab.id, "opened").catch(() => {});

// pins はブックマークとタブの対応。一時的なタブは Chrome の縦タブに任せる。
async function load() {
  const [[root], tabs, state] = await Promise.all([
    chrome.bookmarks.getTree(),
    chrome.tabs.query({ windowId }),
    chrome.storage.session.get({ pins: {}, [currentKey]: null }),
  ]);
  // Chrome にログインすると、ブックマークバーがアカウント用と端末用の2つに分かれる。
  const bars = root.children.filter((node) => node.folderType === "bookmarks-bar");
  const spaces = bars.flatMap((bar) => bar.children).filter((node) => node.children);
  const space = spaces.find((s) => s.id === state[currentKey]) ?? spaces[0];
  return { spaces, space, tabs, pins: state.pins };
}

// 絵文字は複数のコードポイントでできていることがあるので、見た目の1文字で区切る。
function splitTitle(title) {
  const [first] = new Intl.Segmenter().segment(title.trim());
  const icon = first?.segment ?? "?";
  const name = /^\p{RGI_Emoji}$|\p{Extended_Pictographic}/v.test(icon) ? title.trim().slice(icon.length).trim() : title;
  return { icon, name: name || title };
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
  el.onkeydown = (event) => event.key === "Enter" && onOpen();
  if (tab) {
    const close = document.createElement("button");
    close.className = "close";
    close.textContent = "×";
    close.title = "タブを閉じる";
    close.onclick = (event) => { event.stopPropagation(); onClose(); };
    el.append(close);
  }
  return el;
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
  const { spaces, space, tabs, pins } = await load();
  $("spaces").replaceChildren(...spaces.map((s) => {
    const button = document.createElement("button");
    const { icon, name } = splitTitle(s.title);
    button.textContent = icon;
    button.title = name;
    button.setAttribute("aria-label", name);
    button.setAttribute("aria-pressed", s.id === space?.id);
    button.onclick = () => chrome.storage.session.set({ [currentKey]: s.id });
    return button;
  }));
  $("spaces").querySelector("[aria-pressed=true]")?.scrollIntoView({ inline: "nearest", block: "nearest" });
  $("current").textContent = space ? splitTitle(space.title).name : "";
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
    const heading = document.createElement("div");
    heading.className = "folder";
    heading.textContent = node.title;
    return [heading, ...list(node)];
  });
  const pinned = space.children.find((n) => n.children && n.title === "Pinned");
  const rest = space.children.filter((n) => n !== pinned);
  $("favorites").replaceChildren(...(favorites ? list(favorites) : []));
  $("pinned").replaceChildren(...(pinned ? list(pinned) : []), ...list({ children: rest }));
}

let queued;
const refresh = () => { clearTimeout(queued); queued = setTimeout(render, 50); };

for (const event of [chrome.tabs.onRemoved, chrome.tabs.onActivated, chrome.tabs.onAttached, chrome.tabs.onDetached,
  chrome.bookmarks.onCreated, chrome.bookmarks.onRemoved, chrome.bookmarks.onChanged,
  chrome.bookmarks.onMoved, chrome.storage.session.onChanged]) event.addListener(refresh);
render();

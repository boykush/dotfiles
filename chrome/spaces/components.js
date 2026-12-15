// 描画だけを持つ部品。タブやブックマークの操作は呼び出し側から渡す。
const EMOJIS = ["🛠️", "💻", "⚙️", "🚀", "🧪", "🐛", "📦", "🔧", "💼", "🏢", "📈", "📅", "✉️", "💬", "📝", "📚", "🎓", "💡", "🔍", "🎯",
  "🏠", "👤", "👨‍👩‍👧", "💰", "🛒", "🍳", "💪", "✈️", "🎵", "🎮", "🎨", "📷", "☕", "🌱", "🔥", "⭐", "❤️", "🌙", "🐈", "🐕"];

// 絵文字は複数のコードポイントでできていることがあるので、見た目の1文字で区切る。
export const graphemes = (text) => [...new Intl.Segmenter().segment(text.trim())].map((part) => part.segment);
export const isEmoji = (text) => /^\p{RGI_Emoji}$|\p{Extended_Pictographic}/v.test(text);

export function splitTitle(title) {
  const [first = "?"] = graphemes(title);
  const emoji = isEmoji(first) ? first : "";
  const name = title.trim().slice(emoji.length).trim();
  return { emoji, name, icon: first, label: name || title };
}

export function row(title, url, tab, { onOpen, onClose }) {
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

const text = (className, textContent) => Object.assign(document.createElement("div"), { className, textContent });
export const heading = (content) => text("folder", content);

// Arc のフォルダのように、見出しを押すと中身を畳む。
function toggle(content, open, onToggle) {
  const button = Object.assign(document.createElement("button"), { className: "folder toggle", textContent: content, onclick: onToggle });
  button.setAttribute("aria-expanded", open);
  return button;
}
const note = (content) => text("note", content);

export const findPulls = (url, tabs) => tabs.filter((tab) => {
  const current = tab.pendingUrl || tab.url || "";
  return current.startsWith(url) && !/^\d/.test(current.slice(url.length));
});

const DECISIONS = { approved: ["Approved", "承認済み"], changes: ["Changes", "修正を求められている"] };

function pullRow({ url, title, ref, decision }, tabs, { onOpen, onClose }) {
  const open = findPulls(url, tabs);
  const tab = open.find((t) => t.active) ?? open[0];
  const el = row(title, url, tab, {
    onOpen: () => onOpen(url),
    onClose: () => onClose(url),
  });
  // Arc のように題名は折り返して読めるようにし、ref と印はその下の行に置く。
  el.classList.add("pull");
  el.title = `${ref} ${title}`;
  const sub = Object.assign(document.createElement("span"), { className: "sub" });
  if (DECISIONS[decision]) {
    const [label, description] = DECISIONS[decision];
    sub.append(Object.assign(document.createElement("span"), { className: `badge ${decision}`, textContent: label, title: description }));
  }
  sub.append(Object.assign(document.createElement("span"), { className: "meta", textContent: ref }));
  const lines = Object.assign(document.createElement("span"), { className: "lines" });
  el.querySelector(".title").replaceWith(lines);
  lines.append(Object.assign(document.createElement("span"), { className: "title", textContent: title }), sub);
  return el;
}

// ブックマークと見分けがつくよう、GitHub から取ってきた一覧だと見出しで示す。
export const pullList = (pulls, tabs, actions) => [sectionTitle("GitHub", "https://github.com/"), ...pullItems(pulls, tabs, actions)];

function sectionTitle(content, url) {
  const el = text("section-title", content);
  const icon = document.createElement("img");
  icon.src = chrome.runtime.getURL(`/_favicon/?pageUrl=${encodeURIComponent(url)}&size=32`);
  el.prepend(icon);
  return el;
}

function pullItems(pulls, tabs, actions) {
  if (!pulls.status) return [note("GitHub の PR を読み込み中…")];
  if (pulls.status === "login") {
    const url = "https://github.com/login";
    return [row("GitHub にログイン", url, null, { onOpen: () => actions.onOpen(url) })];
  }
  const failed = pulls.status === "error";
  // 0件でも見出しを出し、依頼がないのか表示が壊れているのかを見分けられるようにする。
  const groups = [["review", "レビュー依頼", pulls.review], ["mine", "自分の PR", pulls.mine]].filter(([, , items]) => items.length || !failed);
  const list = groups.flatMap(([key, name, items]) => {
    const open = !actions.collapsed[key];
    return [toggle(`${name} ${items.length}`, open, () => actions.onToggle(key)), ...(open ? items.map((item) => pullRow(item, tabs, actions)) : [])];
  });
  if (failed) list.push(note("GitHub の PR を更新できませんでした"));
  return list;
}

// Arc のサイドバーのように、見た順に並べる。全部出すと埋もれるので新しいものだけ。
const RECENT = 20;
// kept は前回の並び（タブの id）。閉じた行の下が詰まるだけにして、× を続けて押せるようにする。
export function recentOrder(tabs, kept = []) {
  const byId = new Map(tabs.map((tab) => [tab.id, tab]));
  const held = kept.flatMap((id) => byId.get(id) ?? []);
  const rest = tabs.filter((tab) => !kept.includes(tab.id))
    .toSorted((a, b) => (Boolean(b.active) - Boolean(a.active)) || (b.lastAccessed ?? 0) - (a.lastAccessed ?? 0));
  return [...held, ...rest].slice(0, RECENT);
}

export function recentList(recent, { onOpen, onClose }) {
  if (!recent.length) return [];
  return [heading("最近のタブ"), ...recent.map((tab) => {
    const url = tab.pendingUrl || tab.url || "";
    return row(tab.title || url, url, tab, { onOpen: () => onOpen(tab), onClose: () => onClose(tab) });
  })];
}

export function spaceButtons(spaces, currentId, onSelect) {
  return spaces.map(({ id, title }) => {
    const button = document.createElement("button");
    const { icon, label } = splitTitle(title);
    button.textContent = icon;
    button.title = label;
    button.setAttribute("aria-label", label);
    button.setAttribute("aria-pressed", id === currentId);
    button.onclick = () => onSelect(id);
    return button;
  });
}

export function emojiButtons(onSelect) {
  return EMOJIS.map((emoji) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = emoji;
    button.onclick = () => onSelect(emoji);
    return button;
  });
}

const ago = new Intl.RelativeTimeFormat("ja", { numeric: "auto" });
function since(at, now) {
  const minutes = Math.round((at - now) / 60_000);
  if (minutes > -60) return ago.format(minutes, "minute");
  if (minutes > -60 * 24) return ago.format(Math.round(minutes / 60), "hour");
  return ago.format(Math.round(minutes / 60 / 24), "day");
}

export function hoursLabel(hours) {
  return hours < 24 ? `${hours}時間` : `${hours / 24}日`;
}

export function archiveList(entries, now, { onOpen }) {
  if (!entries.length) return [note("閉じたタブはまだありません")];
  return entries.map((entry) => {
    const el = row(entry.title, entry.url, null, { onOpen: () => onOpen(entry) });
    const meta = document.createElement("span");
    meta.className = "meta";
    meta.textContent = since(entry.at, now);
    el.querySelector(".title").after(meta);
    return el;
  });
}

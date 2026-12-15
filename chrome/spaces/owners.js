// Chrome のタブは Space をまたぐので、開いた（または最初に見た）Space をそのタブの持ち主とし、以後は動かさない。
// タブの id は再起動で変わるので、URL でも覚えておき、開き直されたタブの持ち主を引き継ぐ。
const LIMIT = 500;

// Chrome にログインすると、ブックマークバーがアカウント用と端末用の2つに分かれる。
export function spacesOf(root) {
  const bars = root.children.filter((node) => node.folderType === "bookmarks-bar");
  return bars.flatMap((bar) => bar.children).filter((node) => node.children);
}

export const currentSpace = (spaces, selectedId) => spaces.find((s) => s.id === selectedId) ?? spaces[0];

// 開いたばかりのタブは url が空で pendingUrl だけを持つので、URL の記録に引っ張られず、開いた Space に入る。
export const ownerOf = (tab, { owners, ownerByUrl }) => owners[tab.id] ?? ownerByUrl[tab.url];

export function remember(ownerByUrl, url, spaceId) {
  if (!/^https?:/.test(url ?? "")) return ownerByUrl;
  const { [url]: _, ...rest } = ownerByUrl;
  return Object.fromEntries([[url, spaceId], ...Object.entries(rest)].slice(0, LIMIT));
}

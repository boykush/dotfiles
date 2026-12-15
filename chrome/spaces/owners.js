// Chrome のタブは Space をまたぐので、最後に見たときに選んでいた Space をそのタブの持ち主とする。
// タブの id は再起動で変わるので、URL でも覚えておき、開き直されたタブの持ち主を引き継ぐ。
const LIMIT = 500;

// Chrome にログインすると、ブックマークバーがアカウント用と端末用の2つに分かれる。
export function spacesOf(root) {
  const bars = root.children.filter((node) => node.folderType === "bookmarks-bar");
  return bars.flatMap((bar) => bar.children).filter((node) => node.children);
}

export const currentSpace = (spaces, selectedId) => spaces.find((s) => s.id === selectedId) ?? spaces[0];

export const ownerOf = (tab, { owners, ownerByUrl }) => owners[tab.id] ?? ownerByUrl[tab.pendingUrl || tab.url];

export function remember(ownerByUrl, url, spaceId) {
  if (!/^https?:/.test(url ?? "")) return ownerByUrl;
  const { [url]: _, ...rest } = ownerByUrl;
  return Object.fromEntries([[url, spaceId], ...Object.entries(rest)].slice(0, LIMIT));
}

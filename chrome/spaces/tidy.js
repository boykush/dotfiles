// Arc の Tidy のように、ピン以外のタブを片付ける計画を立てる。タブを動かすのは呼び出し側。
const NO_GROUP = -1;

// 同じページの別の見出しへのリンクで開いたタブも、同じタブとみなす。
const pageOf = (tab) => (tab.pendingUrl || tab.url || "").replace(/#.*$/, "");

function siteOf(tab) {
  try {
    const { protocol, hostname } = new URL(pageOf(tab));
    return /^https?:$/.test(protocol) ? hostname.replace(/^www\./, "") : null;
  } catch {
    return null;
  }
}

// 残すのは、ピンのタブ、表示中のタブ、自分でまとめたタブの順。
const rank = (tab, pinned) => [pinned.has(tab.id), tab.active, tab.pinned, (tab.groupId ?? NO_GROUP) !== NO_GROUP];
const better = (a, b, pinned) => {
  const [ra, rb] = [rank(a, pinned), rank(b, pinned)];
  const i = ra.findIndex((value, n) => value !== rb[n]);
  return i === -1 ? a.index <= b.index : ra[i];
};

// pinned は Space のピンに対応するタブの id。groups はウィンドウにある既存のタブグループ。
export function planTidy(tabs, pinned, groups) {
  const kept = new Map();
  const close = [];
  for (const tab of tabs) {
    const page = pageOf(tab);
    const other = kept.get(page);
    if (!page || !other) { kept.set(page || Symbol(), tab); continue; }
    const [keep, drop] = better(tab, other, pinned) ? [tab, other] : [other, tab];
    kept.set(page, keep);
    if (pinned.has(drop.id) || drop.pinned) continue;
    close.push(drop.id);
  }

  // 自分でグループに入れたタブには触れない。
  const loose = new Map();
  for (const tab of tabs) {
    if (close.includes(tab.id) || pinned.has(tab.id) || tab.pinned || (tab.groupId ?? NO_GROUP) !== NO_GROUP) continue;
    const site = siteOf(tab);
    if (site) loose.set(site, [...(loose.get(site) ?? []), tab.id]);
  }
  const group = [...loose].flatMap(([title, tabIds]) => {
    const existing = groups.find((g) => g.title === title);
    if (existing) return [{ title, tabIds, groupId: existing.id }];
    return tabIds.length >= 2 ? [{ title, tabIds }] : [];
  });
  return { close, group };
}

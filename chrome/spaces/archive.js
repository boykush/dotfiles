// Arc の Archive のように、しばらく見ていないタブを閉じて、後から開き直せるよう記録する。
export const HOURS = [12, 24, 24 * 7, 24 * 30];
export const DEFAULT_HOURS = HOURS[0];
const LIMIT = 200;

// keepUrls はブックマークの URL、keepIds は Space のピンに対応するタブの id。
export function planArchive(tabs, { keepUrls, keepIds, now, hours }) {
  const before = now - hours * 3_600_000;
  return tabs.filter((tab) => !tab.active && !tab.pinned && !tab.audible && !keepIds.has(tab.id)
    && !keepUrls.has(tab.url) && tab.lastAccessed && tab.lastAccessed < before);
}

// 新しい順に並べ、同じ URL は新しい1件だけを残す。
export function addToArchive(archive, tabs, now) {
  const added = tabs.filter((tab) => /^https?:/.test(tab.url)).map(({ url, title }) => ({ url, title: title || url, at: now }));
  const seen = new Set();
  return [...added, ...archive].filter(({ url }) => !seen.has(url) && seen.add(url)).slice(0, LIMIT);
}

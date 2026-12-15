import { DEFAULT_HOURS, addToArchive, planArchive } from "./archive.js";

chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });

// Chrome はユーザー操作なしにパネルを開かせないので、ページ上の最初の操作を借りて開く。
// 自分で閉じたパネルが開き直さないよう、一度開いたウィンドウ（panel.js が記録）では待ち受けない。
chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (!sender.tab) return;
  const { windowId } = sender.tab;
  if (message === "should-open") {
    const key = `opened:${windowId}`;
    chrome.storage.session.get(key).then((state) => reply(!state[key]));
    return true;
  }
  // 非同期処理を挟むと操作の扱いが切れて開けないので、ここでは何も待たない。
  if (message === "first-gesture") chrome.sidePanel.open({ windowId });
});

// Space のピンとして開いているタブは、閉じると一覧から開き直す手間が増えるので残す。
async function archive() {
  const [tabs, [root], { pins }, { archiveHours, archived }] = await Promise.all([
    chrome.tabs.query({}),
    chrome.bookmarks.getTree(),
    chrome.storage.session.get({ pins: {} }),
    chrome.storage.local.get({ archiveHours: DEFAULT_HOURS, archived: [] }),
  ]);
  const urls = (node) => node.url ? [node.url] : (node.children ?? []).flatMap(urls);
  const keepUrls = new Set(root.children.filter((node) => node.folderType === "bookmarks-bar").flatMap(urls));
  const now = Date.now();
  const stale = planArchive(tabs, { keepUrls, keepIds: new Set(Object.values(pins)), now, hours: archiveHours });
  if (!stale.length) return;
  await chrome.storage.local.set({ archived: addToArchive(archived, stale, now) });
  await chrome.tabs.remove(stale.map((tab) => tab.id));
}

chrome.alarms.onAlarm.addListener(({ name }) => name === "archive" && archive());
chrome.alarms.get("archive").then((alarm) => alarm || chrome.alarms.create("archive", { periodInMinutes: 15 }));

// ページに頼ると chrome:// や Web Store で書けないので、拡張の見えない文書でコピーする。
chrome.commands.onCommand.addListener(async (command, tab) => {
  if (command !== "copy-url" || !tab?.url) return;
  if (!(await chrome.offscreen.hasDocument())) {
    await chrome.offscreen.createDocument({
      url: "clipboard.html",
      reasons: ["CLIPBOARD"],
      justification: "今のタブの URL をクリップボードに書く",
    });
  }
  await chrome.runtime.sendMessage({ copy: tab.url });
});

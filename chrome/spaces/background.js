import { DEFAULT_HOURS, addToArchive, planArchive } from "./archive.js";
import { currentSpace, remember, spacesOf } from "./owners.js";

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

// 続けて届いたイベントが同じ記録を読み書きして上書きし合わないよう、順に処理する。
let queue = Promise.resolve();
const inOrder = (action) => (...args) => { queue = queue.then(() => action(...args)).catch(console.error); };

async function spaceOf(windowId) {
  const key = `space:${windowId}`;
  const [[root], state] = await Promise.all([chrome.bookmarks.getTree(), chrome.storage.session.get(key)]);
  return currentSpace(spacesOf(root), state[key])?.id;
}

async function claim(tab, spaceId) {
  if (!spaceId) return;
  const [{ owners }, { ownerByUrl }] = await Promise.all([
    chrome.storage.session.get({ owners: {} }),
    chrome.storage.local.get({ ownerByUrl: {} }),
  ]);
  await Promise.all([
    chrome.storage.session.set({ owners: { ...owners, [tab.id]: spaceId } }),
    chrome.storage.local.set({ ownerByUrl: remember(ownerByUrl, tab.pendingUrl || tab.url, spaceId) }),
  ]);
}

// 裏で開いたリンクは、開いた元のタブと同じ Space に入れる。
chrome.tabs.onCreated.addListener(inOrder(async (tab) => {
  const { owners } = await chrome.storage.session.get({ owners: {} });
  await claim(tab, owners[tab.openerTabId] ?? await spaceOf(tab.windowId));
}));
chrome.tabs.onActivated.addListener(inOrder(async ({ tabId, windowId }) => {
  await claim(await chrome.tabs.get(tabId), await spaceOf(windowId));
}));
chrome.tabs.onUpdated.addListener(inOrder(async (tabId, { url }, tab) => {
  if (!url) return;
  const { owners } = await chrome.storage.session.get({ owners: {} });
  if (owners[tabId]) await claim(tab, owners[tabId]);
}));
chrome.tabs.onRemoved.addListener(inOrder(async (tabId) => {
  const { owners: { [tabId]: _, ...owners } } = await chrome.storage.session.get({ owners: {} });
  await chrome.storage.session.set({ owners });
}));

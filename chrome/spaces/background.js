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

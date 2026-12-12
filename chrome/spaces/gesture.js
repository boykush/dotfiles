// 全ページで動くので、操作があったという事実だけを送り、ページの内容には触れない。
const GESTURES = ["pointerup", "keydown"];
const disarm = () => GESTURES.forEach((type) => removeEventListener(type, open, true));
const open = () => {
  disarm();
  chrome.runtime.sendMessage("first-gesture").catch(() => {});
};

chrome.runtime.onMessage.addListener((message) => { if (message === "opened") disarm(); });
chrome.runtime.sendMessage("should-open").then((should) => {
  if (should) GESTURES.forEach((type) => addEventListener(type, open, true));
}).catch(() => {});

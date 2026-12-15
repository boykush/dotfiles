// 見えない文書は focus を持てず navigator.clipboard が拒まれるので、execCommand で書く。
chrome.runtime.onMessage.addListener((message) => {
  if (message?.copy === undefined) return;
  const area = document.querySelector("textarea");
  area.value = message.copy;
  area.select();
  document.execCommand("copy");
});

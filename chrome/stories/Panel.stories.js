import html from "../spaces/panel.html?raw";
import { mockChrome } from "./chrome-mock.js";
import { folder, page, pulls, space, titles } from "./fixtures.js";

const engineering = { spaces: [space("a", titles[0])], pullSpaces: { a: true }, pulls };

// panel.js は読み込むだけで動き出すので、ストーリーごとに別の document で実物を開く。
export default {
  title: "パネル全体",
  // Chrome のサイドパネルは約360pxより狭くならない。
  args: { width: 360, height: 640, state: engineering },
  render: ({ width, height, state }, { globals }) => {
    const frame = document.createElement("iframe");
    frame.style.cssText = `width: ${width}px; height: ${height}px; border: 0;`;
    frame.srcdoc = html.replace("<link", `<base href="${new URL("extension/", document.baseURI)}"><script>
      window.chrome = frameElement.mock;
      document.documentElement.style.colorScheme = ${JSON.stringify(globals.scheme)};
    </script><link`);
    frame.mock = mockChrome(state);
    return frame;
  },
};

export const 通常 = { args: { state: { ...engineering, pullSpaces: {} } } };
export const PR一覧あり = { args: { state: { ...engineering, pins: { "1:a-p1": 1 }, tabs: [{ id: 1, url: "https://dashboard.example.com/", active: true }] } } };
// Pinned の中にフォルダを作ると、その名前が見出しになる。
export const フォルダで分ける = { args: { state: { spaces: [space("a", titles[0], [
  page("p1", "フォルダに入れないページ", "dashboard.example.com"),
  folder("d1", "監視", page("p2", "メトリクス", "metrics.example.com"), page("p3", "ログ", "logs.example.com")),
  folder("d2", "仕様", page("p4", "設計書", "design.example.com")),
])] } } };
// 入れ子でも字下げせずに見出しを並べ、空のフォルダは出さない。
export const フォルダの入れ子と空のフォルダ = { args: { state: { spaces: [space("a", titles[0], [
  folder("d1", "親フォルダ", page("p1", "親の中のページ", "parent.example.com"),
    folder("d2", "子フォルダ", page("p2", "子の中のページ", "child.example.com"))),
  folder("d3", "空のフォルダ"),
])] } } };
export const Spaceが多い = { args: { state: { spaces: titles.map((title, index) => space(`s${index}`, title)) } } };
export const Spaceがない = { args: { state: { spaces: [] } } };
export const 編集中 = {
  play: async ({ canvasElement }) => {
    const find = (selector) => canvasElement.querySelector("iframe").contentDocument?.querySelector(selector);
    while (!find("#current")?.textContent) await new Promise((resolve) => setTimeout(resolve, 50));
    find("#current").click();
  },
};

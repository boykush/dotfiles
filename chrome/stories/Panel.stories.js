import html from "../spaces/panel.html?raw";
import { mockChrome } from "./chrome-mock.js";
import { archived, basic, collapsedPulls, folders, manySpaces, pulls, recent, recentBySpace, stalePulls } from "./fixtures.js";

// 仕様として守りたいことだけを置く。状態の組み合わせを網羅する場所にはしない。
// panel.js は読み込むだけで動き出すので、ストーリーごとに別の document で実物を開く。
export default {
  title: "Spaces パネル",
  render: ({ state }, { globals }) => {
    const frame = document.createElement("iframe");
    // Chrome のサイドパネルは約360pxより狭くならない。
    frame.style.cssText = "width: 360px; height: 560px; border: 0;";
    frame.mock = mockChrome(state);
    frame.srcdoc = html.replace("<link", `<base href="${new URL("extension/", document.baseURI)}"><script>
      window.chrome = frameElement.mock;
      document.documentElement.style.colorScheme = ${JSON.stringify(globals.scheme)};
    </script><link`);
    return frame;
  },
  argTypes: { state: { control: false } },
};

// Favorites は上にアイコンだけ、Pinned は一覧に出る。表示中・開いている・閉じているを見分けられる。長い題名は折り返さない。
export const 基本 = { args: { state: basic } };

// Pinned の中のフォルダは、名前が見出しになる。
export const フォルダで分ける = { args: { state: folders } };

// ブックマークの位置が動かないよう、下に伸びる。0件でも見出しを出す。
export const PR一覧 = { name: "PR 一覧", args: { state: pulls } };

// 見出しを押すと、その一覧を畳む。畳んだかどうかは覚えておく。
export const PRを畳む = { name: "PR を畳む", args: { state: collapsedPulls } };

// 取得に失敗しても、前の一覧は消さない。
export const PRを更新できない = { name: "PR を更新できない", args: { state: stalePulls } };

// 切り替えは下端の1行に収め、折り返さない。絵文字がなければ名前の1文字目を使う。
export const Spaceが多い = { name: "Space が多い", args: { state: manySpaces } };

// Space 名を押すと、絵文字・名前・PR の表示を変えられる。
export const Spaceの編集 = {
  name: "Space の編集",
  args: { state: basic },
  play: async ({ canvasElement }) => {
    const find = (selector) => canvasElement.querySelector("iframe").contentDocument?.querySelector(selector);
    while (!find("#current")?.textContent) await new Promise((resolve) => setTimeout(resolve, 50));
    find("#current").click();
  },
};

// ピン以外の開いているタブを、最後に見た順に新しい20枚まで出す。× を続けて押すと、下の行が詰まってきて次々に閉じられる。
export const 最近のタブ = { args: { state: recent } };

// 最近のタブは、開いた（または最初に見た）Space ごとに分かれる。まだどこでも見ていないタブはどの Space にも出る。
export const Spaceごとの最近のタブ = { name: "Space ごとの最近のタブ", args: { state: recentBySpace } };

// 🗄️ で、しばらく見ていないので閉じたタブを新しい順に出す。押すと開き直し、一覧から外れる。
export const アーカイブ = {
  args: { state: archived },
  play: async ({ canvasElement }) => {
    const find = (selector) => canvasElement.querySelector("iframe").contentDocument?.querySelector(selector);
    while (!find("#archived")?.children.length) await new Promise((resolve) => setTimeout(resolve, 50));
    find("#show-archive").click();
  },
};

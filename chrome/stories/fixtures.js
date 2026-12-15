const page = (id, title, url) => ({ id, title, url });
const folder = (id, title, ...children) => ({ id, title, children });
const pull = (repo, number, title) => ({ url: `https://github.com/example/${repo}/pull/${number}`, title, ref: `${repo}#${number}` });

const favorites = folder("favorites", "Favorites",
  page("gmail", "Gmail", "https://mail.google.com/"),
  page("calendar", "Google カレンダー", "https://calendar.google.com/"),
  page("discord", "Discord", "https://discord.com/"));

const github = page("github", "GitHub", "https://github.com/");
const notion = page("notion", "Notion – とても長い題名のページは、末尾が省略されて一行に収まる", "https://www.notion.so/");
const figma = page("figma", "Figma", "https://www.figma.com/");

const space = (id, title, ...pinned) => folder(id, title, favorites, folder("pinned", "Pinned", ...pinned));

export const basic = {
  spaces: [space("a", "🛠️ Engineering", github, notion, figma)],
  // github は表示中、notion は開いている、figma は閉じている。
  tabs: [{ id: 1, url: github.url, active: true }, { id: 2, url: notion.url }],
  pins: { "1:github": 1, "1:notion": 2 },
};

export const folders = {
  spaces: [space("a", "🛠️ Engineering", github,
    folder("monitoring", "監視", page("datadog", "Datadog", "https://app.datadoghq.com/"), page("sentry", "Sentry", "https://sentry.io/")),
    folder("specs", "仕様", notion, figma))],
};

export const pulls = {
  ...basic,
  pullSpaces: { a: true },
  pulls: {
    status: "ok",
    review: [],
    // 承認された PR と、修正を求められた PR に印が付く。
    mine: [
      { ...pull("dotfiles", 569, "パネルの操作で同じタブが増えないようにする"), decision: "approved" },
      { ...pull("app", 12, "認証の期限切れを直す"), decision: "changes" },
      pull("app", 13, "長い題名の PR は1行で省略し、印と ref は下の行に出す。ログイン後に真っ白になる問題を、セッションの更新処理を見直して直す"),
    ],
  },
};

export const stalePulls = { ...pulls, pulls: { ...pulls.pulls, status: "error" } };

export const manySpaces = {
  spaces: ["🛠️ Engineering", "🏠 私用", "👨‍👩‍👧 家族", "家計", "🇯🇵 旅行", "❤️ 趣味", "📚 読みもの", "🎮 ゲーム", "🎵 音楽", "☕ 休憩", "🌱 学習", "💰 投資"]
    .map((title, index) => space(`s${index}`, title, github, notion, figma)),
};

const hoursAgo = (hours) => Date.now() - hours * 3_600_000;
export const archived = {
  ...basic,
  archived: [
    { url: "https://github.com/example/dotfiles/pull/569", title: "パネルの操作で同じタブが増えないようにする", at: hoursAgo(0.2) },
    { url: "https://developer.chrome.com/docs/extensions/reference/api/alarms", title: "chrome.alarms | Chrome for Developers", at: hoursAgo(3) },
    { url: "https://github.com/example/app/issues/42", title: "ログイン後に真っ白になる", at: hoursAgo(30) },
  ],
};

const minutesAgo = (minutes) => Date.now() - minutes * 60_000;
const tab = (id, title, url, minutes) => ({ id, title, url, lastAccessed: minutesAgo(minutes) });
export const recent = {
  ...basic,
  tabs: [
    ...basic.tabs,
    tab(3, "chrome.tabs | Chrome for Developers", "https://developer.chrome.com/docs/extensions/reference/api/tabs", 90),
    tab(4, "ログイン後に真っ白になる", "https://github.com/example/app/issues/42", 5),
    tab(5, "Sentry – Issues", "https://sentry.io/", 30),
    ...["Datadog", "Figma の下書き", "Notion の議事録", "Gmail の受信トレイ"].map((title, n) =>
      tab(6 + n, title, `https://example.com/${n}`, 120 + n * 10)),
  ],
};

// 私用の Space で見たタブは Engineering には出ない。どこでも見ていないタブはどの Space にも出る。
export const recentBySpace = {
  ...recent,
  spaces: [space("a", "🛠️ Engineering", github, notion, figma), space("b", "🏠 私用", figma)],
  tabs: [...recent.tabs, tab(10, "週末の天気", "https://example.com/weather", 10), tab(11, "まだ見ていないタブ", "https://example.com/new", 1)],
  owners: { 1: "a", 2: "a", 3: "a", 4: "a", 5: "a", 6: "a", 7: "a", 8: "a", 9: "a", 10: "b" },
};

// 畳んだ見出しは件数だけを残す。PR が多くても、下の最近のタブが見える。
export const collapsedPulls = {
  ...recent,
  pullSpaces: { a: true },
  pullsCollapsed: { mine: true },
  pulls: {
    status: "ok",
    review: [pull("app", 31, "検索結果を日付で絞る"), pull("app", 30, "ログの出力先を変える")],
    mine: Array.from({ length: 12 }, (_, n) => pull("dotfiles", 610 + n, `自分の PR その${n + 1}`)),
  },
};

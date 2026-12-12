export const page = (id, title, host) => ({ id, title, url: `https://${host}/` });
const pull = (repo, number, title) => ({ url: `https://github.com/example/${repo}/pull/${number}`, title, ref: `${repo}#${number}` });

export const folder = (id, title, ...children) => ({ id, title, children });

// pinned を渡すと、Pinned の中身を差し替える。
export const space = (id, title, pinned) => ({
  id, title, children: [
    { id: `${id}-fav`, title: "Favorites", children: [page(`${id}-f1`, "メール", "mail.example.com"), page(`${id}-f2`, "カレンダー", "calendar.example.com"), page(`${id}-f3`, "チャット", "chat.example.com")] },
    { id: `${id}-pin`, title: "Pinned", children: pinned ?? [
      page(`${id}-p1`, "ダッシュボード", "dashboard.example.com"),
      page(`${id}-p2`, "とても長い題名のページがここに入ると、末尾が省略されて一行に収まる", "docs.example.com"),
      page(`${id}-p3`, "設計書", "design.example.com"),
    ] },
  ],
});

export const titles = ["🛠️ Engineering", "🏠 私用", "👨‍👩‍👧 家族", "家計", "🇯🇵 旅行", "❤️ 趣味", "📚 読みもの", "🎮 ゲーム", "🎵 音楽", "☕ 休憩", "🌱 学習", "💰 投資"];

export const pulls = {
  status: "ok",
  review: [pull("app", 12, "認証の期限切れを直す"), pull("infrastructure", 1234, "とても長い題名のプルリクエストがここに入ると省略される")],
  mine: [pull("dotfiles", 569, "パネルの操作で同じタブが増えないようにする")],
};

import { siDatadog, siDiscord, siFigma, siGithub, siGmail, siGooglecalendar, siNotion, siSentry } from "simple-icons";

const ICONS = {
  "mail.google.com": siGmail,
  "calendar.google.com": siGooglecalendar,
  "discord.com": siDiscord,
  "github.com": siGithub,
  "www.notion.so": siNotion,
  "www.figma.com": siFigma,
  "app.datadoghq.com": siDatadog,
  "sentry.io": siSentry,
};

// 実物のファビコンは Chrome の拡張機能でしか取れないので、ブランドの色の角丸にロゴを白く抜いて代える。
export function favicon(path) {
  const page = new URL(path, "https://example.com").searchParams.get("pageUrl");
  const icon = ICONS[new URL(page).hostname];
  const logo = icon ? `<path fill="#fff" transform="translate(5 5) scale(.917)" d="${icon.path}"/>` : "";
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#${icon?.hex ?? "888"}"/>${logo}</svg>`)}`;
}

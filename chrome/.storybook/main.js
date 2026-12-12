export default {
  framework: "@storybook/html-vite",
  stories: ["../stories/*.stories.js"],
  // パネル全体のストーリーは、拡張機能のファイルをそのまま iframe で開く。
  // /spaces だと、開発サーバーが部品を配るパスと衝突する。
  staticDirs: [{ from: "../spaces", to: "/extension" }],
  // 既定だと light-dark() が OS の配色だけを見る形に変換され、ツールバーの配色が効かない。
  viteFinal: (config) => ({ ...config, build: { ...config.build, cssTarget: "esnext" } }),
  core: { disableTelemetry: true },
};

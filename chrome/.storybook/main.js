export default {
  framework: "@storybook/html-vite",
  stories: ["../stories/*.stories.js"],
  // 拡張機能のファイルを加工せず、そのまま iframe で開く。
  staticDirs: [{ from: "../spaces", to: "/extension" }],
  core: { disableTelemetry: true },
};

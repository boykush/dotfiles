import { fn } from "storybook/test";
import { row } from "../spaces/components.js";

export default {
  title: "部品/行",
  args: { title: "ダッシュボード", url: "https://dashboard.example.com/", onOpen: fn(), onClose: fn() },
  render: ({ title, url, tab, onOpen, onClose }) => {
    const main = document.createElement("main");
    main.append(row(title, url, tab, { onOpen, onClose }));
    return main;
  },
};

export const 閉じている = {};
export const 開いている = { args: { tab: { id: 1 } } };
export const 表示中 = { args: { tab: { id: 1, active: true } } };
export const 長い題名 = { args: { tab: { id: 1 }, title: "とても長い題名のページがここに入ると、".repeat(5) } };

import { fn } from "storybook/test";
import { pullList } from "../spaces/components.js";
import { pulls } from "./fixtures.js";

export default {
  title: "部品/PR 一覧",
  args: { pulls, tabs: [], onOpen: fn(), onClose: fn() },
  render: ({ pulls, tabs, onOpen, onClose }) => {
    const main = document.createElement("main");
    main.append(...pullList(pulls, tabs, { onOpen, onClose }));
    return main;
  },
};

export const あり = {};
export const 開いているPRあり = { args: { tabs: [{ id: 1, url: `${pulls.review[0].url}/files`, active: true }] } };
export const ゼロ件 = { args: { pulls: { status: "ok", review: [], mine: [] } } };
export const 読み込み中 = { args: { pulls: {} } };
export const 未ログイン = { args: { pulls: { status: "login", review: [], mine: [] } } };
export const 取得失敗で前の一覧を残す = { args: { pulls: { ...pulls, status: "error" } } };
export const 取得失敗で一覧なし = { args: { pulls: { status: "error", review: [], mine: [] } } };

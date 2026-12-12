import { fn } from "storybook/test";
import { emojiButtons, spaceButtons } from "../spaces/components.js";
import { titles } from "./fixtures.js";

export default {
  title: "部品/Space の切り替え",
  args: { count: 4, selected: 0, onSelect: fn() },
  argTypes: { count: { control: { type: "range", min: 1, max: titles.length } } },
  render: ({ count, selected, onSelect }) => {
    const nav = document.createElement("nav");
    nav.append(...spaceButtons(titles.slice(0, count).map((title, id) => ({ id, title })), selected, onSelect));
    return nav;
  },
};

export const 一つ = { args: { count: 1 } };
export const 四つ = {};
export const 入りきらない = { args: { count: titles.length }, globals: { viewport: { value: "mobile1" } } };
export const 絵文字の一覧 = {
  argTypes: { count: { table: { disable: true } }, selected: { table: { disable: true } } },
  render: ({ onSelect }) => {
    const form = Object.assign(document.createElement("form"), { id: "editor" });
    const grid = Object.assign(document.createElement("div"), { id: "emojis" });
    grid.append(...emojiButtons(onSelect));
    form.append(grid);
    return form;
  },
};

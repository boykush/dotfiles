import { favicon } from "./favicon.js";

function event() {
  const listeners = [];
  return { addListener: (listener) => listeners.push(listener), emit: (...args) => listeners.forEach((listener) => listener(...args)) };
}

function area(state) {
  const onChanged = event();
  return {
    onChanged,
    get: async (defaults) => ({ ...defaults, ...state }),
    set: async (values) => { Object.assign(state, values); onChanged.emit(); },
  };
}

// panel.js が使う範囲の Chrome API を、メモリ上の状態で動かす。
export function mockChrome({ spaces, tabs = [], pins = {}, owners = {}, pulls, pullSpaces = {}, pullsCollapsed = {}, archived = [] }) {
  const bar = { folderType: "bookmarks-bar", children: structuredClone(spaces) };
  let open = structuredClone(tabs);
  const on = Object.fromEntries(["onCreated", "onRemoved", "onActivated", "onAttached", "onDetached", "onUpdated"].map((name) => [name, event()]));
  const bookmarks = Object.fromEntries(["onCreated", "onRemoved", "onChanged", "onMoved"].map((name) => [name, event()]));
  const activate = (id) => {
    open = open.map((tab) => tab.id === id ? { ...tab, active: true, lastAccessed: Date.now() } : { ...tab, active: false });
    on.onActivated.emit();
  };
  return {
    windows: { getCurrent: async () => ({ id: 1 }) },
    runtime: { getURL: favicon },
    permissions: { request: async () => true },
    storage: {
      session: area({ pins, owners, ...(pulls && { pulls: { at: Date.now(), ...pulls } }) }),
      local: area({ pullSpaces, pullsCollapsed, archived }),
    },
    bookmarks: {
      ...bookmarks,
      getTree: async () => [{ children: [bar] }],
      update: async (id, changes) => {
        Object.assign(bar.children.find((node) => node.id === id), changes);
        bookmarks.onChanged.emit();
      },
    },
    tabs: {
      ...on,
      query: async () => open,
      sendMessage: async () => {},
      create: async ({ url }) => {
        const tab = { id: Math.max(0, ...open.map(({ id }) => id)) + 1, url };
        open = [...open, tab];
        activate(tab.id);
        return tab;
      },
      update: async (id, { active, url }) => {
        if (url) open = open.map((tab) => tab.id === id ? { ...tab, url } : tab);
        if (active) activate(id);
      },
      // Chrome と同じく、表示中のタブを閉じたら隣のタブを表示中にする。
      remove: async (ids) => {
        const index = open.findIndex((tab) => tab.active && [ids].flat().includes(tab.id));
        open = open.filter((tab) => ![ids].flat().includes(tab.id));
        on.onRemoved.emit();
        if (index >= 0 && open.length) activate(open[Math.min(index, open.length - 1)].id);
      },
      group: async () => 1,
    },
    tabGroups: { query: async () => [], update: async () => {} },
  };
}

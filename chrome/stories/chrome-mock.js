// 実物のファビコンは Chrome の拡張機能でしか取れないので、サイトごとに色の違う四角で代える。
export function favicon(path) {
  const page = new URL(path, "https://example.com").searchParams.get("pageUrl");
  const hue = [...new URL(page).hostname].reduce((sum, char) => sum + char.charCodeAt(0) * 7, 0) % 360;
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><rect width="16" height="16" rx="4" fill="hsl(${hue} 60% 55%)"/></svg>`)}`;
}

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
export function mockChrome({ spaces, tabs = [], pins = {}, pulls, pullSpaces = {} }) {
  const bar = { folderType: "bookmarks-bar", children: structuredClone(spaces) };
  let open = structuredClone(tabs);
  const on = Object.fromEntries(["onRemoved", "onActivated", "onAttached", "onDetached", "onUpdated"].map((name) => [name, event()]));
  const bookmarks = Object.fromEntries(["onCreated", "onRemoved", "onChanged", "onMoved"].map((name) => [name, event()]));
  const activate = (id) => { open = open.map((tab) => ({ ...tab, active: tab.id === id })); on.onActivated.emit(); };
  return {
    windows: { getCurrent: async () => ({ id: 1 }) },
    runtime: { getURL: favicon },
    permissions: { request: async () => true },
    storage: {
      session: area({ pins, ...(pulls && { pulls: { at: Date.now(), ...pulls } }) }),
      local: area({ pullSpaces }),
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
      remove: async (id) => { open = open.filter((tab) => tab.id !== id); on.onRemoved.emit(); },
    },
  };
}

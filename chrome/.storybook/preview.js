import "../spaces/panel.css";
import { favicon } from "../stories/chrome-mock.js";

globalThis.chrome = { ...globalThis.chrome, runtime: { getURL: favicon } };

export default {
  globalTypes: {
    scheme: { toolbar: { title: "配色", items: ["light", "dark"], dynamicTitle: true } },
  },
  initialGlobals: { scheme: "light" },
  parameters: { layout: "fullscreen" },
  decorators: [(story, { globals }) => {
    document.documentElement.style.colorScheme = globals.scheme;
    return story();
  }],
};

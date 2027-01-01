import { create } from "zustand";

export type Route =
  | { name: "home" }
  | { name: "tape"; id: string }
  | { name: "hitsby"; id: string }
  | { name: "category"; id: string; panel?: string; sub?: number }
  | { name: "categories" }
  | { name: "local" }
  | { name: "playlist"; id: string }
  | { name: "search"; query: string }
  | { name: "liked" }
  | { name: "recent" }
  | { name: "library" }
  | { name: "searchtab" }
  | { name: "findplaylists"; query: string }
  | { name: "shared"; data: string }
  | { name: "settings" };

function parse(hash: string): Route {
  const [name, ...rest] = hash.replace(/^#\/?/, "").split("/");
  let value = rest.join("/");
  try {
    value = decodeURIComponent(value);
  } catch {
    // Leave a malformed address as it is
  }
  switch (name) {
    case "tape":
      return { name, id: value };
    case "hitsby":
      return { name, id: value };
    case "category": {
      // deep links like #/category/islamic/parts/2 or #/category/islamic/surah/36
      const [id, panel, subText] = value.split("/");
      const sub = subText ? Number(subText) : undefined;
      return {
        name,
        id: id || value,
        ...(panel ? { panel } : {}),
        ...(sub ? { sub } : {}),
      };
    }
    case "categories":
    case "local":
    case "settings":
      return { name };
    case "playlist":
      return { name, id: value };

    case "liked":
    case "recent":
    case "library":
      return { name };
    case "findplaylists":
      return { name, query: value };
    case "shared":
      return { name, data: value };
    case "search":
      return value ? { name: "search", query: value } : { name: "searchtab" };
    default:
      return { name: "home" };
  }
}

export const useRoute = create<{ route: Route }>(() => ({ route: parse(window.location.hash) }));

const sync = () => useRoute.setState({ route: parse(window.location.hash) });
window.addEventListener("popstate", sync);
window.addEventListener("hashchange", sync);

export const href = {
  home: "#/",
  tape: (id: string) => `#/tape/${id}`,
  hitsBy: (id: string) => `#/hitsby/${id}`,
  category: (id: string, panel?: string, sub?: number) =>
    `#/category/${id}${panel ? `/${panel}` : ""}${panel && sub ? `/${sub}` : ""}`,
  categories: "#/categories",
  local: "#/local",
  playlist: (id: string) => `#/playlist/${id}`,
  search: (query: string) => `#/search/${encodeURIComponent(query)}`,
  liked: "#/liked",
  recent: "#/recent",
  library: "#/library",
  searchtab: "#/search",
  shared: (data: string) => `#/shared/${data}`,
  findPlaylists: (query = "") => `#/findplaylists${query ? `/${encodeURIComponent(query)}` : ""}`,
  settings: "#/settings",
};

export function go(to: string, replace = false) {
  if (replace) window.history.replaceState(window.history.state, "", to);
  else window.history.pushState(null, "", to);
  sync();
}

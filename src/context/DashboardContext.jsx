import { useCallback, useEffect, useState } from "react";
import { DashboardContext } from "./useDashboard";
import {
  DEFAULT_THEME,
  applyThemeToDocument,
} from "../utils/themeEngine";

const DEFAULT_SEARCH_ENGINES = [
  {
    snippet: "yt",
    name: "YouTube",
    homeLink: "https://www.youtube.com",
    searchTag: "/results?search_query=",
  },
  {
    snippet: "g",
    name: "Google",
    homeLink: "https://www.google.com",
    searchTag: "/search?q=",
  },
  {
    snippet: "b",
    name: "Bing",
    homeLink: "https://www.bing.com",
    searchTag: "/search?q=",
  },
  {
    snippet: "wk",
    name: "Wikipedia",
    homeLink: "https://en.wikipedia.org",
    searchTag: "/wiki/Special:Search?search=",
  },
  {
    snippet: "gh",
    name: "GitHub",
    homeLink: "https://github.com",
    searchTag: "/search?q=",
  },
];

function readStorage(key, fallback, legacyKey) {
  try {
    const raw =
      localStorage.getItem(key) ??
      (legacyKey ? localStorage.getItem(legacyKey) : null);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function getInitialWidgets() {
  const saved = readStorage("fluxtab_widgets", []);
  const rawWidgets = Array.isArray(saved) ? saved : [];

  // Migrate any legacy container-style "bookmarks" widgets into individual "link" widgets
  const widgets = rawWidgets.flatMap((w) => {
    if (w?.type === "bookmarks" && Array.isArray(w.content)) {
      return w.content.map((item, idx) => ({
        id: item.id ? `link-${item.id}` : `${w.id}-${idx}`,
        type: "link",
        x: (w.x ?? 80) + (idx % 3) * 92,
        y: (w.y ?? 160) + Math.floor(idx / 3) * 100,
        label: item.label || "",
        url: item.url || "https://github.com",
        openInNewTab: false,
      }));
    }
    return [w];
  });

  if (widgets.some((w) => w.type === "searchbar")) {
    return widgets;
  }

  let defaultX = 0;
  let defaultY = 48;
  if (typeof window !== "undefined") {
    const barW =
      window.innerWidth < 640
        ? Math.min(window.innerWidth * 0.86, 540)
        : Math.min(window.innerWidth * 0.56, 560);
    defaultX = Math.max(16, Math.round((window.innerWidth - barW) / 2));
    defaultY = Math.max(40, Math.round(window.innerHeight * 0.14));
  }

  return [
    ...widgets,
    {
      id: "default-searchbar",
      type: "searchbar",
      x: defaultX,
      y: defaultY,
    },
  ];
}

export function DashboardProvider({ children }) {
  const [widgets, setWidgets] = useState(getInitialWidgets);
  const [selectedWidget, setSelectedWidget] = useState(null);

  const [searchEngines, setSearchEngines] = useState(() => {
    const saved = readStorage(
      "fluxtab_searchEngines",
      DEFAULT_SEARCH_ENGINES,
      "Fluxtab_searchEngines",
    );
    return Array.isArray(saved) ? saved : DEFAULT_SEARCH_ENGINES;
  });

  const [defaultEngine, setDefaultEngine] = useState(() => {
    const saved = readStorage("fluxtab_defaultEngine", "b");
    return typeof saved === "string" && saved ? saved : "b";
  });

  const [theme, setTheme] = useState(() => {
    const saved = readStorage("fluxtab_theme", DEFAULT_THEME);
    return saved && typeof saved === "object"
      ? { ...DEFAULT_THEME, ...saved }
      : DEFAULT_THEME;
  });

  const [uiMode, setUiMode] = useState("default");

  useEffect(() => {
    try {
      localStorage.setItem("fluxtab_widgets", JSON.stringify(widgets));
    } catch {
      // Ignore quota errors cleanly
    }
  }, [widgets]);

  useEffect(() => {
    try {
      localStorage.setItem(
        "fluxtab_searchEngines",
        JSON.stringify(searchEngines),
      );
    } catch {
      // Ignore quota errors cleanly
    }
  }, [searchEngines]);

  useEffect(() => {
    try {
      localStorage.setItem(
        "fluxtab_defaultEngine",
        JSON.stringify(defaultEngine),
      );
    } catch {
      // Ignore quota errors cleanly
    }
  }, [defaultEngine]);

  useEffect(() => {
    applyThemeToDocument(theme);
    try {
      localStorage.setItem("fluxtab_theme", JSON.stringify(theme));
    } catch {
      // Ignore quota errors (e.g. oversized wallpaper)
    }
  }, [theme]);

  const updateWidget = useCallback((id, newProps) => {
    setWidgets((prevWidgets) =>
      prevWidgets.map((widget) =>
        widget.id === id ? { ...widget, ...newProps } : widget,
      ),
    );
  }, []);

  const deleteWidget = useCallback((id) => {
    setWidgets((prevWidgets) => prevWidgets.filter((w) => w.id !== id));
    setSelectedWidget((prev) => (prev === id ? null : prev));
  }, []);

  const duplicateWidget = useCallback((id) => {
    setWidgets((prevWidgets) => {
      const target = prevWidgets.find((w) => w.id === id);
      if (!target) return prevWidgets;
      const newId =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `${target.type}-${Date.now()}`;
      return [
        ...prevWidgets,
        {
          ...target,
          id: newId,
          x: (target.x ?? 40) + 28,
          y: (target.y ?? 40) + 28,
          style: target.style ? { ...target.style } : undefined,
        },
      ];
    });
  }, []);

  const applyStyleToAllWidgets = useCallback((sourceStyle) => {
    setWidgets((prevWidgets) =>
      prevWidgets.map((w) => ({
        ...w,
        style: sourceStyle ? { ...sourceStyle } : undefined,
      })),
    );
  }, []);

  const resetTheme = useCallback(() => {
    setTheme(DEFAULT_THEME);
  }, []);

  return (
    <DashboardContext.Provider
      value={{
        widgets,
        setWidgets,
        uiMode,
        setUiMode,
        updateWidget,
        deleteWidget,
        duplicateWidget,
        applyStyleToAllWidgets,
        searchEngines,
        setSearchEngines,
        defaultEngine,
        setDefaultEngine,
        theme,
        setTheme,
        resetTheme,
        selectedWidget,
        setSelectedWidget,
      }}
    >
      {children}
    </DashboardContext.Provider>
  );
}

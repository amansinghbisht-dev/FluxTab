import { useCallback, useEffect, useState } from "react";
import { DashboardContext } from "./useDashboard";

const DEFAULT_SEARCH_ENGINES = [
  {
    snippet: "yt",
    homeLink: "https://www.youtube.com",
    searchTag: "/results?search_query=",
  },
  {
    snippet: "g",
    homeLink: "https://www.google.com",
    searchTag: "/search?q=",
  },
  {
    snippet: "b",
    homeLink: "https://www.bing.com",
    searchTag: "/search?q=",
  },
  {
    snippet: "wk",
    homeLink: "https://en.wikipedia.org",
    searchTag: "/wiki/Special:Search?search=",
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
  const widgets = Array.isArray(saved) ? saved : [];
  if (widgets.some((w) => w.type === "searchbar")) {
    return widgets;
  }

  const defaultX =
    typeof window !== "undefined" ? Math.round(window.innerWidth * 0.3) : 0;
  const defaultY =
    typeof window !== "undefined"
      ? Math.max(40, Math.round(window.innerHeight * 0.15))
      : 0;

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

  const [uiMode, setUiMode] = useState("default");

  useEffect(() => {
    localStorage.setItem("fluxtab_widgets", JSON.stringify(widgets));
  }, [widgets]);

  useEffect(() => {
    localStorage.setItem(
      "fluxtab_searchEngines",
      JSON.stringify(searchEngines),
    );
  }, [searchEngines]);

  const updateWidget = useCallback((id, newProps) => {
    setWidgets((prevWidgets) =>
      prevWidgets.map((widget) =>
        widget.id === id ? { ...widget, ...newProps } : widget,
      ),
    );
  }, []);

  return (
    <DashboardContext.Provider
      value={{
        widgets,
        setWidgets,
        uiMode,
        setUiMode,
        updateWidget,
        searchEngines,
        setSearchEngines,
        selectedWidget,
        setSelectedWidget,
      }}
    >
      {children}
    </DashboardContext.Provider>
  );
}

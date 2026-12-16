import { useCallback, useEffect, useRef, useState } from "react";
import { DashboardContext } from "./useDashboard";
import {
  DEFAULT_THEME,
  applyThemeToDocument,
} from "../utils/themeEngine";
import { pickSharedGlassStyle } from "../utils/widgetStyles";
import { createDefaultSearchbarWidget } from "../utils/layoutHelpers";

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

const DEFAULT_SETTINGS = {
  gridSnap: 0, // 0 = free, 8, 16, 24
  showGridInEdit: true,
};

const MAX_HISTORY = 30;

function makeId(prefix = "id") {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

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

function normalizeWidgets(raw) {
  const rawWidgets = Array.isArray(raw) ? raw : [];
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
  return [...widgets, createDefaultSearchbarWidget()];
}

function getInitialWorkspaceState() {
  const savedProfiles = readStorage("fluxtab_profiles", null);
  const savedActiveId = readStorage("fluxtab_activeProfileId", "default");

  if (Array.isArray(savedProfiles) && savedProfiles.length > 0) {
    const valid = savedProfiles.map((p) => ({
      id: p.id || makeId("profile"),
      name: p.name || "Workspace",
      widgets: normalizeWidgets(p.widgets),
      theme:
        p.theme && typeof p.theme === "object"
          ? { ...DEFAULT_THEME, ...p.theme }
          : { ...DEFAULT_THEME },
    }));
    const active = valid.find((p) => p.id === savedActiveId) || valid[0];
    return { profiles: valid, activeProfileId: active.id };
  }

  // Migrate legacy single-workspace keys
  const legacyWidgets = normalizeWidgets(readStorage("fluxtab_widgets", []));
  const legacyThemeRaw = readStorage("fluxtab_theme", DEFAULT_THEME);
  const legacyTheme =
    legacyThemeRaw && typeof legacyThemeRaw === "object"
      ? { ...DEFAULT_THEME, ...legacyThemeRaw }
      : { ...DEFAULT_THEME };

  return {
    profiles: [
      {
        id: "default",
        name: "Default",
        widgets: legacyWidgets,
        theme: legacyTheme,
      },
    ],
    activeProfileId: "default",
  };
}

export function DashboardProvider({ children }) {
  const [workspace, setWorkspace] = useState(getInitialWorkspaceState);
  const { profiles, activeProfileId } = workspace;

  const activeProfile =
    profiles.find((p) => p.id === activeProfileId) || profiles[0];
  const widgets = activeProfile.widgets;
  const theme = activeProfile.theme;

  const [selectedWidget, setSelectedWidget] = useState(null);
  const [uiMode, setUiMode] = useState("default");

  const [settings, setSettings] = useState(() => {
    const saved = readStorage("fluxtab_settings", DEFAULT_SETTINGS);
    return saved && typeof saved === "object"
      ? { ...DEFAULT_SETTINGS, ...saved }
      : DEFAULT_SETTINGS;
  });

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

  // Undo / Redo stacks for widget edits in active profile
  const historyRef = useRef({
    past: [],
    future: [],
  });
  const [historyMeta, setHistoryMeta] = useState({
    canUndo: false,
    canRedo: false,
  });

  const syncHistoryFlags = useCallback(() => {
    setHistoryMeta({
      canUndo: historyRef.current.past.length > 0,
      canRedo: historyRef.current.future.length > 0,
    });
  }, []);

  const setWidgets = useCallback(
    (updater, options = {}) => {
      setWorkspace((ws) => {
        const currentProfile =
          ws.profiles.find((p) => p.id === ws.activeProfileId) ||
          ws.profiles[0];
        const prev = currentProfile.widgets;
        const next = typeof updater === "function" ? updater(prev) : updater;
        if (next === prev) return ws;

        if (!options.skipHistory) {
          const past = [...historyRef.current.past, prev];
          if (past.length > MAX_HISTORY) past.shift();
          historyRef.current.past = past;
          historyRef.current.future = [];
          queueMicrotask(syncHistoryFlags);
        }

        return {
          ...ws,
          profiles: ws.profiles.map((p) =>
            p.id === currentProfile.id ? { ...p, widgets: next } : p,
          ),
        };
      });
    },
    [syncHistoryFlags],
  );

  const undo = useCallback(() => {
    const { past, future } = historyRef.current;
    if (past.length === 0) return;
    const previous = past[past.length - 1];
    historyRef.current.past = past.slice(0, -1);

    setWorkspace((ws) => {
      const currentProfile =
        ws.profiles.find((p) => p.id === ws.activeProfileId) || ws.profiles[0];
      historyRef.current.future = [currentProfile.widgets, ...future].slice(
        0,
        MAX_HISTORY,
      );
      return {
        ...ws,
        profiles: ws.profiles.map((p) =>
          p.id === currentProfile.id ? { ...p, widgets: previous } : p,
        ),
      };
    });
    queueMicrotask(syncHistoryFlags);
  }, [syncHistoryFlags]);

  const redo = useCallback(() => {
    const { past, future } = historyRef.current;
    if (future.length === 0) return;
    const next = future[0];
    historyRef.current.future = future.slice(1);

    setWorkspace((ws) => {
      const currentProfile =
        ws.profiles.find((p) => p.id === ws.activeProfileId) || ws.profiles[0];
      historyRef.current.past = [...past, currentProfile.widgets].slice(
        -MAX_HISTORY,
      );
      return {
        ...ws,
        profiles: ws.profiles.map((p) =>
          p.id === currentProfile.id ? { ...p, widgets: next } : p,
        ),
      };
    });
    queueMicrotask(syncHistoryFlags);
  }, [syncHistoryFlags]);

  // Persist profiles, activeProfileId, and backward-compatible keys
  useEffect(() => {
    try {
      localStorage.setItem("fluxtab_profiles", JSON.stringify(profiles));
      localStorage.setItem(
        "fluxtab_activeProfileId",
        JSON.stringify(activeProfileId),
      );
      localStorage.setItem("fluxtab_widgets", JSON.stringify(widgets));
    } catch {
      // Ignore quota errors cleanly
    }
  }, [profiles, activeProfileId, widgets]);

  useEffect(() => {
    try {
      localStorage.setItem("fluxtab_settings", JSON.stringify(settings));
    } catch {
      // Ignore quota errors
    }
  }, [settings]);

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

  // Global keyboard shortcuts for Undo / Redo when not editing text inputs
  useEffect(() => {
    const onKeyDown = (e) => {
      const target = e.target;
      const isEditable =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);
      if (isEditable) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) {
          redo();
        } else {
          undo();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [undo, redo]);

  const setTheme = useCallback((updater) => {
    setWorkspace((ws) => {
      const currentProfile =
        ws.profiles.find((p) => p.id === ws.activeProfileId) || ws.profiles[0];
      const nextTheme =
        typeof updater === "function"
          ? updater(currentProfile.theme)
          : updater;
      if (nextTheme === currentProfile.theme) return ws;
      return {
        ...ws,
        profiles: ws.profiles.map((p) =>
          p.id === currentProfile.id ? { ...p, theme: nextTheme } : p,
        ),
      };
    });
  }, []);

  const resetTheme = useCallback(() => {
    setTheme(DEFAULT_THEME);
  }, [setTheme]);

  const updateWidget = useCallback(
    (id, newProps, options) => {
      setWidgets(
        (prevWidgets) =>
          prevWidgets.map((widget) =>
            widget.id === id ? { ...widget, ...newProps } : widget,
          ),
        options,
      );
    },
    [setWidgets],
  );

  const deleteWidget = useCallback(
    (id) => {
      setWidgets((prevWidgets) => prevWidgets.filter((w) => w.id !== id));
      setSelectedWidget((prev) => (prev === id ? null : prev));
    },
    [setWidgets],
  );

  const duplicateWidget = useCallback(
    (id) => {
      setWidgets((prevWidgets) => {
        const target = prevWidgets.find((w) => w.id === id);
        if (!target) return prevWidgets;
        const newId = makeId(target.type);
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
    },
    [setWidgets],
  );

  const bringToFront = useCallback(
    (id) => {
      setWidgets((prev) => {
        const maxZ = prev.reduce((m, w) => Math.max(m, w.zIndex ?? 1), 1);
        const nextZ = Math.min(30, maxZ + 1);
        return prev.map((w) => (w.id === id ? { ...w, zIndex: nextZ } : w));
      });
    },
    [setWidgets],
  );

  const sendToBack = useCallback(
    (id) => {
      setWidgets((prev) =>
        prev.map((w) =>
          w.id === id
            ? { ...w, zIndex: Math.max(1, (w.zIndex ?? 1) - 1) }
            : w,
        ),
      );
    },
    [setWidgets],
  );

  const applyStyleToAllWidgets = useCallback(
    (sourceStyle, scope = "glass") => {
      setWidgets((prevWidgets) =>
        prevWidgets.map((w) => {
          if (scope === "all") {
            return {
              ...w,
              style: sourceStyle ? { ...sourceStyle } : undefined,
            };
          }
          const shared = pickSharedGlassStyle(sourceStyle);
          if (!shared) {
            return { ...w, style: undefined };
          }
          if (w.type === "anchor3d") {
            return {
              ...w,
              style: shared.accentColor
                ? { ...(w.style || {}), accentColor: shared.accentColor }
                : w.style,
            };
          }
          return {
            ...w,
            style: { ...(w.style || {}), ...shared },
          };
        }),
      );
    },
    [setWidgets],
  );

  // Profile Management
  const switchProfile = useCallback(
    (profileId) => {
      historyRef.current = { past: [], future: [] };
      syncHistoryFlags();
      setSelectedWidget((prev) => (prev === "background" ? "background" : null));
      setWorkspace((ws) => {
        const exists = ws.profiles.some((p) => p.id === profileId);
        if (!exists || ws.activeProfileId === profileId) return ws;
        return { ...ws, activeProfileId: profileId };
      });
    },
    [syncHistoryFlags],
  );

  const createProfile = useCallback(
    (name, cloneCurrent = false) => {
      const id = makeId("profile");
      historyRef.current = { past: [], future: [] };
      syncHistoryFlags();
      setWorkspace((ws) => {
        const current =
          ws.profiles.find((p) => p.id === ws.activeProfileId) ||
          ws.profiles[0];
        const trimmed =
          (name || "").trim() || `Workspace ${ws.profiles.length + 1}`;
        const newProfile = {
          id,
          name: trimmed,
          widgets: cloneCurrent
            ? JSON.parse(JSON.stringify(current.widgets))
            : [createDefaultSearchbarWidget()],
          theme: cloneCurrent ? { ...current.theme } : { ...DEFAULT_THEME },
        };
        return {
          profiles: [...ws.profiles, newProfile],
          activeProfileId: id,
        };
      });
      return id;
    },
    [syncHistoryFlags],
  );

  const renameProfile = useCallback((profileId, newName) => {
    const trimmed = (newName || "").trim();
    if (!trimmed) return;
    setWorkspace((ws) => ({
      ...ws,
      profiles: ws.profiles.map((p) =>
        p.id === profileId ? { ...p, name: trimmed } : p,
      ),
    }));
  }, []);

  const deleteProfile = useCallback(
    (profileId) => {
      historyRef.current = { past: [], future: [] };
      syncHistoryFlags();
      setWorkspace((ws) => {
        if (ws.profiles.length <= 1) return ws;
        const remaining = ws.profiles.filter((p) => p.id !== profileId);
        const nextActiveId =
          ws.activeProfileId === profileId
            ? remaining[0].id
            : ws.activeProfileId;
        return {
          profiles: remaining,
          activeProfileId: nextActiveId,
        };
      });
    },
    [syncHistoryFlags],
  );

  const resetActiveWorkspace = useCallback(() => {
    setWorkspace((ws) => ({
      ...ws,
      profiles: ws.profiles.map((p) =>
        p.id === ws.activeProfileId
          ? {
              ...p,
              widgets: [createDefaultSearchbarWidget()],
              theme: DEFAULT_THEME,
            }
          : p,
      ),
    }));
    historyRef.current = { past: [], future: [] };
    syncHistoryFlags();
    setSelectedWidget("background");
  }, [syncHistoryFlags]);

  const exportWorkspace = useCallback(() => {
    return JSON.stringify(
      {
        version: 2,
        exportedAt: new Date().toISOString(),
        activeProfileId,
        profiles,
        searchEngines,
        defaultEngine,
        settings,
      },
      null,
      2,
    );
  }, [activeProfileId, profiles, searchEngines, defaultEngine, settings]);

  const importWorkspace = useCallback(
    (jsonString) => {
      const parsed = JSON.parse(jsonString);
      if (!parsed || typeof parsed !== "object") {
        throw new Error("Invalid workspace JSON.");
      }

      if (Array.isArray(parsed.profiles) && parsed.profiles.length > 0) {
        const importedProfiles = parsed.profiles.map((p) => ({
          id: p.id || makeId("profile"),
          name: p.name || "Imported",
          widgets: normalizeWidgets(p.widgets),
          theme:
            p.theme && typeof p.theme === "object"
              ? { ...DEFAULT_THEME, ...p.theme }
              : { ...DEFAULT_THEME },
        }));
        const nextActive =
          importedProfiles.find((p) => p.id === parsed.activeProfileId) ||
          importedProfiles[0];
        setWorkspace({
          profiles: importedProfiles,
          activeProfileId: nextActive.id,
        });
      } else if (Array.isArray(parsed.widgets)) {
        const importedTheme =
          parsed.theme && typeof parsed.theme === "object"
            ? { ...DEFAULT_THEME, ...parsed.theme }
            : theme;
        const nextWidgets = normalizeWidgets(parsed.widgets);
        setWorkspace((ws) => ({
          ...ws,
          profiles: ws.profiles.map((p) =>
            p.id === ws.activeProfileId
              ? { ...p, widgets: nextWidgets, theme: importedTheme }
              : p,
          ),
        }));
      } else {
        throw new Error("Workspace file missing widgets or profiles.");
      }

      if (Array.isArray(parsed.searchEngines) && parsed.searchEngines.length) {
        setSearchEngines(parsed.searchEngines);
      }
      if (typeof parsed.defaultEngine === "string" && parsed.defaultEngine) {
        setDefaultEngine(parsed.defaultEngine);
      }
      if (parsed.settings && typeof parsed.settings === "object") {
        setSettings((prev) => ({ ...prev, ...parsed.settings }));
      }
      historyRef.current = { past: [], future: [] };
      syncHistoryFlags();
    },
    [syncHistoryFlags, theme],
  );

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
        bringToFront,
        sendToBack,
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
        settings,
        setSettings,
        profiles,
        activeProfileId,
        switchProfile,
        createProfile,
        renameProfile,
        deleteProfile,
        resetActiveWorkspace,
        exportWorkspace,
        importWorkspace,
        undo,
        redo,
        canUndo: historyMeta.canUndo,
        canRedo: historyMeta.canRedo,
      }}
    >
      {children}
    </DashboardContext.Provider>
  );
}

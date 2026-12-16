import { useCallback, useEffect, useRef, useState } from "react";
import { DashboardContext } from "./useDashboard";
import {
  DEFAULT_THEME,
  applyThemeToDocument,
} from "../utils/themeEngine";
import { pickSharedGlassStyle } from "../utils/widgetStyles";
import {
  computeAnchorFromPosition,
  createDefaultSearchbarWidget,
  findOpenSpot,
  getWidgetBounds,
  inferInitialAnchor,
  normalizeWidgetId,
  resolveAnchoredPosition,
} from "../utils/layoutHelpers";
import {
  getWallpaperBlob,
  listInstalledWidgets,
  removeInstalledWidget,
  saveInstalledWidget,
  saveWallpaperBlob,
} from "../utils/fluxStorage";

import {
  DEFAULT_ACTIVE_PROFILE_ID,
  DEFAULT_ENGINE_SNIPPET,
  DEFAULT_INITIAL_PROFILES,
  DEFAULT_SEARCH_ENGINES,
  DEFAULT_WORKSPACE_VIEWPORT,
} from "../constants/defaultWorkspace";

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

function inferEngineName(engine) {
  if (engine?.name && typeof engine.name === "string" && engine.name.trim()) {
    return engine.name.trim();
  }
  const bySnippet = DEFAULT_SEARCH_ENGINES.find(
    (d) => d.snippet === engine?.snippet,
  );
  if (bySnippet) return bySnippet.name;
  try {
    const host = new URL(engine.homeLink).hostname.replace(/^www\./, "");
    const label = host.split(".")[0];
    return label ? label.charAt(0).toUpperCase() + label.slice(1) : "";
  } catch {
    return (engine?.snippet || "").toUpperCase();
  }
}

function normalizeSearchEngines(raw) {
  const list = Array.isArray(raw) ? raw : DEFAULT_SEARCH_ENGINES;
  return list.map((eng) => ({
    ...eng,
    name: inferEngineName(eng),
  }));
}

function normalizeWidgets(raw, exportedViewport = null) {
  const rawWidgets = Array.isArray(raw) ? raw : [];
  const flattened = rawWidgets.flatMap((w) => {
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

  const vw = typeof window !== "undefined" ? window.innerWidth : 1280;
  const vh = typeof window !== "undefined" ? window.innerHeight : 720;

  let maxRight = vw;
  let maxBottom = vh;
  for (const item of flattened) {
    const b = getWidgetBounds(item, vw);
    maxRight = Math.max(maxRight, b.x + b.w + 32);
    maxBottom = Math.max(maxBottom, b.y + b.h + 32);
  }
  const sourceVw = exportedViewport?.w || maxRight;
  const sourceVh = exportedViewport?.h || maxBottom;

  const normalized = flattened.map((w, idx) => {
    const id = normalizeWidgetId(w?.id, `${w?.type || "widget"}-${idx}`);
    const anchor =
      w?.anchor && typeof w.anchor === "object"
        ? w.anchor
        : inferInitialAnchor({ ...w, id }, sourceVw, sourceVh);
    const resolvedPos = resolveAnchoredPosition({ ...w, id, anchor }, vw, vh);
    return {
      ...w,
      id,
      anchor,
      x: resolvedPos.x,
      y: resolvedPos.y,
    };
  });

  if (normalized.some((w) => w.type === "searchbar")) {
    return normalized;
  }
  return [...normalized, createDefaultSearchbarWidget()];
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

  const rawLegacyWidgets = readStorage("fluxtab_widgets", null);
  const rawLegacyTheme = readStorage("fluxtab_theme", null);

  if (rawLegacyWidgets !== null || rawLegacyTheme !== null) {
    const legacyWidgets = normalizeWidgets(rawLegacyWidgets || []);
    const legacyTheme =
      rawLegacyTheme && typeof rawLegacyTheme === "object"
        ? { ...DEFAULT_THEME, ...rawLegacyTheme }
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

  return {
    profiles: DEFAULT_INITIAL_PROFILES.map((profile) => ({
      ...profile,
      widgets: normalizeWidgets(
        JSON.parse(JSON.stringify(profile.widgets)),
        DEFAULT_WORKSPACE_VIEWPORT,
      ),
      theme: { ...DEFAULT_THEME, ...profile.theme },
    })),
    activeProfileId: DEFAULT_ACTIVE_PROFILE_ID,
  };
}

export function DashboardProvider({ children }) {
  const [workspace, setWorkspace] = useState(getInitialWorkspaceState);
  const { profiles, activeProfileId } = workspace;

  const activeProfile =
    profiles.find((p) => p.id === activeProfileId) || profiles[0];
  const widgets = activeProfile.widgets;
  const theme = activeProfile.theme;

  const [installedWidgets, setInstalledWidgets] = useState([]);
  const [wallpaperCache, setWallpaperCache] = useState({});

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
    return normalizeSearchEngines(saved);
  });

  const [defaultEngine, setDefaultEngine] = useState(() => {
    const saved = readStorage("fluxtab_defaultEngine", DEFAULT_ENGINE_SNIPPET);
    return typeof saved === "string" && saved ? saved : DEFAULT_ENGINE_SNIPPET;
  });

  // Hydrate installed custom widgets & IndexedDB wallpapers on mount, and migrate inline wallpapers
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const list = await listInstalledWidgets();
      if (!cancelled) setInstalledWidgets(list);

      const loadedMap = {};
      const migratedIds = {};

      for (const p of profiles) {
        const wpId = p.theme?.wallpaperId;
        const inlineUrl = p.theme?.wallpaperDataUrl;
        if (inlineUrl && !wpId) {
          const newWpId = makeId("wp");
          await saveWallpaperBlob(newWpId, inlineUrl);
          loadedMap[newWpId] = inlineUrl;
          migratedIds[p.id] = newWpId;
        } else if (wpId) {
          const blob = await getWallpaperBlob(wpId);
          if (blob) {
            loadedMap[wpId] = blob;
          } else if (inlineUrl) {
            await saveWallpaperBlob(wpId, inlineUrl);
            loadedMap[wpId] = inlineUrl;
          }
        }
      }

      if (cancelled) return;
      if (Object.keys(loadedMap).length > 0) {
        setWallpaperCache((prev) => ({ ...prev, ...loadedMap }));
      }
      if (Object.keys(migratedIds).length > 0) {
        setWorkspace((ws) => ({
          ...ws,
          profiles: ws.profiles.map((p) =>
            migratedIds[p.id]
              ? {
                  ...p,
                  theme: {
                    ...p.theme,
                    wallpaperId: migratedIds[p.id],
                    wallpaperDataUrl: "",
                  },
                }
              : p,
          ),
        }));
      }
    })();
    return () => {
      cancelled = true;
    };
    // Only run once on initial hydration
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resolvedWallpaperDataUrl =
    theme.wallpaperDataUrl ||
    (theme.wallpaperId ? wallpaperCache[theme.wallpaperId] || "" : "");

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

  useEffect(() => {
    try {
      // Strip any transient wallpaperDataUrl if wallpaperId is set so localStorage stays compact
      const compactProfiles = profiles.map((p) =>
        p.theme?.wallpaperId && p.theme?.wallpaperDataUrl
          ? { ...p, theme: { ...p.theme, wallpaperDataUrl: "" } }
          : p,
      );
      localStorage.setItem("fluxtab_profiles", JSON.stringify(compactProfiles));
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
      const compactTheme =
        theme.wallpaperId && theme.wallpaperDataUrl
          ? { ...theme, wallpaperDataUrl: "" }
          : theme;
      localStorage.setItem("fluxtab_theme", JSON.stringify(compactTheme));
    } catch {
      // Ignore quota errors
    }
  }, [theme]);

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

  const saveCustomWallpaper = useCallback(
    async (dataUrl, extractedPalette) => {
      const wpId = makeId("wp");
      await saveWallpaperBlob(wpId, dataUrl);
      setWallpaperCache((prev) => ({ ...prev, [wpId]: dataUrl }));
      setTheme((prev) => ({
        ...prev,
        wallpaperId: wpId,
        wallpaperDataUrl: "",
        wallpaperUrl: "",
        extractedPalette,
        accentOverride: "",
      }));
      return wpId;
    },
    [setTheme],
  );

  const resetTheme = useCallback(() => {
    setTheme(DEFAULT_THEME);
  }, [setTheme]);

  const updateWidget = useCallback(
    (id, newProps, options) => {
      const targetId = String(id);
      setWidgets(
        (prevWidgets) =>
          prevWidgets.map((widget) => {
            if (String(widget.id) !== targetId) return widget;
            const merged = { ...widget, ...newProps };
            const touchedBounds =
              "x" in newProps ||
              "y" in newProps ||
              "w" in newProps ||
              "h" in newProps ||
              "iconSize" in newProps;
            if (touchedBounds && !("anchor" in newProps)) {
              const vw =
                typeof window !== "undefined" ? window.innerWidth : 1280;
              const vh =
                typeof window !== "undefined" ? window.innerHeight : 720;
              const bounds = getWidgetBounds(merged, vw);
              merged.anchor = computeAnchorFromPosition(
                bounds.x,
                bounds.y,
                bounds.w,
                bounds.h,
                widget.anchor,
                vw,
                vh,
              );
            }
            return merged;
          }),
        options,
      );
    },
    [setWidgets],
  );

  const deleteWidget = useCallback(
    (id) => {
      const targetId = String(id);
      setWidgets((prevWidgets) =>
        prevWidgets.filter((w) => String(w.id) !== targetId),
      );
      setSelectedWidget((prev) => (String(prev) === targetId ? null : prev));
    },
    [setWidgets],
  );

  const duplicateWidget = useCallback(
    (id) => {
      const targetId = String(id);
      setWidgets((prevWidgets) => {
        const target = prevWidgets.find((w) => String(w.id) === targetId);
        if (!target) return prevWidgets;
        const newId = makeId(target.type);
        const nextX = (target.x ?? 40) + 28;
        const nextY = (target.y ?? 40) + 28;
        const vw = typeof window !== "undefined" ? window.innerWidth : 1280;
        const vh = typeof window !== "undefined" ? window.innerHeight : 720;
        const bounds = getWidgetBounds({ ...target, x: nextX, y: nextY }, vw);
        return [
          ...prevWidgets,
          {
            ...target,
            id: newId,
            x: nextX,
            y: nextY,
            anchor: computeAnchorFromPosition(
              nextX,
              nextY,
              bounds.w,
              bounds.h,
              target.anchor,
              vw,
              vh,
            ),
            style: target.style ? { ...target.style } : undefined,
          },
        ];
      });
    },
    [setWidgets],
  );

  const bringToFront = useCallback(
    (id) => {
      const targetId = String(id);
      setWidgets((prev) => {
        const maxZ = prev.reduce((m, w) => Math.max(m, w.zIndex ?? 1), 1);
        const nextZ = Math.min(30, maxZ + 1);
        return prev.map((w) =>
          String(w.id) === targetId ? { ...w, zIndex: nextZ } : w,
        );
      });
    },
    [setWidgets],
  );

  const sendToBack = useCallback(
    (id) => {
      const targetId = String(id);
      setWidgets((prev) =>
        prev.map((w) =>
          String(w.id) === targetId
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

  // Custom / Developer Widget Actions
  const installCustomWidget = useCallback(async (bundle) => {
    const saved = await saveInstalledWidget(bundle);
    setInstalledWidgets((prev) => {
      const filtered = prev.filter((item) => item.id !== saved.id);
      return [...filtered, saved];
    });
    return saved;
  }, []);

  const uninstallCustomWidget = useCallback(async (bundleId) => {
    await removeInstalledWidget(bundleId);
    setInstalledWidgets((prev) => prev.filter((item) => item.id !== bundleId));
  }, []);

  const spawnCustomWidget = useCallback(
    (config) => {
      const id = makeId("custom");
      const vw = typeof window !== "undefined" ? window.innerWidth : 1280;
      const vh = typeof window !== "undefined" ? window.innerHeight : 720;
      const w = config?.defaultSize?.w || 280;
      const h = config?.defaultSize?.h || 200;
      const spot = findOpenSpot(
        widgets,
        w,
        h,
        Math.round((vw - w) / 2),
        Math.round((vh - h) / 2),
      );
      setWidgets((prev) => [
        ...prev,
        {
          id,
          type: "custom",
          bundleId: config.bundleId || "",
          devUrl: config.devUrl || "",
          title: config.name || "",
          w,
          h,
          x: spot.x,
          y: spot.y,
          anchor: computeAnchorFromPosition(spot.x, spot.y, w, h, null, vw, vh),
          customSettings: {},
          customData: {},
        },
      ]);
      return id;
    },
    [setWidgets, widgets],
  );

  const bundleDevWidget = useCallback(
    async (widgetId, bundle) => {
      await installCustomWidget(bundle);
      updateWidget(widgetId, {
        bundleId: bundle.id,
        devUrl: "",
        title: bundle.name,
      });
    },
    [installCustomWidget, updateWidget],
  );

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

  const applyStarterPreset = useCallback(
    (preset, asNewProfile = true) => {
      if (!preset) return;
      const vw = typeof window !== "undefined" ? window.innerWidth : 1280;
      const vh = typeof window !== "undefined" ? window.innerHeight : 720;
      const nextWidgets = normalizeWidgets(
        JSON.parse(JSON.stringify(preset.widgets || [])),
        { w: vw, h: vh },
      );
      const nextTheme = { ...DEFAULT_THEME, ...(preset.theme || {}) };
      if (nextTheme.wallpaperDataUrl) {
        const wpId = nextTheme.wallpaperId || makeId("wp");
        setWallpaperCache((prev) => ({ ...prev, [wpId]: nextTheme.wallpaperDataUrl }));
        saveWallpaperBlob(wpId, nextTheme.wallpaperDataUrl);
        nextTheme.wallpaperId = wpId;
        nextTheme.wallpaperDataUrl = "";
      }
      historyRef.current = { past: [], future: [] };
      syncHistoryFlags();

      if (asNewProfile) {
        const id = makeId("profile");
        setWorkspace((ws) => ({
          profiles: [
            ...ws.profiles,
            {
              id,
              name: preset.name,
              widgets: nextWidgets,
              theme: nextTheme,
            },
          ],
          activeProfileId: id,
        }));
      } else {
        setWorkspace((ws) => ({
          ...ws,
          profiles: ws.profiles.map((p) =>
            p.id === ws.activeProfileId
              ? { ...p, widgets: nextWidgets, theme: nextTheme }
              : p,
          ),
        }));
      }
      setSelectedWidget("background");
    },
    [syncHistoryFlags],
  );

  const exportWorkspace = useCallback(() => {
    const exportedViewport =
      typeof window !== "undefined"
        ? { w: window.innerWidth, h: window.innerHeight }
        : { w: 1280, h: 720 };
    const portableProfiles = profiles.map((p) => ({
      ...p,
      theme: {
        ...p.theme,
        wallpaperDataUrl:
          p.theme?.wallpaperDataUrl ||
          (p.theme?.wallpaperId ? wallpaperCache[p.theme.wallpaperId] || "" : ""),
      },
    }));
    return JSON.stringify(
      {
        version: 2,
        exportedAt: new Date().toISOString(),
        exportedViewport,
        activeProfileId,
        profiles: portableProfiles,
        searchEngines,
        defaultEngine,
        settings,
      },
      null,
      2,
    );
  }, [activeProfileId, profiles, wallpaperCache, searchEngines, defaultEngine, settings]);

  const importWorkspace = useCallback(
    (jsonString) => {
      const parsed = JSON.parse(jsonString);
      if (!parsed || typeof parsed !== "object") {
        throw new Error("Invalid workspace JSON.");
      }

      const exportedViewport = parsed.exportedViewport || null;
      const newCache = {};

      const offloadThemeWallpaper = (rawTheme) => {
        const merged =
          rawTheme && typeof rawTheme === "object"
            ? { ...DEFAULT_THEME, ...rawTheme }
            : { ...DEFAULT_THEME };
        if (merged.wallpaperDataUrl) {
          const wpId = merged.wallpaperId || makeId("wp");
          newCache[wpId] = merged.wallpaperDataUrl;
          saveWallpaperBlob(wpId, merged.wallpaperDataUrl);
          merged.wallpaperId = wpId;
          merged.wallpaperDataUrl = "";
        }
        return merged;
      };

      if (Array.isArray(parsed.profiles) && parsed.profiles.length > 0) {
        const importedProfiles = parsed.profiles.map((p) => ({
          id: p.id || makeId("profile"),
          name: p.name || "Imported",
          widgets: normalizeWidgets(p.widgets, exportedViewport),
          theme: offloadThemeWallpaper(p.theme),
        }));
        const nextActive =
          importedProfiles.find((p) => p.id === parsed.activeProfileId) ||
          importedProfiles[0];
        setWorkspace({
          profiles: importedProfiles,
          activeProfileId: nextActive.id,
        });
      } else if (Array.isArray(parsed.widgets)) {
        const importedTheme = offloadThemeWallpaper(parsed.theme);
        const nextWidgets = normalizeWidgets(parsed.widgets, exportedViewport);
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

      if (Object.keys(newCache).length > 0) {
        setWallpaperCache((prev) => ({ ...prev, ...newCache }));
      }

      if (Array.isArray(parsed.searchEngines) && parsed.searchEngines.length) {
        setSearchEngines(normalizeSearchEngines(parsed.searchEngines));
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
    [syncHistoryFlags],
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
        resolvedWallpaperDataUrl,
        saveCustomWallpaper,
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
        applyStarterPreset,
        exportWorkspace,
        importWorkspace,
        installedWidgets,
        installCustomWidget,
        uninstallCustomWidget,
        spawnCustomWidget,
        bundleDevWidget,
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

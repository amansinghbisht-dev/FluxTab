import { useRef, useState } from "react";
import Draggable from "react-draggable";
import {
  Copy,
  GripHorizontal,
  ImagePlus,
  Layers,
  Palette,
  Plus,
  RotateCcw,
  Search,
  Sliders,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useDashboard } from "../context/useDashboard";
import {
  WALLPAPER_PRESETS,
  extractPaletteFromImage,
  processWallpaperFile,
  resolveThemeTokens,
} from "../utils/themeEngine";
import { WIDGET_MIN_SIZES, clampWidgetSize } from "../constants/widgetSizes";
import { resolveWidgetStyleConfig } from "../utils/widgetStyles";

const COLOR_QUICK_SWATCHES = [
  "#0f172a",
  "#18181b",
  "#1e1b4b",
  "#042f2e",
  "#3b82f6",
  "#10b981",
  "#f59e0b",
  "#ec4899",
];

function getInitialInspectorPos() {
  try {
    const raw = localStorage.getItem("fluxtab_inspectorPos");
    if (raw) {
      const parsed = JSON.parse(raw);
      if (
        parsed &&
        typeof parsed.x === "number" &&
        typeof parsed.y === "number"
      ) {
        return {
          x: Math.max(8, Math.min(parsed.x, window.innerWidth - 340)),
          y: Math.max(8, Math.min(parsed.y, window.innerHeight - 200)),
        };
      }
    }
  } catch {
    // ignore
  }
  return { x: 16, y: 16 };
}

const EditInspector = () => {
  const {
    uiMode,
    setUiMode,
    widgets,
    updateWidget,
    deleteWidget,
    duplicateWidget,
    applyStyleToAllWidgets,
    selectedWidget,
    setSelectedWidget,
    theme,
    setTheme,
    resetTheme,
    searchEngines,
    setSearchEngines,
    defaultEngine,
    setDefaultEngine,
  } = useDashboard();

  const panelRef = useRef(null);
  const fileInputRef = useRef(null);

  const [pos, setPos] = useState(getInitialInspectorPos);
  const [activeTab, setActiveTab] = useState("widget"); // "widget" | "layout" | "style"
  const [uploadError, setUploadError] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);

  const [newSnippet, setNewSnippet] = useState("");
  const [newName, setNewName] = useState("");
  const [newHomeLink, setNewHomeLink] = useState("");
  const [newSearchTag, setNewSearchTag] = useState("/search?q=");

  if (uiMode !== "edit") return null;

  const activeWidget = widgets.find((w) => w.id === selectedWidget) || null;
  const isBackgroundView = !activeWidget || selectedWidget === "background";
  const resolved = resolveThemeTokens(theme);
  const widgetStyle = resolveWidgetStyleConfig(activeWidget?.style);

  const updateStyle = (patch) => {
    if (!activeWidget) return;
    updateWidget(activeWidget.id, {
      style: { ...(activeWidget.style || {}), ...patch },
    });
  };

  const resetWidgetStyle = () => {
    if (!activeWidget) return;
    updateWidget(activeWidget.id, { style: undefined });
  };

  const handleWallpaperUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError("");
    setIsProcessing(true);

    try {
      const dataUrl = await processWallpaperFile(file);
      const palette = await extractPaletteFromImage(dataUrl);
      setTheme((prev) => ({
        ...prev,
        wallpaperDataUrl: dataUrl,
        extractedPalette: palette,
        accentOverride: "",
      }));
    } catch (err) {
      setUploadError(err.message || "Failed to process wallpaper.");
    } finally {
      setIsProcessing(false);
      e.target.value = "";
    }
  };

  const handleAddEngine = (e) => {
    e.preventDefault();
    const snippet = newSnippet.trim().toLowerCase().replace(/\s+/g, "");
    const homeLink = newHomeLink.trim().replace(/\/+$/, "");
    const searchTag = newSearchTag.trim();
    if (!snippet || !homeLink) return;

    const normalizedHome = /^https?:\/\//i.test(homeLink)
      ? homeLink
      : `https://${homeLink}`;

    setSearchEngines((prev) => {
      const filtered = prev.filter((eng) => eng.snippet !== snippet);
      return [
        ...filtered,
        {
          snippet,
          name: newName.trim() || snippet.toUpperCase(),
          homeLink: normalizedHome,
          searchTag: searchTag || "/search?q=",
        },
      ];
    });
    setNewSnippet("");
    setNewName("");
    setNewHomeLink("");
    setNewSearchTag("/search?q=");
  };

  const handleRemoveEngine = (snippet) => {
    if (searchEngines.length <= 1) return;
    const remaining = searchEngines.filter((e) => e.snippet !== snippet);
    setSearchEngines(remaining);
    if (defaultEngine === snippet && remaining[0]) {
      setDefaultEngine(remaining[0].snippet);
    }
  };

  const minDims = activeWidget
    ? WIDGET_MIN_SIZES[activeWidget.type] || [150, 150]
    : [150, 150];
  const isResizableBox =
    activeWidget &&
    ["notepad", "checklist", "clock", "anchor3d"].includes(activeWidget.type);

  return (
    <Draggable
      nodeRef={panelRef}
      bounds="parent"
      handle=".inspector-drag-handle"
      cancel=".no-drag, button, input, select, textarea"
      position={pos}
      onDrag={(_, data) => setPos({ x: data.x, y: data.y })}
      onStop={(_, data) => {
        const nextPos = { x: data.x, y: data.y };
        setPos(nextPos);
        try {
          localStorage.setItem("fluxtab_inspectorPos", JSON.stringify(nextPos));
        } catch {
          // ignore
        }
      }}
    >
      <aside
        ref={panelRef}
        aria-label="Workspace Inspector"
        className="fixed top-0 left-0 z-50 w-[min(calc(100vw-2rem),356px)] max-h-[calc(100vh-3rem)] flex flex-col ft-inspector-shell rounded-2xl shadow-2xl ft-popover-enter overflow-hidden"
        onPointerDown={(e) => e.stopPropagation()}
      >
        {/* Draggable Header */}
        <div className="inspector-drag-handle flex items-center justify-between gap-2 px-4 py-3 border-b border-[var(--ft-border)] cursor-grab active:cursor-grabbing select-none shrink-0 bg-white/[0.03]">
          <div className="flex items-center gap-2 min-w-0">
            <GripHorizontal className="w-4 h-4 text-[var(--ft-muted)] shrink-0" />
            {isBackgroundView ? (
              <Palette className="w-4 h-4 text-[var(--ft-accent)] shrink-0" />
            ) : (
              <Sparkles className="w-4 h-4 text-[var(--ft-accent)] shrink-0" />
            )}
            <h2 className="text-sm font-semibold tracking-tight truncate">
              {isBackgroundView
                ? "Canvas & Theme"
                : `${activeWidget.type.toUpperCase()} Settings`}
            </h2>
          </div>

          <div className="no-drag flex items-center gap-1.5 shrink-0">
            {!isBackgroundView && (
              <button
                type="button"
                onClick={() => setSelectedWidget("background")}
                className="ft-pressable text-xs px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[var(--ft-muted)] hover:text-[var(--ft-text)] cursor-pointer"
              >
                Canvas
              </button>
            )}
            <button
              type="button"
              aria-label="Exit edit mode"
              onClick={() => {
                setSelectedWidget(null);
                setUiMode("default");
              }}
              className="ft-pressable p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-[var(--ft-muted)] hover:text-[var(--ft-text)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Tab Bar for Widget Editing */}
        {!isBackgroundView && (
          <div className="no-drag grid grid-cols-3 gap-1 p-2 border-b border-[var(--ft-border)] bg-black/20 shrink-0">
            {[
              { id: "widget", label: "Widget", icon: Sliders },
              { id: "layout", label: "Size & Pos", icon: Layers },
              { id: "style", label: "Style & Glass", icon: Palette },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`ft-pressable flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-xl text-xs font-medium cursor-pointer ${
                    isActive
                      ? "bg-[var(--ft-accent-soft)] text-[var(--ft-accent)]"
                      : "text-[var(--ft-muted)] hover:text-[var(--ft-text)] hover:bg-white/5"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Scrollable Inspector Body */}
        <div className="no-drag flex-1 overflow-y-auto ft-scroll p-4 flex flex-col gap-4">
          {isBackgroundView ? (
            <div className="flex flex-col gap-4">
              {/* Wallpaper Presets */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-medium text-[var(--ft-muted)]">
                    Ambient Presets
                  </span>
                  <button
                    type="button"
                    onClick={resetTheme}
                    className="ft-pressable inline-flex items-center gap-1 text-[11px] text-[var(--ft-muted)] hover:text-[var(--ft-text)] cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reset
                  </button>
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {WALLPAPER_PRESETS.map((preset) => {
                    const isActive =
                      !theme.wallpaperDataUrl && theme.presetId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        title={preset.name}
                        aria-label={`Select ${preset.name} preset`}
                        onClick={() =>
                          setTheme((prev) => ({
                            ...prev,
                            presetId: preset.id,
                            wallpaperDataUrl: "",
                            extractedPalette: null,
                            accentOverride: "",
                          }))
                        }
                        className={`ft-pressable h-9 rounded-xl border transition-all relative overflow-hidden cursor-pointer ${
                          isActive
                            ? "border-[var(--ft-accent)] ring-2 ring-[var(--ft-accent-soft)]"
                            : "border-white/15 hover:border-white/35"
                        }`}
                        style={{ background: preset.background }}
                      >
                        <span
                          className="absolute bottom-1 right-1 w-2.5 h-2.5 rounded-full border border-black/40"
                          style={{ backgroundColor: preset.accent }}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Custom Wallpaper Upload & Palette Extraction */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-medium text-[var(--ft-muted)]">
                    Wallpaper & Palette Sync
                  </span>
                  {theme.wallpaperDataUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        setTheme((prev) => ({
                          ...prev,
                          wallpaperDataUrl: "",
                          extractedPalette: null,
                          accentOverride: "",
                        }))
                      }
                      className="ft-pressable text-[11px] text-red-400 hover:text-red-300 cursor-pointer"
                    >
                      Clear image
                    </button>
                  )}
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleWallpaperUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => fileInputRef.current?.click()}
                  className="ft-pressable w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-dashed border-[var(--ft-border)] hover:border-[var(--ft-accent)] bg-white/5 hover:bg-white/10 text-xs font-medium cursor-pointer disabled:opacity-60"
                >
                  <ImagePlus className="w-4 h-4 text-[var(--ft-accent)]" />
                  {isProcessing
                    ? "Extracting palette..."
                    : theme.wallpaperDataUrl
                      ? "Replace wallpaper image"
                      : "Upload wallpaper (auto-themes UI)"}
                </button>
                {uploadError && (
                  <p className="text-xs text-red-400 mt-1.5">{uploadError}</p>
                )}
              </div>

              {/* Global Accent Swatches */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-medium text-[var(--ft-muted)]">
                    Global Accent Color
                  </span>
                  <span className="text-[11px] font-mono text-[var(--ft-muted)]">
                    {resolved.accent}
                  </span>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {resolved.swatches.map((hex) => {
                    const active =
                      resolved.accent.toLowerCase() === hex.toLowerCase();
                    return (
                      <button
                        key={hex}
                        type="button"
                        aria-label={`Use accent ${hex}`}
                        onClick={() =>
                          setTheme((prev) => ({ ...prev, accentOverride: hex }))
                        }
                        className={`ft-pressable w-7 h-7 rounded-full border cursor-pointer ${
                          active
                            ? "border-white scale-110"
                            : "border-white/20 hover:scale-105"
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    );
                  })}
                  <label
                    className="ft-pressable w-7 h-7 rounded-full border border-white/25 overflow-hidden cursor-pointer flex items-center justify-center bg-white/5"
                    title="Custom accent color"
                  >
                    <input
                      type="color"
                      aria-label="Custom accent color"
                      value={resolved.accent}
                      onChange={(e) =>
                        setTheme((prev) => ({
                          ...prev,
                          accentOverride: e.target.value,
                        }))
                      }
                      className="opacity-0 w-full h-full cursor-pointer"
                    />
                  </label>
                </div>
              </div>

              {/* Dim & Blur Controls */}
              <div className="flex flex-col gap-3">
                <label className="flex flex-col gap-1">
                  <div className="flex justify-between text-xs text-[var(--ft-muted)]">
                    <span>Backdrop Dim</span>
                    <span className="font-mono">
                      {Math.round((theme.dim ?? 0.45) * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="0.85"
                    step="0.05"
                    value={theme.dim ?? 0.45}
                    onChange={(e) =>
                      setTheme((prev) => ({
                        ...prev,
                        dim: parseFloat(e.target.value),
                      }))
                    }
                    className="accent-[var(--ft-accent)] cursor-pointer"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <div className="flex justify-between text-xs text-[var(--ft-muted)]">
                    <span>Global Glass Blur</span>
                    <span className="font-mono">{theme.blur ?? 18}px</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="32"
                    step="2"
                    value={theme.blur ?? 18}
                    onChange={(e) =>
                      setTheme((prev) => ({
                        ...prev,
                        blur: parseInt(e.target.value, 10),
                      }))
                    }
                    className="accent-[var(--ft-accent)] cursor-pointer"
                  />
                </label>

                <label className="flex items-center justify-between text-xs cursor-pointer pt-1">
                  <span className="text-[var(--ft-muted)]">Reduce Motion</span>
                  <input
                    type="checkbox"
                    checked={Boolean(theme.reducedMotion)}
                    onChange={(e) =>
                      setTheme((prev) => ({
                        ...prev,
                        reducedMotion: e.target.checked,
                      }))
                    }
                    className="accent-[var(--ft-accent)] w-4 h-4 cursor-pointer"
                  />
                </label>
              </div>
            </div>
          ) : activeTab === "widget" ? (
            <div className="flex flex-col gap-4">
              {activeWidget.type !== "searchbar" &&
                activeWidget.type !== "link" &&
                activeWidget.type !== "anchor3d" && (
                  <label className="flex flex-col gap-1.5">
                    <span className="text-xs font-medium text-[var(--ft-muted)]">
                      Widget Title
                    </span>
                    <input
                      type="text"
                      value={activeWidget.title || ""}
                      placeholder={activeWidget.type}
                      onChange={(e) =>
                        updateWidget(activeWidget.id, { title: e.target.value })
                      }
                      className="w-full px-3 py-1.5 rounded-xl bg-white/5 border border-[var(--ft-border)] focus:border-[var(--ft-accent)] outline-none text-xs"
                    />
                  </label>
                )}

              {activeWidget.type === "link" && (
                <div className="flex flex-col gap-3">
                  <label className="flex flex-col gap-1.5">
                    <span className="text-xs font-medium text-[var(--ft-muted)]">
                      Shortcut Name
                    </span>
                    <input
                      type="text"
                      value={activeWidget.label || ""}
                      placeholder="e.g. GitHub"
                      onChange={(e) =>
                        updateWidget(activeWidget.id, { label: e.target.value })
                      }
                      className="w-full px-3 py-1.5 rounded-xl bg-white/5 border border-[var(--ft-border)] focus:border-[var(--ft-accent)] outline-none text-xs"
                    />
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="text-xs font-medium text-[var(--ft-muted)]">
                      Website URL
                    </span>
                    <input
                      type="text"
                      value={activeWidget.url || ""}
                      placeholder="https://github.com"
                      onChange={(e) =>
                        updateWidget(activeWidget.id, { url: e.target.value })
                      }
                      className="w-full px-3 py-1.5 rounded-xl bg-white/5 border border-[var(--ft-border)] focus:border-[var(--ft-accent)] outline-none text-xs"
                    />
                  </label>

                  <label className="flex items-center justify-between text-xs cursor-pointer">
                    <span className="text-[var(--ft-muted)]">
                      Open in new tab
                    </span>
                    <input
                      type="checkbox"
                      checked={Boolean(activeWidget.openInNewTab)}
                      onChange={(e) =>
                        updateWidget(activeWidget.id, {
                          openInNewTab: e.target.checked,
                        })
                      }
                      className="accent-[var(--ft-accent)] w-4 h-4 cursor-pointer"
                    />
                  </label>
                </div>
              )}

              {activeWidget.type === "searchbar" && (
                <div className="flex flex-col gap-3">
                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-medium text-[var(--ft-muted)]">
                      Default Search Engine
                    </span>
                    <select
                      value={defaultEngine}
                      onChange={(e) => setDefaultEngine(e.target.value)}
                      className="px-2.5 py-1.5 rounded-xl bg-slate-900 border border-[var(--ft-border)] text-xs outline-none cursor-pointer"
                    >
                      {searchEngines.map((eng) => (
                        <option key={eng.snippet} value={eng.snippet}>
                          {eng.name || eng.snippet.toUpperCase()} ({eng.snippet})
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="flex items-center justify-between text-xs cursor-pointer">
                    <span className="text-[var(--ft-muted)]">
                      Show Shortcut Chips
                    </span>
                    <input
                      type="checkbox"
                      checked={activeWidget.showHints !== false}
                      onChange={(e) =>
                        updateWidget(activeWidget.id, {
                          showHints: e.target.checked,
                        })
                      }
                      className="accent-[var(--ft-accent)] w-4 h-4 cursor-pointer"
                    />
                  </label>

                  <div className="border-t border-[var(--ft-border)] pt-3">
                    <div className="flex items-center gap-1.5 mb-2">
                      <Search className="w-3.5 h-3.5 text-[var(--ft-accent)]" />
                      <span className="text-xs font-medium text-[var(--ft-muted)]">
                        Search Shortcuts ({searchEngines.length})
                      </span>
                    </div>

                    <div className="flex flex-col gap-1.5 max-h-36 overflow-y-auto ft-scroll pr-1 mb-3">
                      {searchEngines.map((eng) => (
                        <div
                          key={eng.snippet}
                          className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white/5 text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="px-1.5 py-0.5 rounded bg-[var(--ft-accent-soft)] text-[var(--ft-accent)] font-mono text-[11px] font-semibold">
                              {eng.snippet}
                            </span>
                            <span className="truncate text-[var(--ft-text)]">
                              {eng.name || eng.homeLink}
                            </span>
                          </div>
                          {searchEngines.length > 1 && (
                            <button
                              type="button"
                              aria-label={`Remove ${eng.snippet} shortcut`}
                              onClick={() => handleRemoveEngine(eng.snippet)}
                              className="ft-pressable p-1 text-[var(--ft-muted)] hover:text-red-400 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>

                    <form
                      onSubmit={handleAddEngine}
                      className="flex flex-col gap-2 bg-white/5 p-2.5 rounded-xl border border-[var(--ft-border)]"
                    >
                      <span className="text-[11px] font-medium text-[var(--ft-muted)]">
                        Add Shortcut
                      </span>
                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          type="text"
                          placeholder="Prefix (e.g. ddg)"
                          value={newSnippet}
                          onChange={(e) => setNewSnippet(e.target.value)}
                          className="px-2 py-1 rounded-lg bg-black/25 border border-white/10 text-xs outline-none focus:border-[var(--ft-accent)]"
                        />
                        <input
                          type="text"
                          placeholder="Name (DuckDuckGo)"
                          value={newName}
                          onChange={(e) => setNewName(e.target.value)}
                          className="px-2 py-1 rounded-lg bg-black/25 border border-white/10 text-xs outline-none focus:border-[var(--ft-accent)]"
                        />
                      </div>
                      <input
                        type="text"
                        placeholder="Base URL (https://duckduckgo.com)"
                        value={newHomeLink}
                        onChange={(e) => setNewHomeLink(e.target.value)}
                        className="px-2 py-1 rounded-lg bg-black/25 border border-white/10 text-xs outline-none focus:border-[var(--ft-accent)]"
                      />
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          placeholder="Query path (/?q=)"
                          value={newSearchTag}
                          onChange={(e) => setNewSearchTag(e.target.value)}
                          className="flex-1 px-2 py-1 rounded-lg bg-black/25 border border-white/10 text-xs outline-none focus:border-[var(--ft-accent)]"
                        />
                        <button
                          type="submit"
                          className="ft-pressable inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer"
                          style={{
                            backgroundColor: "var(--ft-accent)",
                            color: "var(--ft-accent-fg)",
                          }}
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Add
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}

              {activeWidget.type === "anchor3d" && (
                <div className="flex flex-col gap-3">
                  <div>
                    <span className="text-xs font-medium text-[var(--ft-muted)] block mb-1.5">
                      3D Geometry
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {[
                        { id: "crystal", label: "Prism" },
                        { id: "torus", label: "Knot" },
                        { id: "gyro", label: "Gyro" },
                      ].map((shape) => {
                        const active =
                          (activeWidget.variant || "crystal") === shape.id;
                        return (
                          <button
                            key={shape.id}
                            type="button"
                            onClick={() =>
                              updateWidget(activeWidget.id, {
                                variant: shape.id,
                              })
                            }
                            className={`ft-pressable py-1.5 px-2 rounded-lg text-xs font-medium border cursor-pointer ${
                              active
                                ? "border-[var(--ft-accent)] bg-[var(--ft-accent-soft)] text-[var(--ft-text)]"
                                : "border-[var(--ft-border)] bg-white/5 text-[var(--ft-muted)]"
                            }`}
                          >
                            {shape.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <label className="flex items-center justify-between text-xs cursor-pointer">
                    <span className="text-[var(--ft-muted)]">Auto-Spin</span>
                    <input
                      type="checkbox"
                      checked={activeWidget.autoSpin !== false}
                      onChange={(e) =>
                        updateWidget(activeWidget.id, {
                          autoSpin: e.target.checked,
                        })
                      }
                      className="accent-[var(--ft-accent)] w-4 h-4 cursor-pointer"
                    />
                  </label>
                </div>
              )}

              {activeWidget.type === "clock" && (
                <div className="flex flex-col gap-2.5">
                  <label className="flex items-center justify-between text-xs cursor-pointer">
                    <span className="text-[var(--ft-muted)]">
                      24-Hour Clock
                    </span>
                    <input
                      type="checkbox"
                      checked={Boolean(activeWidget.use24h)}
                      onChange={(e) =>
                        updateWidget(activeWidget.id, {
                          use24h: e.target.checked,
                        })
                      }
                      className="accent-[var(--ft-accent)] w-4 h-4 cursor-pointer"
                    />
                  </label>
                  <label className="flex items-center justify-between text-xs cursor-pointer">
                    <span className="text-[var(--ft-muted)]">Show Seconds</span>
                    <input
                      type="checkbox"
                      checked={activeWidget.showSeconds !== false}
                      onChange={(e) =>
                        updateWidget(activeWidget.id, {
                          showSeconds: e.target.checked,
                        })
                      }
                      className="accent-[var(--ft-accent)] w-4 h-4 cursor-pointer"
                    />
                  </label>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[var(--ft-border)]">
                <button
                  type="button"
                  onClick={() => duplicateWidget(activeWidget.id)}
                  className="ft-pressable flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-[var(--ft-border)] text-xs font-medium cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Duplicate
                </button>
                <button
                  type="button"
                  onClick={() => deleteWidget(activeWidget.id)}
                  className="ft-pressable flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-red-300 text-xs font-medium cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove
                </button>
              </div>
            </div>
          ) : activeTab === "layout" ? (
            <div className="flex flex-col gap-4">
              {/* Dimensions */}
              {isResizableBox && (
                <div className="grid grid-cols-2 gap-2">
                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] text-[var(--ft-muted)]">
                      Width (px)
                    </span>
                    <input
                      type="number"
                      min={minDims[0]}
                      max={1400}
                      value={Math.round(activeWidget.w ?? minDims[0])}
                      onChange={(e) => {
                        const { w } = clampWidgetSize(
                          activeWidget.type,
                          parseInt(e.target.value, 10) || minDims[0],
                          activeWidget.h,
                        );
                        updateWidget(activeWidget.id, { w });
                      }}
                      className="px-2.5 py-1.5 rounded-xl bg-white/5 border border-[var(--ft-border)] text-xs font-mono outline-none focus:border-[var(--ft-accent)]"
                    />
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] text-[var(--ft-muted)]">
                      Height (px)
                    </span>
                    <input
                      type="number"
                      min={minDims[1]}
                      max={1000}
                      value={Math.round(activeWidget.h ?? minDims[1])}
                      onChange={(e) => {
                        const { h } = clampWidgetSize(
                          activeWidget.type,
                          activeWidget.w,
                          parseInt(e.target.value, 10) || minDims[1],
                        );
                        updateWidget(activeWidget.id, { h });
                      }}
                      className="px-2.5 py-1.5 rounded-xl bg-white/5 border border-[var(--ft-border)] text-xs font-mono outline-none focus:border-[var(--ft-accent)]"
                    />
                  </label>
                </div>
              )}

              {activeWidget.type === "searchbar" && (
                <label className="flex flex-col gap-1">
                  <div className="flex justify-between text-xs text-[var(--ft-muted)]">
                    <span>Searchbar Width</span>
                    <span className="font-mono">
                      {activeWidget.w || 540}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min="280"
                    max="860"
                    step="10"
                    value={activeWidget.w || 540}
                    onChange={(e) =>
                      updateWidget(activeWidget.id, {
                        w: parseInt(e.target.value, 10),
                      })
                    }
                    className="accent-[var(--ft-accent)] cursor-pointer"
                  />
                </label>
              )}

              {activeWidget.type === "link" && (
                <label className="flex flex-col gap-1">
                  <div className="flex justify-between text-xs text-[var(--ft-muted)]">
                    <span>Icon Tile Size</span>
                    <span className="font-mono">
                      {activeWidget.iconSize || 56}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min="44"
                    max="96"
                    step="4"
                    value={activeWidget.iconSize || 56}
                    onChange={(e) =>
                      updateWidget(activeWidget.id, {
                        iconSize: parseInt(e.target.value, 10),
                      })
                    }
                    className="accent-[var(--ft-accent)] cursor-pointer"
                  />
                </label>
              )}

              {/* Position X / Y */}
              <div className="grid grid-cols-2 gap-2">
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] text-[var(--ft-muted)]">
                    X Position
                  </span>
                  <input
                    type="number"
                    min={0}
                    value={Math.round(activeWidget.x ?? 0)}
                    onChange={(e) =>
                      updateWidget(activeWidget.id, {
                        x: Math.max(0, parseInt(e.target.value, 10) || 0),
                      })
                    }
                    className="px-2.5 py-1.5 rounded-xl bg-white/5 border border-[var(--ft-border)] text-xs font-mono outline-none focus:border-[var(--ft-accent)]"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-[11px] text-[var(--ft-muted)]">
                    Y Position
                  </span>
                  <input
                    type="number"
                    min={0}
                    value={Math.round(activeWidget.y ?? 0)}
                    onChange={(e) =>
                      updateWidget(activeWidget.id, {
                        y: Math.max(0, parseInt(e.target.value, 10) || 0),
                      })
                    }
                    className="px-2.5 py-1.5 rounded-xl bg-white/5 border border-[var(--ft-border)] text-xs font-mono outline-none focus:border-[var(--ft-accent)]"
                  />
                </label>
              </div>

              {/* Layer Order */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-[var(--ft-muted)]">
                  Layer (Z: {activeWidget.zIndex ?? 1})
                </span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      updateWidget(activeWidget.id, {
                        zIndex: Math.max(1, (activeWidget.zIndex ?? 1) - 1),
                      })
                    }
                    className="ft-pressable px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-[var(--ft-border)] text-xs cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateWidget(activeWidget.id, {
                        zIndex: Math.min(30, (activeWidget.zIndex ?? 1) + 1),
                      })
                    }
                    className="ft-pressable px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-[var(--ft-border)] text-xs cursor-pointer"
                  >
                    Front
                  </button>
                </div>
              </div>

              {activeWidget.type !== "anchor3d" && (
                <>
                  {/* Corner Radius */}
                  <label className="flex flex-col gap-1">
                    <div className="flex justify-between text-xs text-[var(--ft-muted)]">
                      <span>Corner Radius</span>
                      <span className="font-mono">{widgetStyle.radius}px</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="32"
                      step="2"
                      value={widgetStyle.radius}
                      onChange={(e) =>
                        updateStyle({ radius: parseInt(e.target.value, 10) })
                      }
                      className="accent-[var(--ft-accent)] cursor-pointer"
                    />
                  </label>

                  {/* Shadow */}
                  <div>
                    <span className="text-xs text-[var(--ft-muted)] block mb-1.5">
                      Elevation Shadow
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {[
                        { id: "none", label: "None" },
                        { id: "soft", label: "Soft" },
                        { id: "deep", label: "Deep" },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => updateStyle({ shadow: opt.id })}
                          className={`ft-pressable py-1.5 px-2 rounded-lg text-xs font-medium border cursor-pointer ${
                            widgetStyle.shadow === opt.id
                              ? "border-[var(--ft-accent)] bg-[var(--ft-accent-soft)] text-[var(--ft-text)]"
                              : "border-[var(--ft-border)] bg-white/5 text-[var(--ft-muted)]"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {["notepad", "checklist", "clock"].includes(
                activeWidget.type,
              ) && (
                <label className="flex items-center justify-between text-xs cursor-pointer pt-1">
                  <span className="text-[var(--ft-muted)]">
                    Show Header Bar
                  </span>
                  <input
                    type="checkbox"
                    checked={widgetStyle.showHeader !== false}
                    onChange={(e) =>
                      updateStyle({ showHeader: e.target.checked })
                    }
                    className="accent-[var(--ft-accent)] w-4 h-4 cursor-pointer"
                  />
                </label>
              )}
            </div>
          ) : (
            /* Style & Glass Tab */
            <div className="flex flex-col gap-4">
              {activeWidget.type !== "anchor3d" && (
                <>
                  {/* Typography Sizes */}
                  <label className="flex flex-col gap-1">
                    <div className="flex justify-between text-xs text-[var(--ft-muted)]">
                      <span>Content Text Size</span>
                      <span className="font-mono">
                        {widgetStyle.textSize
                          ? `${widgetStyle.textSize}px`
                          : "Auto"}
                      </span>
                    </div>
                    <input
                      type="range"
                      min="11"
                      max="40"
                      step="1"
                      value={widgetStyle.textSize ?? 15}
                      onChange={(e) =>
                        updateStyle({ textSize: parseInt(e.target.value, 10) })
                      }
                      className="accent-[var(--ft-accent)] cursor-pointer"
                    />
                  </label>

                  {["notepad", "checklist", "clock"].includes(
                    activeWidget.type,
                  ) && (
                    <label className="flex flex-col gap-1">
                      <div className="flex justify-between text-xs text-[var(--ft-muted)]">
                        <span>Header Text Size</span>
                        <span className="font-mono">
                          {widgetStyle.headerSize ?? 11}px
                        </span>
                      </div>
                      <input
                        type="range"
                        min="9"
                        max="20"
                        step="1"
                        value={widgetStyle.headerSize ?? 11}
                        onChange={(e) =>
                          updateStyle({
                            headerSize: parseInt(e.target.value, 10),
                          })
                        }
                        className="accent-[var(--ft-accent)] cursor-pointer"
                      />
                    </label>
                  )}

                  {/* Glass Opacity & Blur */}
                  <label className="flex flex-col gap-1">
                    <div className="flex justify-between text-xs text-[var(--ft-muted)]">
                      <span>Glass Surface Opacity</span>
                      <span className="font-mono">
                        {Math.round((widgetStyle.bgOpacity ?? 0.58) * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="0.96"
                      step="0.04"
                      value={widgetStyle.bgOpacity ?? 0.58}
                      onChange={(e) =>
                        updateStyle({ bgOpacity: parseFloat(e.target.value) })
                      }
                      className="accent-[var(--ft-accent)] cursor-pointer"
                    />
                  </label>

                  <label className="flex flex-col gap-1">
                    <div className="flex justify-between text-xs text-[var(--ft-muted)]">
                      <span>Glass Blur</span>
                      <span className="font-mono">
                        {widgetStyle.blur !== null &&
                        widgetStyle.blur !== undefined
                          ? `${widgetStyle.blur}px`
                          : "Global"}
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="36"
                      step="2"
                      value={widgetStyle.blur ?? theme.blur ?? 18}
                      onChange={(e) =>
                        updateStyle({ blur: parseInt(e.target.value, 10) })
                      }
                      className="accent-[var(--ft-accent)] cursor-pointer"
                    />
                  </label>

                  {/* Border Width */}
                  <label className="flex flex-col gap-1">
                    <div className="flex justify-between text-xs text-[var(--ft-muted)]">
                      <span>Border Width</span>
                      <span className="font-mono">
                        {widgetStyle.borderWidth ?? 1}px
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="4"
                      step="1"
                      value={widgetStyle.borderWidth ?? 1}
                      onChange={(e) =>
                        updateStyle({
                          borderWidth: parseInt(e.target.value, 10),
                        })
                      }
                      className="accent-[var(--ft-accent)] cursor-pointer"
                    />
                  </label>

                  {/* Surface Color */}
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-xs text-[var(--ft-muted)]">
                      <span>Surface Color</span>
                      {widgetStyle.surfaceColor && (
                        <button
                          type="button"
                          onClick={() => updateStyle({ surfaceColor: "" })}
                          className="text-[11px] hover:text-[var(--ft-text)] cursor-pointer"
                        >
                          Auto
                        </button>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {COLOR_QUICK_SWATCHES.slice(0, 6).map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          aria-label={`Surface color ${hex}`}
                          onClick={() => updateStyle({ surfaceColor: hex })}
                          className={`ft-pressable w-6 h-6 rounded-full border cursor-pointer ${
                            widgetStyle.surfaceColor === hex
                              ? "border-white scale-110"
                              : "border-white/20"
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                      <input
                        type="color"
                        aria-label="Custom surface color"
                        value={widgetStyle.surfaceColor || "#0f172a"}
                        onChange={(e) =>
                          updateStyle({ surfaceColor: e.target.value })
                        }
                        className="w-6 h-6 rounded-full bg-transparent border border-white/25 cursor-pointer"
                      />
                    </div>
                  </div>

                  {/* Text & Border Colors */}
                  <div className="grid grid-cols-2 gap-2">
                    <div className="flex items-center justify-between p-2 rounded-xl bg-white/5 border border-[var(--ft-border)]">
                      <span className="text-xs text-[var(--ft-muted)]">
                        Text
                      </span>
                      <div className="flex items-center gap-1.5">
                        {widgetStyle.textColor && (
                          <button
                            type="button"
                            onClick={() => updateStyle({ textColor: "" })}
                            className="text-[10px] text-[var(--ft-muted)] hover:text-white cursor-pointer"
                          >
                            Reset
                          </button>
                        )}
                        <input
                          type="color"
                          aria-label="Widget text color"
                          value={widgetStyle.textColor || "#f1f5f9"}
                          onChange={(e) =>
                            updateStyle({ textColor: e.target.value })
                          }
                          className="w-6 h-6 rounded bg-transparent cursor-pointer"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between p-2 rounded-xl bg-white/5 border border-[var(--ft-border)]">
                      <span className="text-xs text-[var(--ft-muted)]">
                        Border
                      </span>
                      <div className="flex items-center gap-1.5">
                        {widgetStyle.borderColor && (
                          <button
                            type="button"
                            onClick={() => updateStyle({ borderColor: "" })}
                            className="text-[10px] text-[var(--ft-muted)] hover:text-white cursor-pointer"
                          >
                            Reset
                          </button>
                        )}
                        <input
                          type="color"
                          aria-label="Widget border color"
                          value={widgetStyle.borderColor || "#94a3b8"}
                          onChange={(e) =>
                            updateStyle({ borderColor: e.target.value })
                          }
                          className="w-6 h-6 rounded bg-transparent cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>
                </>
              )}

              {/* Accent Color (Available for ALL widgets including 3D Anchor!) */}
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-white/5 border border-[var(--ft-border)]">
                <span className="text-xs text-[var(--ft-muted)]">
                  {activeWidget.type === "anchor3d"
                    ? "3D Model Color"
                    : "Widget Accent"}
                </span>
                <div className="flex items-center gap-2">
                  {widgetStyle.accentColor && (
                    <button
                      type="button"
                      onClick={() => updateStyle({ accentColor: "" })}
                      className="text-[11px] text-[var(--ft-muted)] hover:text-white cursor-pointer"
                    >
                      Auto
                    </button>
                  )}
                  <input
                    type="color"
                    aria-label="Widget accent color"
                    value={widgetStyle.accentColor || resolved.accent}
                    onChange={(e) =>
                      updateStyle({ accentColor: e.target.value })
                    }
                    className="w-7 h-6 rounded bg-transparent cursor-pointer"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => applyStyleToAllWidgets(activeWidget.style)}
                  className="ft-pressable py-2 px-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-[var(--ft-border)] text-[11px] font-medium cursor-pointer"
                >
                  Apply to All
                </button>
                <button
                  type="button"
                  onClick={resetWidgetStyle}
                  className="ft-pressable py-2 px-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-[var(--ft-border)] text-[11px] font-medium cursor-pointer"
                >
                  Reset Style
                </button>
              </div>
            </div>
          )}
        </div>
      </aside>
    </Draggable>
  );
};

export default EditInspector;

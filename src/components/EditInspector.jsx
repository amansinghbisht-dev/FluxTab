import { useRef, useState } from "react";
import {
  ImagePlus,
  Palette,
  Plus,
  RotateCcw,
  Search,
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

const EditInspector = () => {
  const {
    uiMode,
    setUiMode,
    widgets,
    updateWidget,
    deleteWidget,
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

  const fileInputRef = useRef(null);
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

  return (
    <aside
      aria-label="Workspace Inspector"
      className="no-drag fixed top-4 left-4 z-50 w-[min(calc(100vw-2rem),340px)] max-h-[calc(100vh-6rem)] overflow-y-auto ft-scroll ft-inspector-shell rounded-2xl shadow-2xl p-4 flex flex-col gap-4 ft-popover-enter"
      onMouseDown={(e) => e.stopPropagation()}
    >
      {/* Inspector Header */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--ft-border)]">
        <div className="flex items-center gap-2">
          {isBackgroundView ? (
            <Palette className="w-4 h-4 text-[var(--ft-accent)]" />
          ) : (
            <Sparkles className="w-4 h-4 text-[var(--ft-accent)]" />
          )}
          <h2 className="text-sm font-semibold tracking-tight">
            {isBackgroundView
              ? "Canvas & Theme"
              : `${activeWidget.type.toUpperCase()} Inspector`}
          </h2>
        </div>

        <div className="flex items-center gap-1.5">
          {!isBackgroundView && (
            <button
              type="button"
              onClick={() => setSelectedWidget("background")}
              className="ft-pressable text-xs px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[var(--ft-muted)] hover:text-[var(--ft-text)]"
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
            className="ft-pressable p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-[var(--ft-muted)] hover:text-[var(--ft-text)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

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
                className="ft-pressable inline-flex items-center gap-1 text-[11px] text-[var(--ft-muted)] hover:text-[var(--ft-text)]"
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
                    className={`ft-pressable h-9 rounded-xl border transition-all relative overflow-hidden ${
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
                  className="ft-pressable text-[11px] text-red-400 hover:text-red-300"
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

          {/* Accent Swatches */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-[var(--ft-muted)]">
                Accent Color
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
                    className={`ft-pressable w-7 h-7 rounded-full border ${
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
                <span>Glass Blur</span>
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
      ) : (
        <div className="flex flex-col gap-4">
          {/* Common Widget Title */}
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

          {/* Individual Link Widget Inspector */}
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
                <span className="text-[var(--ft-muted)]">Open in new tab</span>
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

          {/* Searchbar Inspector & Engine Manager */}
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
                          className="ft-pressable p-1 text-[var(--ft-muted)] hover:text-red-400"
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

          {/* 3D Anchor Inspector */}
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
                          updateWidget(activeWidget.id, { variant: shape.id })
                        }
                        className={`ft-pressable py-1.5 px-2 rounded-lg text-xs font-medium border ${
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

          {/* Clock Inspector */}
          {activeWidget.type === "clock" && (
            <div className="flex flex-col gap-2.5">
              <label className="flex items-center justify-between text-xs cursor-pointer">
                <span className="text-[var(--ft-muted)]">24-Hour Clock</span>
                <input
                  type="checkbox"
                  checked={Boolean(activeWidget.use24h)}
                  onChange={(e) =>
                    updateWidget(activeWidget.id, { use24h: e.target.checked })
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

          {/* Delete Selected Widget */}
          <button
            type="button"
            onClick={() => deleteWidget(activeWidget.id)}
            className="ft-pressable mt-1 w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-red-300 text-xs font-medium cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Remove Widget
          </button>
        </div>
      )}
    </aside>
  );
};

export default EditInspector;

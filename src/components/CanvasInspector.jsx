import { useRef, useState } from "react";
import {
  Check,
  Code2,
  CopyPlus,
  Download,
  ImagePlus,
  LayoutGrid,
  Palette,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
} from "lucide-react";
import { useDashboard } from "../context/useDashboard";
import {
  FONT_PRESETS,
  WALLPAPER_PRESETS,
  extractPaletteFromImage,
  processWallpaperFile,
  resolveThemeTokens,
} from "../utils/themeEngine";
import { STARTER_PRESETS } from "../constants/starterPresets";

const TIME_GRID_OPTIONS = [
  { value: 0, label: "Free" },
  { value: 8, label: "8px" },
  { value: 16, label: "16px" },
  { value: 24, label: "24px" },
];

const CanvasInspector = ({ onOpenDevWidgets }) => {
  const {
    theme,
    setTheme,
    resolvedWallpaperDataUrl,
    saveCustomWallpaper,
    resetTheme,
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
  } = useDashboard();

  const fileInputRef = useRef(null);
  const importInputRef = useRef(null);

  const [canvasTab, setCanvasTab] = useState("theme"); // "theme" | "wallpaper" | "workspace"
  const [uploadError, setUploadError] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [wallpaperUrlInput, setWallpaperUrlInput] = useState(
    theme.wallpaperUrl || "",
  );
  const [newProfileName, setNewProfileName] = useState("");
  const [isRenaming, setIsRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState("");
  const [importStatus, setImportStatus] = useState("");

  const resolved = resolveThemeTokens(theme);
  const activeProfile =
    profiles.find((p) => p.id === activeProfileId) || profiles[0];

  const handleWallpaperUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError("");
    setIsProcessing(true);

    try {
      const dataUrl = await processWallpaperFile(file);
      const palette = await extractPaletteFromImage(dataUrl);
      await saveCustomWallpaper(dataUrl, palette);
      setWallpaperUrlInput("");
    } catch (err) {
      setUploadError(err.message || "Failed to process wallpaper.");
    } finally {
      setIsProcessing(false);
      e.target.value = "";
    }
  };

  const handleApplyWallpaperUrl = async (e) => {
    e.preventDefault();
    const url = wallpaperUrlInput.trim();
    if (!url) return;
    setUploadError("");
    setTheme((prev) => ({
      ...prev,
      wallpaperId: "",
      wallpaperUrl: url,
      wallpaperDataUrl: "",
      extractedPalette: null,
    }));
    try {
      const palette = await extractPaletteFromImage(url);
      setTheme((prev) => ({
        ...prev,
        extractedPalette: palette,
      }));
    } catch {
      // CORS may prevent pixel sampling on some remote URLs; image still displays cleanly
    }
  };

  const handleExport = () => {
    const json = exportWorkspace();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `fluxtab-workspace-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportStatus("");
    try {
      const text = await file.text();
      importWorkspace(text);
      setImportStatus("Workspace imported successfully.");
    } catch (err) {
      setImportStatus(err.message || "Could not import workspace file.");
    } finally {
      e.target.value = "";
    }
  };

  const hasCustomWallpaper = Boolean(
    resolvedWallpaperDataUrl || theme.wallpaperId || theme.wallpaperUrl,
  );

  return (
    <div className="flex flex-col gap-4">
      {/* Canvas Sub-Tab Bar */}
      <div
        style={{ backgroundColor: "var(--ft-subsurface)" }}
        className="grid grid-cols-3 gap-1 p-1 rounded-xl border border-[var(--ft-border)]"
      >
        {[
          { id: "theme", label: "Theme", icon: Palette },
          { id: "wallpaper", label: "Wallpaper", icon: ImagePlus },
          { id: "workspace", label: "Workspace", icon: LayoutGrid },
        ].map((t) => {
          const Icon = t.icon;
          const active = canvasTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setCanvasTab(t.id)}
              className={`ft-pressable flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg text-[11px] font-medium cursor-pointer ${
                active
                  ? "bg-[var(--ft-accent-soft)] text-[var(--ft-accent)]"
                  : "text-[var(--ft-muted)] hover:text-[var(--ft-text)] hover:bg-white/5"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {canvasTab === "theme" && (
        <div className="flex flex-col gap-4">
          {/* Polarity Mode */}
          <div>
            <span className="text-xs font-medium text-[var(--ft-muted)] block mb-1.5">
              Theme Polarity
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {[
                { id: "auto", label: "Auto" },
                { id: "dark", label: "Dark" },
                { id: "light", label: "Light" },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setTheme((prev) => ({ ...prev, mode: m.id }))}
                  className={`ft-pressable py-1.5 px-2 rounded-lg text-xs font-medium border cursor-pointer ${
                    (theme.mode || "auto") === m.id
                      ? "border-[var(--ft-accent)] bg-[var(--ft-accent-soft)] text-[var(--ft-text)]"
                      : "border-[var(--ft-border)] bg-white/5 text-[var(--ft-muted)]"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* Ambient Presets */}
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
            <div className="grid grid-cols-7 gap-1.5">
              {WALLPAPER_PRESETS.map((preset) => {
                const isActive =
                  !hasCustomWallpaper && theme.presetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    title={`${preset.name} (${preset.polarity})`}
                    aria-label={`Select ${preset.name} preset`}
                    onClick={() =>
                      setTheme((prev) => ({
                        ...prev,
                        presetId: preset.id,
                        mode: "auto",
                        wallpaperId: "",
                        wallpaperDataUrl: "",
                        wallpaperUrl: "",
                        extractedPalette: null,
                        accentOverride: "",
                      }))
                    }
                    className={`ft-pressable h-8 rounded-lg border transition-all relative overflow-hidden cursor-pointer ${
                      isActive
                        ? "border-[var(--ft-accent)] ring-2 ring-[var(--ft-accent-soft)]"
                        : "border-white/20 hover:border-white/40"
                    }`}
                    style={{ background: preset.background }}
                  >
                    <span
                      className="absolute bottom-1 right-1 w-2 h-2 rounded-full border border-black/35"
                      style={{ backgroundColor: preset.accent }}
                    />
                  </button>
                );
              })}
            </div>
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

          {/* Global Font Family */}
          <div>
            <span className="text-xs font-medium text-[var(--ft-muted)] block mb-1.5">
              Typography
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {FONT_PRESETS.map((font) => (
                <button
                  key={font.id}
                  type="button"
                  onClick={() =>
                    setTheme((prev) => ({ ...prev, fontFamily: font.id }))
                  }
                  style={{ fontFamily: font.css }}
                  className={`ft-pressable py-1.5 px-2.5 rounded-lg text-xs border text-left truncate cursor-pointer ${
                    (theme.fontFamily || "sans") === font.id
                      ? "border-[var(--ft-accent)] bg-[var(--ft-accent-soft)] text-[var(--ft-text)]"
                      : "border-[var(--ft-border)] bg-white/5 text-[var(--ft-muted)]"
                  }`}
                >
                  {font.label}
                </button>
              ))}
            </div>
          </div>

          {/* Global Blur & Reduced Motion */}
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

          <label className="flex items-center justify-between text-xs cursor-pointer">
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
      )}

      {canvasTab === "wallpaper" && (
        <div className="flex flex-col gap-4">
          {/* Upload Wallpaper */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-[var(--ft-muted)]">
                Custom Wallpaper & Palette Sync
              </span>
              {hasCustomWallpaper && (
                <button
                  type="button"
                  onClick={() => {
                    setTheme((prev) => ({
                      ...prev,
                      wallpaperId: "",
                      wallpaperDataUrl: "",
                      wallpaperUrl: "",
                      extractedPalette: null,
                      accentOverride: "",
                    }));
                    setWallpaperUrlInput("");
                  }}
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
                : resolvedWallpaperDataUrl || theme.wallpaperId
                  ? "Replace uploaded image"
                  : "Upload image (auto-themes UI)"}
            </button>
            {uploadError && (
              <p className="text-xs text-red-400 mt-1.5">{uploadError}</p>
            )}
          </div>

          {/* Image URL Input */}
          <form onSubmit={handleApplyWallpaperUrl} className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-[var(--ft-muted)]">
              Or Wallpaper Image URL
            </span>
            <div className="flex gap-1.5">
              <input
                type="url"
                placeholder="https://images.unsplash.com/..."
                value={wallpaperUrlInput}
                onChange={(e) => setWallpaperUrlInput(e.target.value)}
                className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl bg-white/5 border border-[var(--ft-border)] focus:border-[var(--ft-accent)] outline-none text-xs"
              />
              <button
                type="submit"
                className="ft-pressable px-3 py-1.5 rounded-xl text-xs font-medium cursor-pointer shrink-0"
                style={{
                  backgroundColor: "var(--ft-accent)",
                  color: "var(--ft-accent-fg)",
                }}
              >
                Use
              </button>
            </div>
          </form>

          {/* Wallpaper Fit */}
          {hasCustomWallpaper && (
            <>
              <div>
                <span className="text-xs text-[var(--ft-muted)] block mb-1.5">
                  Image Fit
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: "cover", label: "Cover" },
                    { id: "contain", label: "Contain" },
                    { id: "center", label: "Center" },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        setTheme((prev) => ({ ...prev, wallpaperFit: opt.id }))
                      }
                      className={`ft-pressable py-1.5 px-2 rounded-lg text-xs font-medium border cursor-pointer ${
                        (theme.wallpaperFit || "cover") === opt.id
                          ? "border-[var(--ft-accent)] bg-[var(--ft-accent-soft)] text-[var(--ft-text)]"
                          : "border-[var(--ft-border)] bg-white/5 text-[var(--ft-muted)]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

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
                  <span>Wallpaper Blur</span>
                  <span className="font-mono">{theme.wallpaperBlur ?? 0}px</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="24"
                  step="2"
                  value={theme.wallpaperBlur ?? 0}
                  onChange={(e) =>
                    setTheme((prev) => ({
                      ...prev,
                      wallpaperBlur: parseInt(e.target.value, 10),
                    }))
                  }
                  className="accent-[var(--ft-accent)] cursor-pointer"
                />
              </label>

              <label className="flex flex-col gap-1">
                <div className="flex justify-between text-xs text-[var(--ft-muted)]">
                  <span>Wallpaper Zoom</span>
                  <span className="font-mono">
                    {(theme.wallpaperZoom ?? 1).toFixed(2)}x
                  </span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="2"
                  step="0.05"
                  value={theme.wallpaperZoom ?? 1}
                  onChange={(e) =>
                    setTheme((prev) => ({
                      ...prev,
                      wallpaperZoom: parseFloat(e.target.value),
                    }))
                  }
                  className="accent-[var(--ft-accent)] cursor-pointer"
                />
              </label>

              <div className="grid grid-cols-2 gap-2">
                <label className="flex flex-col gap-1">
                  <div className="flex justify-between text-[11px] text-[var(--ft-muted)]">
                    <span>Pos X</span>
                    <span className="font-mono">{theme.wallpaperPosX ?? 50}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="5"
                    value={theme.wallpaperPosX ?? 50}
                    onChange={(e) =>
                      setTheme((prev) => ({
                        ...prev,
                        wallpaperPosX: parseInt(e.target.value, 10),
                      }))
                    }
                    className="accent-[var(--ft-accent)] cursor-pointer"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <div className="flex justify-between text-[11px] text-[var(--ft-muted)]">
                    <span>Pos Y</span>
                    <span className="font-mono">{theme.wallpaperPosY ?? 50}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="5"
                    value={theme.wallpaperPosY ?? 50}
                    onChange={(e) =>
                      setTheme((prev) => ({
                        ...prev,
                        wallpaperPosY: parseInt(e.target.value, 10),
                      }))
                    }
                    className="accent-[var(--ft-accent)] cursor-pointer"
                  />
                </label>
              </div>
            </>
          )}

          {/* Canvas Pattern Overlay */}
          <div>
            <span className="text-xs font-medium text-[var(--ft-muted)] block mb-1.5">
              Canvas Overlay Pattern
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {[
                { id: "none", label: "None" },
                { id: "dots", label: "Dot Matrix" },
                { id: "grid", label: "Graph Grid" },
              ].map((pat) => (
                <button
                  key={pat.id}
                  type="button"
                  onClick={() =>
                    setTheme((prev) => ({ ...prev, canvasPattern: pat.id }))
                  }
                  className={`ft-pressable py-1.5 px-2 rounded-lg text-xs font-medium border cursor-pointer ${
                    (theme.canvasPattern || "none") === pat.id
                      ? "border-[var(--ft-accent)] bg-[var(--ft-accent-soft)] text-[var(--ft-text)]"
                      : "border-[var(--ft-border)] bg-white/5 text-[var(--ft-muted)]"
                  }`}
                >
                  {pat.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {canvasTab === "workspace" && (
        <div className="flex flex-col gap-4">
          {/* Profiles */}
          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium text-[var(--ft-muted)]">
              Workspace Profiles ({profiles.length})
            </span>

            <div className="flex items-center gap-1.5">
              {isRenaming ? (
                <div className="flex-1 flex gap-1">
                  <input
                    type="text"
                    autoFocus
                    value={renameValue}
                    onChange={(e) => setRenameValue(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        renameProfile(activeProfileId, renameValue);
                        setIsRenaming(false);
                      } else if (e.key === "Escape") {
                        setIsRenaming(false);
                      }
                    }}
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl bg-white/5 border border-[var(--ft-accent)] text-xs outline-none"
                  />
                  <button
                    type="button"
                    aria-label="Save profile name"
                    onClick={() => {
                      renameProfile(activeProfileId, renameValue);
                      setIsRenaming(false);
                    }}
                    className="ft-pressable p-1.5 rounded-xl bg-[var(--ft-accent)] text-[var(--ft-accent-fg)] cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <>
                  <select
                    aria-label="Active workspace profile"
                    value={activeProfileId}
                    onChange={(e) => switchProfile(e.target.value)}
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl bg-white/5 border border-[var(--ft-border)] text-xs outline-none cursor-pointer"
                  >
                    {profiles.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.widgets.length})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    title="Rename profile"
                    aria-label="Rename profile"
                    onClick={() => {
                      setRenameValue(activeProfile?.name || "");
                      setIsRenaming(true);
                    }}
                    className="ft-pressable p-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-[var(--ft-border)] cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  {profiles.length > 1 && (
                    <button
                      type="button"
                      title="Delete profile"
                      aria-label="Delete profile"
                      onClick={() => deleteProfile(activeProfileId)}
                      className="ft-pressable p-1.5 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-red-300 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </>
              )}
            </div>

            <div className="flex gap-1.5">
              <input
                type="text"
                placeholder="New profile name..."
                value={newProfileName}
                onChange={(e) => setNewProfileName(e.target.value)}
                className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl bg-white/5 border border-[var(--ft-border)] text-xs outline-none focus:border-[var(--ft-accent)]"
              />
              <button
                type="button"
                title="Create blank profile"
                onClick={() => {
                  createProfile(newProfileName, false);
                  setNewProfileName("");
                }}
                className="ft-pressable inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-[var(--ft-border)] text-xs cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                New
              </button>
              <button
                type="button"
                title="Clone current layout into a new profile"
                onClick={() => {
                  createProfile(
                    newProfileName || `${activeProfile?.name} Copy`,
                    true,
                  );
                  setNewProfileName("");
                }}
                className="ft-pressable inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-[var(--ft-border)] text-xs cursor-pointer"
              >
                <CopyPlus className="w-3.5 h-3.5" />
                Clone
              </button>
            </div>
          </div>

          {/* Grid Snapping */}
          <div className="border-t border-[var(--ft-border)] pt-3 flex flex-col gap-2.5">
            <span className="text-xs font-medium text-[var(--ft-muted)]">
              Snap to Grid
            </span>
            <div className="grid grid-cols-4 gap-1.5">
              {TIME_GRID_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() =>
                    setSettings((prev) => ({ ...prev, gridSnap: opt.value }))
                  }
                  className={`ft-pressable py-1.5 px-2 rounded-lg text-xs font-medium border cursor-pointer ${
                    (settings?.gridSnap || 0) === opt.value
                      ? "border-[var(--ft-accent)] bg-[var(--ft-accent-soft)] text-[var(--ft-text)]"
                      : "border-[var(--ft-border)] bg-white/5 text-[var(--ft-muted)]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {(settings?.gridSnap || 0) > 0 && (
              <label className="flex items-center justify-between text-xs cursor-pointer">
                <span className="text-[var(--ft-muted)]">
                  Show Snap Grid in Edit Mode
                </span>
                <input
                  type="checkbox"
                  checked={settings?.showGridInEdit !== false}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      showGridInEdit: e.target.checked,
                    }))
                  }
                  className="accent-[var(--ft-accent)] w-4 h-4 cursor-pointer"
                />
              </label>
            )}
          </div>

          {/* Backup & Reset */}
          <div className="border-t border-[var(--ft-border)] pt-3 flex flex-col gap-2">
            <span className="text-xs font-medium text-[var(--ft-muted)]">
              Backup & Restore
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleExport}
                className="ft-pressable flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-[var(--ft-border)] text-xs font-medium cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export JSON
              </button>
              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                className="ft-pressable flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-[var(--ft-border)] text-xs font-medium cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                Import JSON
              </button>
              <input
                ref={importInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleImport}
                className="hidden"
              />
            </div>
            {importStatus && (
              <p className="text-[11px] text-[var(--ft-accent)]">
                {importStatus}
              </p>
            )}

            <button
              type="button"
              onClick={resetActiveWorkspace}
              className="ft-pressable w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-red-300 text-xs font-medium cursor-pointer mt-1"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Current Workspace
            </button>
          </div>

          {/* Starter Layout Presets */}
          <div className="border-t border-[var(--ft-border)] pt-3 flex flex-col gap-2">
            <span className="text-xs font-medium text-[var(--ft-muted)]">
              Starter Layout Presets
            </span>
            <div className="flex flex-col gap-2">
              {STARTER_PRESETS.map((preset) => (
                <div
                  key={preset.id}
                  className="p-2.5 rounded-xl bg-white/5 border border-[var(--ft-border)] flex flex-col gap-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--ft-text)] truncate">
                      {preset.name}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => applyStarterPreset(preset, false)}
                        className="ft-pressable px-2 py-0.5 rounded-lg bg-white/10 hover:bg-white/15 text-[10px] font-medium cursor-pointer"
                      >
                        Replace
                      </button>
                      <button
                        type="button"
                        onClick={() => applyStarterPreset(preset, true)}
                        className="ft-pressable px-2 py-0.5 rounded-lg text-[10px] font-semibold cursor-pointer"
                        style={{
                          backgroundColor: "var(--ft-accent)",
                          color: "var(--ft-accent-fg)",
                        }}
                      >
                        + Profile
                      </button>
                    </div>
                  </div>
                  <p className="text-[11px] text-[var(--ft-muted)] leading-snug">
                    {preset.description}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-2 border-t border-[var(--ft-border)] flex flex-col gap-1.5">
            <span className="text-xs font-medium text-[var(--ft-muted)]">
              Developer & Custom Widgets
            </span>
            <button
              type="button"
              onClick={() => onOpenDevWidgets?.()}
              className="ft-pressable w-full flex items-center justify-between py-2 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-[var(--ft-border)] text-xs font-medium cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Code2 className="w-3.5 h-3.5 text-[var(--ft-accent)]" />
                Manage Imported Widgets
              </span>
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-white/10 text-[var(--ft-muted)]">
                {installedWidgets.length} installed
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default CanvasInspector;

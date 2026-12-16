import { Suspense, useCallback, useEffect, useState } from "react";
import { Redo2, Undo2 } from "lucide-react";
import DefaultMenu from "../assets/menu/DefaultMenu";
import EditInspector from "./EditInspector";
import ContextMenu from "./ContextMenu";
import SnapGuides from "./SnapGuides";
import QuickPalette from "./QuickPalette";
import DeveloperWidgetsModal from "./DeveloperWidgetsModal";
import { useDashboard } from "../context/useDashboard";
import { resolveThemeTokens } from "../utils/themeEngine";
import {
  WIDGET_MIN_SIZES,
  clampWidgetSize,
  getWidgetDef,
} from "../registry/widgetRegistry";
import {
  computeAnchorFromPosition,
  getWidgetBounds,
  resolveAnchoredPosition,
  snapToGrid,
} from "../utils/layoutHelpers";

const WorkBoard = () => {
  const {
    uiMode,
    setUiMode,
    widgets,
    setWidgets,
    setSelectedWidget,
    theme,
    resolvedWallpaperDataUrl,
    settings,
    profiles,
    switchProfile,
    undo,
    redo,
    canUndo,
    canRedo,
  } = useDashboard();

  const [isDrawing, setIsDrawing] = useState(false);
  const [startPos, setStartPos] = useState({ x: 0, y: 0 });
  const [drawBox, setDrawBox] = useState(null);
  const [contextMenu, setContextMenu] = useState(null);
  const [isLinkDialogOpen, setIsLinkDialogOpen] = useState(false);
  const [isPaletteOpen, setIsPaletteOpen] = useState(false);
  const [isDevModalOpen, setIsDevModalOpen] = useState(false);
  const [activeGuides, setActiveGuides] = useState({ x: [], y: [] });

  const resolvedTheme = resolveThemeTokens(theme);
  const gridSnap = settings?.gridSnap || 0;

  const handleGuidesChange = useCallback((nextGuides) => {
    setActiveGuides(nextGuides);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsPaletteOpen((prev) => !prev);
        return;
      }

      if (e.key === "Escape") {
        setContextMenu(null);
        if (isPaletteOpen) {
          setIsPaletteOpen(false);
          return;
        }
        if (isLinkDialogOpen) {
          setIsLinkDialogOpen(false);
          return;
        }
        if (isDevModalOpen) {
          setIsDevModalOpen(false);
          return;
        }
        if (uiMode !== "default") {
          setIsDrawing(false);
          setDrawBox(null);
          setActiveGuides({ x: [], y: [] });
          setUiMode("default");
          setSelectedWidget(null);
        }
        return;
      }

      const target = e.target;
      const isEditable =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);
      if (isEditable) return;

      if (e.altKey && !e.ctrlKey && !e.metaKey) {
        const num = parseInt(e.key, 10);
        if (num >= 1 && num <= 9 && profiles[num - 1]) {
          e.preventDefault();
          switchProfile(profiles[num - 1].id);
        }
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (isPaletteOpen || isDevModalOpen || isLinkDialogOpen) return;

      if (e.key === "/") {
        const searchInput = document.querySelector(
          '[data-fluxtab-search-input="true"]',
        );
        if (searchInput) {
          e.preventDefault();
          searchInput.focus();
        }
      } else if (e.key.toLowerCase() === "e") {
        e.preventDefault();
        if (uiMode === "edit") {
          setUiMode("default");
          setSelectedWidget(null);
          setActiveGuides({ x: [], y: [] });
        } else {
          setUiMode("edit");
          setSelectedWidget("background");
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    uiMode,
    setUiMode,
    setSelectedWidget,
    isPaletteOpen,
    isLinkDialogOpen,
    isDevModalOpen,
    profiles,
    switchProfile,
  ]);

  const handlePointerDown = (e) => {
    if (e.button !== 0) return;
    setContextMenu(null);
    if (uiMode === "default") return;

    if (uiMode === "edit") {
      if (e.target === e.currentTarget) {
        setSelectedWidget("background");
      }
      return;
    }

    if (e.target !== e.currentTarget) return;
    const sx = gridSnap ? snapToGrid(e.clientX, gridSnap) : e.clientX;
    const sy = gridSnap ? snapToGrid(e.clientY, gridSnap) : e.clientY;
    setIsDrawing(true);
    setStartPos({ x: sx, y: sy });
    setDrawBox({ x: sx, y: sy, w: 0, h: 0 });
  };

  const handlePointerMove = (e) => {
    if (!isDrawing) return;

    const cx = gridSnap ? snapToGrid(e.clientX, gridSnap) : e.clientX;
    const cy = gridSnap ? snapToGrid(e.clientY, gridSnap) : e.clientY;

    setDrawBox({
      x: Math.min(startPos.x, cx),
      y: Math.min(startPos.y, cy),
      w: Math.abs(cx - startPos.x),
      h: Math.abs(cy - startPos.y),
    });
  };

  const handlePointerUp = () => {
    if (!isDrawing) return;

    if (drawBox && drawBox.w > 24 && drawBox.h > 24) {
      const id =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const { w, h } = clampWidgetSize(
        uiMode,
        gridSnap ? snapToGrid(drawBox.w, gridSnap) : drawBox.w,
        gridSnap ? snapToGrid(drawBox.h, gridSnap) : drawBox.h,
      );
      const vw = typeof window !== "undefined" ? window.innerWidth : 1280;
      const vh = typeof window !== "undefined" ? window.innerHeight : 720;
      const draft = {
        id,
        type: uiMode,
        x: drawBox.x,
        y: drawBox.y,
        w,
        h,
      };
      const bounds = getWidgetBounds(draft, vw);
      draft.anchor = computeAnchorFromPosition(
        bounds.x,
        bounds.y,
        bounds.w,
        bounds.h,
        null,
        vw,
        vh,
      );
      setWidgets((prev) => [...prev, draft]);
    }

    setIsDrawing(false);
    setDrawBox(null);
    setUiMode("default");
  };

  const handleContextMenu = (e) => {
    e.preventDefault();
    const widgetEl = e.target.closest("[data-widget-id]");
    const widgetId = widgetEl?.getAttribute("data-widget-id") || null;
    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      widgetId,
    });
  };

  const getCursorClass = () => {
    if (uiMode === "default" || uiMode === "edit") return "cursor-default";
    return "cursor-crosshair";
  };

  const activeWallpaper = resolvedWallpaperDataUrl || theme.wallpaperUrl || "";
  const wallpaperFit = theme.wallpaperFit || "cover";
  const wallpaperBlur = theme.wallpaperBlur ?? 0;
  const wallpaperZoom = theme.wallpaperZoom ?? 1;
  const wallpaperPosX = theme.wallpaperPosX ?? 50;
  const wallpaperPosY = theme.wallpaperPosY ?? 50;
  const totalWallpaperScale =
    wallpaperZoom * (wallpaperBlur > 0 ? 1.04 : 1);

  const wallpaperLayerStyle = activeWallpaper
    ? {
        backgroundImage: `url(${activeWallpaper})`,
        backgroundSize: wallpaperFit === "center" ? "auto" : wallpaperFit,
        backgroundRepeat: "no-repeat",
        backgroundPosition: `${wallpaperPosX}% ${wallpaperPosY}%`,
        filter: wallpaperBlur > 0 ? `blur(${wallpaperBlur}px)` : undefined,
        transform:
          totalWallpaperScale !== 1
            ? `scale(${totalWallpaperScale})`
            : undefined,
      }
    : {
        backgroundImage: resolvedTheme.preset.background,
      };

  const patternColor = resolvedTheme.isLight
    ? "rgba(15, 23, 42, 0.1)"
    : "rgba(255, 255, 255, 0.08)";

  const patternStyle =
    theme.canvasPattern === "dots"
      ? {
          backgroundImage: `radial-gradient(${patternColor} 1px, transparent 1px)`,
          backgroundSize: "20px 20px",
        }
      : theme.canvasPattern === "grid"
        ? {
            backgroundImage: `linear-gradient(to right, ${patternColor} 1px, transparent 1px), linear-gradient(to bottom, ${patternColor} 1px, transparent 1px)`,
            backgroundSize: "28px 28px",
          }
        : null;

  useEffect(() => {
    const syncAnchoredWidgetsToViewport = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      setWidgets(
        (prev) => {
          let changed = false;
          const next = prev.map((w) => {
            const resolved = resolveAnchoredPosition(w, vw, vh);
            if (resolved.x !== w.x || resolved.y !== w.y) {
              changed = true;
              return { ...w, x: resolved.x, y: resolved.y };
            }
            return w;
          });
          return changed ? next : prev;
        },
        { skipHistory: true },
      );
    };

    syncAnchoredWidgetsToViewport();
    window.addEventListener("resize", syncAnchoredWidgetsToViewport);
    return () =>
      window.removeEventListener("resize", syncAnchoredWidgetsToViewport);
  }, [setWidgets]);

  const activeWidgetDef = getWidgetDef(uiMode);

  return (
    <div
      data-edit-mode={uiMode === "edit" ? "true" : "false"}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onContextMenu={handleContextMenu}
      style={{ backgroundColor: resolvedTheme.vars["--ft-bg"] }}
      className={`relative w-full h-full overflow-hidden select-none ${getCursorClass()}`}
    >
      {/* Dedicated Wallpaper / Preset Layer */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none transition-opacity duration-200"
        style={wallpaperLayerStyle}
      />

      {/* Optional Canvas Pattern Overlay */}
      {patternStyle && (
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={patternStyle}
        />
      )}

      {/* Dynamic Dim Overlay for Wallpaper Legibility */}
      {activeWallpaper && (
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundColor: resolvedTheme.isLight
              ? `rgba(248, 250, 252, ${theme.dim ?? 0.45})`
              : `rgba(2, 6, 23, ${theme.dim ?? 0.45})`,
          }}
        />
      )}

      {/* Edit Mode Snap Grid Helper Overlay */}
      {uiMode === "edit" &&
        gridSnap > 0 &&
        settings?.showGridInEdit !== false && (
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none"
            style={{
              backgroundImage: `radial-gradient(${
                resolvedTheme.isLight
                  ? "rgba(15, 23, 42, 0.22)"
                  : "rgba(255, 255, 255, 0.16)"
              } 1px, transparent 1px)`,
              backgroundSize: `${gridSnap}px ${gridSnap}px`,
            }}
          />
        )}

      {/* Magnetic Alignment Guides */}
      {uiMode === "edit" && <SnapGuides guides={activeGuides} />}

      {/* Active Mode Status Banner */}
      {uiMode !== "default" && (
        <div className="no-drag fixed top-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2.5 px-4 py-2 rounded-full ft-widget-shell shadow-xl text-xs font-medium pointer-events-auto">
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{ backgroundColor: "var(--ft-accent)" }}
          />
          <span className="whitespace-nowrap">
            {uiMode === "edit"
              ? `Edit Mode${gridSnap ? ` · Snap ${gridSnap}px` : ""} · Hold Alt for free drag`
              : `Drag on canvas to place ${activeWidgetDef?.label || uiMode}`}
          </span>

          {uiMode === "edit" && (
            <div className="flex items-center gap-1 border-l border-[var(--ft-border)] pl-2">
              <button
                type="button"
                aria-label="Undo"
                title="Undo (Ctrl+Z)"
                disabled={!canUndo}
                onClick={undo}
                className="ft-pressable p-1 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-35 cursor-pointer disabled:cursor-default"
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="Redo"
                title="Redo (Ctrl+Shift+Z)"
                disabled={!canRedo}
                onClick={redo}
                className="ft-pressable p-1 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-35 cursor-pointer disabled:cursor-default"
              >
                <Redo2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setIsDrawing(false);
              setDrawBox(null);
              setActiveGuides({ x: [], y: [] });
              setUiMode("default");
              setSelectedWidget(null);
            }}
            className="ft-pressable px-2.5 py-0.5 rounded-full bg-white/10 hover:bg-white/20 text-[11px] cursor-pointer"
          >
            {uiMode === "edit" ? "Done" : "Cancel"}
          </button>
        </div>
      )}

      {/* Registry-Driven Widget Rendering */}
      {widgets.map((widget) => {
        const def = getWidgetDef(widget.type);
        if (!def) return null;
        const Component = def.component;
        const element = (
          <Component
            key={widget.id}
            {...def.mapProps(widget)}
            onGuidesChange={handleGuidesChange}
          />
        );
        if (def.lazy) {
          return (
            <Suspense key={widget.id} fallback={null}>
              {element}
            </Suspense>
          );
        }
        return element;
      })}

      <EditInspector onOpenDevWidgets={() => setIsDevModalOpen(true)} />
      <ContextMenu
        menu={contextMenu}
        onClose={() => setContextMenu(null)}
        onAddLink={() => setIsLinkDialogOpen(true)}
      />
      <QuickPalette
        isOpen={isPaletteOpen}
        onClose={() => setIsPaletteOpen(false)}
        onOpenAddLink={() => setIsLinkDialogOpen(true)}
        onOpenDevWidgets={() => setIsDevModalOpen(true)}
      />
      <DeveloperWidgetsModal
        isOpen={isDevModalOpen}
        onClose={() => setIsDevModalOpen(false)}
      />
      <DefaultMenu
        isLinkDialogOpen={isLinkDialogOpen}
        setIsLinkDialogOpen={setIsLinkDialogOpen}
        onOpenPalette={() => setIsPaletteOpen(true)}
        onOpenDevWidgets={() => setIsDevModalOpen(true)}
      />

      {isDrawing && drawBox && (
        <div
          className="absolute border-2 rounded-2xl z-40 pointer-events-none"
          style={{
            left: `${drawBox.x}px`,
            top: `${drawBox.y}px`,
            width: `${Math.max(drawBox.w, (WIDGET_MIN_SIZES[uiMode] || [0, 0])[0])}px`,
            height: `${Math.max(drawBox.h, (WIDGET_MIN_SIZES[uiMode] || [0, 0])[1])}px`,
            borderColor: "var(--ft-accent)",
            backgroundColor: "var(--ft-accent-soft)",
          }}
        />
      )}
    </div>
  );
};

export default WorkBoard;

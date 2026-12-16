import { Suspense, lazy, useEffect, useState } from "react";
import { Redo2, Undo2 } from "lucide-react";
import DefaultMenu from "../assets/menu/DefaultMenu";
import DefaultNotepad from "../assets/Notepad/DefaultNotepad";
import DefaultSearchbar from "../assets/Searchbar/default";
import DefaultChecklist from "../assets/checklist/Default";
import DefaultClock from "../assets/clock/DefaultClock";
import DefaultLink from "../assets/bookmarks/DefaultLink";
import EditInspector from "./EditInspector";
import ContextMenu from "./ContextMenu";
import { useDashboard } from "../context/useDashboard";
import { resolveThemeTokens } from "../utils/themeEngine";
import { WIDGET_MIN_SIZES, clampWidgetSize } from "../constants/widgetSizes";
import { snapToGrid } from "../utils/layoutHelpers";

const DefaultAnchor3D = lazy(
  () => import("../assets/anchor3d/DefaultAnchor3D"),
);

const WIDGET_LABELS = {
  notepad: "Notepad",
  checklist: "Checklist",
  anchor3d: "3D Anchor",
  clock: "Clock & Focus",
};

const WorkBoard = () => {
  const {
    uiMode,
    setUiMode,
    widgets,
    setWidgets,
    setSelectedWidget,
    theme,
    settings,
    undo,
    redo,
    canUndo,
    canRedo,
  } = useDashboard();

  // Local state for the drawing engine
  const [isDrawing, setIsDrawing] = useState(false);
  const [startPos, setStartPos] = useState({ x: 0, y: 0 });
  const [drawBox, setDrawBox] = useState(null);
  const [contextMenu, setContextMenu] = useState(null);
  const [isLinkDialogOpen, setIsLinkDialogOpen] = useState(false);

  const resolvedTheme = resolveThemeTokens(theme);
  const gridSnap = settings?.gridSnap || 0;

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setContextMenu(null);
        if (uiMode !== "default") {
          setIsDrawing(false);
          setDrawBox(null);
          setUiMode("default");
          setSelectedWidget(null);
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [uiMode, setUiMode, setSelectedWidget]);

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
      const newWidget = {
        id,
        type: uiMode,
        x: drawBox.x,
        y: drawBox.y,
        w,
        h,
      };
      setWidgets((prev) => [...prev, newWidget]);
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

  const activeWallpaper = theme.wallpaperDataUrl || theme.wallpaperUrl || "";
  const wallpaperFit = theme.wallpaperFit || "cover";
  const wallpaperBlur = theme.wallpaperBlur ?? 0;

  const wallpaperLayerStyle = activeWallpaper
    ? {
        backgroundImage: `url(${activeWallpaper})`,
        backgroundSize: wallpaperFit === "center" ? "auto" : wallpaperFit,
        backgroundRepeat: "no-repeat",
        backgroundPosition: "center",
        filter: wallpaperBlur > 0 ? `blur(${wallpaperBlur}px)` : undefined,
        transform: wallpaperBlur > 0 ? "scale(1.04)" : undefined,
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
    const clampWidgetsToViewport = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      setWidgets(
        (prev) => {
          let changed = false;
          const next = prev.map((w) => {
            const widgetW =
              w.type === "searchbar"
                ? Math.min(vw * 0.88, w.w || 540)
                : w.type === "link"
                  ? Math.max(80, (w.iconSize || 56) + 24)
                  : w.w || 240;
            const widgetH =
              w.type === "link" ? 100 : w.type === "searchbar" ? 84 : w.h || 180;
            const maxX = Math.max(0, vw - Math.min(widgetW, vw - 16));
            const maxY = Math.max(0, vh - Math.min(widgetH, vh - 16));
            const clampedX = Math.max(0, Math.min(w.x ?? 0, maxX));
            const clampedY = Math.max(0, Math.min(w.y ?? 0, maxY));
            if (clampedX !== w.x || clampedY !== w.y) {
              changed = true;
              return { ...w, x: clampedX, y: clampedY };
            }
            return w;
          });
          return changed ? next : prev;
        },
        { skipHistory: true },
      );
    };

    clampWidgetsToViewport();
    window.addEventListener("resize", clampWidgetsToViewport);
    return () => window.removeEventListener("resize", clampWidgetsToViewport);
  }, [setWidgets]);

  return (
    <div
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
      {uiMode === "edit" && gridSnap > 0 && settings?.showGridInEdit !== false && (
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

      {/* Active Mode Status Banner */}
      {uiMode !== "default" && (
        <div className="no-drag fixed top-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2.5 px-4 py-2 rounded-full ft-widget-shell shadow-xl text-xs font-medium pointer-events-auto">
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{ backgroundColor: "var(--ft-accent)" }}
          />
          <span className="whitespace-nowrap">
            {uiMode === "edit"
              ? `Edit Mode${gridSnap ? ` · Snap ${gridSnap}px` : ""} · Click widget or canvas`
              : `Drag on canvas to place ${WIDGET_LABELS[uiMode] || uiMode}`}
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
              setUiMode("default");
              setSelectedWidget(null);
            }}
            className="ft-pressable px-2.5 py-0.5 rounded-full bg-white/10 hover:bg-white/20 text-[11px] cursor-pointer"
          >
            {uiMode === "edit" ? "Done" : "Cancel"}
          </button>
        </div>
      )}

      {widgets.map((widget) => {
        if (widget.type === "notepad") {
          return (
            <DefaultNotepad
              key={widget.id}
              id={widget.id}
              initialX={widget.x}
              initialY={widget.y}
              initialW={widget.w}
              initialH={widget.h}
              zIndex={widget.zIndex}
              title={widget.title}
              content={widget.content}
              scrollMode={widget.scrollMode}
              textAlign={widget.textAlign}
              lineHeight={widget.lineHeight}
              widgetStyle={widget.style}
            />
          );
        }
        if (widget.type === "checklist") {
          return (
            <DefaultChecklist
              key={widget.id}
              id={widget.id}
              initialX={widget.x}
              initialY={widget.y}
              initialW={widget.w}
              initialH={widget.h}
              zIndex={widget.zIndex}
              title={widget.title}
              content={widget.content}
              hideCompleted={widget.hideCompleted}
              widgetStyle={widget.style}
            />
          );
        }
        if (widget.type === "searchbar") {
          return (
            <DefaultSearchbar
              key={widget.id}
              id={widget.id}
              initialX={widget.x}
              initialY={widget.y}
              initialW={widget.w}
              zIndex={widget.zIndex}
              showHints={widget.showHints}
              showCommandHint={widget.showCommandHint}
              openInNewTab={widget.openInNewTab}
              placeholder={widget.placeholder}
              pillShape={widget.pillShape}
              widgetStyle={widget.style}
            />
          );
        }
        if (widget.type === "anchor3d") {
          return (
            <Suspense key={widget.id} fallback={null}>
              <DefaultAnchor3D
                id={widget.id}
                initialX={widget.x}
                initialY={widget.y}
                initialW={widget.w}
                initialH={widget.h}
                zIndex={widget.zIndex}
                variant={widget.variant}
                renderStyle={widget.renderStyle}
                spinSpeed={widget.spinSpeed}
                modelScale={widget.modelScale}
                autoSpin={widget.autoSpin}
                interactiveOrbit={widget.interactiveOrbit}
                widgetStyle={widget.style}
              />
            </Suspense>
          );
        }
        if (widget.type === "clock") {
          return (
            <DefaultClock
              key={widget.id}
              id={widget.id}
              initialX={widget.x}
              initialY={widget.y}
              initialW={widget.w}
              initialH={widget.h}
              zIndex={widget.zIndex}
              title={widget.title}
              use24h={widget.use24h}
              showSeconds={widget.showSeconds}
              clockStyle={widget.clockStyle}
              dateFormat={widget.dateFormat}
              timezone={widget.timezone}
              focusMinutes={widget.focusMinutes}
              breakMinutes={widget.breakMinutes}
              autoStartNext={widget.autoStartNext}
              soundEnabled={widget.soundEnabled}
              defaultTab={widget.defaultTab}
              widgetStyle={widget.style}
            />
          );
        }
        if (widget.type === "link") {
          return (
            <DefaultLink
              key={widget.id}
              id={widget.id}
              initialX={widget.x}
              initialY={widget.y}
              zIndex={widget.zIndex}
              label={widget.label}
              url={widget.url}
              openInNewTab={widget.openInNewTab}
              iconSize={widget.iconSize}
              iconType={widget.iconType}
              iconValue={widget.iconValue}
              tileShape={widget.tileShape}
              showLabel={widget.showLabel}
              widgetStyle={widget.style}
            />
          );
        }
        return null;
      })}

      <EditInspector />
      <ContextMenu
        menu={contextMenu}
        onClose={() => setContextMenu(null)}
        onAddLink={() => setIsLinkDialogOpen(true)}
      />
      <DefaultMenu
        isLinkDialogOpen={isLinkDialogOpen}
        setIsLinkDialogOpen={setIsLinkDialogOpen}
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

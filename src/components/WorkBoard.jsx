import { Suspense, lazy, useEffect, useState } from "react";
import DefaultMenu from "../assets/menu/DefaultMenu";
import DefaultNotepad from "../assets/Notepad/DefaultNotepad";
import DefaultSearchbar from "../assets/Searchbar/default";
import DefaultChecklist from "../assets/checklist/Default";
import DefaultClock from "../assets/clock/DefaultClock";
import DefaultLink from "../assets/bookmarks/DefaultLink";
import EditInspector from "./EditInspector";
import { useDashboard } from "../context/useDashboard";
import { resolveThemeTokens } from "../utils/themeEngine";
import { WIDGET_MIN_SIZES, clampWidgetSize } from "../constants/widgetSizes";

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
  } = useDashboard();

  // Local state for the drawing engine
  const [isDrawing, setIsDrawing] = useState(false);
  const [startPos, setStartPos] = useState({ x: 0, y: 0 });
  const [drawBox, setDrawBox] = useState(null);

  const resolvedTheme = resolveThemeTokens(theme);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape" && uiMode !== "default") {
        setIsDrawing(false);
        setDrawBox(null);
        setUiMode("default");
        setSelectedWidget(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [uiMode, setUiMode, setSelectedWidget]);

  const handlePointerDown = (e) => {
    if (uiMode === "default") return;

    if (uiMode === "edit") {
      if (e.target === e.currentTarget) {
        setSelectedWidget("background");
      }
      return;
    }

    if (e.target !== e.currentTarget) return;
    setIsDrawing(true);
    setStartPos({ x: e.clientX, y: e.clientY });
    setDrawBox({ x: e.clientX, y: e.clientY, w: 0, h: 0 });
  };

  const handlePointerMove = (e) => {
    if (!isDrawing) return;

    setDrawBox({
      x: Math.min(startPos.x, e.clientX),
      y: Math.min(startPos.y, e.clientY),
      w: Math.abs(e.clientX - startPos.x),
      h: Math.abs(e.clientY - startPos.y),
    });
  };

  const handlePointerUp = () => {
    if (!isDrawing) return;

    if (drawBox && drawBox.w > 24 && drawBox.h > 24) {
      const id =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const { w, h } = clampWidgetSize(uiMode, drawBox.w, drawBox.h);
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

  const getCursorClass = () => {
    if (uiMode === "default" || uiMode === "edit") return "cursor-default";
    return "cursor-crosshair";
  };

  const canvasStyle = theme.wallpaperDataUrl
    ? {
        backgroundImage: `url(${theme.wallpaperDataUrl})`,
        backgroundSize: "cover",
        backgroundPosition: "center",
      }
    : {
        backgroundImage: resolvedTheme.preset.background,
      };

  useEffect(() => {
    const clampWidgetsToViewport = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      setWidgets((prev) => {
        let changed = false;
        const next = prev.map((w) => {
          const widgetW =
            w.type === "searchbar"
              ? Math.min(vw * 0.88, w.w || 540)
              : w.type === "link"
                ? Math.max(80, (w.iconSize || 56) + 24)
                : w.w || 240;
          const widgetH = w.type === "link" ? 100 : w.type === "searchbar" ? 84 : w.h || 180;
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
      });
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
      style={canvasStyle}
      className={`relative w-full h-full overflow-hidden select-none ${getCursorClass()}`}
    >
      {/* Dynamic Dim Overlay for Wallpaper Legibility */}
      {theme.wallpaperDataUrl && (
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundColor: `rgba(2, 6, 23, ${theme.dim ?? 0.45})`,
          }}
        />
      )}

      {/* Active Mode Status Banner */}
      {uiMode !== "default" && (
        <div className="no-drag fixed top-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-4 py-2 rounded-full ft-widget-shell shadow-xl text-xs font-medium pointer-events-auto">
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{ backgroundColor: "var(--ft-accent)" }}
          />
          <span className="whitespace-nowrap">
            {uiMode === "edit"
              ? "Edit Mode · Click a widget or canvas"
              : `Drag on canvas to place ${WIDGET_LABELS[uiMode] || uiMode}`}
          </span>
          <button
            type="button"
            onClick={() => {
              setIsDrawing(false);
              setDrawBox(null);
              setUiMode("default");
              setSelectedWidget(null);
            }}
            className="ft-pressable px-2 py-0.5 rounded-full bg-white/10 hover:bg-white/20 text-[11px] cursor-pointer"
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
                autoSpin={widget.autoSpin}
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
              widgetStyle={widget.style}
            />
          );
        }
        return null;
      })}

      <EditInspector />
      <DefaultMenu />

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

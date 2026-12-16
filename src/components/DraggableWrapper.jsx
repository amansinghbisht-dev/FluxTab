import { useRef, useState } from "react";
import Draggable from "react-draggable";
import { useDashboard } from "../context/useDashboard";
import { Sliders, X } from "lucide-react";
import {
  computeMagneticSnap,
  getWidgetBounds,
  snapToGrid,
} from "../utils/layoutHelpers";

const DraggableWrapper = ({
  children,
  defaultPosition,
  onStart,
  onDrag,
  onStop,
  onGuidesChange,
  id,
  zIndex,
}) => {
  const nodeRef = useRef(null);
  const lastGuideSigRef = useRef("");
  const {
    uiMode,
    setUiMode,
    selectedWidget,
    setSelectedWidget,
    deleteWidget,
    settings,
    widgets,
  } = useDashboard();
  const [dragPos, setDragPos] = useState(null);

  const isEditing = uiMode === "edit";
  const isSelected = isEditing && String(selectedWidget) === String(id);
  const gridSnap = settings?.gridSnap || 0;

  const position = dragPos ?? {
    x: defaultPosition?.x ?? 0,
    y: defaultPosition?.y ?? 0,
  };

  const emitGuides = (nextGuides) => {
    if (!onGuidesChange) return;
    const sig = `${(nextGuides.x || []).join(",")}|${(nextGuides.y || []).join(",")}`;
    if (sig !== lastGuideSigRef.current) {
      lastGuideSigRef.current = sig;
      onGuidesChange(nextGuides);
    }
  };

  const resolveDragCoords = (e, rawX, rawY) => {
    if (e?.altKey) {
      return {
        x: Math.round(rawX),
        y: Math.round(rawY),
        guides: { x: [], y: [] },
      };
    }

    const baseX = gridSnap ? snapToGrid(rawX, gridSnap) : rawX;
    const baseY = gridSnap ? snapToGrid(rawY, gridSnap) : rawY;

    if (!isEditing) {
      return {
        x: Math.round(baseX),
        y: Math.round(baseY),
        guides: { x: [], y: [] },
      };
    }

    const targetWidget = widgets.find((w) => String(w.id) === String(id));
    const vw = typeof window !== "undefined" ? window.innerWidth : 1280;
    const vh = typeof window !== "undefined" ? window.innerHeight : 720;
    const bounds = getWidgetBounds(targetWidget, vw);
    return computeMagneticSnap(
      id,
      baseX,
      baseY,
      bounds.w,
      bounds.h,
      widgets,
      vw,
      vh,
    );
  };

  const handleDelete = (e) => {
    e.stopPropagation();
    deleteWidget(id);
  };

  const handleStart = (e, data) => {
    setDragPos({ x: data.x, y: data.y });
    onStart?.(e, data);
  };

  const handleDrag = (e, data) => {
    const resolved = resolveDragCoords(e, data.x, data.y);
    setDragPos({ x: resolved.x, y: resolved.y });
    emitGuides(resolved.guides);
    onDrag?.(e, { ...data, x: resolved.x, y: resolved.y });
  };

  const handleStop = (e, data) => {
    const resolved = resolveDragCoords(e, data.x, data.y);
    emitGuides({ x: [], y: [] });
    setDragPos(null);
    onStop?.(e, { ...data, x: resolved.x, y: resolved.y });
  };

  return (
    <Draggable
      nodeRef={nodeRef}
      bounds="parent"
      cancel=".react-resizable-handle, .no-drag"
      position={position}
      onStart={handleStart}
      onDrag={handleDrag}
      onStop={handleStop}
    >
      <div
        ref={nodeRef}
        data-widget-id={id}
        style={zIndex ? { zIndex } : undefined}
        className={`absolute ${
          isSelected
            ? "ring-2 ring-[var(--ft-accent)] rounded-2xl shadow-lg"
            : ""
        }`}
      >
        {children}

        {isEditing && (
          <div
            className="absolute inset-0 z-40 cursor-pointer"
            onClick={(e) => {
              e.stopPropagation();
              setSelectedWidget(String(id));
            }}
          />
        )}

        {isEditing && (
          <>
            <button
              type="button"
              aria-label="Inspect widget"
              title="Customize widget"
              onClick={(e) => {
                e.stopPropagation();
                setUiMode("edit");
                setSelectedWidget(String(id));
              }}
              className="no-drag ft-pressable absolute -top-3 -left-3 z-50 rounded-full p-1 shadow-lg cursor-pointer"
              style={{
                backgroundColor: "var(--ft-accent)",
                color: "var(--ft-accent-fg)",
              }}
            >
              <Sliders className="w-3.5 h-3.5 pointer-events-none" />
            </button>

            <button
              type="button"
              aria-label="Delete widget"
              title="Delete widget"
              onClick={handleDelete}
              className="no-drag ft-pressable absolute -top-3 -right-3 z-50 bg-red-500 hover:bg-red-600 rounded-full p-1 shadow-lg cursor-pointer"
            >
              <X className="w-4 h-4 text-white pointer-events-none" />
            </button>
          </>
        )}
      </div>
    </Draggable>
  );
};

export default DraggableWrapper;

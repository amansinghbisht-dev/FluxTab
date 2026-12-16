import { useRef, useState } from "react";
import Draggable from "react-draggable";
import { useDashboard } from "../context/useDashboard";
import { Sliders, X } from "lucide-react";
import { snapToGrid } from "../utils/layoutHelpers";

const DraggableWrapper = ({
  children,
  defaultPosition,
  onStart,
  onDrag,
  onStop,
  id,
  zIndex,
}) => {
  const nodeRef = useRef(null);
  const {
    uiMode,
    setUiMode,
    selectedWidget,
    setSelectedWidget,
    deleteWidget,
    settings,
  } = useDashboard();
  const [dragPos, setDragPos] = useState(null);

  const isEditing = uiMode === "edit";
  const isSelected = isEditing && selectedWidget === id;
  const gridSnap = settings?.gridSnap || 0;

  const position = dragPos ?? {
    x: defaultPosition?.x ?? 0,
    y: defaultPosition?.y ?? 0,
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
    const x = gridSnap ? snapToGrid(data.x, gridSnap) : data.x;
    const y = gridSnap ? snapToGrid(data.y, gridSnap) : data.y;
    setDragPos({ x, y });
    onDrag?.(e, { ...data, x, y });
  };

  const handleStop = (e, data) => {
    const x = gridSnap ? snapToGrid(data.x, gridSnap) : data.x;
    const y = gridSnap ? snapToGrid(data.y, gridSnap) : data.y;
    setDragPos(null);
    onStop?.(e, { ...data, x, y });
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
              setSelectedWidget(id);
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
                setSelectedWidget(id);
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

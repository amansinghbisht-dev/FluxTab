import { useRef, useState } from "react";
import Draggable from "react-draggable";
import { useDashboard } from "../context/useDashboard";
import { X } from "lucide-react";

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
  const { uiMode, selectedWidget, setSelectedWidget, deleteWidget } =
    useDashboard();
  const [dragPos, setDragPos] = useState(null);

  const isEditing = uiMode === "edit";
  const isSelected = isEditing && selectedWidget === id;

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
    setDragPos({ x: data.x, y: data.y });
    onDrag?.(e, data);
  };

  const handleStop = (e, data) => {
    setDragPos(null);
    onStop?.(e, data);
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
          <button
            type="button"
            aria-label="Delete widget"
            title="Delete widget"
            onClick={handleDelete}
            className="no-drag ft-pressable absolute -top-3 -right-3 z-50 bg-red-500 hover:bg-red-600 rounded-full p-1 shadow-lg cursor-pointer"
          >
            <X className="w-4 h-4 text-white pointer-events-none" />
          </button>
        )}
      </div>
    </Draggable>
  );
};

export default DraggableWrapper;

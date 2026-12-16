import { useEffect, useRef } from "react";
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Palette,
  Sliders,
  Trash2,
  Undo2,
  StickyNote,
  ListTodo,
  Clock,
  Bookmark,
  Sparkles,
} from "lucide-react";
import { useDashboard } from "../context/useDashboard";

const ContextMenu = ({ menu, onClose, onAddLink }) => {
  const {
    setUiMode,
    setSelectedWidget,
    duplicateWidget,
    deleteWidget,
    bringToFront,
    sendToBack,
    undo,
    canUndo,
  } = useDashboard();

  const ref = useRef(null);

  useEffect(() => {
    if (!menu) return;
    const handleClose = (e) => {
      if (ref.current && ref.current.contains(e.target)) return;
      onClose();
    };
    const handleKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("pointerdown", handleClose);
    window.addEventListener("keydown", handleKey);
    return () => {
      window.removeEventListener("pointerdown", handleClose);
      window.removeEventListener("keydown", handleKey);
    };
  }, [menu, onClose]);

  if (!menu) return null;

  const vw = typeof window !== "undefined" ? window.innerWidth : 1280;
  const vh = typeof window !== "undefined" ? window.innerHeight : 720;
  const menuW = 200;
  const menuH = menu.widgetId ? 220 : 255;
  const left = Math.max(8, Math.min(menu.x, vw - menuW - 8));
  const top = Math.max(8, Math.min(menu.y, vh - menuH - 8));

  const run = (fn) => {
    fn();
    onClose();
  };

  return (
    <div
      ref={ref}
      role="menu"
      onPointerDown={(e) => e.stopPropagation()}
      style={{
        left: `${left}px`,
        top: `${top}px`,
        transformOrigin: "top left",
      }}
      className="no-drag fixed z-50 w-[200px] ft-inspector-shell rounded-xl shadow-2xl p-1.5 flex flex-col gap-0.5 text-xs ft-popover-enter"
    >
      {menu.widgetId ? (
        <>
          <button
            type="button"
            role="menuitem"
            onClick={() =>
              run(() => {
                setUiMode("edit");
                setSelectedWidget(menu.widgetId);
              })
            }
            className="ft-pressable flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-left cursor-pointer"
          >
            <Sliders className="w-3.5 h-3.5 text-[var(--ft-accent)]" />
            Customize Widget
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => run(() => duplicateWidget(menu.widgetId))}
            className="ft-pressable flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-left cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5 text-[var(--ft-muted)]" />
            Duplicate
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => run(() => bringToFront(menu.widgetId))}
            className="ft-pressable flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-left cursor-pointer"
          >
            <ArrowUp className="w-3.5 h-3.5 text-[var(--ft-muted)]" />
            Bring Forward
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => run(() => sendToBack(menu.widgetId))}
            className="ft-pressable flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-left cursor-pointer"
          >
            <ArrowDown className="w-3.5 h-3.5 text-[var(--ft-muted)]" />
            Send Backward
          </button>
          <div className="my-1 border-t border-[var(--ft-border)]" />
          <button
            type="button"
            role="menuitem"
            onClick={() => run(() => deleteWidget(menu.widgetId))}
            className="ft-pressable flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-red-500/20 text-red-400 text-left cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Remove Widget
          </button>
        </>
      ) : (
        <>
          <button
            type="button"
            role="menuitem"
            onClick={() =>
              run(() => {
                setUiMode("edit");
                setSelectedWidget("background");
              })
            }
            className="ft-pressable flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-left cursor-pointer"
          >
            <Palette className="w-3.5 h-3.5 text-[var(--ft-accent)]" />
            Customize Canvas & Theme
          </button>
          {canUndo && (
            <button
              type="button"
              role="menuitem"
              onClick={() => run(undo)}
              className="ft-pressable flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-left cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5 text-[var(--ft-muted)]" />
              Undo Last Layout Change
            </button>
          )}
          <div className="my-1 border-t border-[var(--ft-border)]" />
          <span className="px-2.5 py-1 text-[10px] uppercase tracking-wider text-[var(--ft-muted)]">
            Add Widget
          </span>
          <button
            type="button"
            role="menuitem"
            onClick={() => run(() => setUiMode("notepad"))}
            className="ft-pressable flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-left cursor-pointer"
          >
            <StickyNote className="w-3.5 h-3.5 text-amber-300" />
            Draw Notepad
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => run(() => setUiMode("checklist"))}
            className="ft-pressable flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-left cursor-pointer"
          >
            <ListTodo className="w-3.5 h-3.5 text-emerald-300" />
            Draw Checklist
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => run(() => setUiMode("clock"))}
            className="ft-pressable flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-left cursor-pointer"
          >
            <Clock className="w-3.5 h-3.5 text-sky-300" />
            Draw Clock & Focus
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => run(() => setUiMode("anchor3d"))}
            className="ft-pressable flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-left cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-cyan-300" />
            Draw 3D Anchor
          </button>
          {onAddLink && (
            <button
              type="button"
              role="menuitem"
              onClick={() => run(onAddLink)}
              className="ft-pressable flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-left cursor-pointer"
            >
              <Bookmark className="w-3.5 h-3.5 text-violet-300" />
              Add App Link
            </button>
          )}
        </>
      )}
    </div>
  );
};

export default ContextMenu;

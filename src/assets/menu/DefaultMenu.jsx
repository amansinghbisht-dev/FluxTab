import { useState } from "react";
import {
  Bookmark,
  ChevronDown,
  Clock,
  ListTodo,
  Pencil,
  Plus,
  Search,
  Sparkles,
  StickyNote,
} from "lucide-react";
import { useDashboard } from "../../context/useDashboard";

const ADD_OPTIONS = [
  {
    type: "notepad",
    label: "Add Notepad",
    icon: StickyNote,
    colorClass: "text-amber-200 hover:text-amber-100",
  },
  {
    type: "checklist",
    label: "Add Checklist",
    icon: ListTodo,
    colorClass: "text-emerald-200 hover:text-emerald-100",
  },
  {
    type: "clock",
    label: "Add Clock & Focus",
    icon: Clock,
    colorClass: "text-sky-200 hover:text-sky-100",
  },
  {
    type: "bookmarks",
    label: "Add Quick Links",
    icon: Bookmark,
    colorClass: "text-violet-200 hover:text-violet-100",
  },
  {
    type: "anchor3d",
    label: "Add 3D Anchor",
    icon: Sparkles,
    colorClass: "text-cyan-200 hover:text-cyan-100",
  },
];

const DefaultMenu = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [isAddMenuOpen, setIsAddMenuOpen] = useState(false);
  const { uiMode, setUiMode, setWidgets, setSelectedWidget } = useDashboard();

  const toggleDrawMode = (widgetType) => {
    setSelectedWidget(null);
    setUiMode(uiMode === widgetType ? "default" : widgetType);
    setIsAddMenuOpen(false);
    setIsOpen(false);
  };

  const spawnSearchbar = () => {
    const id =
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `searchbar-${Date.now()}`;
    let x = 24;
    let y = 48;
    if (typeof window !== "undefined") {
      const barW =
        window.innerWidth < 640
          ? Math.min(window.innerWidth * 0.86, 540)
          : Math.min(window.innerWidth * 0.56, 560);
      x = Math.max(16, Math.round((window.innerWidth - barW) / 2));
      y = Math.max(48, Math.round(window.innerHeight * 0.14));
    }

    setWidgets((prev) => [
      ...prev,
      { id, type: "searchbar", x, y, showHints: true },
    ]);
    setIsAddMenuOpen(false);
    setIsOpen(false);
    setUiMode("default");
  };

  return (
    <div
      className="no-drag fixed bottom-6 right-6 z-50 flex flex-col-reverse items-center gap-3"
      onPointerDown={(e) => e.stopPropagation()}
    >
      {/* Main Toggle Button */}
      <button
        type="button"
        aria-label="Toggle dashboard menu"
        aria-expanded={isOpen}
        onClick={() => {
          setIsOpen((prev) => !prev);
          if (isOpen) setIsAddMenuOpen(false);
        }}
        className="ft-pressable w-14 h-14 rounded-full ft-widget-shell shadow-2xl flex items-center justify-center text-[var(--ft-muted)] hover:text-[var(--ft-text)] cursor-pointer"
      >
        <ChevronDown
          className={`w-6 h-6 transition-transform duration-200 ${
            isOpen ? "rotate-180" : "rotate-0"
          }`}
        />
      </button>

      <div
        style={{ transformOrigin: "bottom center" }}
        className={`ft-popover-enter flex flex-col gap-3 items-center ${
          isOpen
            ? "opacity-100 scale-100 translate-y-0"
            : "opacity-0 scale-95 translate-y-2 pointer-events-none"
        }`}
      >
        {/* Edit Button */}
        <button
          type="button"
          aria-label="Toggle edit mode"
          title="Edit & Theme"
          onClick={() => {
            if (uiMode === "edit") {
              setUiMode("default");
              setSelectedWidget(null);
            } else {
              setUiMode("edit");
              setSelectedWidget("background");
            }
          }}
          className="ft-pressable w-11 h-11 rounded-full ft-widget-shell shadow-xl flex items-center justify-center cursor-pointer"
          style={
            uiMode === "edit"
              ? {
                  backgroundColor: "var(--ft-accent)",
                  borderColor: "var(--ft-accent)",
                  color: "var(--ft-accent-fg)",
                }
              : undefined
          }
        >
          <Pencil className="w-4 h-4" />
        </button>

        {/* Add Button Container */}
        <div className="relative flex items-center justify-end">
          {/* Sub-menu (Origin-aware Flyout to the left, wraps cleanly on mobile) */}
          <div
            style={{ transformOrigin: "right center" }}
            className={`ft-popover-enter absolute right-full mr-3 grid grid-cols-3 sm:flex items-center gap-2 w-max ${
              isAddMenuOpen
                ? "opacity-100 scale-100 translate-x-0"
                : "opacity-0 scale-95 translate-x-2 pointer-events-none"
            }`}
          >
            {ADD_OPTIONS.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.type}
                  type="button"
                  aria-label={item.label}
                  title={item.label}
                  onClick={() => toggleDrawMode(item.type)}
                  className={`ft-pressable w-11 h-11 rounded-full ft-widget-shell shadow-xl flex items-center justify-center cursor-pointer ${item.colorClass}`}
                >
                  <Icon className="w-4 h-4" />
                </button>
              );
            })}

            <button
              type="button"
              aria-label="Add Searchbar"
              title="Add Searchbar"
              onClick={spawnSearchbar}
              className="ft-pressable w-11 h-11 rounded-full ft-widget-shell shadow-xl flex items-center justify-center cursor-pointer text-slate-200 hover:text-white"
            >
              <Search className="w-4 h-4" />
            </button>
          </div>

          {/* Actual Plus Button */}
          <button
            type="button"
            aria-label="Add widget"
            aria-expanded={isAddMenuOpen}
            onClick={() => setIsAddMenuOpen((prev) => !prev)}
            className="ft-pressable w-11 h-11 rounded-full ft-widget-shell shadow-xl flex items-center justify-center cursor-pointer"
            style={
              isAddMenuOpen
                ? {
                    backgroundColor: "var(--ft-accent)",
                    borderColor: "var(--ft-accent)",
                    color: "var(--ft-accent-fg)",
                  }
                : undefined
            }
          >
            <Plus
              className={`w-5 h-5 transition-transform duration-200 ${
                isAddMenuOpen ? "rotate-45" : "rotate-0"
              }`}
            />
          </button>
        </div>
      </div>
    </div>
  );
};

export default DefaultMenu;

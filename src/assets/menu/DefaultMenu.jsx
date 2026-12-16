import { useState } from "react";
import {
  Bookmark,
  ChevronUp,
  Clock,
  ListTodo,
  Pencil,
  Plus,
  Search,
  Sparkles,
  StickyNote,
} from "lucide-react";
import { useDashboard } from "../../context/useDashboard";
import { findOpenSpot } from "../../utils/layoutHelpers";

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
    type: "link",
    label: "Add App Link",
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

const DefaultMenu = ({ isLinkDialogOpen = false, setIsLinkDialogOpen }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isAddMenuOpen, setIsAddMenuOpen] = useState(false);
  const [linkLabel, setLinkLabel] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [openInNewTab, setOpenInNewTab] = useState(false);
  const { uiMode, setUiMode, widgets, setWidgets, setSelectedWidget } =
    useDashboard();

  const toggleDrawMode = (widgetType) => {
    if (widgetType === "link") {
      setIsAddMenuOpen(false);
      setIsOpen(false);
      setIsLinkDialogOpen?.(true);
      setUiMode("default");
      setSelectedWidget(null);
      return;
    }
    setSelectedWidget(null);
    setUiMode(uiMode === widgetType ? "default" : widgetType);
    setIsAddMenuOpen(false);
    setIsOpen(false);
  };

  const handleCreateLink = (e) => {
    e.preventDefault();
    const rawUrl = linkUrl.trim();
    if (!rawUrl) return;
    const normalizedUrl = /^https?:\/\//i.test(rawUrl)
      ? rawUrl
      : `https://${rawUrl}`;
    const existingLinks = widgets.filter((w) => w.type === "link").length;
    const id =
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `link-${Date.now()}`;
    const prefX =
      typeof window !== "undefined"
        ? Math.max(
            24,
            Math.round(
              window.innerWidth / 2 - 40 + (existingLinks % 4) * 96 - 140,
            ),
          )
        : 120;
    const prefY =
      typeof window !== "undefined"
        ? Math.max(
            120,
            Math.round(
              window.innerHeight * 0.36 + Math.floor(existingLinks / 4) * 100,
            ),
          )
        : 200;

    const spot = findOpenSpot(widgets, 88, 100, prefX, prefY);

    setWidgets((prev) => [
      ...prev,
      {
        id,
        type: "link",
        x: spot.x,
        y: spot.y,
        label: linkLabel.trim(),
        url: normalizedUrl,
        openInNewTab,
      },
    ]);
    setLinkLabel("");
    setLinkUrl("");
    setOpenInNewTab(false);
    setIsLinkDialogOpen(false);
  };

  const spawnSearchbar = () => {
    const id =
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `searchbar-${Date.now()}`;
    let prefX = 24;
    let prefY = 48;
    let barW = 540;
    if (typeof window !== "undefined") {
      barW =
        window.innerWidth < 640
          ? Math.min(window.innerWidth * 0.86, 540)
          : Math.min(window.innerWidth * 0.56, 560);
      prefX = Math.max(16, Math.round((window.innerWidth - barW) / 2));
      prefY = Math.max(48, Math.round(window.innerHeight * 0.14));
    }

    const spot = findOpenSpot(widgets, barW, 88, prefX, prefY);

    setWidgets((prev) => [
      ...prev,
      { id, type: "searchbar", x: spot.x, y: spot.y, showHints: true },
    ]);
    setIsAddMenuOpen(false);
    setIsOpen(false);
    setUiMode("default");
  };

  return (
    <>
      {isLinkDialogOpen && (
        <div
          className="no-drag fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          onPointerDown={(e) => {
            e.stopPropagation();
            if (e.target === e.currentTarget) setIsLinkDialogOpen(false);
          }}
        >
          <form
            onSubmit={handleCreateLink}
            className="ft-inspector-shell ft-popover-enter w-full max-w-xs rounded-2xl shadow-2xl p-4 flex flex-col gap-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Add App Shortcut</h3>
              <button
                type="button"
                aria-label="Close shortcut dialog"
                onClick={() => setIsLinkDialogOpen(false)}
                className="ft-pressable text-xs text-[var(--ft-muted)] hover:text-[var(--ft-text)] px-2 py-1 rounded-lg bg-white/5 cursor-pointer"
              >
                Esc
              </button>
            </div>

            <label className="flex flex-col gap-1">
              <span className="text-xs text-[var(--ft-muted)]">Name</span>
              <input
                type="text"
                autoFocus
                placeholder="e.g. GitHub"
                value={linkLabel}
                onChange={(e) => setLinkLabel(e.target.value)}
                className="px-3 py-2 rounded-xl bg-white/5 border border-[var(--ft-border)] focus:border-[var(--ft-accent)] outline-none text-xs"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-xs text-[var(--ft-muted)]">Website URL</span>
              <input
                type="text"
                required
                placeholder="https://github.com"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                className="px-3 py-2 rounded-xl bg-white/5 border border-[var(--ft-border)] focus:border-[var(--ft-accent)] outline-none text-xs"
              />
            </label>

            <label className="flex items-center justify-between text-xs cursor-pointer">
              <span className="text-[var(--ft-muted)]">Open in new tab</span>
              <input
                type="checkbox"
                checked={openInNewTab}
                onChange={(e) => setOpenInNewTab(e.target.checked)}
                className="accent-[var(--ft-accent)] w-4 h-4 cursor-pointer"
              />
            </label>

            <button
              type="submit"
              className="ft-pressable w-full py-2 rounded-xl text-xs font-semibold cursor-pointer mt-1"
              style={{
                backgroundColor: "var(--ft-accent)",
                color: "var(--ft-accent-fg)",
              }}
            >
              Add to Board
            </button>
          </form>
        </div>
      )}

      <div
        className="no-drag fixed bottom-6 right-6 z-50 flex flex-col items-center"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div
          style={{ transformOrigin: "bottom center" }}
          className={`ft-popover-enter absolute bottom-full mb-3 flex flex-col gap-3 items-center ${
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

        <button
          type="button"
          aria-label="Toggle dashboard menu"
          title="Menu (Add & Edit Widgets)"
          aria-expanded={isOpen}
          onClick={() => {
            setIsOpen((prev) => !prev);
            if (isOpen) setIsAddMenuOpen(false);
          }}
          className="ft-pressable w-14 h-14 rounded-full ft-inspector-shell shadow-2xl flex items-center justify-center text-[var(--ft-text)] hover:border-[var(--ft-accent)] cursor-pointer ring-1 ring-white/15"
        >
          <ChevronUp
            className={`w-6 h-6 transition-transform duration-200 ${
              isOpen ? "rotate-180" : "rotate-0"
            }`}
          />
        </button>
      </div>
    </>
  );
};

export default DefaultMenu;

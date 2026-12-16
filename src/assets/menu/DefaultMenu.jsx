import { useState } from "react";
import { ChevronUp, Command, Layers, Pencil, Plus } from "lucide-react";
import { useDashboard } from "../../context/useDashboard";
import { WIDGET_ADD_OPTIONS } from "../../registry/widgetRegistry";
import {
  computeAnchorFromPosition,
  findOpenSpot,
  normalizeWidgetId,
} from "../../utils/layoutHelpers";

const DefaultMenu = ({
  isLinkDialogOpen = false,
  setIsLinkDialogOpen,
  onOpenPalette,
  onOpenDevWidgets,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isAddMenuOpen, setIsAddMenuOpen] = useState(false);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [linkLabel, setLinkLabel] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [openInNewTab, setOpenInNewTab] = useState(false);
  const {
    uiMode,
    setUiMode,
    widgets,
    setWidgets,
    setSelectedWidget,
    profiles,
    activeProfileId,
    switchProfile,
  } = useDashboard();

  const handleOptionClick = (opt) => {
    if (opt.placementMode === "dialog") {
      setIsAddMenuOpen(false);
      setIsProfileMenuOpen(false);
      setIsOpen(false);
      setIsLinkDialogOpen?.(true);
      setUiMode("default");
      setSelectedWidget(null);
      return;
    }

    if (opt.placementMode === "developer") {
      setIsAddMenuOpen(false);
      setIsProfileMenuOpen(false);
      setIsOpen(false);
      onOpenDevWidgets?.();
      return;
    }

    if (opt.placementMode === "spawn") {
      const id = normalizeWidgetId(null, opt.type);
      const vw = typeof window !== "undefined" ? window.innerWidth : 1280;
      const vh = typeof window !== "undefined" ? window.innerHeight : 720;
      const isSearch = opt.type === "searchbar";
      const spawnW = isSearch
        ? vw < 640
          ? Math.min(vw * 0.86, 540)
          : Math.min(vw * 0.56, 560)
        : opt.defaultSize?.w || 260;
      const spawnH = opt.defaultSize?.h || 84;
      const prefX = Math.max(16, Math.round((vw - spawnW) / 2));
      const prefY = isSearch
        ? Math.max(48, Math.round(vh * 0.14))
        : Math.max(48, Math.round(vh - spawnH - 48));
      const spot = findOpenSpot(widgets, spawnW, spawnH, prefX, prefY);

      setWidgets((prev) => [
        ...prev,
        {
          id,
          type: opt.type,
          ...(opt.defaultProps
            ? JSON.parse(JSON.stringify(opt.defaultProps))
            : {}),
          ...(isSearch ? { showHints: true } : {}),
          x: spot.x,
          y: spot.y,
          anchor: computeAnchorFromPosition(
            spot.x,
            spot.y,
            spawnW,
            spawnH,
            {
              horizontal: "center",
              vertical: isSearch ? "top" : "bottom",
            },
            vw,
            vh,
          ),
        },
      ]);
      setIsAddMenuOpen(false);
      setIsOpen(false);
      setUiMode("default");
      return;
    }

    setSelectedWidget(null);
    setUiMode(uiMode === opt.type ? "default" : opt.type);
    setIsAddMenuOpen(false);
    setIsProfileMenuOpen(false);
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
    const id = normalizeWidgetId(null, "link");
    const vw = typeof window !== "undefined" ? window.innerWidth : 1280;
    const vh = typeof window !== "undefined" ? window.innerHeight : 720;
    const prefX = Math.max(
      24,
      Math.round(vw / 2 - 40 + (existingLinks % 4) * 96 - 140),
    );
    const prefY = Math.max(
      120,
      Math.round(vh * 0.36 + Math.floor(existingLinks / 4) * 100),
    );

    const spot = findOpenSpot(widgets, 88, 100, prefX, prefY);

    setWidgets((prev) => [
      ...prev,
      {
        id,
        type: "link",
        x: spot.x,
        y: spot.y,
        anchor: computeAnchorFromPosition(spot.x, spot.y, 80, 100, null, vw, vh),
        label: linkLabel.trim(),
        url: normalizedUrl,
        openInNewTab,
      },
    ]);
    setLinkLabel("");
    setLinkUrl("");
    setOpenInNewTab(false);
    setIsLinkDialogOpen?.(false);
  };

  return (
    <>
      {isLinkDialogOpen && (
        <div
          className="no-drag fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          onPointerDown={(e) => {
            e.stopPropagation();
            if (e.target === e.currentTarget) setIsLinkDialogOpen?.(false);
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
                onClick={() => setIsLinkDialogOpen?.(false)}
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
          {/* Quick Command Palette Trigger */}
          <button
            type="button"
            aria-label="Open command palette"
            title="Command Palette (Ctrl+K)"
            onClick={() => {
              setIsOpen(false);
              setIsAddMenuOpen(false);
              setIsProfileMenuOpen(false);
              onOpenPalette?.();
            }}
            className="ft-pressable w-11 h-11 rounded-full ft-widget-shell shadow-xl flex items-center justify-center cursor-pointer"
          >
            <Command className="w-4 h-4" />
          </button>

          {/* Quick Profile Switcher */}
          <div className="relative flex items-center justify-end">
            <div
              style={{ transformOrigin: "right center" }}
              className={`ft-popover-enter absolute right-full mr-3 flex items-center gap-1.5 p-1 rounded-full ft-inspector-shell shadow-xl w-max ${
                isProfileMenuOpen
                  ? "opacity-100 scale-100 translate-x-0"
                  : "opacity-0 scale-95 translate-x-2 pointer-events-none"
              }`}
            >
              {profiles.map((p, idx) => {
                const active = p.id === activeProfileId;
                return (
                  <button
                    key={p.id}
                    type="button"
                    title={`${p.name}${idx < 9 ? ` (Alt+${idx + 1})` : ""}`}
                    onClick={() => {
                      switchProfile(p.id);
                      setIsProfileMenuOpen(false);
                      setIsOpen(false);
                    }}
                    className={`ft-pressable px-2.5 py-1 rounded-full text-xs font-medium cursor-pointer ${
                      active
                        ? "bg-[var(--ft-accent)] text-[var(--ft-accent-fg)]"
                        : "text-[var(--ft-muted)] hover:text-[var(--ft-text)] hover:bg-white/10"
                    }`}
                  >
                    {p.name}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              aria-label="Switch workspace profile"
              title="Switch Workspace Profile"
              aria-expanded={isProfileMenuOpen}
              onClick={() => {
                setIsProfileMenuOpen((prev) => !prev);
                setIsAddMenuOpen(false);
              }}
              className="ft-pressable w-11 h-11 rounded-full ft-widget-shell shadow-xl flex items-center justify-center cursor-pointer"
              style={
                isProfileMenuOpen
                  ? {
                      backgroundColor: "var(--ft-accent)",
                      borderColor: "var(--ft-accent)",
                      color: "var(--ft-accent-fg)",
                    }
                  : undefined
              }
            >
              <Layers className="w-4 h-4" />
            </button>
          </div>

          {/* Edit Button */}
          <button
            type="button"
            aria-label="Toggle edit mode"
            title="Edit & Theme (E)"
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
              {WIDGET_ADD_OPTIONS.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.type}
                    type="button"
                    aria-label={item.addLabel}
                    title={item.addLabel}
                    onClick={() => handleOptionClick(item)}
                    className={`ft-pressable w-11 h-11 rounded-full ft-widget-shell shadow-xl flex items-center justify-center cursor-pointer ${item.colorClass}`}
                  >
                    <Icon className="w-4 h-4" />
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              aria-label="Add widget"
              aria-expanded={isAddMenuOpen}
              onClick={() => {
                setIsAddMenuOpen((prev) => !prev);
                setIsProfileMenuOpen(false);
              }}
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
          title="Menu (Add, Profiles & Edit)"
          aria-expanded={isOpen}
          onClick={() => {
            setIsOpen((prev) => !prev);
            if (isOpen) {
              setIsAddMenuOpen(false);
              setIsProfileMenuOpen(false);
            }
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

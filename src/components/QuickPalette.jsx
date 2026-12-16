import { useEffect, useMemo, useState } from "react";
import {
  Check,
  Code2,
  Command,
  Layers,
  Palette,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Undo2,
} from "lucide-react";
import { useDashboard } from "../context/useDashboard";
import { WIDGET_ADD_OPTIONS } from "../registry/widgetRegistry";
import { CONTAINER_MODES } from "../utils/widgetStyles";
import { STARTER_PRESETS } from "../constants/starterPresets";
import { findOpenSpot, normalizeWidgetId } from "../utils/layoutHelpers";

const QuickPalette = ({
  isOpen,
  onClose,
  onOpenAddLink,
  onOpenDevWidgets,
}) => {
  const {
    profiles,
    activeProfileId,
    switchProfile,
    uiMode,
    setUiMode,
    setSelectedWidget,
    widgets,
    setWidgets,
    applyStyleToAllWidgets,
    applyStarterPreset,
    undo,
    canUndo,
    installedWidgets,
    spawnCustomWidget,
  } = useDashboard();

  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const actions = useMemo(() => {
    const items = [];

    items.push({
      id: "toggle-edit",
      group: "Workspace",
      label: uiMode === "edit" ? "Exit Edit Mode" : "Enter Edit Mode (E)",
      icon: Pencil,
      run: () => {
        if (uiMode === "edit") {
          setUiMode("default");
          setSelectedWidget(null);
        } else {
          setUiMode("edit");
          setSelectedWidget("background");
        }
      },
    });

    items.push({
      id: "canvas-theme",
      group: "Workspace",
      label: "Open Canvas & Theme Inspector",
      icon: Palette,
      run: () => {
        setUiMode("edit");
        setSelectedWidget("background");
      },
    });

    items.push({
      id: "focus-search",
      group: "Workspace",
      label: "Focus Searchbar (/)",
      icon: Search,
      run: () => {
        setTimeout(() => {
          const input = document.querySelector(
            '[data-fluxtab-search-input="true"]',
          );
          input?.focus();
        }, 0);
      },
    });

    if (canUndo) {
      items.push({
        id: "undo",
        group: "Workspace",
        label: "Undo Last Layout Change (Ctrl+Z)",
        icon: Undo2,
        run: undo,
      });
    }

    profiles.forEach((p, idx) => {
      const isCurrent = p.id === activeProfileId;
      items.push({
        id: `profile-${p.id}`,
        group: "Profiles",
        label: `Switch to ${p.name}${idx < 9 ? ` (Alt+${idx + 1})` : ""}`,
        icon: isCurrent ? Check : Layers,
        run: () => switchProfile(p.id),
      });
    });

    WIDGET_ADD_OPTIONS.forEach((opt) => {
      items.push({
        id: `add-${opt.type}`,
        group: "Add Widget",
        label: opt.addLabel,
        icon: opt.icon,
        run: () => {
          if (opt.placementMode === "dialog") {
            setUiMode("default");
            setSelectedWidget(null);
            onOpenAddLink?.();
          } else if (opt.placementMode === "developer") {
            setUiMode("default");
            setSelectedWidget(null);
            onOpenDevWidgets?.();
          } else if (opt.placementMode === "spawn") {
            const id = normalizeWidgetId(null, opt.type);
            const isSearch = opt.type === "searchbar";
            const vw = typeof window !== "undefined" ? window.innerWidth : 1280;
            const vh = typeof window !== "undefined" ? window.innerHeight : 720;
            const spawnW = isSearch
              ? Math.min(vw * 0.56, 560)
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
              },
            ]);
          } else {
            setSelectedWidget(null);
            setUiMode(opt.type);
          }
        },
      });
    });

    CONTAINER_MODES.forEach((mode) => {
      items.push({
        id: `mode-${mode.id}`,
        group: "All Widgets Style",
        label: `Set All Widgets to ${mode.label}`,
        icon: Sparkles,
        run: () => applyStyleToAllWidgets({ containerMode: mode.id }, "glass"),
      });
    });

    STARTER_PRESETS.forEach((preset) => {
      items.push({
        id: `preset-${preset.id}`,
        group: "Starter Preset",
        label: `Open Preset: ${preset.name}`,
        icon: Layers,
        run: () => applyStarterPreset(preset, true),
      });
    });

    items.push({
      id: "open-dev-widgets",
      group: "Developer",
      label: "Manage Developer & Custom Widgets",
      icon: Code2,
      run: () => onOpenDevWidgets?.(),
    });

    installedWidgets.forEach((bundle) => {
      items.push({
        id: `add-custom-${bundle.id}`,
        group: "Installed Custom Widgets",
        label: `Add Custom: ${bundle.name}`,
        icon: Plus,
        run: () => spawnCustomWidget({ bundleId: bundle.id }),
      });
    });

    return items;
  }, [
    activeProfileId,
    applyStarterPreset,
    applyStyleToAllWidgets,
    canUndo,
    installedWidgets,
    onOpenAddLink,
    onOpenDevWidgets,
    profiles,
    setSelectedWidget,
    setUiMode,
    setWidgets,
    spawnCustomWidget,
    switchProfile,
    uiMode,
    undo,
    widgets,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter(
      (a) =>
        a.label.toLowerCase().includes(q) || a.group.toLowerCase().includes(q),
    );
  }, [actions, query]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((i) => (filtered.length ? (i + 1) % filtered.length : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((i) =>
          filtered.length ? (i - 1 + filtered.length) % filtered.length : 0,
        );
      } else if (e.key === "Enter" && filtered[activeIndex]) {
        e.preventDefault();
        filtered[activeIndex].run();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, filtered, activeIndex, onClose]);

  if (!isOpen) return null;

  const safeIndex =
    activeIndex >= 0 && activeIndex < filtered.length ? activeIndex : 0;

  return (
    <div
      className="no-drag fixed inset-0 z-50 flex items-start justify-center pt-[14vh] bg-black/45 p-4"
      onPointerDown={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-label="Quick Command Palette"
        className="ft-inspector-shell ft-popover-enter w-full max-w-md rounded-2xl shadow-2xl overflow-hidden flex flex-col"
      >
        <div className="flex items-center gap-2.5 px-3.5 py-3 border-b border-[var(--ft-border)]">
          <Command className="w-4 h-4 text-[var(--ft-accent)] shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            placeholder="Type a command, widget, or profile..."
            className="flex-1 bg-transparent outline-none text-sm text-[var(--ft-text)] placeholder:text-[var(--ft-muted)]"
          />
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-[var(--ft-muted)]">
            Esc
          </span>
        </div>

        <div className="max-h-72 overflow-y-auto ft-scroll p-1.5 flex flex-col gap-0.5">
          {filtered.length === 0 ? (
            <div className="py-6 text-center text-xs text-[var(--ft-muted)]">
              No matching commands
            </div>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              const active = idx === safeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => {
                    item.run();
                    onClose();
                  }}
                  className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs text-left cursor-pointer ${
                    active
                      ? "bg-[var(--ft-accent-soft)] text-[var(--ft-text)]"
                      : "text-[var(--ft-text)] hover:bg-white/5"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-3.5 h-3.5 text-[var(--ft-accent)] shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </div>
                  <span className="text-[10px] text-[var(--ft-muted)] shrink-0">
                    {item.group}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

export default QuickPalette;

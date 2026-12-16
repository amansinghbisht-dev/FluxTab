import { useRef, useState } from "react";
import Draggable from "react-draggable";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  GripHorizontal,
  Layers,
  Palette,
  Pencil,
  Plus,
  Search,
  Sliders,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useDashboard } from "../context/useDashboard";
import { FONT_PRESETS, resolveThemeTokens } from "../utils/themeEngine";
import { clampWidgetSize, getWidgetDef } from "../registry/widgetRegistry";
import { bundleFromDevUrl } from "../utils/customWidgetTemplate";
import {
  CONTAINER_MODES,
  resolveWidgetStyleConfig,
} from "../utils/widgetStyles";
import {
  computeAnchorFromPosition,
  getWidgetBounds,
  normalizeWidgetId,
} from "../utils/layoutHelpers";
import { LINK_LUCIDE_ICONS } from "../constants/linkIcons";
import CanvasInspector from "./CanvasInspector";

const COLOR_QUICK_SWATCHES = [
  "#0f172a",
  "#18181b",
  "#1e1b4b",
  "#042f2e",
  "#fefce8",
  "#eff6ff",
];

const TIMEZONE_OPTIONS = [
  { value: "local", label: "System Local" },
  { value: "UTC", label: "UTC" },
  { value: "America/New_York", label: "New York (ET)" },
  { value: "America/Los_Angeles", label: "Los Angeles (PT)" },
  { value: "Europe/London", label: "London (GMT/BST)" },
  { value: "Europe/Berlin", label: "Berlin (CET)" },
  { value: "Asia/Kolkata", label: "India (IST)" },
  { value: "Asia/Tokyo", label: "Tokyo (JST)" },
  { value: "Australia/Sydney", label: "Sydney (AEST)" },
];

function getInitialInspectorPos() {
  try {
    const raw = localStorage.getItem("fluxtab_inspectorPos");
    if (raw) {
      const parsed = JSON.parse(raw);
      if (
        parsed &&
        typeof parsed.x === "number" &&
        typeof parsed.y === "number"
      ) {
        return {
          x: Math.max(8, Math.min(parsed.x, window.innerWidth - 340)),
          y: Math.max(8, Math.min(parsed.y, window.innerHeight - 200)),
        };
      }
    }
  } catch {
    // ignore
  }
  return { x: 16, y: 16 };
}

const EditInspector = ({ onOpenDevWidgets }) => {
  const {
    uiMode,
    setUiMode,
    widgets,
    updateWidget,
    deleteWidget,
    duplicateWidget,
    applyStyleToAllWidgets,
    selectedWidget,
    setSelectedWidget,
    theme,
    searchEngines,
    setSearchEngines,
    defaultEngine,
    setDefaultEngine,
    installedWidgets,
    bundleDevWidget,
  } = useDashboard();

  const panelRef = useRef(null);

  const [pos, setPos] = useState(getInitialInspectorPos);
  const [activeTab, setActiveTab] = useState("widget"); // "widget" | "layout" | "style"

  const [newSnippet, setNewSnippet] = useState("");
  const [newName, setNewName] = useState("");
  const [newHomeLink, setNewHomeLink] = useState("");
  const [newSearchTag, setNewSearchTag] = useState("/search?q=");

  const [editingEngineSnippet, setEditingEngineSnippet] = useState(null);
  const [editEngineDraft, setEditEngineDraft] = useState(null);
  const [newDockLabel, setNewDockLabel] = useState("");
  const [newDockUrl, setNewDockUrl] = useState("");
  const [devActionStatus, setDevActionStatus] = useState("");
  const [devActionBusy, setDevActionBusy] = useState(false);

  if (uiMode !== "edit") return null;

  const activeWidget =
    widgets.find((w) => String(w.id) === String(selectedWidget)) || null;
  const activeDef = activeWidget ? getWidgetDef(activeWidget.type) : null;
  const activeBundle =
    activeWidget?.type === "custom" && activeWidget.bundleId
      ? installedWidgets.find((b) => b.id === activeWidget.bundleId) || null
      : null;
  const isBackgroundView = !activeWidget || selectedWidget === "background";
  const resolved = resolveThemeTokens(theme);
  const widgetStyle = resolveWidgetStyleConfig(activeWidget?.style);

  const updateAnchorPin = (horizontal, vertical) => {
    if (!activeWidget) return;
    const vw = typeof window !== "undefined" ? window.innerWidth : 1280;
    const vh = typeof window !== "undefined" ? window.innerHeight : 720;
    const bounds = getWidgetBounds(activeWidget, vw);
    const nextAnchor = computeAnchorFromPosition(
      bounds.x,
      bounds.y,
      bounds.w,
      bounds.h,
      { horizontal, vertical },
      vw,
      vh,
    );
    updateWidget(activeWidget.id, { anchor: nextAnchor });
  };

  const updateStyle = (patch) => {
    if (!activeWidget) return;
    updateWidget(activeWidget.id, {
      style: { ...(activeWidget.style || {}), ...patch },
    });
  };

  const resetWidgetStyle = () => {
    if (!activeWidget) return;
    updateWidget(activeWidget.id, { style: undefined });
  };

  const handleAddEngine = (e) => {
    e.preventDefault();
    const snippet = newSnippet.trim().toLowerCase().replace(/\s+/g, "");
    const homeLink = newHomeLink.trim().replace(/\/+$/, "");
    const searchTag = newSearchTag.trim();
    if (!snippet || !homeLink) return;

    const normalizedHome = /^https?:\/\//i.test(homeLink)
      ? homeLink
      : `https://${homeLink}`;

    setSearchEngines((prev) => {
      const filtered = prev.filter((eng) => eng.snippet !== snippet);
      return [
        ...filtered,
        {
          snippet,
          name: newName.trim() || snippet.toUpperCase(),
          homeLink: normalizedHome,
          searchTag: searchTag || "/search?q=",
        },
      ];
    });
    setNewSnippet("");
    setNewName("");
    setNewHomeLink("");
    setNewSearchTag("/search?q=");
  };

  const handleSaveEngineEdit = () => {
    if (!editEngineDraft) return;
    const snippet = editEngineDraft.snippet
      .trim()
      .toLowerCase()
      .replace(/\s+/g, "");
    const homeLink = editEngineDraft.homeLink.trim().replace(/\/+$/, "");
    if (!snippet || !homeLink) return;
    const normalizedHome = /^https?:\/\//i.test(homeLink)
      ? homeLink
      : `https://${homeLink}`;

    setSearchEngines((prev) =>
      prev.map((eng) =>
        eng.snippet === editingEngineSnippet
          ? {
              snippet,
              name: editEngineDraft.name.trim() || snippet.toUpperCase(),
              homeLink: normalizedHome,
              searchTag: editEngineDraft.searchTag.trim() || "/search?q=",
            }
          : eng,
      ),
    );
    if (defaultEngine === editingEngineSnippet) {
      setDefaultEngine(snippet);
    }
    setEditingEngineSnippet(null);
    setEditEngineDraft(null);
  };

  const moveEngine = (index, delta) => {
    const target = index + delta;
    if (target < 0 || target >= searchEngines.length) return;
    const copy = [...searchEngines];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    setSearchEngines(copy);
  };

  const handleRemoveEngine = (snippet) => {
    if (searchEngines.length <= 1) return;
    const remaining = searchEngines.filter((e) => e.snippet !== snippet);
    setSearchEngines(remaining);
    if (defaultEngine === snippet && remaining[0]) {
      setDefaultEngine(remaining[0].snippet);
    }
  };

  const minDims = activeDef?.minSize || [150, 150];
  const isResizableBox = Boolean(activeDef?.resizable);

  return (
    <Draggable
      nodeRef={panelRef}
      bounds="parent"
      handle=".inspector-drag-handle"
      cancel=".no-drag, button, input, select, textarea"
      position={pos}
      onDrag={(_, data) => setPos({ x: data.x, y: data.y })}
      onStop={(_, data) => {
        const nextPos = { x: data.x, y: data.y };
        setPos(nextPos);
        try {
          localStorage.setItem("fluxtab_inspectorPos", JSON.stringify(nextPos));
        } catch {
          // ignore
        }
      }}
    >
      <aside
        ref={panelRef}
        aria-label="Workspace Inspector"
        className="fixed top-0 left-0 z-50 w-[min(calc(100vw-2rem),364px)] max-h-[calc(100vh-3rem)] flex flex-col ft-inspector-shell rounded-2xl shadow-2xl ft-popover-enter overflow-hidden"
        onPointerDown={(e) => e.stopPropagation()}
      >
        {/* Draggable Header */}
        <div className="inspector-drag-handle flex items-center justify-between gap-2 px-4 py-3 border-b border-[var(--ft-border)] cursor-grab active:cursor-grabbing select-none shrink-0 bg-white/[0.03]">
          <div className="flex items-center gap-2 min-w-0">
            <GripHorizontal className="w-4 h-4 text-[var(--ft-muted)] shrink-0" />
            {isBackgroundView ? (
              <Palette className="w-4 h-4 text-[var(--ft-accent)] shrink-0" />
            ) : (
              <Sparkles className="w-4 h-4 text-[var(--ft-accent)] shrink-0" />
            )}
            <h2 className="text-sm font-semibold tracking-tight truncate">
              {isBackgroundView
                ? "Canvas & Theme"
                : `${activeWidget.type.toUpperCase()} Settings`}
            </h2>
          </div>

          <div className="no-drag flex items-center gap-1.5 shrink-0">
            {!isBackgroundView && (
              <button
                type="button"
                onClick={() => setSelectedWidget("background")}
                className="ft-pressable text-xs px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[var(--ft-muted)] hover:text-[var(--ft-text)] cursor-pointer"
              >
                Canvas
              </button>
            )}
            <button
              type="button"
              aria-label="Exit edit mode"
              onClick={() => {
                setSelectedWidget(null);
                setUiMode("default");
              }}
              className="ft-pressable p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-[var(--ft-muted)] hover:text-[var(--ft-text)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Tab Bar for Widget Editing */}
        {!isBackgroundView && (
          <div
            style={{ backgroundColor: "var(--ft-subsurface)" }}
            className="no-drag grid grid-cols-3 gap-1 p-2 border-b border-[var(--ft-border)] shrink-0"
          >
            {[
              { id: "widget", label: "Widget", icon: Sliders },
              { id: "layout", label: "Size & Pos", icon: Layers },
              { id: "style", label: "Style & Glass", icon: Palette },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`ft-pressable flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-xl text-xs font-medium cursor-pointer ${
                    isActive
                      ? "bg-[var(--ft-accent-soft)] text-[var(--ft-accent)]"
                      : "text-[var(--ft-muted)] hover:text-[var(--ft-text)] hover:bg-white/5"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Scrollable Inspector Body */}
        <div className="no-drag flex-1 overflow-y-auto ft-scroll p-4 flex flex-col gap-4">
          {isBackgroundView ? (
            <CanvasInspector onOpenDevWidgets={onOpenDevWidgets} />
          ) : activeTab === "widget" ? (
            <div className="flex flex-col gap-4">
              {activeDef?.supportsTitle && (
                <label className="flex flex-col gap-1.5">
                    <span className="text-xs font-medium text-[var(--ft-muted)]">
                      Widget Title
                    </span>
                    <input
                      type="text"
                      value={activeWidget.title || ""}
                      placeholder={activeWidget.type}
                      onChange={(e) =>
                        updateWidget(activeWidget.id, { title: e.target.value })
                      }
                      className="w-full px-3 py-1.5 rounded-xl bg-white/5 border border-[var(--ft-border)] focus:border-[var(--ft-accent)] outline-none text-xs"
                    />
                  </label>
              )}

              {activeWidget.type === "notepad" && (
                <div className="flex flex-col gap-3">
                  <div>
                    <span className="text-xs font-medium text-[var(--ft-muted)] block mb-1.5">
                      Notepad Style
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {[
                        { id: "glass", label: "Glass Pad" },
                        { id: "sticky", label: "Sticky Note" },
                        { id: "markdown", label: "Markdown" },
                        { id: "code", label: "Code" },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            updateWidget(activeWidget.id, {
                              notepadStyle: opt.id,
                            })
                          }
                          className={`ft-pressable py-1.5 px-2 rounded-lg text-xs font-medium border cursor-pointer ${
                            (activeWidget.notepadStyle || "glass") === opt.id
                              ? "border-[var(--ft-accent)] bg-[var(--ft-accent-soft)] text-[var(--ft-text)]"
                              : "border-[var(--ft-border)] bg-white/5 text-[var(--ft-muted)]"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {(activeWidget.notepadStyle || "glass") === "sticky" && (
                    <div>
                      <span className="text-xs text-[var(--ft-muted)] block mb-1.5">
                        Sticky Paper Tint
                      </span>
                      <div className="grid grid-cols-4 gap-1.5">
                        {[
                          { id: "amber", label: "Amber", hex: "#fef08a" },
                          { id: "mint", label: "Mint", hex: "#bbf7d0" },
                          { id: "sky", label: "Sky", hex: "#bae6fd" },
                          { id: "rose", label: "Rose", hex: "#fecdd3" },
                        ].map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() =>
                              updateWidget(activeWidget.id, {
                                stickyColor: t.id,
                              })
                            }
                            className={`ft-pressable py-1.5 px-2 rounded-lg text-[11px] font-medium border cursor-pointer flex items-center justify-center gap-1 ${
                              (activeWidget.stickyColor || "amber") === t.id
                                ? "border-[var(--ft-accent)] bg-[var(--ft-accent-soft)] text-[var(--ft-text)]"
                                : "border-[var(--ft-border)] bg-white/5 text-[var(--ft-muted)]"
                            }`}
                          >
                            <span
                              className="w-2.5 h-2.5 rounded-full"
                              style={{ backgroundColor: t.hex }}
                            />
                            {t.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <label className="flex items-center justify-between text-xs cursor-pointer">
                    <span className="text-[var(--ft-muted)]">
                      Fixed Height (Scrollable)
                    </span>
                    <input
                      type="checkbox"
                      checked={Boolean(activeWidget.scrollMode)}
                      onChange={(e) =>
                        updateWidget(activeWidget.id, {
                          scrollMode: e.target.checked,
                        })
                      }
                      className="accent-[var(--ft-accent)] w-4 h-4 cursor-pointer"
                    />
                  </label>

                  <div>
                    <span className="text-xs text-[var(--ft-muted)] block mb-1.5">
                      Text Alignment
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {[
                        { id: "left", label: "Left" },
                        { id: "center", label: "Center" },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            updateWidget(activeWidget.id, { textAlign: opt.id })
                          }
                          className={`ft-pressable py-1.5 px-2 rounded-lg text-xs font-medium border cursor-pointer ${
                            (activeWidget.textAlign || "left") === opt.id
                              ? "border-[var(--ft-accent)] bg-[var(--ft-accent-soft)] text-[var(--ft-text)]"
                              : "border-[var(--ft-border)] bg-white/5 text-[var(--ft-muted)]"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="text-xs text-[var(--ft-muted)] block mb-1.5">
                      Line Spacing
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {[
                        { id: "compact", label: "Compact" },
                        { id: "normal", label: "Normal" },
                        { id: "relaxed", label: "Relaxed" },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            updateWidget(activeWidget.id, {
                              lineHeight: opt.id,
                            })
                          }
                          className={`ft-pressable py-1.5 px-2 rounded-lg text-xs font-medium border cursor-pointer ${
                            (activeWidget.lineHeight || "normal") === opt.id
                              ? "border-[var(--ft-accent)] bg-[var(--ft-accent-soft)] text-[var(--ft-text)]"
                              : "border-[var(--ft-border)] bg-white/5 text-[var(--ft-muted)]"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {activeWidget.type === "checklist" && (
                <div className="flex flex-col gap-3">
                  <div>
                    <span className="text-xs font-medium text-[var(--ft-muted)] block mb-1.5">
                      Checklist Style
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {[
                        { id: "list", label: "Standard List" },
                        { id: "compact", label: "Compact" },
                        { id: "habit", label: "Habit Grid" },
                        { id: "split", label: "Todo / Done" },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            updateWidget(activeWidget.id, {
                              checklistStyle: opt.id,
                            })
                          }
                          className={`ft-pressable py-1.5 px-2 rounded-lg text-xs font-medium border cursor-pointer ${
                            (activeWidget.checklistStyle || "list") === opt.id
                              ? "border-[var(--ft-accent)] bg-[var(--ft-accent-soft)] text-[var(--ft-text)]"
                              : "border-[var(--ft-border)] bg-white/5 text-[var(--ft-muted)]"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <label className="flex items-center justify-between text-xs cursor-pointer">
                    <span className="text-[var(--ft-muted)]">
                      Hide Completed Tasks
                    </span>
                    <input
                      type="checkbox"
                      checked={Boolean(activeWidget.hideCompleted)}
                      onChange={(e) =>
                        updateWidget(activeWidget.id, {
                          hideCompleted: e.target.checked,
                        })
                      }
                      className="accent-[var(--ft-accent)] w-4 h-4 cursor-pointer"
                    />
                  </label>
                  <p className="text-[11px] text-[var(--ft-muted)]">
                    Tip: Double-click any task on the board to rename it or
                    change its reset schedule inline.
                  </p>
                </div>
              )}

              {activeWidget.type === "link" && (
                <div className="flex flex-col gap-3">
                  <label className="flex flex-col gap-1.5">
                    <span className="text-xs font-medium text-[var(--ft-muted)]">
                      Shortcut Name
                    </span>
                    <input
                      type="text"
                      value={activeWidget.label || ""}
                      placeholder="e.g. GitHub"
                      onChange={(e) =>
                        updateWidget(activeWidget.id, { label: e.target.value })
                      }
                      className="w-full px-3 py-1.5 rounded-xl bg-white/5 border border-[var(--ft-border)] focus:border-[var(--ft-accent)] outline-none text-xs"
                    />
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="text-xs font-medium text-[var(--ft-muted)]">
                      Website URL
                    </span>
                    <input
                      type="text"
                      value={activeWidget.url || ""}
                      placeholder="https://github.com"
                      onChange={(e) =>
                        updateWidget(activeWidget.id, { url: e.target.value })
                      }
                      className="w-full px-3 py-1.5 rounded-xl bg-white/5 border border-[var(--ft-border)] focus:border-[var(--ft-accent)] outline-none text-xs"
                    />
                  </label>

                  <div>
                    <span className="text-xs font-medium text-[var(--ft-muted)] block mb-1.5">
                      Link Style
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {[
                        { id: "tile", label: "Icon Tile" },
                        { id: "text", label: "Minimal Text" },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            updateWidget(activeWidget.id, { linkStyle: opt.id })
                          }
                          className={`ft-pressable py-1.5 px-2 rounded-lg text-xs font-medium border cursor-pointer ${
                            (activeWidget.linkStyle || "tile") === opt.id
                              ? "border-[var(--ft-accent)] bg-[var(--ft-accent-soft)] text-[var(--ft-text)]"
                              : "border-[var(--ft-border)] bg-white/5 text-[var(--ft-muted)]"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {(activeWidget.linkStyle || "tile") !== "text" && (
                    <>
                      <div>
                        <span className="text-xs font-medium text-[var(--ft-muted)] block mb-1.5">
                          Icon Source
                        </span>
                        <div className="grid grid-cols-3 gap-1.5">
                          {[
                            { id: "favicon", label: "Favicon" },
                            { id: "emoji", label: "Emoji" },
                            { id: "lucide", label: "Symbol" },
                          ].map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() =>
                                updateWidget(activeWidget.id, {
                                  iconType: opt.id,
                                })
                              }
                              className={`ft-pressable py-1.5 px-2 rounded-lg text-xs font-medium border cursor-pointer ${
                                (activeWidget.iconType || "favicon") === opt.id
                                  ? "border-[var(--ft-accent)] bg-[var(--ft-accent-soft)] text-[var(--ft-text)]"
                                  : "border-[var(--ft-border)] bg-white/5 text-[var(--ft-muted)]"
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {activeWidget.iconType === "emoji" && (
                        <label className="flex flex-col gap-1">
                          <span className="text-xs text-[var(--ft-muted)]">
                            Emoji or Character
                          </span>
                          <input
                            type="text"
                            maxLength={4}
                            placeholder="🚀"
                            value={activeWidget.iconValue || ""}
                            onChange={(e) =>
                              updateWidget(activeWidget.id, {
                                iconValue: e.target.value,
                              })
                            }
                            className="w-full px-3 py-1.5 rounded-xl bg-white/5 border border-[var(--ft-border)] focus:border-[var(--ft-accent)] outline-none text-sm"
                          />
                        </label>
                      )}

                      {activeWidget.iconType === "lucide" && (
                        <div className="grid grid-cols-6 gap-1.5">
                          {LINK_LUCIDE_ICONS.map(({ id, label, Icon }) => {
                            const active =
                              (activeWidget.iconValue || "Globe") === id;
                            return (
                              <button
                                key={id}
                                type="button"
                                title={label}
                                onClick={() =>
                                  updateWidget(activeWidget.id, {
                                    iconValue: id,
                                  })
                                }
                                className={`ft-pressable h-8 rounded-lg border flex items-center justify-center cursor-pointer ${
                                  active
                                    ? "border-[var(--ft-accent)] bg-[var(--ft-accent-soft)] text-[var(--ft-accent)]"
                                    : "border-[var(--ft-border)] bg-white/5 text-[var(--ft-muted)]"
                                }`}
                              >
                                <Icon className="w-4 h-4" />
                              </button>
                            );
                          })}
                        </div>
                      )}

                      <div>
                        <span className="text-xs text-[var(--ft-muted)] block mb-1.5">
                          Tile Shape
                        </span>
                        <div className="grid grid-cols-3 gap-1.5">
                          {[
                            { id: "rounded", label: "Rounded" },
                            { id: "circle", label: "Circle" },
                            { id: "square", label: "Square" },
                          ].map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() =>
                                updateWidget(activeWidget.id, {
                                  tileShape: opt.id,
                                })
                              }
                              className={`ft-pressable py-1.5 px-2 rounded-lg text-xs font-medium border cursor-pointer ${
                                (activeWidget.tileShape || "rounded") === opt.id
                                  ? "border-[var(--ft-accent)] bg-[var(--ft-accent-soft)] text-[var(--ft-text)]"
                                  : "border-[var(--ft-border)] bg-white/5 text-[var(--ft-muted)]"
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <label className="flex items-center justify-between text-xs cursor-pointer">
                        <span className="text-[var(--ft-muted)]">
                          Show Label
                        </span>
                        <input
                          type="checkbox"
                          checked={activeWidget.showLabel !== false}
                          onChange={(e) =>
                            updateWidget(activeWidget.id, {
                              showLabel: e.target.checked,
                            })
                          }
                          className="accent-[var(--ft-accent)] w-4 h-4 cursor-pointer"
                        />
                      </label>
                    </>
                  )}

                  <label className="flex items-center justify-between text-xs cursor-pointer">
                    <span className="text-[var(--ft-muted)]">
                      Open in new tab
                    </span>
                    <input
                      type="checkbox"
                      checked={Boolean(activeWidget.openInNewTab)}
                      onChange={(e) =>
                        updateWidget(activeWidget.id, {
                          openInNewTab: e.target.checked,
                        })
                      }
                      className="accent-[var(--ft-accent)] w-4 h-4 cursor-pointer"
                    />
                  </label>
                </div>
              )}

              {activeWidget.type === "dock" && (
                <div className="flex flex-col gap-3">
                  <div>
                    <span className="text-xs font-medium text-[var(--ft-muted)] block mb-1.5">
                      Dock Orientation
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {[
                        { id: "horizontal", label: "Horizontal" },
                        { id: "vertical", label: "Vertical" },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            updateWidget(activeWidget.id, {
                              orientation: opt.id,
                            })
                          }
                          className={`ft-pressable py-1.5 px-2 rounded-lg text-xs font-medium border cursor-pointer ${
                            (activeWidget.orientation || "horizontal") ===
                            opt.id
                              ? "border-[var(--ft-accent)] bg-[var(--ft-accent-soft)] text-[var(--ft-text)]"
                              : "border-[var(--ft-border)] bg-white/5 text-[var(--ft-muted)]"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <label className="flex items-center justify-between text-xs cursor-pointer">
                    <span className="text-[var(--ft-muted)]">Show Labels</span>
                    <input
                      type="checkbox"
                      checked={Boolean(activeWidget.showLabels)}
                      onChange={(e) =>
                        updateWidget(activeWidget.id, {
                          showLabels: e.target.checked,
                        })
                      }
                      className="accent-[var(--ft-accent)] w-4 h-4 cursor-pointer"
                    />
                  </label>

                  <label className="flex items-center justify-between text-xs cursor-pointer">
                    <span className="text-[var(--ft-muted)]">
                      Hover Magnification
                    </span>
                    <input
                      type="checkbox"
                      checked={activeWidget.magnify !== false}
                      onChange={(e) =>
                        updateWidget(activeWidget.id, {
                          magnify: e.target.checked,
                        })
                      }
                      className="accent-[var(--ft-accent)] w-4 h-4 cursor-pointer"
                    />
                  </label>

                  <label className="flex items-center justify-between text-xs cursor-pointer">
                    <span className="text-[var(--ft-muted)]">
                      Open in New Tab
                    </span>
                    <input
                      type="checkbox"
                      checked={Boolean(activeWidget.openInNewTab)}
                      onChange={(e) =>
                        updateWidget(activeWidget.id, {
                          openInNewTab: e.target.checked,
                        })
                      }
                      className="accent-[var(--ft-accent)] w-4 h-4 cursor-pointer"
                    />
                  </label>

                  <div className="border-t border-[var(--ft-border)] pt-3">
                    <span className="text-xs font-medium text-[var(--ft-muted)] block mb-2">
                      Dock Shortcuts ({(activeWidget.items || []).length})
                    </span>
                    <div className="flex flex-col gap-1.5 max-h-40 overflow-y-auto ft-scroll pr-1 mb-2.5">
                      {(activeWidget.items || []).map((item, idx) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-1 px-2.5 py-1.5 rounded-lg bg-white/5 text-xs"
                        >
                          <span className="truncate text-[var(--ft-text)]">
                            {item.label || item.url}
                          </span>
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => {
                                const copy = [...(activeWidget.items || [])];
                                const [moved] = copy.splice(idx, 1);
                                copy.splice(idx - 1, 0, moved);
                                updateWidget(activeWidget.id, { items: copy });
                              }}
                              className="p-1 text-[var(--ft-muted)] hover:text-[var(--ft-text)] disabled:opacity-25 cursor-pointer"
                            >
                              <ArrowUp className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              disabled={
                                idx === (activeWidget.items || []).length - 1
                              }
                              onClick={() => {
                                const copy = [...(activeWidget.items || [])];
                                const [moved] = copy.splice(idx, 1);
                                copy.splice(idx + 1, 0, moved);
                                updateWidget(activeWidget.id, { items: copy });
                              }}
                              className="p-1 text-[var(--ft-muted)] hover:text-[var(--ft-text)] disabled:opacity-25 cursor-pointer"
                            >
                              <ArrowDown className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateWidget(activeWidget.id, {
                                  items: (activeWidget.items || []).filter(
                                    (i) => i.id !== item.id,
                                  ),
                                })
                              }
                              className="p-1 text-[var(--ft-muted)] hover:text-red-400 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const raw = newDockUrl.trim();
                        if (!raw) return;
                        const normalized = /^https?:\/\//i.test(raw)
                          ? raw
                          : `https://${raw}`;
                        updateWidget(activeWidget.id, {
                          items: [
                            ...(activeWidget.items || []),
                            {
                              id: normalizeWidgetId(null, "dock"),
                              label: newDockLabel.trim() || raw,
                              url: normalized,
                              iconType: "favicon",
                            },
                          ],
                        });
                        setNewDockLabel("");
                        setNewDockUrl("");
                      }}
                      className="flex flex-col gap-1.5 bg-white/5 p-2 rounded-xl border border-[var(--ft-border)]"
                    >
                      <input
                        type="text"
                        placeholder="Label (e.g. Figma)"
                        value={newDockLabel}
                        onChange={(e) => setNewDockLabel(e.target.value)}
                        className="px-2 py-1 rounded-lg bg-black/25 border border-white/10 text-xs outline-none focus:border-[var(--ft-accent)]"
                      />
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          placeholder="URL (https://figma.com)"
                          value={newDockUrl}
                          onChange={(e) => setNewDockUrl(e.target.value)}
                          className="flex-1 min-w-0 px-2 py-1 rounded-lg bg-black/25 border border-white/10 text-xs outline-none focus:border-[var(--ft-accent)]"
                        />
                        <button
                          type="submit"
                          className="ft-pressable px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer"
                          style={{
                            backgroundColor: "var(--ft-accent)",
                            color: "var(--ft-accent-fg)",
                          }}
                        >
                          Add
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}

              {activeWidget.type === "searchbar" && (
                <div className="flex flex-col gap-3">
                  <div>
                    <span className="text-xs font-medium text-[var(--ft-muted)] block mb-1.5">
                      Searchbar Style
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {[
                        { id: "card", label: "Glass Card" },
                        { id: "pill", label: "Pill" },
                        { id: "underline", label: "Underline" },
                        { id: "command", label: "Command Bar" },
                      ].map((opt) => {
                        const activeStyle =
                          activeWidget.searchStyle ||
                          (activeWidget.pillShape ? "pill" : "card");
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() =>
                              updateWidget(activeWidget.id, {
                                searchStyle: opt.id,
                                pillShape: opt.id === "pill",
                              })
                            }
                            className={`ft-pressable py-1.5 px-2 rounded-lg text-xs font-medium border cursor-pointer ${
                              activeStyle === opt.id
                                ? "border-[var(--ft-accent)] bg-[var(--ft-accent-soft)] text-[var(--ft-text)]"
                                : "border-[var(--ft-border)] bg-white/5 text-[var(--ft-muted)]"
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-medium text-[var(--ft-muted)]">
                      Default Search Engine
                    </span>
                    <select
                      value={defaultEngine}
                      onChange={(e) => setDefaultEngine(e.target.value)}
                      className="px-2.5 py-1.5 rounded-xl bg-white/5 border border-[var(--ft-border)] text-xs outline-none cursor-pointer"
                    >
                      {searchEngines.map((eng) => (
                        <option key={eng.snippet} value={eng.snippet}>
                          {eng.name || eng.snippet.toUpperCase()} ({eng.snippet}
                          )
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-medium text-[var(--ft-muted)]">
                      Custom Placeholder
                    </span>
                    <input
                      type="text"
                      value={activeWidget.placeholder || ""}
                      placeholder="Auto from default engine"
                      onChange={(e) =>
                        updateWidget(activeWidget.id, {
                          placeholder: e.target.value,
                        })
                      }
                      className="px-2.5 py-1.5 rounded-xl bg-white/5 border border-[var(--ft-border)] focus:border-[var(--ft-accent)] outline-none text-xs"
                    />
                  </label>

                  <label className="flex items-center justify-between text-xs cursor-pointer">
                    <span className="text-[var(--ft-muted)]">
                      Show Shortcut Chips
                    </span>
                    <input
                      type="checkbox"
                      checked={activeWidget.showHints !== false}
                      onChange={(e) =>
                        updateWidget(activeWidget.id, {
                          showHints: e.target.checked,
                        })
                      }
                      className="accent-[var(--ft-accent)] w-4 h-4 cursor-pointer"
                    />
                  </label>

                  <label className="flex items-center justify-between text-xs cursor-pointer">
                    <span className="text-[var(--ft-muted)]">
                      Show Command Badge
                    </span>
                    <input
                      type="checkbox"
                      checked={activeWidget.showCommandHint !== false}
                      onChange={(e) =>
                        updateWidget(activeWidget.id, {
                          showCommandHint: e.target.checked,
                        })
                      }
                      className="accent-[var(--ft-accent)] w-4 h-4 cursor-pointer"
                    />
                  </label>

                  <label className="flex items-center justify-between text-xs cursor-pointer">
                    <span className="text-[var(--ft-muted)]">Pill Shape</span>
                    <input
                      type="checkbox"
                      checked={Boolean(activeWidget.pillShape)}
                      onChange={(e) =>
                        updateWidget(activeWidget.id, {
                          pillShape: e.target.checked,
                        })
                      }
                      className="accent-[var(--ft-accent)] w-4 h-4 cursor-pointer"
                    />
                  </label>

                  <label className="flex items-center justify-between text-xs cursor-pointer">
                    <span className="text-[var(--ft-muted)]">
                      Open Results in New Tab
                    </span>
                    <input
                      type="checkbox"
                      checked={Boolean(activeWidget.openInNewTab)}
                      onChange={(e) =>
                        updateWidget(activeWidget.id, {
                          openInNewTab: e.target.checked,
                        })
                      }
                      className="accent-[var(--ft-accent)] w-4 h-4 cursor-pointer"
                    />
                  </label>

                  <div className="border-t border-[var(--ft-border)] pt-3">
                    <div className="flex items-center gap-1.5 mb-2">
                      <Search className="w-3.5 h-3.5 text-[var(--ft-accent)]" />
                      <span className="text-xs font-medium text-[var(--ft-muted)]">
                        Search Shortcuts ({searchEngines.length})
                      </span>
                    </div>

                    <div className="flex flex-col gap-1.5 max-h-44 overflow-y-auto ft-scroll pr-1 mb-3">
                      {searchEngines.map((eng, idx) =>
                        editingEngineSnippet === eng.snippet &&
                        editEngineDraft ? (
                          <div
                            key={eng.snippet}
                            className="flex flex-col gap-1.5 p-2 rounded-lg bg-white/10 border border-[var(--ft-accent)] text-xs"
                          >
                            <div className="grid grid-cols-2 gap-1.5">
                              <input
                                type="text"
                                value={editEngineDraft.snippet}
                                onChange={(e) =>
                                  setEditEngineDraft((d) => ({
                                    ...d,
                                    snippet: e.target.value,
                                  }))
                                }
                                placeholder="Prefix"
                                className="px-2 py-1 rounded bg-black/30 border border-white/10 outline-none"
                              />
                              <input
                                type="text"
                                value={editEngineDraft.name}
                                onChange={(e) =>
                                  setEditEngineDraft((d) => ({
                                    ...d,
                                    name: e.target.value,
                                  }))
                                }
                                placeholder="Name"
                                className="px-2 py-1 rounded bg-black/30 border border-white/10 outline-none"
                              />
                            </div>
                            <input
                              type="text"
                              value={editEngineDraft.homeLink}
                              onChange={(e) =>
                                setEditEngineDraft((d) => ({
                                  ...d,
                                  homeLink: e.target.value,
                                }))
                              }
                              placeholder="Base URL"
                              className="px-2 py-1 rounded bg-black/30 border border-white/10 outline-none"
                            />
                            <div className="flex gap-1.5">
                              <input
                                type="text"
                                value={editEngineDraft.searchTag}
                                onChange={(e) =>
                                  setEditEngineDraft((d) => ({
                                    ...d,
                                    searchTag: e.target.value,
                                  }))
                                }
                                placeholder="Query path"
                                className="flex-1 min-w-0 px-2 py-1 rounded bg-black/30 border border-white/10 outline-none"
                              />
                              <button
                                type="button"
                                aria-label="Save shortcut"
                                onClick={handleSaveEngineEdit}
                                className="px-2 py-1 rounded bg-[var(--ft-accent)] text-[var(--ft-accent-fg)] cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div
                            key={eng.snippet}
                            className="flex items-center justify-between gap-1 px-2.5 py-1.5 rounded-lg bg-white/5 text-xs"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="px-1.5 py-0.5 rounded bg-[var(--ft-accent-soft)] text-[var(--ft-accent)] font-mono text-[11px] font-semibold">
                                {eng.snippet}
                              </span>
                              <span className="truncate text-[var(--ft-text)]">
                                {eng.name || eng.homeLink}
                              </span>
                            </div>
                            <div className="flex items-center gap-0.5 shrink-0">
                              <button
                                type="button"
                                aria-label={`Move ${eng.snippet} up`}
                                disabled={idx === 0}
                                onClick={() => moveEngine(idx, -1)}
                                className="p-1 text-[var(--ft-muted)] hover:text-[var(--ft-text)] disabled:opacity-25 cursor-pointer"
                              >
                                <ArrowUp className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Move ${eng.snippet} down`}
                                disabled={idx === searchEngines.length - 1}
                                onClick={() => moveEngine(idx, 1)}
                                className="p-1 text-[var(--ft-muted)] hover:text-[var(--ft-text)] disabled:opacity-25 cursor-pointer"
                              >
                                <ArrowDown className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Edit ${eng.snippet} shortcut`}
                                onClick={() => {
                                  setEditingEngineSnippet(eng.snippet);
                                  setEditEngineDraft({ ...eng });
                                }}
                                className="p-1 text-[var(--ft-muted)] hover:text-[var(--ft-text)] cursor-pointer"
                              >
                                <Pencil className="w-3 h-3" />
                              </button>
                              {searchEngines.length > 1 && (
                                <button
                                  type="button"
                                  aria-label={`Remove ${eng.snippet} shortcut`}
                                  onClick={() =>
                                    handleRemoveEngine(eng.snippet)
                                  }
                                  className="ft-pressable p-1 text-[var(--ft-muted)] hover:text-red-400 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        ),
                      )}
                    </div>

                    <form
                      onSubmit={handleAddEngine}
                      className="flex flex-col gap-2 bg-white/5 p-2.5 rounded-xl border border-[var(--ft-border)]"
                    >
                      <span className="text-[11px] font-medium text-[var(--ft-muted)]">
                        Add Shortcut
                      </span>
                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          type="text"
                          placeholder="Prefix (e.g. ddg)"
                          value={newSnippet}
                          onChange={(e) => setNewSnippet(e.target.value)}
                          className="px-2 py-1 rounded-lg bg-black/25 border border-white/10 text-xs outline-none focus:border-[var(--ft-accent)]"
                        />
                        <input
                          type="text"
                          placeholder="Name (DuckDuckGo)"
                          value={newName}
                          onChange={(e) => setNewName(e.target.value)}
                          className="px-2 py-1 rounded-lg bg-black/25 border border-white/10 text-xs outline-none focus:border-[var(--ft-accent)]"
                        />
                      </div>
                      <input
                        type="text"
                        placeholder="Base URL (https://duckduckgo.com)"
                        value={newHomeLink}
                        onChange={(e) => setNewHomeLink(e.target.value)}
                        className="px-2 py-1 rounded-lg bg-black/25 border border-white/10 text-xs outline-none focus:border-[var(--ft-accent)]"
                      />
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          placeholder="Query path (/?q=)"
                          value={newSearchTag}
                          onChange={(e) => setNewSearchTag(e.target.value)}
                          className="flex-1 px-2 py-1 rounded-lg bg-black/25 border border-white/10 text-xs outline-none focus:border-[var(--ft-accent)]"
                        />
                        <button
                          type="submit"
                          className="ft-pressable inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer"
                          style={{
                            backgroundColor: "var(--ft-accent)",
                            color: "var(--ft-accent-fg)",
                          }}
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Add
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}

              {activeWidget.type === "anchor3d" && (
                <div className="flex flex-col gap-3">
                  <div>
                    <span className="text-xs font-medium text-[var(--ft-muted)] block mb-1.5">
                      3D Geometry
                    </span>
                    <div className="grid grid-cols-4 gap-1">
                      {[
                        { id: "crystal", label: "Prism" },
                        { id: "torus", label: "Knot" },
                        { id: "gyro", label: "Gyro" },
                        { id: "octa", label: "Octa" },
                        { id: "sphere", label: "Globe" },
                        { id: "orb", label: "Orb" },
                        { id: "shader", label: "Shader" },
                      ].map((shape) => {
                        const active =
                          (activeWidget.variant || "crystal") === shape.id;
                        return (
                          <button
                            key={shape.id}
                            type="button"
                            onClick={() =>
                              updateWidget(activeWidget.id, {
                                variant: shape.id,
                              })
                            }
                            className={`ft-pressable py-1.5 px-1 rounded-lg text-[11px] font-medium border cursor-pointer ${
                              active
                                ? "border-[var(--ft-accent)] bg-[var(--ft-accent-soft)] text-[var(--ft-text)]"
                                : "border-[var(--ft-border)] bg-white/5 text-[var(--ft-muted)]"
                            }`}
                          >
                            {shape.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {!["orb", "shader"].includes(activeWidget.variant) && (
                    <div>
                      <span className="text-xs font-medium text-[var(--ft-muted)] block mb-1.5">
                        Material Style
                      </span>
                      <div className="grid grid-cols-3 gap-1.5">
                        {[
                          { id: "wireframe", label: "Wireframe" },
                          { id: "solid", label: "Solid" },
                          { id: "hybrid", label: "Hybrid" },
                        ].map((mat) => (
                          <button
                            key={mat.id}
                            type="button"
                            onClick={() =>
                              updateWidget(activeWidget.id, {
                                renderStyle: mat.id,
                              })
                            }
                            className={`ft-pressable py-1.5 px-2 rounded-lg text-xs font-medium border cursor-pointer ${
                              (activeWidget.renderStyle || "wireframe") ===
                              mat.id
                                ? "border-[var(--ft-accent)] bg-[var(--ft-accent-soft)] text-[var(--ft-text)]"
                                : "border-[var(--ft-border)] bg-white/5 text-[var(--ft-muted)]"
                            }`}
                          >
                            {mat.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <label className="flex items-center justify-between text-xs cursor-pointer">
                    <span className="text-[var(--ft-muted)]">Auto-Spin</span>
                    <input
                      type="checkbox"
                      checked={activeWidget.autoSpin !== false}
                      onChange={(e) =>
                        updateWidget(activeWidget.id, {
                          autoSpin: e.target.checked,
                        })
                      }
                      className="accent-[var(--ft-accent)] w-4 h-4 cursor-pointer"
                    />
                  </label>

                  <label className="flex flex-col gap-1">
                    <div className="flex justify-between text-xs text-[var(--ft-muted)]">
                      <span>Spin Speed</span>
                      <span className="font-mono">
                        {(activeWidget.spinSpeed ?? 1).toFixed(2)}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0.25"
                      max="3"
                      step="0.25"
                      value={activeWidget.spinSpeed ?? 1}
                      onChange={(e) =>
                        updateWidget(activeWidget.id, {
                          spinSpeed: parseFloat(e.target.value),
                        })
                      }
                      className="accent-[var(--ft-accent)] cursor-pointer"
                    />
                  </label>

                  <label className="flex flex-col gap-1">
                    <div className="flex justify-between text-xs text-[var(--ft-muted)]">
                      <span>Model Scale</span>
                      <span className="font-mono">
                        {(activeWidget.modelScale ?? 1).toFixed(2)}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0.6"
                      max="1.5"
                      step="0.05"
                      value={activeWidget.modelScale ?? 1}
                      onChange={(e) =>
                        updateWidget(activeWidget.id, {
                          modelScale: parseFloat(e.target.value),
                        })
                      }
                      className="accent-[var(--ft-accent)] cursor-pointer"
                    />
                  </label>

                  <label className="flex items-center justify-between text-xs cursor-pointer">
                    <span className="text-[var(--ft-muted)]">
                      Shift+Drag Orbit
                    </span>
                    <input
                      type="checkbox"
                      checked={activeWidget.interactiveOrbit !== false}
                      onChange={(e) =>
                        updateWidget(activeWidget.id, {
                          interactiveOrbit: e.target.checked,
                        })
                      }
                      className="accent-[var(--ft-accent)] w-4 h-4 cursor-pointer"
                    />
                  </label>
                </div>
              )}

              {activeWidget.type === "clock" && (
                <div className="flex flex-col gap-3">
                  <div>
                    <span className="text-xs font-medium text-[var(--ft-muted)] block mb-1.5">
                      Clock Style
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {[
                        { id: "digital", label: "Digital" },
                        { id: "minimal", label: "Minimal Hero" },
                        { id: "3d", label: "3D Tilt" },
                        { id: "flip", label: "Split-Flap" },
                        { id: "analog", label: "Analog" },
                        { id: "focus-ring", label: "Focus Ring" },
                        { id: "world", label: "World Strip" },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            updateWidget(activeWidget.id, {
                              clockStyle: opt.id,
                            })
                          }
                          className={`ft-pressable py-1.5 px-1.5 rounded-lg text-[11px] font-medium border cursor-pointer ${
                            (activeWidget.clockStyle || "digital") === opt.id
                              ? "border-[var(--ft-accent)] bg-[var(--ft-accent-soft)] text-[var(--ft-text)]"
                              : "border-[var(--ft-border)] bg-white/5 text-[var(--ft-muted)]"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {(activeWidget.clockStyle || "digital") === "analog" && (
                    <div>
                      <span className="text-xs text-[var(--ft-muted)] block mb-1.5">
                        Analog Dial
                      </span>
                      <div className="grid grid-cols-3 gap-1.5">
                        {[
                          { id: "classic", label: "Classic" },
                          { id: "bauhaus", label: "Bauhaus" },
                          { id: "ticks", label: "Ticks Only" },
                        ].map((d) => (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() =>
                              updateWidget(activeWidget.id, { dialStyle: d.id })
                            }
                            className={`ft-pressable py-1.5 px-2 rounded-lg text-xs font-medium border cursor-pointer ${
                              (activeWidget.dialStyle || "classic") === d.id
                                ? "border-[var(--ft-accent)] bg-[var(--ft-accent-soft)] text-[var(--ft-text)]"
                                : "border-[var(--ft-border)] bg-white/5 text-[var(--ft-muted)]"
                            }`}
                          >
                            {d.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <label className="flex items-center justify-between text-xs cursor-pointer">
                    <span className="text-[var(--ft-muted)]">
                      Show Time / Focus Toggle
                    </span>
                    <input
                      type="checkbox"
                      checked={activeWidget.showModeToggle !== false}
                      onChange={(e) =>
                        updateWidget(activeWidget.id, {
                          showModeToggle: e.target.checked,
                        })
                      }
                      className="accent-[var(--ft-accent)] w-4 h-4 cursor-pointer"
                    />
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-xs text-[var(--ft-muted)]">
                      Timezone
                    </span>
                    <select
                      value={activeWidget.timezone || "local"}
                      onChange={(e) =>
                        updateWidget(activeWidget.id, {
                          timezone: e.target.value,
                        })
                      }
                      className="px-2.5 py-1.5 rounded-xl bg-white/5 border border-[var(--ft-border)] text-xs outline-none cursor-pointer"
                    >
                      {TIMEZONE_OPTIONS.map((tz) => (
                        <option key={tz.value} value={tz.value}>
                          {tz.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-xs text-[var(--ft-muted)]">
                      Date Format
                    </span>
                    <select
                      value={activeWidget.dateFormat || "short"}
                      onChange={(e) =>
                        updateWidget(activeWidget.id, {
                          dateFormat: e.target.value,
                        })
                      }
                      className="px-2.5 py-1.5 rounded-xl bg-white/5 border border-[var(--ft-border)] text-xs outline-none cursor-pointer"
                    >
                      <option value="short">Short (Wed, Dec 16)</option>
                      <option value="long">Long (Wednesday, December 16)</option>
                      <option value="numeric">Numeric (12/16/2026)</option>
                      <option value="hidden">Hidden</option>
                    </select>
                  </label>

                  <label className="flex items-center justify-between text-xs cursor-pointer">
                    <span className="text-[var(--ft-muted)]">
                      24-Hour Clock
                    </span>
                    <input
                      type="checkbox"
                      checked={Boolean(activeWidget.use24h)}
                      onChange={(e) =>
                        updateWidget(activeWidget.id, {
                          use24h: e.target.checked,
                        })
                      }
                      className="accent-[var(--ft-accent)] w-4 h-4 cursor-pointer"
                    />
                  </label>
                  <label className="flex items-center justify-between text-xs cursor-pointer">
                    <span className="text-[var(--ft-muted)]">Show Seconds</span>
                    <input
                      type="checkbox"
                      checked={activeWidget.showSeconds !== false}
                      onChange={(e) =>
                        updateWidget(activeWidget.id, {
                          showSeconds: e.target.checked,
                        })
                      }
                      className="accent-[var(--ft-accent)] w-4 h-4 cursor-pointer"
                    />
                  </label>

                  <div className="border-t border-[var(--ft-border)] pt-3 flex flex-col gap-2.5">
                    <span className="text-xs font-medium text-[var(--ft-muted)]">
                      Focus Timer Settings
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="flex flex-col gap-1">
                        <span className="text-[11px] text-[var(--ft-muted)]">
                          Focus (min)
                        </span>
                        <input
                          type="number"
                          min={1}
                          max={120}
                          value={activeWidget.focusMinutes ?? 25}
                          onChange={(e) =>
                            updateWidget(activeWidget.id, {
                              focusMinutes: Math.max(
                                1,
                                Math.min(
                                  120,
                                  parseInt(e.target.value, 10) || 25,
                                ),
                              ),
                            })
                          }
                          className="px-2.5 py-1.5 rounded-xl bg-white/5 border border-[var(--ft-border)] text-xs font-mono outline-none focus:border-[var(--ft-accent)]"
                        />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="text-[11px] text-[var(--ft-muted)]">
                          Break (min)
                        </span>
                        <input
                          type="number"
                          min={1}
                          max={60}
                          value={activeWidget.breakMinutes ?? 5}
                          onChange={(e) =>
                            updateWidget(activeWidget.id, {
                              breakMinutes: Math.max(
                                1,
                                Math.min(60, parseInt(e.target.value, 10) || 5),
                              ),
                            })
                          }
                          className="px-2.5 py-1.5 rounded-xl bg-white/5 border border-[var(--ft-border)] text-xs font-mono outline-none focus:border-[var(--ft-accent)]"
                        />
                      </label>
                    </div>

                    <label className="flex items-center justify-between text-xs cursor-pointer">
                      <span className="text-[var(--ft-muted)]">
                        Auto-Start Next Phase
                      </span>
                      <input
                        type="checkbox"
                        checked={Boolean(activeWidget.autoStartNext)}
                        onChange={(e) =>
                          updateWidget(activeWidget.id, {
                            autoStartNext: e.target.checked,
                          })
                        }
                        className="accent-[var(--ft-accent)] w-4 h-4 cursor-pointer"
                      />
                    </label>

                    <label className="flex items-center justify-between text-xs cursor-pointer">
                      <span className="text-[var(--ft-muted)]">
                        Completion Chime
                      </span>
                      <input
                        type="checkbox"
                        checked={activeWidget.soundEnabled !== false}
                        onChange={(e) =>
                          updateWidget(activeWidget.id, {
                            soundEnabled: e.target.checked,
                          })
                        }
                        className="accent-[var(--ft-accent)] w-4 h-4 cursor-pointer"
                      />
                    </label>
                  </div>
                </div>
              )}

              {activeWidget.type === "custom" && (
                <div className="flex flex-col gap-3">
                  <div className="p-2.5 rounded-xl bg-white/5 border border-[var(--ft-border)] flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[var(--ft-text)] truncate">
                        {activeBundle?.name || activeWidget.title || "Custom Widget"}
                      </span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-white/10 text-[var(--ft-muted)] shrink-0">
                        {activeBundle
                          ? `v${activeBundle.version || "1.0.0"}`
                          : activeWidget.devUrl
                            ? "Live Dev"
                            : "Sandboxed"}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1">
                      {(activeBundle?.permissions || []).length > 0 ? (
                        activeBundle.permissions.map((perm) => (
                          <span
                            key={perm}
                            className="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-200 border border-amber-500/25"
                          >
                            {perm}
                          </span>
                        ))
                      ) : (
                        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-200 border border-emerald-500/25">
                          Offline Sandboxed
                        </span>
                      )}
                    </div>

                    {activeWidget.devUrl && (
                      <div className="flex flex-col gap-1.5 pt-1 border-t border-[var(--ft-border)]">
                        <span className="text-[10px] uppercase tracking-wider text-[var(--ft-muted)]">
                          Local Dev URL
                        </span>
                        <input
                          type="url"
                          value={activeWidget.devUrl}
                          onChange={(e) =>
                            updateWidget(activeWidget.id, {
                              devUrl: e.target.value,
                            })
                          }
                          className="px-2.5 py-1.5 rounded-xl bg-white/5 border border-[var(--ft-border)] text-[11px] font-mono outline-none focus:border-[var(--ft-accent)]"
                        />
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              updateWidget(activeWidget.id, {
                                reloadNonce: (activeWidget.reloadNonce || 0) + 1,
                              })
                            }
                            className="ft-pressable py-1.5 px-2 rounded-xl bg-white/10 hover:bg-white/15 text-[11px] font-medium cursor-pointer"
                          >
                            Reload
                          </button>
                          <button
                            type="button"
                            disabled={devActionBusy}
                            onClick={async () => {
                              setDevActionBusy(true);
                              setDevActionStatus("");
                              try {
                                const bundled = await bundleFromDevUrl(
                                  activeWidget.devUrl,
                                  {
                                    name: activeWidget.title || "Dev Widget",
                                    defaultSize: {
                                      w: activeWidget.w,
                                      h: activeWidget.h,
                                    },
                                  },
                                );
                                await bundleDevWidget(activeWidget.id, bundled);
                                setDevActionStatus(
                                  `Bundled & saved "${bundled.name}" offline.`,
                                );
                              } catch (err) {
                                setDevActionStatus(
                                  err.message || "Failed to bundle dev URL.",
                                );
                              } finally {
                                setDevActionBusy(false);
                              }
                            }}
                            className="ft-pressable py-1.5 px-2 rounded-xl text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                            style={{
                              backgroundColor: "var(--ft-accent)",
                              color: "var(--ft-accent-fg)",
                            }}
                          >
                            {devActionBusy ? "Bundling..." : "Bundle & Save"}
                          </button>
                        </div>
                        {devActionStatus && (
                          <span className="text-[10px] text-[var(--ft-muted)]">
                            {devActionStatus}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Auto-generated Config Schema Controls */}
                  {(() => {
                    const schema = Array.isArray(activeBundle?.configSchema)
                      ? activeBundle.configSchema
                      : Array.isArray(activeWidget.configSchema)
                        ? activeWidget.configSchema
                        : [];
                    if (!schema.length) return null;
                    const currentSettings = activeWidget.customSettings || {};
                    const setSetting = (key, value) =>
                      updateWidget(activeWidget.id, {
                        customSettings: {
                          ...currentSettings,
                          [key]: value,
                        },
                      });

                    return (
                      <div className="flex flex-col gap-2.5 p-2.5 rounded-xl bg-white/5 border border-[var(--ft-border)]">
                        <span className="text-[11px] font-medium text-[var(--ft-muted)]">
                          Widget Settings (configSchema)
                        </span>
                        {schema.map((field) => {
                          if (!field?.key) return null;
                          const val =
                            currentSettings[field.key] !== undefined
                              ? currentSettings[field.key]
                              : field.default;
                          const fieldType = String(field.type || "text").toLowerCase();

                          if (fieldType === "toggle" || fieldType === "boolean") {
                            return (
                              <label
                                key={field.key}
                                className="flex items-center justify-between text-xs cursor-pointer"
                              >
                                <span className="text-[var(--ft-text)]">
                                  {field.label || field.key}
                                </span>
                                <input
                                  type="checkbox"
                                  checked={Boolean(val)}
                                  onChange={(e) =>
                                    setSetting(field.key, e.target.checked)
                                  }
                                  className="accent-[var(--ft-accent)] w-4 h-4 cursor-pointer"
                                />
                              </label>
                            );
                          }

                          if (fieldType === "select" && Array.isArray(field.options)) {
                            return (
                              <label key={field.key} className="flex flex-col gap-1">
                                <span className="text-[11px] text-[var(--ft-muted)]">
                                  {field.label || field.key}
                                </span>
                                <select
                                  value={val ?? ""}
                                  onChange={(e) =>
                                    setSetting(field.key, e.target.value)
                                  }
                                  className="px-2.5 py-1.5 rounded-xl bg-white/5 border border-[var(--ft-border)] text-xs outline-none focus:border-[var(--ft-accent)]"
                                >
                                  {field.options.map((opt) => {
                                    const optVal =
                                      typeof opt === "object" ? opt.value : opt;
                                    const optLabel =
                                      typeof opt === "object"
                                        ? opt.label || opt.value
                                        : opt;
                                    return (
                                      <option
                                        key={String(optVal)}
                                        value={optVal}
                                        className="bg-zinc-900 text-white"
                                      >
                                        {optLabel}
                                      </option>
                                    );
                                  })}
                                </select>
                              </label>
                            );
                          }

                          if (fieldType === "range") {
                            return (
                              <label key={field.key} className="flex flex-col gap-1">
                                <div className="flex items-center justify-between text-[11px]">
                                  <span className="text-[var(--ft-muted)]">
                                    {field.label || field.key}
                                  </span>
                                  <span className="font-mono text-[var(--ft-text)]">
                                    {val ?? 0}
                                  </span>
                                </div>
                                <input
                                  type="range"
                                  min={field.min ?? 0}
                                  max={field.max ?? 100}
                                  step={field.step ?? 1}
                                  value={Number(val ?? field.min ?? 0)}
                                  onChange={(e) =>
                                    setSetting(field.key, Number(e.target.value))
                                  }
                                  className="accent-[var(--ft-accent)] cursor-pointer"
                                />
                              </label>
                            );
                          }

                          if (fieldType === "color") {
                            return (
                              <label
                                key={field.key}
                                className="flex items-center justify-between gap-2 text-xs"
                              >
                                <span className="text-[var(--ft-muted)]">
                                  {field.label || field.key}
                                </span>
                                <input
                                  type="color"
                                  value={val || "#ffffff"}
                                  onChange={(e) =>
                                    setSetting(field.key, e.target.value)
                                  }
                                  className="w-8 h-6 rounded border border-[var(--ft-border)] bg-transparent cursor-pointer"
                                />
                              </label>
                            );
                          }

                          return (
                            <label key={field.key} className="flex flex-col gap-1">
                              <span className="text-[11px] text-[var(--ft-muted)]">
                                {field.label || field.key}
                              </span>
                              <input
                                type={
                                  fieldType === "number"
                                    ? "number"
                                    : fieldType === "url"
                                      ? "url"
                                      : "text"
                                }
                                min={field.min}
                                max={field.max}
                                step={field.step}
                                value={val ?? ""}
                                onChange={(e) =>
                                  setSetting(
                                    field.key,
                                    fieldType === "number"
                                      ? Number(e.target.value)
                                      : e.target.value,
                                  )
                                }
                                className="px-2.5 py-1.5 rounded-xl bg-white/5 border border-[var(--ft-border)] text-xs outline-none focus:border-[var(--ft-accent)]"
                              />
                            </label>
                          );
                        })}
                      </div>
                    );
                  })()}

                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => onOpenDevWidgets?.()}
                      className="ft-pressable py-1.5 px-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-[var(--ft-border)] text-[11px] font-medium cursor-pointer"
                    >
                      Widget Library
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateWidget(activeWidget.id, { customData: {} })
                      }
                      className="ft-pressable py-1.5 px-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-[var(--ft-border)] text-[11px] font-medium cursor-pointer"
                    >
                      Reset Data
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[var(--ft-border)]">
                <button
                  type="button"
                  onClick={() => duplicateWidget(activeWidget.id)}
                  className="ft-pressable flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-[var(--ft-border)] text-xs font-medium cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Duplicate
                </button>
                <button
                  type="button"
                  onClick={() => deleteWidget(activeWidget.id)}
                  className="ft-pressable flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-red-300 text-xs font-medium cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove
                </button>
              </div>
            </div>
          ) : activeTab === "layout" ? (
            <div className="flex flex-col gap-4">
              {isResizableBox && (
                <div className="grid grid-cols-2 gap-2">
                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] text-[var(--ft-muted)]">
                      Width (px)
                    </span>
                    <input
                      type="number"
                      min={minDims[0]}
                      max={1400}
                      value={Math.round(activeWidget.w ?? minDims[0])}
                      onChange={(e) => {
                        const { w } = clampWidgetSize(
                          activeWidget.type,
                          parseInt(e.target.value, 10) || minDims[0],
                          activeWidget.h,
                        );
                        updateWidget(activeWidget.id, { w });
                      }}
                      className="px-2.5 py-1.5 rounded-xl bg-white/5 border border-[var(--ft-border)] text-xs font-mono outline-none focus:border-[var(--ft-accent)]"
                    />
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] text-[var(--ft-muted)]">
                      Height (px)
                    </span>
                    <input
                      type="number"
                      min={minDims[1]}
                      max={1000}
                      value={Math.round(activeWidget.h ?? minDims[1])}
                      onChange={(e) => {
                        const { h } = clampWidgetSize(
                          activeWidget.type,
                          activeWidget.w,
                          parseInt(e.target.value, 10) || minDims[1],
                        );
                        updateWidget(activeWidget.id, { h });
                      }}
                      className="px-2.5 py-1.5 rounded-xl bg-white/5 border border-[var(--ft-border)] text-xs font-mono outline-none focus:border-[var(--ft-accent)]"
                    />
                  </label>
                </div>
              )}

              {activeWidget.type === "searchbar" && (
                <label className="flex flex-col gap-1">
                  <div className="flex justify-between text-xs text-[var(--ft-muted)]">
                    <span>Searchbar Width</span>
                    <span className="font-mono">
                      {activeWidget.w || 540}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min="280"
                    max="860"
                    step="10"
                    value={activeWidget.w || 540}
                    onChange={(e) =>
                      updateWidget(activeWidget.id, {
                        w: parseInt(e.target.value, 10),
                      })
                    }
                    className="accent-[var(--ft-accent)] cursor-pointer"
                  />
                </label>
              )}

              {(activeWidget.type === "link" || activeWidget.type === "dock") && (
                <label className="flex flex-col gap-1">
                  <div className="flex justify-between text-xs text-[var(--ft-muted)]">
                    <span>Icon Tile Size</span>
                    <span className="font-mono">
                      {activeWidget.iconSize ||
                        (activeWidget.type === "dock" ? 44 : 56)}
                      px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={activeWidget.type === "dock" ? "36" : "44"}
                    max={activeWidget.type === "dock" ? "68" : "96"}
                    step="4"
                    value={
                      activeWidget.iconSize ||
                      (activeWidget.type === "dock" ? 44 : 56)
                    }
                    onChange={(e) =>
                      updateWidget(activeWidget.id, {
                        iconSize: parseInt(e.target.value, 10),
                      })
                    }
                    className="accent-[var(--ft-accent)] cursor-pointer"
                  />
                </label>
              )}

              <div className="grid grid-cols-2 gap-2">
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] text-[var(--ft-muted)]">
                    X Position
                  </span>
                  <input
                    type="number"
                    min={0}
                    value={Math.round(activeWidget.x ?? 0)}
                    onChange={(e) =>
                      updateWidget(activeWidget.id, {
                        x: Math.max(0, parseInt(e.target.value, 10) || 0),
                      })
                    }
                    className="px-2.5 py-1.5 rounded-xl bg-white/5 border border-[var(--ft-border)] text-xs font-mono outline-none focus:border-[var(--ft-accent)]"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-[11px] text-[var(--ft-muted)]">
                    Y Position
                  </span>
                  <input
                    type="number"
                    min={0}
                    value={Math.round(activeWidget.y ?? 0)}
                    onChange={(e) =>
                      updateWidget(activeWidget.id, {
                        y: Math.max(0, parseInt(e.target.value, 10) || 0),
                      })
                    }
                    className="px-2.5 py-1.5 rounded-xl bg-white/5 border border-[var(--ft-border)] text-xs font-mono outline-none focus:border-[var(--ft-accent)]"
                  />
                </label>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-[var(--ft-muted)]">
                  Layer (Z: {activeWidget.zIndex ?? 1})
                </span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      updateWidget(activeWidget.id, {
                        zIndex: Math.max(1, (activeWidget.zIndex ?? 1) - 1),
                      })
                    }
                    className="ft-pressable px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-[var(--ft-border)] text-xs cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateWidget(activeWidget.id, {
                        zIndex: Math.min(30, (activeWidget.zIndex ?? 1) + 1),
                      })
                    }
                    className="ft-pressable px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-[var(--ft-border)] text-xs cursor-pointer"
                  >
                    Front
                  </button>
                </div>
              </div>

              {/* Responsive Anchor Pin (3x3 Matrix) */}
              <div className="flex items-center justify-between gap-2 border-t border-[var(--ft-border)] pt-3">
                <div className="flex flex-col">
                  <span className="text-xs text-[var(--ft-muted)]">
                    Responsive Anchor
                  </span>
                  <span className="text-[10px] text-[var(--ft-muted)] opacity-75">
                    {(activeWidget.anchor?.vertical || "top").toUpperCase()} ·{" "}
                    {(activeWidget.anchor?.horizontal || "left").toUpperCase()}
                  </span>
                </div>
                <div
                  role="group"
                  aria-label="Responsive anchor alignment"
                  className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-white/5 border border-[var(--ft-border)]"
                >
                  {["top", "center", "bottom"].map((v) =>
                    ["left", "center", "right"].map((h) => {
                      const active =
                        (activeWidget.anchor?.horizontal || "left") === h &&
                        (activeWidget.anchor?.vertical || "top") === v;
                      return (
                        <button
                          key={`${v}-${h}`}
                          type="button"
                          title={`Pin ${v} ${h}`}
                          aria-label={`Anchor ${v} ${h}`}
                          onClick={() => updateAnchorPin(h, v)}
                          className={`ft-pressable w-4 h-4 rounded flex items-center justify-center cursor-pointer ${
                            active
                              ? "bg-[var(--ft-accent)]"
                              : "bg-white/10 hover:bg-white/25"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              active
                                ? "bg-[var(--ft-accent-fg)]"
                                : "bg-transparent"
                            }`}
                          />
                        </button>
                      );
                    }),
                  )}
                </div>
              </div>

              {activeDef?.supportsContainerModes !== false && (
                <>
                  <label className="flex flex-col gap-1">
                    <div className="flex justify-between text-xs text-[var(--ft-muted)]">
                      <span>Corner Radius</span>
                      <span className="font-mono">{widgetStyle.radius}px</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="32"
                      step="2"
                      value={widgetStyle.radius}
                      onChange={(e) =>
                        updateStyle({ radius: parseInt(e.target.value, 10) })
                      }
                      className="accent-[var(--ft-accent)] cursor-pointer"
                    />
                  </label>

                  <div>
                    <span className="text-xs text-[var(--ft-muted)] block mb-1.5">
                      Elevation Shadow
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {[
                        { id: "none", label: "None" },
                        { id: "soft", label: "Soft" },
                        { id: "deep", label: "Deep" },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => updateStyle({ shadow: opt.id })}
                          className={`ft-pressable py-1.5 px-2 rounded-lg text-xs font-medium border cursor-pointer ${
                            widgetStyle.shadow === opt.id
                              ? "border-[var(--ft-accent)] bg-[var(--ft-accent-soft)] text-[var(--ft-text)]"
                              : "border-[var(--ft-border)] bg-white/5 text-[var(--ft-muted)]"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {activeDef?.supportsHeader && (
                <label className="flex items-center justify-between text-xs cursor-pointer pt-1">
                  <span className="text-[var(--ft-muted)]">
                    Show Header Bar
                  </span>
                  <input
                    type="checkbox"
                    checked={widgetStyle.showHeader !== false}
                    onChange={(e) =>
                      updateStyle({ showHeader: e.target.checked })
                    }
                    className="accent-[var(--ft-accent)] w-4 h-4 cursor-pointer"
                  />
                </label>
              )}
            </div>
          ) : (
            /* Style & Glass Tab */
            <div className="flex flex-col gap-4">
              {activeDef?.supportsContainerModes !== false && (
                <>
                  {/* Container Mode */}
                  <div>
                    <span className="text-xs font-medium text-[var(--ft-muted)] block mb-1.5">
                      Container Mode
                    </span>
                    <div className="grid grid-cols-5 gap-1">
                      {CONTAINER_MODES.map((mode) => (
                        <button
                          key={mode.id}
                          type="button"
                          onClick={() => updateStyle({ containerMode: mode.id })}
                          className={`ft-pressable py-1.5 px-1 rounded-lg text-[10px] font-medium border cursor-pointer ${
                            (widgetStyle.containerMode || "glass") === mode.id
                              ? "border-[var(--ft-accent)] bg-[var(--ft-accent-soft)] text-[var(--ft-text)]"
                              : "border-[var(--ft-border)] bg-white/5 text-[var(--ft-muted)]"
                          }`}
                        >
                          {mode.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Font Family Override */}
                  <label className="flex flex-col gap-1">
                    <span className="text-xs text-[var(--ft-muted)]">
                      Widget Font
                    </span>
                    <select
                      value={widgetStyle.fontFamily || ""}
                      onChange={(e) =>
                        updateStyle({ fontFamily: e.target.value })
                      }
                      className="px-2.5 py-1.5 rounded-xl bg-white/5 border border-[var(--ft-border)] text-xs outline-none cursor-pointer"
                    >
                      <option value="">Inherit Global Theme</option>
                      {FONT_PRESETS.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  {/* Typography Sizes */}
                  <label className="flex flex-col gap-1">
                    <div className="flex justify-between text-xs text-[var(--ft-muted)]">
                      <span>Content Text Size</span>
                      <span className="font-mono">
                        {widgetStyle.textSize
                          ? `${widgetStyle.textSize}px`
                          : "Auto"}
                      </span>
                    </div>
                    <input
                      type="range"
                      min="11"
                      max="40"
                      step="1"
                      value={widgetStyle.textSize ?? 15}
                      onChange={(e) =>
                        updateStyle({ textSize: parseInt(e.target.value, 10) })
                      }
                      className="accent-[var(--ft-accent)] cursor-pointer"
                    />
                  </label>

                  {activeDef?.supportsHeader && (
                    <label className="flex flex-col gap-1">
                      <div className="flex justify-between text-xs text-[var(--ft-muted)]">
                        <span>Header Text Size</span>
                        <span className="font-mono">
                          {widgetStyle.headerSize ?? 11}px
                        </span>
                      </div>
                      <input
                        type="range"
                        min="9"
                        max="20"
                        step="1"
                        value={widgetStyle.headerSize ?? 11}
                        onChange={(e) =>
                          updateStyle({
                            headerSize: parseInt(e.target.value, 10),
                          })
                        }
                        className="accent-[var(--ft-accent)] cursor-pointer"
                      />
                    </label>
                  )}

                  {/* Glass Opacity & Blur */}
                  <label className="flex flex-col gap-1">
                    <div className="flex justify-between text-xs text-[var(--ft-muted)]">
                      <span>Glass Surface Opacity</span>
                      <span className="font-mono">
                        {Math.round((widgetStyle.bgOpacity ?? 0.58) * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="0.96"
                      step="0.04"
                      value={widgetStyle.bgOpacity ?? 0.58}
                      onChange={(e) =>
                        updateStyle({ bgOpacity: parseFloat(e.target.value) })
                      }
                      className="accent-[var(--ft-accent)] cursor-pointer"
                    />
                  </label>

                  <label className="flex flex-col gap-1">
                    <div className="flex justify-between text-xs text-[var(--ft-muted)]">
                      <span>Glass Blur</span>
                      <span className="font-mono">
                        {widgetStyle.blur !== null &&
                        widgetStyle.blur !== undefined
                          ? `${widgetStyle.blur}px`
                          : "Global"}
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="36"
                      step="2"
                      value={widgetStyle.blur ?? theme.blur ?? 18}
                      onChange={(e) =>
                        updateStyle({ blur: parseInt(e.target.value, 10) })
                      }
                      className="accent-[var(--ft-accent)] cursor-pointer"
                    />
                  </label>

                  {/* Border Width */}
                  <label className="flex flex-col gap-1">
                    <div className="flex justify-between text-xs text-[var(--ft-muted)]">
                      <span>Border Width</span>
                      <span className="font-mono">
                        {widgetStyle.borderWidth ?? 1}px
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="4"
                      step="1"
                      value={widgetStyle.borderWidth ?? 1}
                      onChange={(e) =>
                        updateStyle({
                          borderWidth: parseInt(e.target.value, 10),
                        })
                      }
                      className="accent-[var(--ft-accent)] cursor-pointer"
                    />
                  </label>

                  {/* Surface Color */}
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-xs text-[var(--ft-muted)]">
                      <span>Surface Color</span>
                      {widgetStyle.surfaceColor && (
                        <button
                          type="button"
                          onClick={() => updateStyle({ surfaceColor: "" })}
                          className="text-[11px] hover:text-[var(--ft-text)] cursor-pointer"
                        >
                          Auto
                        </button>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {COLOR_QUICK_SWATCHES.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          aria-label={`Surface color ${hex}`}
                          onClick={() => updateStyle({ surfaceColor: hex })}
                          className={`ft-pressable w-6 h-6 rounded-full border cursor-pointer ${
                            widgetStyle.surfaceColor === hex
                              ? "border-white scale-110"
                              : "border-white/20"
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                      <input
                        type="color"
                        aria-label="Custom surface color"
                        value={widgetStyle.surfaceColor || "#0f172a"}
                        onChange={(e) =>
                          updateStyle({ surfaceColor: e.target.value })
                        }
                        className="w-6 h-6 rounded-full bg-transparent border border-white/25 cursor-pointer"
                      />
                    </div>
                  </div>

                  {/* Text & Border Colors */}
                  <div className="grid grid-cols-2 gap-2">
                    <div className="flex items-center justify-between p-2 rounded-xl bg-white/5 border border-[var(--ft-border)]">
                      <span className="text-xs text-[var(--ft-muted)]">
                        Text
                      </span>
                      <div className="flex items-center gap-1.5">
                        {widgetStyle.textColor && (
                          <button
                            type="button"
                            onClick={() => updateStyle({ textColor: "" })}
                            className="text-[10px] text-[var(--ft-muted)] hover:text-white cursor-pointer"
                          >
                            Reset
                          </button>
                        )}
                        <input
                          type="color"
                          aria-label="Widget text color"
                          value={widgetStyle.textColor || "#f1f5f9"}
                          onChange={(e) =>
                            updateStyle({ textColor: e.target.value })
                          }
                          className="w-6 h-6 rounded bg-transparent cursor-pointer"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between p-2 rounded-xl bg-white/5 border border-[var(--ft-border)]">
                      <span className="text-xs text-[var(--ft-muted)]">
                        Border
                      </span>
                      <div className="flex items-center gap-1.5">
                        {widgetStyle.borderColor && (
                          <button
                            type="button"
                            onClick={() => updateStyle({ borderColor: "" })}
                            className="text-[10px] text-[var(--ft-muted)] hover:text-white cursor-pointer"
                          >
                            Reset
                          </button>
                        )}
                        <input
                          type="color"
                          aria-label="Widget border color"
                          value={widgetStyle.borderColor || "#94a3b8"}
                          onChange={(e) =>
                            updateStyle({ borderColor: e.target.value })
                          }
                          className="w-6 h-6 rounded bg-transparent cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>
                </>
              )}

              {/* Accent Color */}
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-white/5 border border-[var(--ft-border)]">
                <span className="text-xs text-[var(--ft-muted)]">
                  {activeWidget.type === "anchor3d"
                    ? "3D Model Color"
                    : "Widget Accent"}
                </span>
                <div className="flex items-center gap-2">
                  {widgetStyle.accentColor && (
                    <button
                      type="button"
                      onClick={() => updateStyle({ accentColor: "" })}
                      className="text-[11px] text-[var(--ft-muted)] hover:text-white cursor-pointer"
                    >
                      Auto
                    </button>
                  )}
                  <input
                    type="color"
                    aria-label="Widget accent color"
                    value={widgetStyle.accentColor || resolved.accent}
                    onChange={(e) =>
                      updateStyle({ accentColor: e.target.value })
                    }
                    className="w-7 h-6 rounded bg-transparent cursor-pointer"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-2 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    applyStyleToAllWidgets(activeWidget.style, "glass")
                  }
                  className="ft-pressable py-2 px-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-[var(--ft-border)] text-[11px] font-medium cursor-pointer"
                >
                  Sync Glass & Colors to All
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      applyStyleToAllWidgets(activeWidget.style, "all")
                    }
                    className="ft-pressable py-2 px-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-[var(--ft-border)] text-[11px] font-medium cursor-pointer"
                  >
                    Sync Full Style
                  </button>
                  <button
                    type="button"
                    onClick={resetWidgetStyle}
                    className="ft-pressable py-2 px-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-[var(--ft-border)] text-[11px] font-medium cursor-pointer"
                  >
                    Reset Style
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </aside>
    </Draggable>
  );
};

export default EditInspector;

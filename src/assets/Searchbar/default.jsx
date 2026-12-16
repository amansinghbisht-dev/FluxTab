import { useState } from "react";
import { Search, Command } from "lucide-react";
import DraggableWrapper from "../../components/DraggableWrapper";
import { useDashboard } from "../../context/useDashboard";
import { getWidgetShellStyle } from "../../utils/widgetStyles";

const DefaultSearchbar = ({
  id,
  initialX,
  initialY,
  initialW,
  zIndex,
  showHints = true,
  showCommandHint = true,
  openInNewTab = false,
  placeholder = "",
  pillShape = false,
  searchStyle, // "card" | "pill" | "underline" | "command"
  widgetStyle,
  onGuidesChange,
}) => {
  const {
    searchEngines,
    defaultEngine,
    setDefaultEngine,
    updateWidget,
    uiMode,
  } = useDashboard();
  const isEditing = uiMode === "edit";
  const [value, setValue] = useState("");

  const effectiveStyle = searchStyle || (pillShape ? "pill" : "card");
  const isUnderline =
    effectiveStyle === "underline" ||
    widgetStyle?.containerMode === "frameless";
  const isPill = effectiveStyle === "pill" || (pillShape && !isUnderline);
  const isCommand = effectiveStyle === "command";

  const trimmed = value.trim();
  const firstToken = trimmed ? trimmed.split(/\s+/)[0].toLowerCase() : "";
  const activeEngine = searchEngines.find(
    (engine) => engine.snippet === firstToken,
  );
  const fallbackEngine =
    searchEngines.find((engine) => engine.snippet === defaultEngine) ||
    searchEngines[0];

  const shellStyle = getWidgetShellStyle(widgetStyle);
  const targetWidth = initialW || 540;
  const textSize = widgetStyle?.textSize;

  const navigateTarget = (url) => {
    if (openInNewTab) {
      window.open(url, "_blank", "noopener,noreferrer");
    } else {
      window.location.assign(url);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key !== "Enter") return;
    if (!trimmed) return;

    const restOfQuery = trimmed.slice(firstToken.length).trim();

    if (activeEngine) {
      if (!restOfQuery) {
        navigateTarget(activeEngine.homeLink);
      } else {
        navigateTarget(
          `${activeEngine.homeLink}${activeEngine.searchTag}${encodeURIComponent(restOfQuery)}`,
        );
      }
      return;
    }

    if (fallbackEngine) {
      navigateTarget(
        `${fallbackEngine.homeLink}${fallbackEngine.searchTag}${encodeURIComponent(trimmed)}`,
      );
    } else {
      navigateTarget(
        `https://www.bing.com/search?q=${encodeURIComponent(trimmed)}`,
      );
    }
  };

  const handleDragStop = (event, data) => {
    updateWidget(id, { x: data.x, y: data.y });
  };

  const applySnippet = (snippet) => {
    setValue(`${snippet} `);
  };

  const resolvedPlaceholder =
    placeholder?.trim() ||
    `Search ${fallbackEngine?.name || "web"} or type "yt ..." `;

  return (
    <DraggableWrapper
      defaultPosition={{ x: initialX ?? 0, y: initialY ?? 0 }}
      onStop={handleDragStop}
      onGuidesChange={onGuidesChange}
      id={id}
      zIndex={zIndex}
    >
      <div
        className={`flex flex-col gap-2 ${
          isUnderline && isEditing
            ? "ft-edit-frameless-outline rounded-2xl p-1"
            : ""
        }`}
        style={{
          width: `min(88vw, ${targetWidth}px)`,
        }}
      >
        <div
          style={{
            ...shellStyle,
            ...(isPill && !isUnderline ? { borderRadius: "9999px" } : {}),
            ...(isUnderline
              ? {
                  borderRadius: "0px",
                  borderBottomWidth: "1px",
                  borderBottomStyle: "solid",
                  borderBottomColor: "var(--ft-border)",
                }
              : {}),
          }}
          className={`flex items-center w-full px-4 py-3 ft-widget-shell ${
            isPill ? "rounded-full" : "rounded-2xl"
          } shadow-2xl cursor-grab active:cursor-grabbing ${
            isUnderline ? "ft-widget-frameless px-1" : ""
          }`}
        >
          <Search className="w-5 h-5 text-[var(--ft-muted)] mr-3 shrink-0" />

          {isCommand && !activeEngine && searchEngines.length > 0 && (
            <select
              aria-label="Quick search engine selector"
              value={defaultEngine}
              onChange={(e) => setDefaultEngine(e.target.value)}
              className="no-drag mr-2.5 px-2 py-0.5 rounded-lg bg-[var(--ft-accent-soft)] text-[var(--ft-accent)] text-xs font-semibold outline-none cursor-pointer shrink-0"
            >
              {searchEngines.map((eng) => (
                <option key={eng.snippet} value={eng.snippet}>
                  {eng.name || eng.snippet.toUpperCase()}
                </option>
              ))}
            </select>
          )}

          {activeEngine && (
            <span
              className="mr-2 px-2 py-0.5 rounded-md text-xs font-semibold shrink-0"
              style={{
                backgroundColor:
                  shellStyle["--ft-accent-soft"] || "var(--ft-accent-soft)",
                color: shellStyle["--ft-accent"] || "var(--ft-accent)",
              }}
            >
              {activeEngine.name || activeEngine.snippet.toUpperCase()}
            </span>
          )}

          <input
            type="text"
            data-fluxtab-search-input="true"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={resolvedPlaceholder}
            aria-label="Smart Search"
            style={textSize ? { fontSize: `${textSize}px` } : undefined}
            className="w-full h-full bg-transparent border-none outline-none text-[var(--ft-text)] placeholder:text-[var(--ft-muted)] text-base sm:text-lg font-medium no-drag"
            autoComplete="off"
            spellCheck="false"
            onKeyDown={handleKeyDown}
          />

          {showCommandHint && (
            <div
              className="hidden sm:flex items-center justify-center px-2 py-1 ml-3 bg-white/5 rounded-md border border-[var(--ft-border)] shrink-0"
              title="Type snippet + query (e.g. yt music) · Press / to focus"
            >
              <Command className="w-3 h-3 text-[var(--ft-muted)]" />
            </div>
          )}
        </div>

        {showHints && searchEngines.length > 0 && (
          <div className="flex items-center gap-1.5 flex-wrap px-1 no-drag">
            {searchEngines.map((engine) => (
              <button
                key={engine.snippet}
                type="button"
                onClick={() => applySnippet(engine.snippet)}
                style={{ backgroundColor: "var(--ft-chip-bg)" }}
                className="ft-pressable px-2 py-0.5 rounded-full text-[11px] font-medium hover:brightness-110 border border-[var(--ft-border)] text-[var(--ft-muted)] hover:text-[var(--ft-text)] cursor-pointer"
                title={`Search ${engine.name || engine.homeLink} with "${engine.snippet} ..."`}
              >
                <span
                  className="font-mono"
                  style={{
                    color: shellStyle["--ft-accent"] || "var(--ft-accent)",
                  }}
                >
                  {engine.snippet}
                </span>{" "}
                {engine.name || ""}
              </button>
            ))}
          </div>
        )}
      </div>
    </DraggableWrapper>
  );
};

DefaultSearchbar.displayName = "DefaultSearchbar";

export default DefaultSearchbar;

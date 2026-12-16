import { useCallback, useEffect, useRef, useState } from "react";
import DraggableWrapper from "../../components/DraggableWrapper";
import WidgetFrame from "../../components/WidgetFrame";
import { useDashboard } from "../../context/useDashboard";
import { WIDGET_MIN_SIZES, clampWidgetSize } from "../../constants/widgetSizes";
import { snapToGrid } from "../../utils/layoutHelpers";
import { getWidgetHeaderMetrics } from "../../utils/widgetStyles";

const LINE_HEIGHT_MAP = {
  compact: 1.35,
  normal: 1.6,
  relaxed: 1.9,
};

const STICKY_TINTS = {
  amber: {
    surfaceColor: "#fef08a",
    textColor: "#422006",
    borderColor: "rgba(234, 179, 8, 0.45)",
    bgOpacity: 0.9,
  },
  mint: {
    surfaceColor: "#bbf7d0",
    textColor: "#052e16",
    borderColor: "rgba(34, 197, 94, 0.4)",
    bgOpacity: 0.9,
  },
  sky: {
    surfaceColor: "#bae6fd",
    textColor: "#0c4a6e",
    borderColor: "rgba(56, 189, 248, 0.4)",
    bgOpacity: 0.9,
  },
  rose: {
    surfaceColor: "#fecdd3",
    textColor: "#4c0519",
    borderColor: "rgba(244, 63, 94, 0.38)",
    bgOpacity: 0.9,
  },
};

function renderInlineMarkdown(text) {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("`") && part.endsWith("`") && part.length >= 2) {
      return (
        <code
          key={idx}
          className="px-1 py-0.5 rounded bg-black/25 font-mono text-[0.88em]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith("**") && part.endsWith("**") && part.length >= 4) {
      return (
        <strong key={idx} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("*") && part.endsWith("*") && part.length >= 2) {
      return (
        <em key={idx} className="italic">
          {part.slice(1, -1)}
        </em>
      );
    }
    return part;
  });
}

function MarkdownPreview({ text, textSize, textAlign, lineHeight }) {
  const lines = (text || "").split("\n");
  if (!text?.trim()) {
    return (
      <p className="italic text-[var(--ft-muted)] text-sm">
        Nothing to preview yet...
      </p>
    );
  }
  return (
    <div
      style={{
        ...(textSize ? { fontSize: `${textSize}px` } : {}),
        textAlign,
        lineHeight: LINE_HEIGHT_MAP[lineHeight] ?? 1.6,
      }}
      className="flex flex-col gap-1 text-sm text-[var(--ft-text)]"
    >
      {lines.map((line, idx) => {
        if (line.startsWith("### ")) {
          return (
            <h4 key={idx} className="font-semibold text-[1.05em] mt-1">
              {renderInlineMarkdown(line.slice(4))}
            </h4>
          );
        }
        if (line.startsWith("## ")) {
          return (
            <h3 key={idx} className="font-semibold text-[1.15em] mt-1">
              {renderInlineMarkdown(line.slice(3))}
            </h3>
          );
        }
        if (line.startsWith("# ")) {
          return (
            <h2 key={idx} className="font-bold text-[1.3em] mt-1">
              {renderInlineMarkdown(line.slice(2))}
            </h2>
          );
        }
        if (/^\s*[-*]\s+\[[ xX]\]\s+/.test(line)) {
          const checked = /^\s*[-*]\s+\[[xX]\]/.test(line);
          const body = line.replace(/^\s*[-*]\s+\[[ xX]\]\s+/, "");
          return (
            <div key={idx} className="flex items-start gap-2">
              <span
                className="mt-1 w-3.5 h-3.5 rounded border shrink-0 flex items-center justify-center text-[9px]"
                style={
                  checked
                    ? {
                        backgroundColor: "var(--ft-accent)",
                        borderColor: "var(--ft-accent)",
                        color: "var(--ft-accent-fg)",
                      }
                    : { borderColor: "var(--ft-muted)" }
                }
              >
                {checked ? "✓" : ""}
              </span>
              <span className={checked ? "line-through text-[var(--ft-muted)]" : ""}>
                {renderInlineMarkdown(body)}
              </span>
            </div>
          );
        }
        if (/^\s*[-*]\s+/.test(line)) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="text-[var(--ft-accent)]">•</span>
              <span>{renderInlineMarkdown(line.replace(/^\s*[-*]\s+/, ""))}</span>
            </div>
          );
        }
        if (!line.trim()) {
          return <div key={idx} className="h-2" />;
        }
        return <p key={idx}>{renderInlineMarkdown(line)}</p>;
      })}
    </div>
  );
}

const DefaultNotepad = ({
  id,
  initialX,
  initialY,
  initialW,
  initialH,
  zIndex,
  title,
  content,
  notepadStyle = "glass", // "glass" | "sticky" | "markdown" | "code"
  stickyColor = "amber",
  scrollMode = false,
  textAlign = "left",
  lineHeight = "normal",
  widgetStyle,
  onGuidesChange,
}) => {
  const textareaRef = useRef(null);
  const prevContentRef = useRef(content || "");
  const [text, setText] = useState(content || "");
  const [mdPreview, setMdPreview] = useState(false);

  const [minW, minH] = WIDGET_MIN_SIZES.notepad;
  const [liveSize, setLiveSize] = useState(null);
  const [minHeight, setMinHeight] = useState(minH);
  const { updateWidget, settings } = useDashboard();
  const gridSnap = settings?.gridSnap || 0;

  useEffect(() => {
    const nextExternal = content || "";
    if (nextExternal !== prevContentRef.current) {
      prevContentRef.current = nextExternal;
      setText(nextExternal);
    }
  }, [content]);

  const baseH = Math.max(initialH || 180, minH);
  const size = liveSize ?? {
    width: Math.max(initialW || 250, minW),
    height: baseH,
  };

  // Apply sticky-note tint defaults unless user explicitly overrode colors
  const stickyPreset = STICKY_TINTS[stickyColor] || STICKY_TINTS.amber;
  const effectiveStyle =
    notepadStyle === "sticky" && widgetStyle?.containerMode !== "frameless"
      ? {
          ...stickyPreset,
          ...(widgetStyle || {}),
          surfaceColor: widgetStyle?.surfaceColor || stickyPreset.surfaceColor,
          textColor: widgetStyle?.textColor || stickyPreset.textColor,
          borderColor: widgetStyle?.borderColor || stickyPreset.borderColor,
          bgOpacity: widgetStyle?.bgOpacity ?? stickyPreset.bgOpacity,
          "--ft-header": "rgba(0, 0, 0, 0.08)",
          "--ft-muted": widgetStyle?.textColor || stickyPreset.textColor,
        }
      : notepadStyle === "code"
        ? { fontFamily: "mono", ...(widgetStyle || {}) }
        : widgetStyle;

  const header = getWidgetHeaderMetrics(effectiveStyle);
  const isFrameless = effectiveStyle?.containerMode === "frameless";
  const textSize = effectiveStyle?.textSize;

  const adjustSize = useCallback(() => {
    if (scrollMode || (notepadStyle === "markdown" && mdPreview)) {
      setMinHeight(minH);
      return;
    }
    const textarea = textareaRef.current;
    if (!textarea) return;

    textarea.style.height = "0px";
    const requiredTextHeight = textarea.scrollHeight;
    textarea.style.height = "100%";

    const headerOffset = !isFrameless && header.showHeader ? header.height : 12;
    const totalRequired = requiredTextHeight + headerOffset;
    const nextMin = Math.max(minH, totalRequired);

    setMinHeight((prev) => (prev === nextMin ? prev : nextMin));

    setLiveSize((prev) => {
      if (prev) {
        const nextHeight = Math.max(prev.height, totalRequired);
        return nextHeight === prev.height
          ? prev
          : { width: prev.width, height: nextHeight };
      }
      return prev;
    });

    if (totalRequired > baseH) {
      updateWidget(id, { h: totalRequired }, { skipHistory: true });
    }
  }, [
    baseH,
    header.height,
    header.showHeader,
    id,
    isFrameless,
    mdPreview,
    minH,
    notepadStyle,
    scrollMode,
    updateWidget,
  ]);

  const handleResize = (event, { size: newSize }) => {
    setLiveSize(newSize);
    if (!scrollMode) {
      requestAnimationFrame(adjustSize);
    }
  };

  useEffect(() => {
    const savedContent = content ?? "";
    if (text === savedContent) return;

    const timer = setTimeout(() => {
      prevContentRef.current = text;
      const nextH = scrollMode ? size.height : Math.max(size.height, minHeight);
      updateWidget(id, { content: text, h: nextH });
    }, 500);

    return () => clearTimeout(timer);
  }, [text, content, id, size.height, minHeight, scrollMode, updateWidget]);

  useEffect(() => {
    const frame = requestAnimationFrame(adjustSize);
    return () => cancelAnimationFrame(frame);
  }, [
    content,
    textSize,
    lineHeight,
    scrollMode,
    isFrameless,
    notepadStyle,
    mdPreview,
    adjustSize,
  ]);

  const handleResizeStop = (event, { size: newSize }) => {
    setLiveSize(null);
    const snapped = clampWidgetSize(
      "notepad",
      gridSnap ? snapToGrid(newSize.width, gridSnap) : newSize.width,
      gridSnap ? snapToGrid(newSize.height, gridSnap) : newSize.height,
    );
    updateWidget(id, { w: snapped.w, h: snapped.h });
  };

  const handleDragStop = (event, data) => {
    updateWidget(id, { x: data.x, y: data.y });
  };

  const maxW =
    typeof window !== "undefined"
      ? Math.max(minW, window.innerWidth - (initialX ?? 0) - 16)
      : 1400;
  const maxH =
    typeof window !== "undefined"
      ? Math.max(minHeight, window.innerHeight - (initialY ?? 0) - 16)
      : 1000;

  const lineCount = Math.max(1, text.split("\n").length);

  const headerRight =
    notepadStyle === "markdown" ? (
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => setMdPreview(false)}
          className={`ft-pressable px-2 py-0.5 rounded text-[10px] font-medium cursor-pointer ${
            !mdPreview
              ? "bg-[var(--ft-accent-soft)] text-[var(--ft-accent)]"
              : "text-[var(--ft-muted)] hover:text-[var(--ft-text)]"
          }`}
        >
          Write
        </button>
        <button
          type="button"
          onClick={() => setMdPreview(true)}
          className={`ft-pressable px-2 py-0.5 rounded text-[10px] font-medium cursor-pointer ${
            mdPreview
              ? "bg-[var(--ft-accent-soft)] text-[var(--ft-accent)]"
              : "text-[var(--ft-muted)] hover:text-[var(--ft-text)]"
          }`}
        >
          Preview
        </button>
      </div>
    ) : null;

  return (
    <DraggableWrapper
      defaultPosition={{ x: initialX ?? 0, y: initialY ?? 0 }}
      onStop={handleDragStop}
      onGuidesChange={onGuidesChange}
      id={id}
      zIndex={zIndex}
    >
      <WidgetFrame
        id={id}
        title={title}
        defaultTitle={
          notepadStyle === "code"
            ? "Scratch.txt"
            : notepadStyle === "markdown"
              ? "Markdown"
              : "Notepad"
        }
        headerRight={headerRight}
        editableTitle
        onTitleChange={(nextTitle) => updateWidget(id, { title: nextTitle })}
        widgetStyle={effectiveStyle}
        framelessHoverActions
        resizableProps={{
          width: size.width,
          height: size.height,
          minConstraints: [minW, scrollMode ? minH : minHeight],
          maxConstraints: [maxW, maxH],
          onResize: handleResize,
          onResizeStop: handleResizeStop,
        }}
      >
        {notepadStyle === "markdown" && mdPreview ? (
          <div
            className={`flex-1 p-4 overflow-y-auto ft-scroll no-drag ${
              isFrameless ? "pt-7" : ""
            }`}
          >
            <MarkdownPreview
              text={text}
              textSize={textSize}
              textAlign={textAlign}
              lineHeight={lineHeight}
            />
          </div>
        ) : notepadStyle === "code" ? (
          <div
            className={`flex-1 flex min-h-0 no-drag ${
              isFrameless ? "pt-7" : ""
            }`}
          >
            <div
              aria-hidden="true"
              style={{
                ...(textSize ? { fontSize: `${textSize}px` } : {}),
                lineHeight: LINE_HEIGHT_MAP[lineHeight] ?? 1.6,
              }}
              className="py-4 pl-3 pr-2 text-right font-mono text-xs text-[var(--ft-muted)] opacity-60 select-none border-r border-[var(--ft-border)] shrink-0 overflow-hidden"
            >
              {Array.from({ length: lineCount }).map((_, idx) => (
                <div key={idx}>{idx + 1}</div>
              ))}
            </div>
            <textarea
              ref={textareaRef}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                if (!scrollMode) {
                  requestAnimationFrame(adjustSize);
                }
              }}
              style={{
                ...(textSize ? { fontSize: `${textSize}px` } : {}),
                textAlign,
                lineHeight: LINE_HEIGHT_MAP[lineHeight] ?? 1.6,
              }}
              className={`w-full h-full p-4 pl-3 bg-transparent resize-none no-drag outline-none font-mono text-xs sm:text-sm text-[var(--ft-text)] placeholder:text-[var(--ft-muted)] block ${
                scrollMode ? "overflow-y-auto ft-scroll" : "overflow-hidden"
              }`}
              placeholder="// Code or scratch notes..."
              spellCheck="false"
            />
          </div>
        ) : (
          <textarea
            ref={textareaRef}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              if (!scrollMode) {
                requestAnimationFrame(adjustSize);
              }
            }}
            style={{
              ...(textSize ? { fontSize: `${textSize}px` } : {}),
              textAlign,
              lineHeight: LINE_HEIGHT_MAP[lineHeight] ?? 1.6,
            }}
            className={`w-full h-full p-4 bg-transparent resize-none no-drag outline-none text-[var(--ft-text)] placeholder:text-[var(--ft-muted)] font-medium block ${
              isFrameless ? "pt-7" : ""
            } ${scrollMode ? "overflow-y-auto ft-scroll" : "overflow-hidden"}`}
            placeholder="Jot down some notes..."
            spellCheck="false"
          />
        )}
      </WidgetFrame>
    </DraggableWrapper>
  );
};

export default DefaultNotepad;

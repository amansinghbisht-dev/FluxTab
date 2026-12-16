import { useCallback, useEffect, useRef, useState } from "react";
import DraggableWrapper from "../../components/DraggableWrapper";
import ResizableWrapper from "../../components/ResizableWrapper";
import { useDashboard } from "../../context/useDashboard";
import { WIDGET_MIN_SIZES, clampWidgetSize } from "../../constants/widgetSizes";
import { snapToGrid } from "../../utils/layoutHelpers";
import {
  getWidgetHeaderMetrics,
  getWidgetShellStyle,
} from "../../utils/widgetStyles";

const LINE_HEIGHT_MAP = {
  compact: 1.35,
  normal: 1.6,
  relaxed: 1.9,
};

const DefaultNotepad = ({
  id,
  initialX,
  initialY,
  initialW,
  initialH,
  zIndex,
  title,
  content,
  scrollMode = false,
  textAlign = "left",
  lineHeight = "normal",
  widgetStyle,
}) => {
  const textareaRef = useRef(null);
  const prevContentRef = useRef(content || "");
  const [text, setText] = useState(content || "");

  const [minW, minH] = WIDGET_MIN_SIZES.notepad;
  const [liveSize, setLiveSize] = useState(null);
  const [minHeight, setMinHeight] = useState(minH);
  const { updateWidget, settings } = useDashboard();
  const gridSnap = settings?.gridSnap || 0;

  // Sync external updates (e.g. Undo/Redo or profile switch) without clobbering active edits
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

  const shellStyle = getWidgetShellStyle(widgetStyle);
  const header = getWidgetHeaderMetrics(widgetStyle);
  const textSize = widgetStyle?.textSize;

  const adjustSize = useCallback(() => {
    if (scrollMode) {
      setMinHeight(minH);
      return;
    }
    const textarea = textareaRef.current;
    if (!textarea) return;

    textarea.style.height = "0px";
    const requiredTextHeight = textarea.scrollHeight;
    textarea.style.height = "100%";

    const headerOffset = header.showHeader ? header.height : 12;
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
  }, [baseH, header.height, header.showHeader, id, minH, scrollMode, updateWidget]);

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
  }, [content, textSize, lineHeight, scrollMode, adjustSize]);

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

  return (
    <DraggableWrapper
      defaultPosition={{ x: initialX ?? 0, y: initialY ?? 0 }}
      onStop={handleDragStop}
      id={id}
      zIndex={zIndex}
    >
      <div style={{ width: size.width, height: size.height }}>
        <ResizableWrapper
          width={size.width}
          height={size.height}
          minConstraints={[minW, scrollMode ? minH : minHeight]}
          maxConstraints={[maxW, maxH]}
          onResize={handleResize}
          onResizeStop={handleResizeStop}
        >
          <div
            style={shellStyle}
            className="flex flex-col w-full h-full ft-widget-shell rounded-2xl shadow-2xl overflow-hidden"
          >
            {header.showHeader ? (
              <div
                style={{ height: `${header.height}px` }}
                className="flex items-center justify-between px-3 w-full ft-widget-header shrink-0 cursor-grab active:cursor-grabbing"
              >
                <span
                  style={{ fontSize: `${header.fontSize}px` }}
                  className="font-medium text-[var(--ft-muted)] truncate"
                >
                  {title || "Notepad"}
                </span>
                <div className="w-8 h-1 bg-white/20 rounded-full shrink-0" />
              </div>
            ) : (
              <div
                title="Drag widget"
                className="h-3 w-full shrink-0 cursor-grab active:cursor-grabbing hover:bg-white/5 transition-colors"
              />
            )}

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
                scrollMode ? "overflow-y-auto ft-scroll" : "overflow-hidden"
              }`}
              placeholder="Jot down some notes..."
              spellCheck="false"
            />
          </div>
        </ResizableWrapper>
      </div>
    </DraggableWrapper>
  );
};

export default DefaultNotepad;

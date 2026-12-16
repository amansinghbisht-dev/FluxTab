import { useCallback, useEffect, useRef, useState } from "react";
import DraggableWrapper from "../../components/DraggableWrapper";
import ResizableWrapper from "../../components/ResizableWrapper";
import { useDashboard } from "../../context/useDashboard";
import { WIDGET_MIN_SIZES } from "../../constants/widgetSizes";
import {
  getWidgetHeaderMetrics,
  getWidgetShellStyle,
} from "../../utils/widgetStyles";

const DefaultNotepad = ({
  id,
  initialX,
  initialY,
  initialW,
  initialH,
  zIndex,
  title,
  content,
  widgetStyle,
}) => {
  const textareaRef = useRef(null);
  const [text, setText] = useState(content || "");

  const [minW, minH] = WIDGET_MIN_SIZES.notepad;
  const [liveSize, setLiveSize] = useState(null);
  const [minHeight, setMinHeight] = useState(minH);
  const { updateWidget } = useDashboard();

  const baseH = Math.max(initialH || 180, minH);
  const size = liveSize ?? {
    width: Math.max(initialW || 250, minW),
    height: baseH,
  };

  const shellStyle = getWidgetShellStyle(widgetStyle);
  const header = getWidgetHeaderMetrics(widgetStyle);
  const textSize = widgetStyle?.textSize;

  const adjustSize = useCallback(() => {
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
      updateWidget(id, { h: totalRequired });
    }
  }, [baseH, header.height, header.showHeader, id, minH, updateWidget]);

  const handleResize = (event, { size: newSize }) => {
    setLiveSize(newSize);
    requestAnimationFrame(adjustSize);
  };

  useEffect(() => {
    const savedContent = content ?? "";
    if (text === savedContent) return;

    const timer = setTimeout(() => {
      const nextH = Math.max(size.height, minHeight);
      updateWidget(id, { content: text, h: nextH });
    }, 500);

    return () => clearTimeout(timer);
  }, [text, content, id, size.height, minHeight, updateWidget]);

  useEffect(() => {
    const frame = requestAnimationFrame(adjustSize);
    return () => cancelAnimationFrame(frame);
  }, [content, textSize, adjustSize]);

  const handleResizeStop = (event, { size: newSize }) => {
    setLiveSize(null);
    updateWidget(id, { w: newSize.width, h: newSize.height });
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
          minConstraints={[minW, minHeight]}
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
                requestAnimationFrame(adjustSize);
              }}
              style={textSize ? { fontSize: `${textSize}px` } : undefined}
              className="w-full h-full p-4 bg-transparent resize-none no-drag outline-none text-[var(--ft-text)] placeholder:text-[var(--ft-muted)] font-medium overflow-hidden block"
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

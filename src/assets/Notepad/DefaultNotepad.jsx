import { useCallback, useEffect, useRef, useState } from "react";
import DraggableWrapper from "../../components/DraggableWrapper";
import ResizableWrapper from "../../components/ResizableWrapper";
import { useDashboard } from "../../context/useDashboard";
import { WIDGET_MIN_SIZES } from "../../constants/widgetSizes";

const DefaultNotepad = ({
  id,
  initialX,
  initialY,
  initialW,
  initialH,
  title,
  content,
}) => {
  const textareaRef = useRef(null);
  const [text, setText] = useState(content || "");

  const [minW, minH] = WIDGET_MIN_SIZES.notepad;
  const [size, setSize] = useState({
    width: Math.max(initialW || 250, minW),
    height: Math.max(initialH || 180, minH),
  });
  const [minHeight, setMinHeight] = useState(minH);
  const { updateWidget } = useDashboard();

  const adjustSize = useCallback(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    textarea.style.height = "0px";
    const requiredTextHeight = textarea.scrollHeight;
    textarea.style.height = "100%";

    const totalRequired = requiredTextHeight + 24;

    setMinHeight(Math.max(150, totalRequired));

    setSize((prev) => {
      const nextHeight = Math.max(prev.height, totalRequired);
      return nextHeight === prev.height
        ? prev
        : { width: prev.width, height: nextHeight };
    });
  }, []);

  const handleResize = (event, { size: newSize }) => {
    setSize(newSize);
    requestAnimationFrame(adjustSize);
  };

  useEffect(() => {
    const savedContent = content ?? "";
    if (text === savedContent) return;

    const timer = setTimeout(() => {
      updateWidget(id, { content: text, h: size.height });
    }, 500);

    return () => clearTimeout(timer);
  }, [text, content, id, size.height, updateWidget]);

  useEffect(() => {
    if (!content) return;
    const frame = requestAnimationFrame(adjustSize);
    return () => cancelAnimationFrame(frame);
  }, [content, adjustSize]);

  const handleResizeStop = (event, { size: newSize }) => {
    setSize(newSize);
    updateWidget(id, { w: newSize.width, h: newSize.height });
  };

  const handleDragStop = (event, data) => {
    updateWidget(id, { x: data.x, y: data.y });
  };

  return (
    <DraggableWrapper
      defaultPosition={{ x: initialX ?? 0, y: initialY ?? 0 }}
      onStop={handleDragStop}
      id={id}
    >
      <div style={{ width: size.width, height: size.height }}>
        <ResizableWrapper
          width={size.width}
          height={size.height}
          minConstraints={[minW, minHeight]}
          onResize={handleResize}
          onResizeStop={handleResizeStop}
        >
          <div className="flex flex-col w-full h-full ft-widget-shell rounded-2xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-3 h-7 w-full ft-widget-header shrink-0 cursor-grab active:cursor-grabbing">
              <span className="text-[11px] font-medium text-[var(--ft-muted)] truncate">
                {title || "Notepad"}
              </span>
              <div className="w-8 h-1 bg-white/20 rounded-full shrink-0" />
            </div>

            <textarea
              ref={textareaRef}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                requestAnimationFrame(adjustSize);
              }}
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

import { useCallback, useEffect, useRef, useState } from "react";
import DraggableWrapper from "../../components/DraggableWrapper";
import ResizableWrapper from "../../components/ResizableWrapper";
import { useDashboard } from "../../context/useDashboard";

const DefaultNotepad = ({
  id,
  initialX,
  initialY,
  initialW,
  initialH,
  content,
}) => {
  const textareaRef = useRef(null);
  const [text, setText] = useState(content || "");

  const [size, setSize] = useState({
    width: initialW || 250,
    height: initialH || 180,
  });
  const [minHeight, setMinHeight] = useState(150);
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
          minConstraints={[150, minHeight]}
          onResize={handleResize}
          onResizeStop={handleResizeStop}
        >
          <div className="flex flex-col w-full h-full bg-slate-900/50 backdrop-blur-xl border border-slate-700/50 rounded-2xl shadow-2xl overflow-hidden transition-colors duration-300 focus-within:bg-slate-900/70 focus-within:border-slate-500/50">
            <div className="flex items-center justify-center h-6 w-full bg-slate-800/50 border-b border-slate-700/50 shrink-0 cursor-grab active:cursor-grabbing">
              <div className="w-10 h-1 bg-slate-600 rounded-full" />
            </div>

            <textarea
              ref={textareaRef}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                requestAnimationFrame(adjustSize);
              }}
              className="w-full h-full p-4 bg-transparent resize-none no-drag outline-none text-slate-200 placeholder:text-slate-500 font-medium overflow-hidden block"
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

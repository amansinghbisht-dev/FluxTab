import { useRef, useState } from "react";
import DraggableWrapper from "../../components/DraggableWrapper";
import { useDashboard } from "../../context/useDashboard";

function getHostname(url) {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
}

const DefaultLink = ({
  id,
  initialX,
  initialY,
  label,
  url,
  openInNewTab = false,
}) => {
  const { uiMode, updateWidget } = useDashboard();
  const [faviconFailed, setFaviconFailed] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const didDragRef = useRef(false);

  const normalizedUrl = /^https?:\/\//i.test(url || "")
    ? url
    : `https://${url || "example.com"}`;
  const hostname = getHostname(normalizedUrl);
  const faviconUrl = hostname
    ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(hostname)}&sz=64`
    : "";

  const displayName = label?.trim() || hostname.replace(/^www\./, "") || "Link";
  const initial = displayName.slice(0, 1).toUpperCase();

  const handleDragStart = (event, data) => {
    dragStartRef.current = { x: data.x, y: data.y };
    didDragRef.current = false;
  };

  const handleDrag = (event, data) => {
    const dist = Math.hypot(
      data.x - dragStartRef.current.x,
      data.y - dragStartRef.current.y,
    );
    if (dist > 4) {
      didDragRef.current = true;
    }
  };

  const handleDragStop = (event, data) => {
    updateWidget(id, { x: data.x, y: data.y });
    if (didDragRef.current) {
      setTimeout(() => {
        didDragRef.current = false;
      }, 60);
    }
  };

  const handleClick = (e) => {
    if (didDragRef.current || uiMode === "edit") {
      e.preventDefault();
    }
  };

  return (
    <DraggableWrapper
      defaultPosition={{ x: initialX ?? 0, y: initialY ?? 0 }}
      onStart={handleDragStart}
      onDrag={handleDrag}
      onStop={handleDragStop}
      id={id}
    >
      <a
        href={normalizedUrl}
        target={openInNewTab ? "_blank" : undefined}
        rel={openInNewTab ? "noopener noreferrer" : undefined}
        onClick={handleClick}
        draggable={false}
        className="group flex flex-col items-center gap-1.5 w-20 p-1.5 rounded-2xl cursor-grab active:cursor-grabbing select-none focus:outline-none"
      >
        <div className="ft-pressable ft-widget-shell w-14 h-14 rounded-2xl shadow-xl flex items-center justify-center overflow-hidden group-hover:-translate-y-0.5 transition-transform duration-150">
          {faviconUrl && !faviconFailed ? (
            <img
              src={faviconUrl}
              alt={`${displayName} icon`}
              draggable={false}
              referrerPolicy="no-referrer"
              onError={() => setFaviconFailed(true)}
              className="w-8 h-8 rounded-lg object-contain pointer-events-none"
            />
          ) : (
            <span
              className="w-9 h-9 rounded-xl flex items-center justify-center text-sm font-bold pointer-events-none"
              style={{
                backgroundColor: "var(--ft-accent-soft)",
                color: "var(--ft-accent)",
              }}
            >
              {initial}
            </span>
          )}
        </div>

        <span className="text-xs font-medium text-center text-[var(--ft-text)] leading-tight line-clamp-2 max-w-full drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)] pointer-events-none">
          {displayName}
        </span>
      </a>
    </DraggableWrapper>
  );
};

export default DefaultLink;

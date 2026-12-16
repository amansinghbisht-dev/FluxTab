import { useRef, useState } from "react";
import DraggableWrapper from "../../components/DraggableWrapper";
import { useDashboard } from "../../context/useDashboard";
import { getWidgetShellStyle } from "../../utils/widgetStyles";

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
  zIndex,
  label,
  url,
  openInNewTab = false,
  iconSize = 56,
  widgetStyle,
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

  const shellStyle = getWidgetShellStyle(widgetStyle);
  const tileSize = Math.max(44, Math.min(96, iconSize || 56));
  const imgSize = Math.round(tileSize * 0.56);
  const labelSize = widgetStyle?.textSize
    ? Math.max(10, Math.min(20, widgetStyle.textSize))
    : 12;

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
      zIndex={zIndex}
    >
      <a
        href={normalizedUrl}
        target={openInNewTab ? "_blank" : undefined}
        rel={openInNewTab ? "noopener noreferrer" : undefined}
        onClick={handleClick}
        draggable={false}
        className="group flex flex-col items-center gap-1.5 p-1.5 rounded-2xl cursor-grab active:cursor-grabbing select-none focus:outline-none"
        style={{ width: `${Math.max(80, tileSize + 24)}px` }}
      >
        <div
          style={{
            ...shellStyle,
            width: `${tileSize}px`,
            height: `${tileSize}px`,
          }}
          className="ft-pressable ft-widget-shell rounded-2xl shadow-xl flex items-center justify-center overflow-hidden group-hover:-translate-y-0.5 transition-transform duration-150"
        >
          {faviconUrl && !faviconFailed ? (
            <img
              src={faviconUrl}
              alt={`${displayName} icon`}
              draggable={false}
              referrerPolicy="no-referrer"
              onError={() => setFaviconFailed(true)}
              style={{ width: `${imgSize}px`, height: `${imgSize}px` }}
              className="rounded-lg object-contain pointer-events-none"
            />
          ) : (
            <span
              className="rounded-xl flex items-center justify-center text-sm font-bold pointer-events-none"
              style={{
                width: `${imgSize + 6}px`,
                height: `${imgSize + 6}px`,
                backgroundColor:
                  shellStyle["--ft-accent-soft"] || "var(--ft-accent-soft)",
                color: shellStyle["--ft-accent"] || "var(--ft-accent)",
              }}
            >
              {initial}
            </span>
          )}
        </div>

        <span
          style={{
            fontSize: `${labelSize}px`,
            color: shellStyle["--ft-text"] || "var(--ft-text)",
          }}
          className="font-medium text-center leading-tight line-clamp-2 max-w-full drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)] pointer-events-none"
        >
          {displayName}
        </span>
      </a>
    </DraggableWrapper>
  );
};

export default DefaultLink;

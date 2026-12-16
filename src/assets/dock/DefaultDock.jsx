import { useRef, useState } from "react";
import DraggableWrapper from "../../components/DraggableWrapper";
import { useDashboard } from "../../context/useDashboard";
import { getWidgetShellStyle } from "../../utils/widgetStyles";
import { LINK_LUCIDE_ICONS } from "../../constants/linkIcons";

function getHostname(url) {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
}

const DockItemIcon = ({ item, size, shellStyle }) => {
  const [failedUrl, setFailedUrl] = useState("");
  const normalizedUrl = /^https?:\/\//i.test(item.url || "")
    ? item.url
    : `https://${item.url || "example.com"}`;
  const hostname = getHostname(normalizedUrl);
  const faviconUrl = hostname
    ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(hostname)}&sz=64`
    : "";
  const faviconFailed = failedUrl === faviconUrl;
  const imgSize = Math.round(size * 0.56);
  const initial = (item.label || hostname || "L").slice(0, 1).toUpperCase();

  if (item.iconType === "emoji" && item.iconValue?.trim()) {
    return (
      <span
        style={{ fontSize: `${Math.round(size * 0.52)}px` }}
        className="leading-none pointer-events-none select-none"
      >
        {item.iconValue.trim()}
      </span>
    );
  }

  if (item.iconType === "lucide") {
    const entry =
      LINK_LUCIDE_ICONS.find((i) => i.id === item.iconValue) ||
      LINK_LUCIDE_ICONS[0];
    const Icon = entry.Icon;
    return (
      <Icon
        style={{
          width: `${imgSize}px`,
          height: `${imgSize}px`,
          color: shellStyle["--ft-accent"] || "var(--ft-accent)",
        }}
        className="pointer-events-none"
      />
    );
  }

  if (faviconUrl && !faviconFailed) {
    return (
      <img
        src={faviconUrl}
        alt={`${item.label || hostname} icon`}
        draggable={false}
        referrerPolicy="no-referrer"
        onError={() => setFailedUrl(faviconUrl)}
        style={{ width: `${imgSize}px`, height: `${imgSize}px` }}
        className="rounded-lg object-contain pointer-events-none"
      />
    );
  }

  return (
    <span
      className="rounded-lg flex items-center justify-center text-xs font-bold pointer-events-none"
      style={{
        width: `${imgSize + 4}px`,
        height: `${imgSize + 4}px`,
        backgroundColor:
          shellStyle["--ft-accent-soft"] || "var(--ft-accent-soft)",
        color: shellStyle["--ft-accent"] || "var(--ft-accent)",
      }}
    >
      {initial}
    </span>
  );
};

const DefaultDock = ({
  id,
  initialX,
  initialY,
  zIndex,
  items = [],
  orientation = "horizontal", // "horizontal" | "vertical"
  iconSize = 44,
  showLabels = false,
  magnify = true,
  openInNewTab = false,
  widgetStyle,
  onGuidesChange,
}) => {
  const { uiMode, updateWidget } = useDashboard();
  const isEditing = uiMode === "edit";
  const dragStartRef = useRef({ x: 0, y: 0 });
  const didDragRef = useRef(false);

  const shellStyle = getWidgetShellStyle(widgetStyle);
  const isFrameless = widgetStyle?.containerMode === "frameless";
  const tileSize = Math.max(36, Math.min(68, iconSize || 44));

  const handleDragStart = (event, data) => {
    dragStartRef.current = { x: data.x, y: data.y };
    didDragRef.current = false;
  };

  const handleDrag = (event, data) => {
    const dist = Math.hypot(
      data.x - dragStartRef.current.x,
      data.y - dragStartRef.current.y,
    );
    if (dist > 4) didDragRef.current = true;
  };

  const handleDragStop = (event, data) => {
    updateWidget(id, { x: data.x, y: data.y });
    if (didDragRef.current) {
      setTimeout(() => {
        didDragRef.current = false;
      }, 60);
    }
  };

  const handleLinkClick = (e) => {
    if (didDragRef.current || uiMode === "edit") {
      e.preventDefault();
    }
  };

  const list = Array.isArray(items) ? items : [];

  return (
    <DraggableWrapper
      defaultPosition={{ x: initialX ?? 0, y: initialY ?? 0 }}
      onStart={handleDragStart}
      onDrag={handleDrag}
      onStop={handleDragStop}
      onGuidesChange={onGuidesChange}
      id={id}
      zIndex={zIndex}
    >
      <div
        style={shellStyle}
        className={`ft-widget-shell flex ${
          orientation === "vertical" ? "flex-col" : "flex-row"
        } items-center gap-2 p-2.5 rounded-2xl shadow-2xl cursor-grab active:cursor-grabbing ${
          isFrameless ? "ft-widget-frameless" : ""
        } ${isFrameless && isEditing ? "ft-edit-frameless-outline" : ""}`}
      >
        {list.length === 0 ? (
          <span className="text-xs text-[var(--ft-muted)] px-2 py-1">
            Empty Dock · Edit to add links
          </span>
        ) : (
          list.map((item) => {
            const href = /^https?:\/\//i.test(item.url || "")
              ? item.url
              : `https://${item.url || "example.com"}`;
            const targetBlank = item.openInNewTab ?? openInNewTab;
            return (
              <a
                key={item.id}
                href={href}
                target={targetBlank ? "_blank" : undefined}
                rel={targetBlank ? "noopener noreferrer" : undefined}
                onClick={handleLinkClick}
                draggable={false}
                title={item.label || item.url}
                className="group flex flex-col items-center gap-1 select-none focus:outline-none"
              >
                <div
                  style={{
                    width: `${tileSize}px`,
                    height: `${tileSize}px`,
                    backgroundColor: isFrameless
                      ? "transparent"
                      : "rgba(255, 255, 255, 0.06)",
                  }}
                  className={`ft-pressable rounded-xl border border-white/10 flex items-center justify-center transition-transform duration-150 ${
                    magnify
                      ? orientation === "vertical"
                        ? "group-hover:scale-110"
                        : "group-hover:-translate-y-1 group-hover:scale-110"
                      : "group-hover:-translate-y-0.5"
                  }`}
                >
                  <DockItemIcon
                    item={item}
                    size={tileSize}
                    shellStyle={shellStyle}
                  />
                </div>
                {showLabels && (
                  <span
                    style={{ textShadow: "var(--ft-label-shadow)" }}
                    className="text-[10px] font-medium text-[var(--ft-text)] max-w-[56px] truncate"
                  >
                    {item.label || getHostname(href)}
                  </span>
                )}
              </a>
            );
          })
        )}
      </div>
    </DraggableWrapper>
  );
};

export default DefaultDock;

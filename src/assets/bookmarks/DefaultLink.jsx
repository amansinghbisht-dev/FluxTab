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

const SHAPE_RADIUS_CLASS = {
  rounded: "rounded-2xl",
  circle: "rounded-full",
  square: "rounded-md",
};

const DefaultLink = ({
  id,
  initialX,
  initialY,
  zIndex,
  label,
  url,
  openInNewTab = false,
  iconSize = 56,
  iconType = "favicon",
  iconValue = "",
  tileShape = "rounded",
  linkStyle = "tile", // "tile" | "text"
  showLabel = true,
  widgetStyle,
  onGuidesChange,
}) => {
  const { uiMode, updateWidget } = useDashboard();
  const isEditing = uiMode === "edit";
  const [failedUrl, setFailedUrl] = useState("");
  const dragStartRef = useRef({ x: 0, y: 0 });
  const didDragRef = useRef(false);

  const normalizedUrl = /^https?:\/\//i.test(url || "")
    ? url
    : `https://${url || "example.com"}`;
  const hostname = getHostname(normalizedUrl);
  const faviconUrl = hostname
    ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(hostname)}&sz=64`
    : "";
  const faviconFailed = failedUrl === faviconUrl;

  const displayName = label?.trim() || hostname.replace(/^www\./, "") || "Link";
  const initial = displayName.slice(0, 1).toUpperCase();

  const shellStyle = getWidgetShellStyle(widgetStyle);
  const isFrameless = widgetStyle?.containerMode === "frameless";
  const tileSize = Math.max(44, Math.min(96, iconSize || 56));
  const imgSize = Math.round(tileSize * 0.56);
  const labelSize = widgetStyle?.textSize
    ? Math.max(10, Math.min(20, widgetStyle.textSize))
    : 12;

  const lucideEntry =
    LINK_LUCIDE_ICONS.find((item) => item.id === iconValue) ||
    LINK_LUCIDE_ICONS[0];
  const LucideIcon = lucideEntry.Icon;

  const radiusOverride =
    tileShape === "circle"
      ? "9999px"
      : tileShape === "square"
        ? "8px"
        : shellStyle.borderRadius;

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

  if (linkStyle === "text") {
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
        <a
          href={normalizedUrl}
          target={openInNewTab ? "_blank" : undefined}
          rel={openInNewTab ? "noopener noreferrer" : undefined}
          onClick={handleClick}
          draggable={false}
          style={{
            ...shellStyle,
            fontSize: `${widgetStyle?.textSize || 14}px`,
          }}
          className={`ft-pressable ft-widget-shell inline-flex items-center gap-2 px-3 py-1.5 rounded-full cursor-grab active:cursor-grabbing select-none focus:outline-none hover:brightness-110 ${
            isFrameless ? "ft-widget-frameless px-1" : "shadow-lg"
          } ${isFrameless && isEditing ? "ft-edit-frameless-outline" : ""}`}
        >
          <span
            className="w-1.5 h-1.5 rounded-full shrink-0"
            style={{
              backgroundColor: shellStyle["--ft-accent"] || "var(--ft-accent)",
            }}
          />
          <span className="font-medium whitespace-nowrap">{displayName}</span>
        </a>
      </DraggableWrapper>
    );
  }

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
      <a
        href={normalizedUrl}
        target={openInNewTab ? "_blank" : undefined}
        rel={openInNewTab ? "noopener noreferrer" : undefined}
        onClick={handleClick}
        draggable={false}
        className={`group flex flex-col items-center gap-1.5 p-1.5 rounded-2xl cursor-grab active:cursor-grabbing select-none focus:outline-none ${
          isFrameless && isEditing ? "ft-edit-frameless-outline" : ""
        }`}
        style={{ width: `${Math.max(80, tileSize + 24)}px` }}
      >
        <div
          style={{
            ...shellStyle,
            borderRadius: radiusOverride,
            width: `${tileSize}px`,
            height: `${tileSize}px`,
          }}
          className={`ft-pressable ft-widget-shell ${SHAPE_RADIUS_CLASS[tileShape] || "rounded-2xl"} shadow-xl flex items-center justify-center overflow-hidden group-hover:-translate-y-0.5 transition-transform duration-150 ${
            isFrameless ? "ft-widget-frameless" : ""
          }`}
        >
          {iconType === "emoji" && iconValue?.trim() ? (
            <span
              style={{ fontSize: `${Math.round(tileSize * 0.48)}px` }}
              className="leading-none pointer-events-none select-none"
            >
              {iconValue.trim()}
            </span>
          ) : iconType === "lucide" ? (
            <LucideIcon
              style={{
                width: `${imgSize}px`,
                height: `${imgSize}px`,
                color: shellStyle["--ft-accent"] || "var(--ft-accent)",
              }}
              className="pointer-events-none"
            />
          ) : faviconUrl && !faviconFailed ? (
            <img
              src={faviconUrl}
              alt={`${displayName} icon`}
              draggable={false}
              referrerPolicy="no-referrer"
              onError={() => setFailedUrl(faviconUrl)}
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

        {showLabel && (
          <span
            style={{
              fontSize: `${labelSize}px`,
              color: shellStyle["--ft-text"] || "var(--ft-text)",
              textShadow: "var(--ft-label-shadow)",
            }}
            className="font-medium text-center leading-tight line-clamp-2 max-w-full pointer-events-none"
          >
            {displayName}
          </span>
        )}
      </a>
    </DraggableWrapper>
  );
};

export default DefaultLink;

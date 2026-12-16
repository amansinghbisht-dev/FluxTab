import { useState } from "react";
import ResizableWrapper from "./ResizableWrapper";
import { useDashboard } from "../context/useDashboard";
import {
  getWidgetHeaderMetrics,
  getWidgetShellStyle,
  resolveWidgetStyleConfig,
} from "../utils/widgetStyles";

const WidgetFrame = ({
  title,
  defaultTitle = "Widget",
  icon: Icon,
  headerRight,
  editableTitle = false,
  onTitleChange,
  widgetStyle,
  resizableProps,
  framelessHoverActions = true,
  className = "",
  children,
}) => {
  const { uiMode } = useDashboard();
  const isEditing = uiMode === "edit";

  const cfg = resolveWidgetStyleConfig(widgetStyle);
  const mode = cfg.containerMode || "glass";
  const isFrameless = mode === "frameless";
  const shellStyle = getWidgetShellStyle(widgetStyle);
  const header = getWidgetHeaderMetrics(widgetStyle);

  const [isRenamingTitle, setIsRenamingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState("");

  const startRename = (e) => {
    if (!editableTitle || !onTitleChange) return;
    e.stopPropagation();
    setTitleDraft(title || "");
    setIsRenamingTitle(true);
  };

  const commitRename = () => {
    if (onTitleChange) {
      onTitleChange(titleDraft.trim());
    }
    setIsRenamingTitle(false);
  };

  const cancelRename = () => {
    setIsRenamingTitle(false);
    setTitleDraft("");
  };

  const displayTitle = title?.trim() || defaultTitle;

  const content = (
    <div
      style={shellStyle}
      className={`ft-frame-group relative flex flex-col w-full h-full ft-widget-shell rounded-2xl shadow-2xl overflow-hidden ${
        isFrameless ? "ft-widget-frameless" : ""
      } ${isFrameless && isEditing ? "ft-edit-frameless-outline" : ""} ${className}`}
    >
      {isFrameless ? (
        framelessHoverActions ? (
          <div className="ft-frameless-chrome absolute top-1.5 left-2 right-2 z-20 flex items-center justify-between gap-2 pointer-events-none">
            <div className="pointer-events-auto inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-black/45 backdrop-blur-md border border-white/15 text-[10px] text-white/85 cursor-grab active:cursor-grabbing max-w-[60%]">
              {Icon && <Icon className="w-3 h-3 text-[var(--ft-accent)] shrink-0" />}
              {isRenamingTitle ? (
                <input
                  type="text"
                  autoFocus
                  value={titleDraft}
                  placeholder={defaultTitle}
                  onMouseDown={(e) => e.stopPropagation()}
                  onPointerDown={(e) => e.stopPropagation()}
                  onChange={(e) => setTitleDraft(e.target.value)}
                  onBlur={commitRename}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      commitRename();
                    } else if (e.key === "Escape") {
                      e.preventDefault();
                      cancelRename();
                    }
                  }}
                  className="no-drag bg-transparent border-b border-[var(--ft-accent)] outline-none text-[10px] text-white w-24"
                />
              ) : (
                <span
                  onDoubleClick={startRename}
                  title={editableTitle ? "Double-click to rename" : undefined}
                  className="truncate"
                >
                  {displayTitle}
                </span>
              )}
            </div>
            {headerRight && (
              <div className="pointer-events-auto no-drag">{headerRight}</div>
            )}
          </div>
        ) : (
          headerRight && (
            <div className="ft-frameless-chrome absolute top-1.5 right-2 z-20 pointer-events-auto no-drag">
              {headerRight}
            </div>
          )
        )
      ) : header.showHeader ? (
        <div
          style={{ height: `${header.height}px` }}
          className="flex items-center justify-between px-3 w-full ft-widget-header shrink-0 cursor-grab active:cursor-grabbing gap-2"
        >
          <div
            style={{ fontSize: `${header.fontSize}px` }}
            className="flex items-center gap-1.5 font-medium text-[var(--ft-muted)] truncate min-w-0"
          >
            {Icon && (
              <Icon className="w-3 h-3 text-[var(--ft-accent)] shrink-0" />
            )}
            {isRenamingTitle ? (
              <input
                type="text"
                autoFocus
                value={titleDraft}
                placeholder={defaultTitle}
                onMouseDown={(e) => e.stopPropagation()}
                onPointerDown={(e) => e.stopPropagation()}
                onChange={(e) => setTitleDraft(e.target.value)}
                onBlur={commitRename}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    commitRename();
                  } else if (e.key === "Escape") {
                    e.preventDefault();
                    cancelRename();
                  }
                }}
                className="no-drag bg-white/10 px-1.5 py-0.5 rounded border border-[var(--ft-accent)] outline-none text-[var(--ft-text)] min-w-0 w-32"
              />
            ) : (
              <span
                onDoubleClick={startRename}
                title={editableTitle ? "Double-click to rename" : undefined}
                className="truncate"
              >
                {displayTitle}
              </span>
            )}
          </div>

          {headerRight ? (
            <div className="flex items-center gap-2 shrink-0 no-drag">
              {headerRight}
            </div>
          ) : (
            <div className="w-8 h-1 bg-white/20 rounded-full shrink-0" />
          )}
        </div>
      ) : (
        <div
          title="Drag widget"
          className="h-3 w-full shrink-0 cursor-grab active:cursor-grabbing hover:bg-white/5 transition-colors"
        />
      )}

      {children}
    </div>
  );

  if (!resizableProps) {
    return content;
  }

  return (
    <div
      style={{
        width: resizableProps.width,
        height: resizableProps.height,
      }}
    >
      <ResizableWrapper
        width={resizableProps.width}
        height={resizableProps.height}
        minConstraints={resizableProps.minConstraints}
        maxConstraints={resizableProps.maxConstraints}
        onResize={resizableProps.onResize}
        onResizeStop={resizableProps.onResizeStop}
        className={`${isFrameless ? "ft-frameless-resizable" : ""} ${
          resizableProps.className || ""
        }`}
      >
        {content}
      </ResizableWrapper>
    </div>
  );
};

export default WidgetFrame;

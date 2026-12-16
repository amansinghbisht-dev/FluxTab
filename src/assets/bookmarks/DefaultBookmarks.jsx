import { useMemo, useState } from "react";
import { Bookmark, ExternalLink, Plus, X } from "lucide-react";
import DraggableWrapper from "../../components/DraggableWrapper";
import ResizableWrapper from "../../components/ResizableWrapper";
import { useDashboard } from "../../context/useDashboard";

const DEFAULT_LINKS = [
  { id: "gh", label: "GitHub", url: "https://github.com" },
  { id: "yt", label: "YouTube", url: "https://youtube.com" },
  { id: "mdn", label: "MDN Docs", url: "https://developer.mozilla.org" },
];

function getHostLabel(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

const DefaultBookmarks = ({
  id,
  initialX,
  initialY,
  initialW,
  initialH,
  title,
  content,
}) => {
  const { updateWidget } = useDashboard();
  const links = useMemo(
    () => (Array.isArray(content) ? content : DEFAULT_LINKS),
    [content],
  );

  const [size, setSize] = useState({
    width: initialW || 300,
    height: initialH || 240,
  });
  const [isAdding, setIsAdding] = useState(false);
  const [label, setLabel] = useState("");
  const [url, setUrl] = useState("");

  const handleAddLink = (e) => {
    e.preventDefault();
    const rawUrl = url.trim();
    if (!rawUrl) return;
    const normalizedUrl = /^https?:\/\//i.test(rawUrl)
      ? rawUrl
      : `https://${rawUrl}`;
    const linkLabel = label.trim() || getHostLabel(normalizedUrl);
    const linkId =
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    updateWidget(id, {
      content: [...links, { id: linkId, label: linkLabel, url: normalizedUrl }],
    });
    setLabel("");
    setUrl("");
    setIsAdding(false);
  };

  const handleRemoveLink = (linkId, e) => {
    e.preventDefault();
    e.stopPropagation();
    updateWidget(id, { content: links.filter((l) => l.id !== linkId) });
  };

  const handleResize = (event, { size: newSize }) => setSize(newSize);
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
          minConstraints={[240, 180]}
          onResize={handleResize}
          onResizeStop={handleResizeStop}
        >
          <div className="flex flex-col w-full h-full ft-widget-shell rounded-2xl shadow-2xl overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between px-3 h-8 w-full ft-widget-header shrink-0 cursor-grab active:cursor-grabbing">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--ft-muted)] truncate">
                <Bookmark className="w-3 h-3 text-[var(--ft-accent)] shrink-0" />
                <span className="truncate">{title || "Quick Links"}</span>
              </div>

              <button
                type="button"
                aria-label={isAdding ? "Cancel adding link" : "Add quick link"}
                onClick={() => setIsAdding((prev) => !prev)}
                className="no-drag ft-pressable p-1 rounded-md hover:bg-white/10 text-[var(--ft-muted)] hover:text-[var(--ft-text)] cursor-pointer"
              >
                <Plus
                  className={`w-3.5 h-3.5 transition-transform duration-150 ${
                    isAdding ? "rotate-45" : ""
                  }`}
                />
              </button>
            </div>

            {/* Inline Add Form */}
            {isAdding && (
              <form
                onSubmit={handleAddLink}
                className="no-drag p-2.5 border-b border-[var(--ft-border)] bg-black/20 flex flex-col gap-1.5 shrink-0"
              >
                <input
                  type="text"
                  placeholder="Label (e.g. Figma)"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  className="px-2.5 py-1 rounded-lg bg-white/5 border border-[var(--ft-border)] text-xs outline-none focus:border-[var(--ft-accent)]"
                />
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    placeholder="URL (https://figma.com)"
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    className="flex-1 px-2.5 py-1 rounded-lg bg-white/5 border border-[var(--ft-border)] text-xs outline-none focus:border-[var(--ft-accent)]"
                  />
                  <button
                    type="submit"
                    className="ft-pressable px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer"
                    style={{
                      backgroundColor: "var(--ft-accent)",
                      color: "var(--ft-accent-fg)",
                    }}
                  >
                    Save
                  </button>
                </div>
              </form>
            )}

            {/* Links Grid */}
            <div className="flex-1 overflow-y-auto ft-scroll p-3 no-drag">
              {links.length === 0 ? (
                <div className="h-full flex items-center justify-center text-xs text-[var(--ft-muted)] italic">
                  No links yet. Click + to add one.
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {links.map((link) => {
                    const initial = (link.label || "?").slice(0, 1).toUpperCase();
                    return (
                      <a
                        key={link.id}
                        href={link.url}
                        rel="noopener noreferrer"
                        className="ft-pressable group relative flex items-center gap-2.5 p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-transparent hover:border-[var(--ft-border)] min-w-0"
                      >
                        <span
                          className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-semibold shrink-0"
                          style={{
                            backgroundColor: "var(--ft-accent-soft)",
                            color: "var(--ft-accent)",
                          }}
                        >
                          {initial}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-medium truncate text-[var(--ft-text)]">
                            {link.label}
                          </div>
                          <div className="text-[10px] truncate text-[var(--ft-muted)] flex items-center gap-1">
                            <span className="truncate">
                              {getHostLabel(link.url)}
                            </span>
                            <ExternalLink className="w-2.5 h-2.5 shrink-0 opacity-60" />
                          </div>
                        </div>

                        <button
                          type="button"
                          aria-label={`Remove ${link.label}`}
                          onClick={(e) => handleRemoveLink(link.id, e)}
                          className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 rounded-md hover:bg-red-500/20 text-[var(--ft-muted)] hover:text-red-300 transition-opacity cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </a>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </ResizableWrapper>
      </div>
    </DraggableWrapper>
  );
};

export default DefaultBookmarks;

/**
 * Snaps a coordinate or dimension to the nearest grid step when gridSnap > 0.
 */
export function snapToGrid(value, gridSnap = 0) {
  if (!gridSnap || gridSnap <= 0) return Math.round(value);
  return Math.round(value / gridSnap) * gridSnap;
}

/**
 * Estimates bounding dimensions of any widget type for collision & viewport checks.
 */
export function getWidgetBounds(widget, vw = 1280) {
  if (!widget) return { x: 0, y: 0, w: 200, h: 160 };
  const w =
    widget.type === "searchbar"
      ? Math.min(vw * 0.88, widget.w || 540)
      : widget.type === "link"
        ? Math.max(80, (widget.iconSize || 56) + 24)
        : widget.w || 260;
  const h =
    widget.type === "link"
      ? (widget.iconSize || 56) + 44
      : widget.type === "searchbar"
        ? 88
        : widget.h || 200;
  return {
    x: widget.x ?? 0,
    y: widget.y ?? 0,
    w,
    h,
  };
}

function rectsOverlap(a, b, pad = 12) {
  return !(
    a.x + a.w + pad <= b.x ||
    b.x + b.w + pad <= a.x ||
    a.y + a.h + pad <= b.y ||
    b.y + b.h + pad <= a.y
  );
}

/**
 * Finds an unobstructed spot near preferred coordinates so newly spawned widgets
 * do not stack directly on top of existing widgets.
 */
export function findOpenSpot(widgets, width, height, preferredX, preferredY) {
  const vw = typeof window !== "undefined" ? window.innerWidth : 1280;
  const vh = typeof window !== "undefined" ? window.innerHeight : 720;
  const maxX = Math.max(16, vw - width - 16);
  const maxY = Math.max(16, vh - height - 16);

  const existing = (widgets || []).map((w) => getWidgetBounds(w, vw));
  const clamp = (x, y) => ({
    x: Math.max(16, Math.min(Math.round(x), maxX)),
    y: Math.max(16, Math.min(Math.round(y), maxY)),
  });

  const start = clamp(preferredX, preferredY);
  const candidateFits = (cx, cy) =>
    !existing.some((box) =>
      rectsOverlap({ x: cx, y: cy, w: width, h: height }, box),
    );

  if (candidateFits(start.x, start.y)) return start;

  // Spiral/step outward across candidate grid cells
  const stepX = Math.max(48, Math.round(width * 0.6));
  const stepY = Math.max(48, Math.round(height * 0.6));
  for (let ring = 1; ring <= 8; ring += 1) {
    for (let dy = -ring; dy <= ring; dy += 1) {
      for (let dx = -ring; dx <= ring; dx += 1) {
        if (Math.abs(dx) !== ring && Math.abs(dy) !== ring) continue;
        const pos = clamp(start.x + dx * stepX, start.y + dy * stepY);
        if (candidateFits(pos.x, pos.y)) return pos;
      }
    }
  }

  // Fallback slight offset from start
  return clamp(start.x + 28, start.y + 28);
}

export function createDefaultSearchbarWidget() {
  let defaultX = 0;
  let defaultY = 48;
  if (typeof window !== "undefined") {
    const barW =
      window.innerWidth < 640
        ? Math.min(window.innerWidth * 0.86, 540)
        : Math.min(window.innerWidth * 0.56, 560);
    defaultX = Math.max(16, Math.round((window.innerWidth - barW) / 2));
    defaultY = Math.max(40, Math.round(window.innerHeight * 0.14));
  }
  return {
    id: "default-searchbar",
    type: "searchbar",
    x: defaultX,
    y: defaultY,
  };
}

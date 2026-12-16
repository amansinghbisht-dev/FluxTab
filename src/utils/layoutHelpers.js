/**
 * Normalizes any legacy numeric or UUID widget ID to a non-empty string.
 */
export function normalizeWidgetId(id, fallback = "widget") {
  if (typeof id === "string" && id.trim()) return id;
  if (typeof id === "number" && Number.isFinite(id)) return String(id);
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `${fallback}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Snaps a coordinate or dimension to the nearest grid step when gridSnap > 0.
 */
export function snapToGrid(value, gridSnap = 0) {
  if (!gridSnap || gridSnap <= 0) return Math.round(value);
  return Math.round(value / gridSnap) * gridSnap;
}

/**
 * Estimates bounding dimensions of any widget type for collision, anchoring & viewport checks.
 */
export function getWidgetBounds(widget, vw = 1280) {
  if (!widget) return { x: 0, y: 0, w: 200, h: 160 };
  if (widget.type === "dock") {
    const count = Math.max(1, Array.isArray(widget.items) ? widget.items.length : 4);
    const tile = widget.iconSize || 44;
    const isVert = widget.orientation === "vertical";
    const w = isVert ? tile + 28 : count * (tile + 8) + 20;
    const h = isVert ? count * (tile + 8) + 20 : tile + (widget.showLabels ? 42 : 24);
    return { x: widget.x ?? 0, y: widget.y ?? 0, w, h };
  }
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
        ? 84
        : widget.h || 200;
  return {
    x: widget.x ?? 0,
    y: widget.y ?? 0,
    w,
    h,
  };
}

/**
 * Computes an anchor object from a widget's pixel position & size.
 * Center anchors are measured from canvas center to widget center so resizing preserves symmetry.
 */
export function computeAnchorFromPosition(
  x,
  y,
  w,
  h,
  existingAnchor = null,
  vw = typeof window !== "undefined" ? window.innerWidth : 1280,
  vh = typeof window !== "undefined" ? window.innerHeight : 720,
) {
  const horizontal = existingAnchor?.horizontal || "left";
  const vertical = existingAnchor?.vertical || "top";

  let offsetX;
  if (horizontal === "center") {
    offsetX = Math.round(x + w / 2 - vw / 2);
  } else if (horizontal === "right") {
    offsetX = Math.round(vw - (x + w));
  } else {
    offsetX = Math.round(x);
  }

  let offsetY;
  if (vertical === "center") {
    offsetY = Math.round(y + h / 2 - vh / 2);
  } else if (vertical === "bottom") {
    offsetY = Math.round(vh - (y + h));
  } else {
    offsetY = Math.round(y);
  }

  return { horizontal, vertical, offsetX, offsetY };
}

/**
 * Infers sensible edge/center anchors for legacy un-anchored widgets based on their original canvas.
 */
export function inferInitialAnchor(widget, vw = 1280, vh = 720) {
  const { x, y, w, h } = getWidgetBounds(widget, vw);
  const cx = x + w / 2;
  const cy = y + h / 2;

  let horizontal = "left";
  if (widget.type === "searchbar" || Math.abs(cx - vw / 2) < vw * 0.1) {
    horizontal = "center";
  } else if (cx > vw * 0.66) {
    horizontal = "right";
  }

  let vertical = "top";
  if (cy > vh * 0.72) {
    vertical = "bottom";
  }

  return computeAnchorFromPosition(
    x,
    y,
    w,
    h,
    { horizontal, vertical },
    vw,
    vh,
  );
}

/**
 * Resolves a widget's pixel { x, y } from its responsive anchor & clamps safely inside viewport.
 */
export function resolveAnchoredPosition(
  widget,
  vw = typeof window !== "undefined" ? window.innerWidth : 1280,
  vh = typeof window !== "undefined" ? window.innerHeight : 720,
) {
  const { w, h } = getWidgetBounds(widget, vw);
  const anchor = widget.anchor;
  let x = widget.x ?? 0;
  let y = widget.y ?? 0;

  if (anchor && typeof anchor === "object") {
    if (anchor.horizontal === "center") {
      x = vw / 2 + (anchor.offsetX ?? 0) - w / 2;
    } else if (anchor.horizontal === "right") {
      x = vw - (anchor.offsetX ?? 0) - w;
    } else {
      x = anchor.offsetX ?? x;
    }

    if (anchor.vertical === "center") {
      y = vh / 2 + (anchor.offsetY ?? 0) - h / 2;
    } else if (anchor.vertical === "bottom") {
      y = vh - (anchor.offsetY ?? 0) - h;
    } else {
      y = anchor.offsetY ?? y;
    }
  }

  const maxX = Math.max(8, vw - Math.min(w, vw - 16) - 8);
  const maxY = Math.max(8, vh - Math.min(h, vh - 16) - 8);

  return {
    x: Math.round(Math.max(8, Math.min(x, maxX))),
    y: Math.round(Math.max(8, Math.min(y, maxY))),
  };
}

/**
 * Computes magnetic alignment snapping against sibling widgets & canvas centers.
 * Returns { x, y, guides: { x: number[], y: number[] } }.
 */
export function computeMagneticSnap(
  activeId,
  rawX,
  rawY,
  width,
  height,
  widgets,
  vw = typeof window !== "undefined" ? window.innerWidth : 1280,
  vh = typeof window !== "undefined" ? window.innerHeight : 720,
  threshold = 6,
) {
  const targetX = [
    { val: rawX, offset: 0 }, // left edge
    { val: rawX + width / 2, offset: -width / 2 }, // center X
    { val: rawX + width, offset: -width }, // right edge
  ];
  const targetY = [
    { val: rawY, offset: 0 }, // top edge
    { val: rawY + height / 2, offset: -height / 2 }, // center Y
    { val: rawY + height, offset: -height }, // bottom edge
  ];

  const refXs = [vw / 2];
  const refYs = [vh / 2];

  for (const w of widgets || []) {
    if (String(w.id) === String(activeId)) continue;
    const b = getWidgetBounds(w, vw);
    refXs.push(b.x, b.x + b.w / 2, b.x + b.w);
    refYs.push(b.y, b.y + b.h / 2, b.y + b.h);
  }

  let bestDx = Infinity;
  let snappedX = rawX;
  let guideX = null;

  for (const cand of targetX) {
    for (const ref of refXs) {
      const dist = Math.abs(cand.val - ref);
      if (dist <= threshold && dist < bestDx) {
        bestDx = dist;
        snappedX = Math.round(ref + cand.offset);
        guideX = Math.round(ref);
      }
    }
  }

  let bestDy = Infinity;
  let snappedY = rawY;
  let guideY = null;

  for (const cand of targetY) {
    for (const ref of refYs) {
      const dist = Math.abs(cand.val - ref);
      if (dist <= threshold && dist < bestDy) {
        bestDy = dist;
        snappedY = Math.round(ref + cand.offset);
        guideY = Math.round(ref);
      }
    }
  }

  return {
    x: snappedX,
    y: snappedY,
    guides: {
      x: guideX !== null ? [guideX] : [],
      y: guideY !== null ? [guideY] : [],
    },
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
    anchor: {
      horizontal: "center",
      vertical: "top",
      offsetX: 0,
      offsetY: defaultY,
    },
  };
}

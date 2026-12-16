export const WIDGET_MIN_SIZES = {
  notepad: [150, 150],
  checklist: [280, 200],
  clock: [220, 170],
  anchor3d: [180, 180],
  dock: [200, 68],
  custom: [160, 120],
};

export function clampWidgetSize(type, width, height) {
  const [minW, minH] = WIDGET_MIN_SIZES[type] || [150, 150];
  return {
    w: Math.max(Math.round(width || 0), minW),
    h: Math.max(Math.round(height || 0), minH),
  };
}

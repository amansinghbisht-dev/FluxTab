import { getFontCss, hexToRgb } from "./themeEngine";

export const CONTAINER_MODES = [
  { id: "glass", label: "Glass" },
  { id: "smoked", label: "Smoked" },
  { id: "solid", label: "Solid" },
  { id: "outline", label: "Outline" },
  { id: "frameless", label: "Frameless" },
];

export const DEFAULT_WIDGET_STYLE = {
  containerMode: "glass", // "glass" | "smoked" | "solid" | "outline" | "frameless"
  surfaceColor: "",
  textColor: "",
  accentColor: "",
  borderColor: "",
  bgOpacity: 0.58,
  blur: null, // null = inherit global --ft-blur
  radius: 16,
  borderWidth: 1,
  shadow: "deep", // "none" | "soft" | "deep"
  textSize: null, // null = widget default
  headerSize: 11,
  showHeader: true,
  fontFamily: "", // "" = inherit global --ft-font
};

const SHADOW_MAP = {
  none: "none",
  soft: "0 8px 24px -6px rgba(0, 0, 0, 0.35)",
  deep: "0 22px 48px -12px rgba(0, 0, 0, 0.6)",
};

export function resolveWidgetStyleConfig(style) {
  return { ...DEFAULT_WIDGET_STYLE, ...(style || {}) };
}

/**
 * Extracts cross-widget visual properties (containerMode, colors, glass, border, shadow, font)
 * so "Sync Glass & Colors" does not overwrite widget-specific layout props like showHeader.
 */
export function pickSharedGlassStyle(rawStyle) {
  if (!rawStyle) return undefined;
  const keys = [
    "containerMode",
    "surfaceColor",
    "textColor",
    "accentColor",
    "borderColor",
    "bgOpacity",
    "blur",
    "radius",
    "borderWidth",
    "shadow",
    "fontFamily",
  ];
  const picked = {};
  for (const k of keys) {
    if (rawStyle[k] !== undefined) picked[k] = rawStyle[k];
  }
  return Object.keys(picked).length ? picked : undefined;
}

/**
 * Computes inline CSS properties and local CSS variable overrides for a widget shell
 * so containerMode and any custom color, opacity, blur, radius, border, shadow, font, or accent
 * override the global theme cleanly on that widget alone.
 */
export function getWidgetShellStyle(rawStyle) {
  const cfg = resolveWidgetStyleConfig(rawStyle);
  const mode = cfg.containerMode || "glass";

  const inline = {
    borderRadius: `${cfg.radius}px`,
    borderWidth: mode === "frameless" ? "0px" : `${cfg.borderWidth}px`,
    borderStyle:
      mode === "frameless" ? "none" : cfg.borderWidth > 0 ? "solid" : "none",
    boxShadow:
      mode === "frameless" || mode === "outline"
        ? "none"
        : SHADOW_MAP[cfg.shadow] ?? SHADOW_MAP.deep,
  };

  let effectiveOpacity = cfg.bgOpacity ?? 0.58;
  if (mode === "smoked" && effectiveOpacity === 0.58) {
    effectiveOpacity = 0.82;
  } else if (mode === "solid" && effectiveOpacity === 0.58) {
    effectiveOpacity = 0.98;
  } else if (mode === "outline" || mode === "frameless") {
    effectiveOpacity = 0;
  }

  if (mode === "frameless") {
    inline.backgroundColor = "transparent";
    inline.backdropFilter = "none";
    inline.WebkitBackdropFilter = "none";
  } else if (mode === "outline") {
    inline.backgroundColor = "transparent";
    inline.backdropFilter = "none";
    inline.WebkitBackdropFilter = "none";
  } else if (cfg.surfaceColor) {
    const { r, g, b } = hexToRgb(cfg.surfaceColor);
    const alpha = Math.max(0, Math.min(1, effectiveOpacity));
    inline.backgroundColor = `rgba(${r}, ${g}, ${b}, ${alpha})`;
  } else if (mode !== "glass" || effectiveOpacity !== 0.58) {
    const alpha = Math.max(0, Math.min(1, effectiveOpacity));
    inline.backgroundColor = `rgba(var(--ft-surface-rgb, 15, 23, 42), ${alpha})`;
  }

  if (mode !== "frameless" && mode !== "outline") {
    if (cfg.blur !== null && cfg.blur !== undefined) {
      inline.backdropFilter = `blur(${cfg.blur}px)`;
      inline.WebkitBackdropFilter = `blur(${cfg.blur}px)`;
    }
  }

  if (cfg.textColor) {
    inline["--ft-text"] = cfg.textColor;
    inline.color = cfg.textColor;
  }

  if (rawStyle?.["--ft-header"]) {
    inline["--ft-header"] = rawStyle["--ft-header"];
  }
  if (rawStyle?.["--ft-muted"]) {
    inline["--ft-muted"] = rawStyle["--ft-muted"];
  }

  if (cfg.borderColor && mode !== "frameless") {
    inline["--ft-border"] = cfg.borderColor;
    inline.borderColor = cfg.borderColor;
  }

  if (cfg.fontFamily) {
    inline.fontFamily = getFontCss(cfg.fontFamily);
  }

  if (cfg.accentColor) {
    const { r, g, b } = hexToRgb(cfg.accentColor);
    const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    inline["--ft-accent"] = cfg.accentColor;
    inline["--ft-accent-soft"] = `rgba(${r}, ${g}, ${b}, 0.18)`;
    inline["--ft-accent-fg"] = lum > 0.62 ? "#09090b" : "#ffffff";
    inline["--ft-border-focus"] = `rgba(${r}, ${g}, ${b}, 0.7)`;
  }

  return inline;
}

export function getWidgetHeaderMetrics(rawStyle) {
  const cfg = resolveWidgetStyleConfig(rawStyle);
  const fontSize = Math.max(9, Math.min(24, cfg.headerSize ?? 11));
  const height = Math.max(24, Math.round(fontSize * 1.9 + 6));
  return {
    showHeader: cfg.showHeader !== false,
    fontSize,
    height,
  };
}

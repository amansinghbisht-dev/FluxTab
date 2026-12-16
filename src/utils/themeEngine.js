export const FONT_PRESETS = [
  {
    id: "sans",
    label: "System Sans",
    css: 'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  },
  {
    id: "rounded",
    label: "Humanist",
    css: '"Trebuchet MS", "Segoe UI", ui-sans-serif, system-ui, sans-serif',
  },
  {
    id: "display",
    label: "Geometric",
    css: '"Bahnschrift", "Avenir Next", "Century Gothic", ui-sans-serif, sans-serif',
  },
  {
    id: "serif",
    label: "Editorial Serif",
    css: 'ui-serif, Georgia, Cambria, "Times New Roman", Times, serif',
  },
  {
    id: "slab",
    label: "Classic Slab",
    css: '"Rockwell", "Courier New", ui-serif, Georgia, serif',
  },
  {
    id: "mono",
    label: "Technical Mono",
    css: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
  },
];

export const WALLPAPER_PRESETS = [
  {
    id: "obsidian",
    name: "Obsidian Grid",
    polarity: "dark",
    background:
      "radial-gradient(circle at 20% 20%, rgba(59, 130, 246, 0.16), transparent 45%), radial-gradient(circle at 80% 80%, rgba(14, 165, 233, 0.12), transparent 50%), linear-gradient(135deg, #020617 0%, #0f172a 100%)",
    accent: "#3b82f6",
    bg: "#020617",
  },
  {
    id: "aurora",
    name: "Aurora Borealis",
    polarity: "dark",
    background:
      "radial-gradient(circle at 18% 25%, rgba(16, 185, 129, 0.22), transparent 48%), radial-gradient(circle at 82% 20%, rgba(6, 182, 212, 0.16), transparent 42%), linear-gradient(160deg, #021412 0%, #042f2e 52%, #020617 100%)",
    accent: "#10b981",
    bg: "#021412",
  },
  {
    id: "ember",
    name: "Amber Dusk",
    polarity: "dark",
    background:
      "radial-gradient(circle at 78% 22%, rgba(245, 158, 11, 0.22), transparent 46%), radial-gradient(circle at 20% 78%, rgba(239, 68, 68, 0.14), transparent 48%), linear-gradient(145deg, #0c0a09 0%, #1c1917 55%, #09090b 100%)",
    accent: "#f59e0b",
    bg: "#0c0a09",
  },
  {
    id: "midnight",
    name: "Violet Horizon",
    polarity: "dark",
    background:
      "radial-gradient(circle at 25% 18%, rgba(139, 92, 246, 0.24), transparent 45%), radial-gradient(circle at 80% 75%, rgba(236, 72, 153, 0.14), transparent 46%), linear-gradient(140deg, #090514 0%, #17112e 55%, #05050b 100%)",
    accent: "#8b5cf6",
    bg: "#090514",
  },
  {
    id: "nordic",
    name: "Nordic Mist",
    polarity: "dark",
    background:
      "radial-gradient(circle at 30% 30%, rgba(56, 189, 248, 0.18), transparent 48%), radial-gradient(circle at 75% 70%, rgba(148, 163, 184, 0.14), transparent 50%), linear-gradient(150deg, #0b1120 0%, #1e293b 100%)",
    accent: "#38bdf8",
    bg: "#0b1120",
  },
  {
    id: "daylight",
    name: "Daylight Paper",
    polarity: "light",
    background:
      "radial-gradient(circle at 18% 22%, rgba(59, 130, 246, 0.14), transparent 48%), radial-gradient(circle at 82% 76%, rgba(99, 102, 241, 0.1), transparent 50%), linear-gradient(145deg, #f8fafc 0%, #e2e8f0 100%)",
    accent: "#2563eb",
    bg: "#f1f5f9",
  },
  {
    id: "sage",
    name: "Cloud Mint",
    polarity: "light",
    background:
      "radial-gradient(circle at 22% 20%, rgba(16, 185, 129, 0.15), transparent 46%), radial-gradient(circle at 80% 80%, rgba(14, 165, 233, 0.12), transparent 48%), linear-gradient(150deg, #f0fdf4 0%, #e0f2fe 100%)",
    accent: "#059669",
    bg: "#ecfdf5",
  },
];

export const DEFAULT_THEME = {
  presetId: "obsidian",
  mode: "auto", // "auto" | "dark" | "light"
  wallpaperId: "",
  wallpaperDataUrl: "",
  wallpaperUrl: "",
  wallpaperFit: "cover", // "cover" | "contain" | "center"
  wallpaperZoom: 1, // 1..2 scale
  wallpaperPosX: 50, // 0..100 %
  wallpaperPosY: 50, // 0..100 %
  wallpaperBlur: 0,
  canvasPattern: "none", // "none" | "dots" | "grid"
  dim: 0.45,
  blur: 18,
  fontFamily: "sans",
  accentOverride: "",
  extractedPalette: null,
  reducedMotion: false,
};

function clampByte(n) {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function rgbToHex(r, g, b) {
  return (
    "#" +
    [r, g, b]
      .map((v) => clampByte(v).toString(16).padStart(2, "0"))
      .join("")
  );
}

export function hexToRgb(hex) {
  const clean = (hex || "").replace("#", "");
  if (clean.length !== 6) return { r: 59, g: 130, b: 246 };
  const num = parseInt(clean, 16);
  if (Number.isNaN(num)) return { r: 59, g: 130, b: 246 };
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function getSaturation(r, g, b) {
  const max = Math.max(r, g, b) / 255;
  const min = Math.min(r, g, b) / 255;
  if (max === min) return 0;
  const l = (max + min) / 2;
  const d = max - min;
  return l > 0.5 ? d / (2 - max - min) : d / (max + min);
}

function getLuminance(r, g, b) {
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

export function getFontCss(fontId) {
  return (
    FONT_PRESETS.find((f) => f.id === fontId)?.css || FONT_PRESETS[0].css
  );
}

/**
 * Downscales an uploaded image file cleanly so it fits inside localStorage
 * and produces a crisp full-screen wallpaper data URL.
 */
export function processWallpaperFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image format."));
      img.onload = () => {
        const maxW = 1600;
        const maxH = 1000;
        const ratio = Math.min(maxW / img.width, maxH / img.height, 1);
        const w = Math.max(1, Math.round(img.width * ratio));
        const h = Math.max(1, Math.round(img.height * ratio));

        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas 2D context unavailable."));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.84);
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Extracts dominant base color, vibrant accent, and top palette swatches
 * from an image source in-browser via 2D Canvas pixel sampling.
 */
export function extractPaletteFromImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onerror = () => reject(new Error("Unable to analyze image palette."));
    img.onload = () => {
      const sampleSize = 48;
      const canvas = document.createElement("canvas");
      canvas.width = sampleSize;
      canvas.height = sampleSize;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) {
        reject(new Error("Canvas 2D unavailable."));
        return;
      }

      ctx.drawImage(img, 0, 0, sampleSize, sampleSize);
      const { data } = ctx.getImageData(0, 0, sampleSize, sampleSize);

      const buckets = new Map();
      let totalR = 0;
      let totalG = 0;
      let totalB = 0;
      let count = 0;

      for (let i = 0; i < data.length; i += 4) {
        const a = data[i + 3];
        if (a < 128) continue;
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        totalR += r;
        totalG += g;
        totalB += b;
        count += 1;

        const qr = Math.round(r / 24) * 24;
        const qg = Math.round(g / 24) * 24;
        const qb = Math.round(b / 24) * 24;
        const key = `${qr},${qg},${qb}`;
        const existing = buckets.get(key) || { r: 0, g: 0, b: 0, n: 0 };
        existing.r += r;
        existing.g += g;
        existing.b += b;
        existing.n += 1;
        buckets.set(key, existing);
      }

      if (count === 0) {
        resolve({
          bg: "#020617",
          accent: "#3b82f6",
          swatches: ["#3b82f6", "#0ea5e9", "#6366f1", "#1e293b"],
        });
        return;
      }

      const avgR = totalR / count;
      const avgG = totalG / count;
      const avgB = totalB / count;
      const bgHex = rgbToHex(avgR * 0.28, avgG * 0.28, avgB * 0.28);

      const clusters = Array.from(buckets.values()).map((entry) => {
        const r = entry.r / entry.n;
        const g = entry.g / entry.n;
        const b = entry.b / entry.n;
        const sat = getSaturation(r, g, b);
        const lum = getLuminance(r, g, b);
        const lumWeight = lum > 0.2 && lum < 0.88 ? 1.25 : 0.45;
        const score = sat * 3 * lumWeight + Math.sqrt(entry.n) * 0.08;
        return {
          hex: rgbToHex(r, g, b),
          r,
          g,
          b,
          sat,
          lum,
          score,
          count: entry.n,
        };
      });

      clusters.sort((a, b) => b.score - a.score);
      const topAccent = clusters[0] || { r: 59, g: 130, b: 246, lum: 0.5 };
      let accR = topAccent.r;
      let accG = topAccent.g;
      let accB = topAccent.b;
      if (getLuminance(accR, accG, accB) < 0.32) {
        accR = Math.min(255, accR * 1.45 + 35);
        accG = Math.min(255, accG * 1.45 + 35);
        accB = Math.min(255, accB * 1.45 + 35);
      }
      const accentHex = rgbToHex(accR, accG, accB);

      const swatches = [];
      for (const item of clusters) {
        if (!swatches.includes(item.hex)) {
          swatches.push(item.hex);
        }
        if (swatches.length >= 5) break;
      }

      resolve({
        bg: bgHex,
        accent: accentHex,
        swatches,
      });
    };
    img.src = src;
  });
}

export function resolveThemeTokens(theme) {
  const preset =
    WALLPAPER_PRESETS.find((p) => p.id === theme.presetId) ||
    WALLPAPER_PRESETS[0];

  const hasCustomWallpaper = Boolean(
    theme.wallpaperId || theme.wallpaperDataUrl || theme.wallpaperUrl,
  );

  const isLight =
    theme.mode === "light"
      ? true
      : theme.mode === "dark"
        ? false
        : !hasCustomWallpaper && preset.polarity === "light";

  const baseBg =
    hasCustomWallpaper && theme.extractedPalette?.bg
      ? theme.extractedPalette.bg
      : preset.bg;

  const accent =
    theme.accentOverride ||
    (hasCustomWallpaper && theme.extractedPalette?.accent) ||
    preset.accent;

  const { r: br, g: bg, b: bb } = hexToRgb(baseBg);
  const { r: ar, g: ag, b: ab } = hexToRgb(accent);

  const surfaceRgb = isLight
    ? "255, 255, 255"
    : `${clampByte(br * 0.8 + 12)}, ${clampByte(bg * 0.8 + 16)}, ${clampByte(bb * 0.8 + 26)}`;

  const surface = isLight
    ? `rgba(255, 255, 255, 0.72)`
    : `rgba(${surfaceRgb}, 0.58)`;
  const surfaceStrong = isLight
    ? `rgba(255, 255, 255, 0.90)`
    : `rgba(${clampByte(br * 0.75 + 10)}, ${clampByte(bg * 0.75 + 14)}, ${clampByte(bb * 0.75 + 24)}, 0.84)`;
  const header = isLight
    ? `rgba(241, 245, 249, 0.75)`
    : `rgba(${clampByte(br * 0.7 + 16)}, ${clampByte(bg * 0.7 + 20)}, ${clampByte(bb * 0.7 + 32)}, 0.62)`;
  const border = isLight
    ? `rgba(15, 23, 42, 0.14)`
    : `rgba(${clampByte(ar * 0.35 + 140)}, ${clampByte(ag * 0.35 + 150)}, ${clampByte(ab * 0.35 + 165)}, 0.24)`;
  const borderFocus = `rgba(${ar}, ${ag}, ${ab}, 0.65)`;
  const accentSoft = `rgba(${ar}, ${ag}, ${ab}, ${isLight ? 0.14 : 0.18})`;
  const accentFg = getLuminance(ar, ag, ab) > 0.62 ? "#09090b" : "#ffffff";
  const fontCss = getFontCss(theme.fontFamily);

  return {
    preset,
    isLight,
    accent,
    accentFg,
    fontCss,
    swatches:
      theme.extractedPalette?.swatches ||
      WALLPAPER_PRESETS.slice(0, 5).map((p) => p.accent),
    vars: {
      "--ft-bg": isLight && !hasCustomWallpaper ? preset.bg : baseBg,
      "--ft-surface-rgb": surfaceRgb,
      "--ft-surface": surface,
      "--ft-surface-strong": surfaceStrong,
      "--ft-inspector-bg": isLight
        ? "rgba(248, 250, 252, 0.92)"
        : "rgba(8, 13, 28, 0.92)",
      "--ft-header": header,
      "--ft-subsurface": isLight
        ? "rgba(15, 23, 42, 0.05)"
        : "rgba(0, 0, 0, 0.22)",
      "--ft-chip-bg": isLight
        ? "rgba(255, 255, 255, 0.78)"
        : "rgba(0, 0, 0, 0.25)",
      "--ft-label-shadow": isLight
        ? "0 1px 2px rgba(255, 255, 255, 0.85)"
        : "0 1px 2px rgba(0, 0, 0, 0.85)",
      "--ft-border": border,
      "--ft-border-focus": borderFocus,
      "--ft-text": isLight ? "#0f172a" : "#f1f5f9",
      "--ft-muted": isLight ? "#475569" : "#94a3b8",
      "--ft-accent": accent,
      "--ft-accent-soft": accentSoft,
      "--ft-accent-fg": accentFg,
      "--ft-blur": `${theme.blur ?? 18}px`,
      "--ft-font": fontCss,
    },
  };
}

export function applyThemeToDocument(theme) {
  if (typeof document === "undefined") return;
  const { vars, isLight } = resolveThemeTokens(theme);
  const root = document.documentElement;
  for (const [key, value] of Object.entries(vars)) {
    root.style.setProperty(key, value);
  }
  root.setAttribute("data-theme-mode", isLight ? "light" : "dark");
  if (theme.reducedMotion) {
    root.setAttribute("data-reduced-motion", "true");
  } else {
    root.removeAttribute("data-reduced-motion");
  }
}

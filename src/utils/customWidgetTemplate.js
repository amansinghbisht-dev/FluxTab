export const ALLOWED_PERMISSIONS = ["network", "storage"];

export const STARTER_CUSTOM_WIDGET = {
  id: "dev.focus-counter",
  name: "Focus Counter",
  version: "1.0.0",
  author: "Fluxtab SDK",
  description:
    "Interactive session counter using Fluxtab theme variables and persistent widget data.",
  defaultSize: { w: 260, h: 170 },
  supportsContainer: true,
  permissions: ["storage"],
  configSchema: [
    {
      key: "heading",
      label: "Heading",
      type: "text",
      default: "Deep Work Sessions",
    },
    {
      key: "goal",
      label: "Daily Goal",
      type: "range",
      min: 1,
      max: 12,
      step: 1,
      default: 4,
    },
    {
      key: "showProgress",
      label: "Show Progress Bar",
      type: "toggle",
      default: true,
    },
  ],
  html: `<div class="wrap">
  <div class="label" id="heading">Deep Work Sessions</div>
  <div class="row">
    <button class="btn" id="dec" type="button">-</button>
    <div class="count" id="count">0 / 4</div>
    <button class="btn primary" id="inc" type="button">+</button>
  </div>
  <div class="bar-track" id="track"><div class="bar-fill" id="fill"></div></div>
</div>`,
  css: `
    .wrap { height: 100%; display: flex; flex-direction: column; justify-content: center; gap: 12px; padding: 14px; box-sizing: border-box; }
    .label { font-size: 12px; color: var(--ft-muted); text-align: center; font-weight: 500; }
    .row { display: flex; align-items: center; justify-content: center; gap: 14px; }
    .count { font-size: 24px; font-weight: 700; font-variant-numeric: tabular-nums; min-width: 72px; text-align: center; }
    .btn { width: 32px; height: 32px; border-radius: 10px; border: 1px solid var(--ft-border); background: rgba(255,255,255,0.08); color: var(--ft-text); font-size: 16px; cursor: pointer; }
    .btn.primary { background: var(--ft-accent); color: var(--ft-accent-fg); border-color: transparent; }
    .bar-track { height: 6px; border-radius: 999px; background: rgba(148,163,184,0.2); overflow: hidden; }
    .bar-fill { height: 100%; background: var(--ft-accent); width: 0%; transition: width 180ms ease; }
  `,
  js: `
    const headingEl = document.getElementById('heading');
    const countEl = document.getElementById('count');
    const trackEl = document.getElementById('track');
    const fillEl = document.getElementById('fill');
    let current = 0;
    let goal = 4;

    function render(state) {
      const s = state.settings || {};
      const d = state.data || {};
      current = typeof d.count === 'number' ? d.count : 0;
      goal = Math.max(1, Number(s.goal || 4));
      headingEl.textContent = s.heading || 'Deep Work Sessions';
      countEl.textContent = current + ' / ' + goal;
      trackEl.style.display = s.showProgress === false ? 'none' : 'block';
      fillEl.style.width = Math.min(100, Math.round((current / goal) * 100)) + '%';
    }

    window.fluxtab.onUpdate(render);
    document.getElementById('inc').addEventListener('click', () => {
      window.fluxtab.setData({ count: current + 1 });
    });
    document.getElementById('dec').addEventListener('click', () => {
      window.fluxtab.setData({ count: Math.max(0, current - 1) });
    });
  `,
};

/**
 * Validates and normalizes an uploaded/pasted .fluxwidget.json or single-file HTML string.
 */
export function parseCustomWidgetInput(rawText, fallbackName = "Custom Widget") {
  const trimmed = (rawText || "").trim();
  if (!trimmed) {
    throw new Error("Widget input is empty.");
  }

  // Allow direct single-file .html drop/paste
  if (trimmed.startsWith("<")) {
    const id = `html.${fallbackName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "") || "widget"}-${Date.now().toString(36)}`;
    return {
      id,
      name: fallbackName,
      version: "1.0.0",
      author: "Local HTML",
      description: "Imported single-file HTML widget",
      defaultSize: { w: 280, h: 200 },
      supportsContainer: true,
      permissions: ["storage"],
      configSchema: [],
      html: trimmed,
      css: "",
      js: "",
      updatedAt: Date.now(),
    };
  }

  const parsed = JSON.parse(trimmed);
  if (!parsed || typeof parsed !== "object") {
    throw new Error("Invalid widget JSON.");
  }

  const id = String(parsed.id || "").trim();
  const name = String(parsed.name || "").trim();
  if (!id || !name) {
    throw new Error('Widget JSON must include "id" and "name".');
  }

  if (!parsed.html && !parsed.js && !parsed.devUrl) {
    throw new Error('Widget JSON must include "html", "js", or "devUrl".');
  }

  const permissions = Array.isArray(parsed.permissions)
    ? parsed.permissions.filter((p) => ALLOWED_PERMISSIONS.includes(p))
    : [];

  const configSchema = Array.isArray(parsed.configSchema)
    ? parsed.configSchema.filter((f) => f && typeof f.key === "string")
    : [];

  return {
    id,
    name,
    version: String(parsed.version || "1.0.0"),
    author: String(parsed.author || "Developer"),
    description: String(parsed.description || ""),
    defaultSize: {
      w: Math.max(160, Number(parsed.defaultSize?.w) || 280),
      h: Math.max(120, Number(parsed.defaultSize?.h) || 200),
    },
    supportsContainer: parsed.supportsContainer !== false,
    permissions,
    configSchema,
    html: String(parsed.html || ""),
    css: String(parsed.css || ""),
    js: String(parsed.js || ""),
    devUrl: parsed.devUrl ? String(parsed.devUrl) : "",
    updatedAt: Date.now(),
  };
}

/**
 * Attempts to fetch a local dev server URL and snapshot it into a self-contained bundle.
 */
export async function bundleFromDevUrl(url, meta = {}) {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Dev server responded with ${res.status}`);
  }
  const htmlText = await res.text();
  const cleanName = (meta.name || "Dev Widget").trim();
  const slug =
    cleanName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "") || "dev-widget";

  return {
    id: meta.id || `dev.${slug}-${Date.now().toString(36)}`,
    name: cleanName,
    version: "1.0.0",
    author: "Local Dev Bundle",
    description: `Bundled from ${url}`,
    defaultSize: meta.defaultSize || { w: 280, h: 200 },
    supportsContainer: meta.supportsContainer !== false,
    permissions: Array.isArray(meta.permissions)
      ? meta.permissions
      : ["network", "storage"],
    configSchema: Array.isArray(meta.configSchema) ? meta.configSchema : [],
    html: htmlText,
    css: "",
    js: "",
    updatedAt: Date.now(),
  };
}

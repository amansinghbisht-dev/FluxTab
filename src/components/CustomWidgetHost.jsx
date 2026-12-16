import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Code2, RefreshCw } from "lucide-react";
import DraggableWrapper from "./DraggableWrapper";
import WidgetFrame from "./WidgetFrame";
import { useDashboard } from "../context/useDashboard";
import { WIDGET_MIN_SIZES, clampWidgetSize } from "../constants/widgetSizes";
import { snapToGrid } from "../utils/layoutHelpers";
import { DEFAULT_THEME, resolveThemeTokens } from "../utils/themeEngine";

function buildSandboxedSrcDoc(bundle, initialVars) {
  const perms = Array.isArray(bundle?.permissions) ? bundle.permissions : [];
  const allowNetwork = perms.includes("network");
  const csp = allowNetwork
    ? "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src https: http:; img-src * data: blob:; font-src * data:;"
    : "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:;";

  const varCss = Object.entries(initialVars || {})
    .map(([k, v]) => `${k}: ${v};`)
    .join(" ");

  const sdkScript = `<script>
(function () {
  var state = { theme: {}, settings: {}, data: {}, size: {} };
  var listeners = [];
  function applyVars(vars) {
    if (!vars) return;
    var root = document.documentElement;
    Object.keys(vars).forEach(function (k) {
      root.style.setProperty(k, vars[k]);
    });
  }
  window.fluxtab = {
    onUpdate: function (cb) {
      if (typeof cb !== 'function') return;
      listeners.push(cb);
      try { cb(state); } catch (e) { console.error(e); }
    },
    getState: function () { return state; },
    setData: function (patch) {
      window.parent.postMessage({ type: 'fluxtab:setData', payload: patch }, '*');
    },
    setSettings: function (patch) {
      window.parent.postMessage({ type: 'fluxtab:setSettings', payload: patch }, '*');
    }
  };
  window.addEventListener('message', function (ev) {
    var msg = ev.data;
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'fluxtab:update' && msg.payload) {
      state = msg.payload;
      if (state.theme && state.theme.vars) applyVars(state.theme.vars);
      listeners.forEach(function (cb) {
        try { cb(state); } catch (e) { console.error(e); }
      });
    }
  });
  window.addEventListener('DOMContentLoaded', function () {
    window.parent.postMessage({ type: 'fluxtab:ready' }, '*');
  });
})();
</script>`;

  const baseStyle = `<style>
  :root { ${varCss} }
  html, body { margin: 0; padding: 0; width: 100%; height: 100%; background: transparent; color: var(--ft-text, #f1f5f9); font-family: var(--ft-font, system-ui, sans-serif); overflow: hidden; }
  ${bundle?.css || ""}
</style>`;

  const headInject = `<meta charset="UTF-8" /><meta http-equiv="Content-Security-Policy" content="${csp}" />${baseStyle}${sdkScript}`;
  const rawHtml = bundle?.html || "";

  if (/<html[\s>]/i.test(rawHtml)) {
    if (/<head[\s>]/i.test(rawHtml)) {
      return rawHtml.replace(/<head([^>]*)>/i, `<head$1>${headInject}`);
    }
    return rawHtml.replace(/<html([^>]*)>/i, `<html$1><head>${headInject}</head>`);
  }

  return `<!doctype html>
<html>
<head>${headInject}</head>
<body>
${rawHtml}
${bundle?.js ? `<script>\n${bundle.js}\n</script>` : ""}
</body>
</html>`;
}

const CustomWidgetHost = ({
  id,
  initialX,
  initialY,
  initialW,
  initialH,
  zIndex,
  title,
  bundleId,
  devUrl,
  customSettings,
  customData,
  reloadNonce = 0,
  widgetStyle,
  onGuidesChange,
}) => {
  const {
    installedWidgets = [],
    updateWidget,
    theme,
    settings,
    uiMode,
  } = useDashboard();
  const gridSnap = settings?.gridSnap || 0;
  const iframeRef = useRef(null);

  const bundle = useMemo(
    () => installedWidgets.find((b) => b.id === bundleId) || null,
    [installedWidgets, bundleId],
  );

  const [minW, minH] = WIDGET_MIN_SIZES.custom;
  const [liveSize, setLiveSize] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isResizing, setIsResizing] = useState(false);

  const defaultW = bundle?.defaultSize?.w || 280;
  const defaultH = bundle?.defaultSize?.h || 200;
  const size = useMemo(
    () =>
      liveSize ?? {
        width: Math.max(initialW || defaultW, minW),
        height: Math.max(initialH || defaultH, minH),
      },
    [liveSize, initialW, initialH, defaultW, defaultH, minW, minH],
  );

  const resolvedTheme = useMemo(() => resolveThemeTokens(theme), [theme]);

  const effectiveSettings = useMemo(() => {
    const defaults = {};
    for (const field of bundle?.configSchema || []) {
      if (field.default !== undefined) defaults[field.key] = field.default;
    }
    return { ...defaults, ...(customSettings || {}) };
  }, [bundle, customSettings]);

  const statePayload = useMemo(
    () => ({
      theme: {
        mode: resolvedTheme.isLight ? "light" : "dark",
        accent: resolvedTheme.accent,
        vars: resolvedTheme.vars,
      },
      settings: effectiveSettings,
      data: customData || {},
      size,
    }),
    [resolvedTheme, effectiveSettings, customData, size],
  );

  // Push live state updates into the sandboxed iframe
  useEffect(() => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage({ type: "fluxtab:update", payload: statePayload }, "*");
  }, [statePayload]);

  // Listen for SDK messages originating from this widget's iframe
  useEffect(() => {
    const onMessage = (event) => {
      if (event.source !== iframeRef.current?.contentWindow) return;
      const msg = event.data;
      if (!msg || typeof msg !== "object") return;

      if (msg.type === "fluxtab:ready") {
        iframeRef.current?.contentWindow?.postMessage(
          { type: "fluxtab:update", payload: statePayload },
          "*",
        );
      } else if (
        msg.type === "fluxtab:setData" &&
        msg.payload &&
        typeof msg.payload === "object"
      ) {
        const allowStorage =
          !bundle ||
          !Array.isArray(bundle.permissions) ||
          bundle.permissions.includes("storage");
        if (!allowStorage) return;
        updateWidget(
          id,
          { customData: { ...(customData || {}), ...msg.payload } },
          { skipHistory: true },
        );
      } else if (
        msg.type === "fluxtab:setSettings" &&
        msg.payload &&
        typeof msg.payload === "object"
      ) {
        updateWidget(id, {
          customSettings: { ...(customSettings || {}), ...msg.payload },
        });
      }
    };

    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [id, bundle, customData, customSettings, statePayload, updateWidget]);

  const srcDoc = useMemo(() => {
    if (devUrl || !bundle) return "";
    return buildSandboxedSrcDoc(bundle, resolveThemeTokens(DEFAULT_THEME).vars);
  }, [bundle, devUrl]);

  const handleResize = (event, { size: newSize }) => {
    setIsResizing(true);
    setLiveSize(newSize);
  };

  const handleResizeStop = (event, { size: newSize }) => {
    setIsResizing(false);
    setLiveSize(null);
    const snapped = clampWidgetSize(
      "custom",
      gridSnap ? snapToGrid(newSize.width, gridSnap) : newSize.width,
      gridSnap ? snapToGrid(newSize.height, gridSnap) : newSize.height,
    );
    updateWidget(id, { w: snapped.w, h: snapped.h });
  };

  const handleDragStop = (event, data) => {
    setIsDragging(false);
    updateWidget(id, { x: data.x, y: data.y });
  };

  const maxW =
    typeof window !== "undefined"
      ? Math.max(minW, window.innerWidth - (initialX ?? 0) - 16)
      : 1400;
  const maxH =
    typeof window !== "undefined"
      ? Math.max(minH, window.innerHeight - (initialY ?? 0) - 16)
      : 1000;

  const isShieldActive = uiMode !== "default" || isDragging || isResizing;
  const effectiveStyle =
    bundle?.supportsContainer === false
      ? { ...(widgetStyle || {}), containerMode: "frameless" }
      : widgetStyle;

  const headerRight = devUrl ? (
    <button
      type="button"
      title="Reload dev widget"
      aria-label="Reload dev widget"
      onClick={() => updateWidget(id, { reloadNonce: (reloadNonce || 0) + 1 }, { skipHistory: true })}
      className="p-0.5 text-[var(--ft-muted)] hover:text-[var(--ft-text)] cursor-pointer"
    >
      <RefreshCw className="w-3 h-3" />
    </button>
  ) : null;

  return (
    <DraggableWrapper
      defaultPosition={{ x: initialX ?? 0, y: initialY ?? 0 }}
      onStart={() => setIsDragging(true)}
      onStop={handleDragStop}
      onGuidesChange={onGuidesChange}
      id={id}
      zIndex={zIndex}
    >
      <WidgetFrame
        id={id}
        title={title}
        defaultTitle={bundle?.name || (devUrl ? "Dev Widget" : "Custom Widget")}
        icon={Code2}
        headerRight={headerRight}
        editableTitle
        onTitleChange={(nextTitle) => updateWidget(id, { title: nextTitle })}
        widgetStyle={effectiveStyle}
        framelessHoverActions
        resizableProps={{
          width: size.width,
          height: size.height,
          minConstraints: [minW, minH],
          maxConstraints: [maxW, maxH],
          onResize: handleResize,
          onResizeStop: handleResizeStop,
        }}
      >
        <div className="relative flex-1 w-full h-full overflow-hidden">
          {!devUrl && !bundle ? (
            <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center gap-2 text-xs text-[var(--ft-muted)]">
              <AlertTriangle className="w-5 h-5 text-amber-400" />
              <span>
                Widget bundle <code className="font-mono">{bundleId}</code> is
                not installed.
              </span>
            </div>
          ) : (
            <iframe
              key={`${bundleId || devUrl}-${reloadNonce}`}
              ref={iframeRef}
              title={title || bundle?.name || "Custom Widget"}
              sandbox="allow-scripts"
              src={devUrl || undefined}
              srcDoc={devUrl ? undefined : srcDoc}
              className="w-full h-full border-0 bg-transparent block"
            />
          )}

          {/* Pointer shield prevents iframes from swallowing drag/resize/edit clicks */}
          <div
            aria-hidden="true"
            className={`absolute inset-0 z-10 ${
              isShieldActive ? "pointer-events-auto" : "pointer-events-none"
            }`}
          />
        </div>
      </WidgetFrame>
    </DraggableWrapper>
  );
};

export default CustomWidgetHost;

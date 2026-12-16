import { useRef, useState } from "react";
import {
  CheckCircle2,
  Code2,
  Download,
  Globe,
  HardDrive,
  PackagePlus,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useDashboard } from "../context/useDashboard";
import {
  STARTER_CUSTOM_WIDGET,
  bundleFromDevUrl,
  parseCustomWidgetInput,
} from "../utils/customWidgetTemplate";

const PERM_BADGES = {
  network: {
    label: "Network Access",
    icon: Globe,
    cls: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  },
  storage: {
    label: "Widget Storage",
    icon: HardDrive,
    cls: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  },
};

const DeveloperWidgetsModal = ({ isOpen, onClose }) => {
  const {
    installedWidgets,
    installCustomWidget,
    uninstallCustomWidget,
    spawnCustomWidget,
    bundleDevWidget,
    widgets,
  } = useDashboard();

  const fileInputRef = useRef(null);
  const [tab, setTab] = useState("installed"); // "installed" | "import" | "dev"
  const [rawInput, setRawInput] = useState("");
  const [previewBundle, setPreviewBundle] = useState(null);
  const [importError, setImportError] = useState("");
  const [statusMsg, setStatusMsg] = useState("");

  const [devName, setDevName] = useState("");
  const [devUrl, setDevUrl] = useState("http://localhost:3001");
  const [devSchemaRaw, setDevSchemaRaw] = useState("");
  const [isBundling, setIsBundling] = useState(false);

  if (!isOpen) return null;

  const activeDevWidgets = widgets.filter(
    (w) => w.type === "custom" && w.devUrl,
  );

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError("");
    setStatusMsg("");
    try {
      const text = await file.text();
      const baseName = file.name.replace(/\.(fluxwidget\.json|json|html?)$/i, "");
      const parsed = parseCustomWidgetInput(text, baseName);
      setRawInput(text);
      setPreviewBundle(parsed);
    } catch (err) {
      setImportError(err.message || "Invalid widget file.");
      setPreviewBundle(null);
    } finally {
      e.target.value = "";
    }
  };

  const handleParsePreview = () => {
    setImportError("");
    setStatusMsg("");
    try {
      const parsed = parseCustomWidgetInput(rawInput);
      setPreviewBundle(parsed);
    } catch (err) {
      setImportError(err.message || "Could not parse widget definition.");
      setPreviewBundle(null);
    }
  };

  const handleConfirmInstall = async (alsoSpawn = false) => {
    if (!previewBundle) return;
    try {
      const saved = await installCustomWidget(previewBundle);
      if (alsoSpawn) {
        spawnCustomWidget({
          bundleId: saved.id,
          name: saved.name,
          defaultSize: saved.defaultSize,
        });
        onClose();
        return;
      }
      setStatusMsg(`Installed "${saved.name}" to library.`);
      setPreviewBundle(null);
      setRawInput("");
      setTab("installed");
    } catch (err) {
      setImportError(err.message || "Failed to install widget.");
    }
  };

  const handleInstallStarter = async (alsoSpawn = true) => {
    const saved = await installCustomWidget({
      ...STARTER_CUSTOM_WIDGET,
      updatedAt: Date.now(),
    });
    if (alsoSpawn) {
      spawnCustomWidget({
        bundleId: saved.id,
        name: saved.name,
        defaultSize: saved.defaultSize,
      });
      onClose();
    } else {
      setStatusMsg(`Installed "${saved.name}".`);
    }
  };

  const handleExportBundle = (bundle) => {
    const json = JSON.stringify(bundle, null, 2);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${bundle.id || "widget"}.fluxwidget.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleLaunchDevUrl = (e) => {
    e.preventDefault();
    setImportError("");
    const cleanUrl = devUrl.trim();
    if (!cleanUrl) return;
    const normalizedUrl = /^https?:\/\//i.test(cleanUrl)
      ? cleanUrl
      : `http://${cleanUrl}`;
    spawnCustomWidget({
      devUrl: normalizedUrl,
      name: devName.trim() || "Local Dev Widget",
      defaultSize: { w: 300, h: 220 },
    });
    onClose();
  };

  const handleBundleDevWidget = async (w) => {
    setImportError("");
    setStatusMsg("");
    setIsBundling(true);
    try {
      let parsedSchema = [];
      if (devSchemaRaw.trim()) {
        parsedSchema = JSON.parse(devSchemaRaw);
      }
      const bundle = await bundleFromDevUrl(w.devUrl, {
        name: w.title || devName.trim() || "Dev Widget",
        defaultSize: { w: w.w || 280, h: w.h || 200 },
        configSchema: Array.isArray(parsedSchema) ? parsedSchema : [],
      });
      await bundleDevWidget(w.id, bundle);
      setStatusMsg(`Bundled "${bundle.name}" for offline use.`);
    } catch (err) {
      setImportError(
        err.message ||
          "Could not fetch dev URL (ensure CORS is enabled on your local server).",
      );
    } finally {
      setIsBundling(false);
    }
  };

  return (
    <div
      className="no-drag fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      onPointerDown={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-label="Developer & Custom Widgets"
        className="ft-inspector-shell ft-popover-enter w-full max-w-lg max-h-[85vh] rounded-2xl shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--ft-border)] shrink-0">
          <div className="flex items-center gap-2">
            <Code2 className="w-4 h-4 text-[var(--ft-accent)]" />
            <h2 className="text-sm font-semibold">
              Developer & Custom Widgets
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close developer widgets modal"
            onClick={onClose}
            className="ft-pressable p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-[var(--ft-muted)] hover:text-[var(--ft-text)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sub-Tabs */}
        <div
          style={{ backgroundColor: "var(--ft-subsurface)" }}
          className="grid grid-cols-3 gap-1 p-2 border-b border-[var(--ft-border)] shrink-0"
        >
          {[
            { id: "installed", label: `Installed (${installedWidgets.length})` },
            { id: "import", label: "Import Bundle" },
            { id: "dev", label: "Local Dev URL" },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
                setImportError("");
              }}
              className={`ft-pressable py-1.5 px-2 rounded-xl text-xs font-medium cursor-pointer ${
                tab === t.id
                  ? "bg-[var(--ft-accent-soft)] text-[var(--ft-accent)]"
                  : "text-[var(--ft-muted)] hover:text-[var(--ft-text)] hover:bg-white/5"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto ft-scroll p-4 flex flex-col gap-3">
          {statusMsg && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{statusMsg}</span>
            </div>
          )}

          {importError && (
            <div className="px-3 py-2 rounded-xl bg-red-500/15 border border-red-500/30 text-red-300 text-xs">
              {importError}
            </div>
          )}

          {tab === "installed" && (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2 p-3 rounded-xl bg-white/5 border border-[var(--ft-border)]">
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span className="text-xs font-semibold flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[var(--ft-accent)]" />
                    SDK Starter: Focus Counter
                  </span>
                  <span className="text-[11px] text-[var(--ft-muted)]">
                    Demonstrates live theme CSS vars, configSchema & storage.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleInstallStarter(true)}
                  className="ft-pressable px-2.5 py-1.5 rounded-xl text-xs font-semibold shrink-0 cursor-pointer"
                  style={{
                    backgroundColor: "var(--ft-accent)",
                    color: "var(--ft-accent-fg)",
                  }}
                >
                  Install & Add
                </button>
              </div>

              {installedWidgets.length === 0 ? (
                <div className="py-8 text-center text-xs text-[var(--ft-muted)]">
                  No custom widgets installed yet. Import a{" "}
                  <code className="font-mono">.fluxwidget.json</code> bundle or
                  try the SDK Starter above.
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {installedWidgets.map((b) => (
                    <div
                      key={b.id}
                      className="p-3 rounded-xl bg-white/5 border border-[var(--ft-border)] flex flex-col gap-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold truncate">
                              {b.name}
                            </span>
                            <span className="text-[10px] font-mono text-[var(--ft-muted)]">
                              v{b.version || "1.0.0"}
                            </span>
                          </div>
                          {b.description && (
                            <p className="text-[11px] text-[var(--ft-muted)] mt-0.5 line-clamp-2">
                              {b.description}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              spawnCustomWidget({
                                bundleId: b.id,
                                name: b.name,
                                defaultSize: b.defaultSize,
                              });
                              onClose();
                            }}
                            className="ft-pressable inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer"
                            style={{
                              backgroundColor: "var(--ft-accent)",
                              color: "var(--ft-accent-fg)",
                            }}
                          >
                            <Plus className="w-3 h-3" />
                            Add
                          </button>
                          <button
                            type="button"
                            title="Export .fluxwidget.json"
                            aria-label={`Export ${b.name}`}
                            onClick={() => handleExportBundle(b)}
                            className="ft-pressable p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-[var(--ft-muted)] hover:text-[var(--ft-text)] cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Uninstall widget"
                            aria-label={`Uninstall ${b.name}`}
                            onClick={() => uninstallCustomWidget(b.id)}
                            className="ft-pressable p-1.5 rounded-lg bg-red-500/15 hover:bg-red-500/25 text-red-300 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 flex-wrap">
                        {b.permissions?.length ? (
                          b.permissions.map((perm) => {
                            const meta = PERM_BADGES[perm];
                            if (!meta) return null;
                            const Icon = meta.icon;
                            return (
                              <span
                                key={perm}
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] border ${meta.cls}`}
                              >
                                <Icon className="w-2.5 h-2.5" />
                                {meta.label}
                              </span>
                            );
                          })
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] border bg-emerald-500/15 text-emerald-300 border-emerald-500/30">
                            <ShieldCheck className="w-2.5 h-2.5" />
                            Offline Sandboxed
                          </span>
                        )}
                        {b.configSchema?.length > 0 && (
                          <span className="text-[10px] text-[var(--ft-muted)] px-1.5">
                            {b.configSchema.length} inspector fields
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === "import" && (
            <div className="flex flex-col gap-3">
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,.fluxwidget.json,.html,.htm,application/json,text/html"
                onChange={handleFileUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="ft-pressable w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-dashed border-[var(--ft-border)] hover:border-[var(--ft-accent)] bg-white/5 hover:bg-white/10 text-xs font-medium cursor-pointer"
              >
                <Upload className="w-4 h-4 text-[var(--ft-accent)]" />
                Upload .fluxwidget.json or single-file .html
              </button>

              <label className="flex flex-col gap-1">
                <span className="text-xs text-[var(--ft-muted)]">
                  Or paste widget JSON / HTML
                </span>
                <textarea
                  rows={5}
                  value={rawInput}
                  onChange={(e) => setRawInput(e.target.value)}
                  placeholder='{ "id": "dev.hello", "name": "Hello", "html": "<div>Hi</div>" }'
                  className="w-full p-2.5 rounded-xl bg-black/25 border border-[var(--ft-border)] focus:border-[var(--ft-accent)] outline-none font-mono text-[11px] ft-scroll"
                />
              </label>

              {!previewBundle ? (
                <button
                  type="button"
                  onClick={handleParsePreview}
                  className="ft-pressable py-2 px-3 rounded-xl bg-white/10 hover:bg-white/15 border border-[var(--ft-border)] text-xs font-medium cursor-pointer"
                >
                  Inspect Bundle & Permissions
                </button>
              ) : (
                <div className="p-3 rounded-xl bg-white/5 border border-[var(--ft-accent)] flex flex-col gap-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold">
                      {previewBundle.name} (v{previewBundle.version})
                    </span>
                    <span className="text-[10px] font-mono text-[var(--ft-muted)]">
                      {previewBundle.id}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[11px] text-[var(--ft-muted)]">
                      Permissions:
                    </span>
                    {previewBundle.permissions?.length ? (
                      previewBundle.permissions.map((perm) => {
                        const meta = PERM_BADGES[perm];
                        if (!meta) return null;
                        const Icon = meta.icon;
                        return (
                          <span
                            key={perm}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] border ${meta.cls}`}
                          >
                            <Icon className="w-2.5 h-2.5" />
                            {meta.label}
                          </span>
                        );
                      })
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] border bg-emerald-500/15 text-emerald-300 border-emerald-500/30">
                        <ShieldCheck className="w-2.5 h-2.5" />
                        Offline Sandboxed
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleConfirmInstall(false)}
                      className="ft-pressable py-2 px-3 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium cursor-pointer"
                    >
                      Save to Library
                    </button>
                    <button
                      type="button"
                      onClick={() => handleConfirmInstall(true)}
                      className="ft-pressable py-2 px-3 rounded-xl text-xs font-semibold cursor-pointer"
                      style={{
                        backgroundColor: "var(--ft-accent)",
                        color: "var(--ft-accent-fg)",
                      }}
                    >
                      Install & Add
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === "dev" && (
            <div className="flex flex-col gap-3">
              <form
                onSubmit={handleLaunchDevUrl}
                className="flex flex-col gap-2.5 p-3 rounded-xl bg-white/5 border border-[var(--ft-border)]"
              >
                <span className="text-xs font-semibold">
                  Mount Local Dev Server
                </span>
                <p className="text-[11px] text-[var(--ft-muted)]">
                  Load a live local widget server inside a sandboxed frame.
                  Listen for <code className="font-mono">fluxtab:update</code>{" "}
                  and post <code className="font-mono">fluxtab:ready</code> via{" "}
                  <code className="font-mono">postMessage</code>.
                </p>
                <input
                  type="text"
                  placeholder="Widget Name (e.g. Local Telemetry)"
                  value={devName}
                  onChange={(e) => setDevName(e.target.value)}
                  className="px-2.5 py-1.5 rounded-xl bg-black/25 border border-[var(--ft-border)] focus:border-[var(--ft-accent)] outline-none text-xs"
                />
                <input
                  type="text"
                  required
                  placeholder="http://localhost:3001"
                  value={devUrl}
                  onChange={(e) => setDevUrl(e.target.value)}
                  className="px-2.5 py-1.5 rounded-xl bg-black/25 border border-[var(--ft-border)] focus:border-[var(--ft-accent)] outline-none text-xs font-mono"
                />
                <textarea
                  rows={2}
                  placeholder='Optional configSchema JSON: [{"key":"title","label":"Title","type":"text"}]'
                  value={devSchemaRaw}
                  onChange={(e) => setDevSchemaRaw(e.target.value)}
                  className="p-2 rounded-xl bg-black/25 border border-[var(--ft-border)] focus:border-[var(--ft-accent)] outline-none font-mono text-[11px]"
                />
                <button
                  type="submit"
                  className="ft-pressable w-full py-2 rounded-xl text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor: "var(--ft-accent)",
                    color: "var(--ft-accent-fg)",
                  }}
                >
                  Spawn Live Dev Widget
                </button>
              </form>

              {activeDevWidgets.length > 0 && (
                <div className="flex flex-col gap-2">
                  <span className="text-xs font-medium text-[var(--ft-muted)]">
                    Active Dev Widgets on Board
                  </span>
                  {activeDevWidgets.map((w) => (
                    <div
                      key={w.id}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white/5 border border-[var(--ft-border)]"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">
                          {w.title || "Dev Widget"}
                        </div>
                        <div className="text-[10px] font-mono text-[var(--ft-muted)] truncate">
                          {w.devUrl}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={isBundling}
                        onClick={() => handleBundleDevWidget(w)}
                        className="ft-pressable inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer shrink-0 disabled:opacity-50"
                        style={{
                          backgroundColor: "var(--ft-accent)",
                          color: "var(--ft-accent-fg)",
                        }}
                      >
                        <PackagePlus className="w-3.5 h-3.5" />
                        Bundle & Save
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default DeveloperWidgetsModal;

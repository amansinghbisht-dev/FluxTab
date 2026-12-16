import { useEffect, useRef, useState } from "react";
import { Clock as ClockIcon, Pause, Play, RotateCcw, Timer } from "lucide-react";
import DraggableWrapper from "../../components/DraggableWrapper";
import ResizableWrapper from "../../components/ResizableWrapper";
import { useDashboard } from "../../context/useDashboard";
import { WIDGET_MIN_SIZES } from "../../constants/widgetSizes";
import {
  getWidgetHeaderMetrics,
  getWidgetShellStyle,
} from "../../utils/widgetStyles";

const FOCUS_SECONDS = 25 * 60;
const BREAK_SECONDS = 5 * 60;

function playGentleChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(587.33, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.18);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.65);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.7);
    osc.onended = () => ctx.close();
  } catch {
    // Ignore audio errors cleanly
  }
}

const DefaultClock = ({
  id,
  initialX,
  initialY,
  initialW,
  initialH,
  zIndex,
  title,
  use24h = false,
  showSeconds = true,
  widgetStyle,
}) => {
  const { updateWidget } = useDashboard();
  const [minW, minH] = WIDGET_MIN_SIZES.clock;
  const [liveSize, setLiveSize] = useState(null);
  const size = liveSize ?? {
    width: Math.max(initialW || 280, minW),
    height: Math.max(initialH || 200, minH),
  };

  const [now, setNow] = useState(() => new Date());
  const [tab, setTab] = useState("clock");
  const [phase, setPhase] = useState("focus");
  const [secondsLeft, setSecondsLeft] = useState(FOCUS_SECONDS);
  const [isRunning, setIsRunning] = useState(false);
  const phaseRef = useRef(phase);

  const shellStyle = getWidgetShellStyle(widgetStyle);
  const header = getWidgetHeaderMetrics(widgetStyle);
  const readoutSize = widgetStyle?.textSize
    ? Math.max(18, Math.round(widgetStyle.textSize * 1.9))
    : undefined;

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!isRunning) return;
    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          playGentleChime();
          const nextPhase = phaseRef.current === "focus" ? "break" : "focus";
          setPhase(nextPhase);
          setIsRunning(false);
          return nextPhase === "focus" ? FOCUS_SECONDS : BREAK_SECONDS;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [isRunning]);

  const timeString = now.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    ...(showSeconds ? { second: "2-digit" } : {}),
    hour12: !use24h,
  });

  const dateString = now.toLocaleDateString([], {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const secs = String(secondsLeft % 60).padStart(2, "0");

  const handleResize = (event, { size: newSize }) => setLiveSize(newSize);
  const handleResizeStop = (event, { size: newSize }) => {
    setLiveSize(null);
    updateWidget(id, { w: newSize.width, h: newSize.height });
  };
  const handleDragStop = (event, data) => {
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

  return (
    <DraggableWrapper
      defaultPosition={{ x: initialX ?? 0, y: initialY ?? 0 }}
      onStop={handleDragStop}
      id={id}
      zIndex={zIndex}
    >
      <div style={{ width: size.width, height: size.height }}>
        <ResizableWrapper
          width={size.width}
          height={size.height}
          minConstraints={[minW, minH]}
          maxConstraints={[maxW, maxH]}
          onResize={handleResize}
          onResizeStop={handleResizeStop}
        >
          <div
            style={shellStyle}
            className="flex flex-col w-full h-full ft-widget-shell rounded-2xl shadow-2xl overflow-hidden"
          >
            {header.showHeader ? (
              <div
                style={{ height: `${header.height}px` }}
                className="flex items-center justify-between px-3 w-full ft-widget-header shrink-0 cursor-grab active:cursor-grabbing"
              >
                <div
                  style={{ fontSize: `${header.fontSize}px` }}
                  className="flex items-center gap-1.5 font-medium text-[var(--ft-muted)] truncate"
                >
                  {tab === "clock" ? (
                    <ClockIcon className="w-3 h-3 text-[var(--ft-accent)] shrink-0" />
                  ) : (
                    <Timer className="w-3 h-3 text-[var(--ft-accent)] shrink-0" />
                  )}
                  <span className="truncate">
                    {title || (tab === "clock" ? "Clock" : "Focus Timer")}
                  </span>
                </div>

                <div className="flex items-center gap-1 no-drag">
                  <button
                    type="button"
                    onClick={() => setTab("clock")}
                    className={`ft-pressable px-2 py-0.5 rounded-md text-[11px] font-medium cursor-pointer ${
                      tab === "clock"
                        ? "bg-[var(--ft-accent-soft)] text-[var(--ft-accent)]"
                        : "text-[var(--ft-muted)] hover:text-[var(--ft-text)]"
                    }`}
                  >
                    Time
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab("focus")}
                    className={`ft-pressable px-2 py-0.5 rounded-md text-[11px] font-medium cursor-pointer ${
                      tab === "focus"
                        ? "bg-[var(--ft-accent-soft)] text-[var(--ft-accent)]"
                        : "text-[var(--ft-muted)] hover:text-[var(--ft-text)]"
                    }`}
                  >
                    Focus
                  </button>
                </div>
              </div>
            ) : (
              <div
                title="Drag widget"
                className="h-3 w-full shrink-0 cursor-grab active:cursor-grabbing hover:bg-white/5 transition-colors"
              />
            )}

            {tab === "clock" ? (
              <div className="flex-1 flex flex-col items-center justify-center px-3 text-center select-none overflow-hidden min-w-0">
                <div
                  style={readoutSize ? { fontSize: `${readoutSize}px` } : undefined}
                  className="text-2xl sm:text-4xl font-semibold tracking-tight tabular-nums text-[var(--ft-text)] max-w-full truncate"
                >
                  {timeString}
                </div>
                <div className="text-xs sm:text-sm font-medium text-[var(--ft-muted)] mt-1 max-w-full truncate">
                  {dateString}
                </div>
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center px-4 gap-3 no-drag">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setIsRunning(false);
                      setPhase("focus");
                      setSecondsLeft(FOCUS_SECONDS);
                    }}
                    className={`ft-pressable px-2 py-0.5 rounded-full text-[11px] font-medium cursor-pointer ${
                      phase === "focus"
                        ? "bg-[var(--ft-accent-soft)] text-[var(--ft-accent)]"
                        : "text-[var(--ft-muted)] hover:text-[var(--ft-text)]"
                    }`}
                  >
                    Focus 25m
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsRunning(false);
                      setPhase("break");
                      setSecondsLeft(BREAK_SECONDS);
                    }}
                    className={`ft-pressable px-2 py-0.5 rounded-full text-[11px] font-medium cursor-pointer ${
                      phase === "break"
                        ? "bg-[var(--ft-accent-soft)] text-[var(--ft-accent)]"
                        : "text-[var(--ft-muted)] hover:text-[var(--ft-text)]"
                    }`}
                  >
                    Break 5m
                  </button>
                </div>

                <div
                  style={readoutSize ? { fontSize: `${readoutSize}px` } : undefined}
                  className="text-3xl sm:text-4xl font-semibold tracking-tight tabular-nums text-[var(--ft-text)] select-none"
                >
                  {mins}:{secs}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label={isRunning ? "Pause timer" : "Start timer"}
                    onClick={() => setIsRunning((r) => !r)}
                    className="ft-pressable inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium cursor-pointer"
                    style={{
                      backgroundColor: "var(--ft-accent)",
                      color: "var(--ft-accent-fg)",
                    }}
                  >
                    {isRunning ? (
                      <>
                        <Pause className="w-3.5 h-3.5" />
                        Pause
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" />
                        Start
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    aria-label="Reset timer"
                    onClick={() => {
                      setIsRunning(false);
                      setSecondsLeft(
                        phase === "focus" ? FOCUS_SECONDS : BREAK_SECONDS,
                      );
                    }}
                    className="ft-pressable p-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-[var(--ft-muted)] hover:text-[var(--ft-text)] cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </ResizableWrapper>
      </div>
    </DraggableWrapper>
  );
};

export default DefaultClock;

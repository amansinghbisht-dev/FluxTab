import { useEffect, useRef, useState } from "react";
import { Clock as ClockIcon, Pause, Play, RotateCcw, Timer } from "lucide-react";
import DraggableWrapper from "../../components/DraggableWrapper";
import ResizableWrapper from "../../components/ResizableWrapper";
import { useDashboard } from "../../context/useDashboard";
import { WIDGET_MIN_SIZES, clampWidgetSize } from "../../constants/widgetSizes";
import { snapToGrid } from "../../utils/layoutHelpers";
import {
  getWidgetHeaderMetrics,
  getWidgetShellStyle,
} from "../../utils/widgetStyles";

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

function getTimeParts(now, timezone) {
  if (!timezone || timezone === "local") {
    return {
      hours: now.getHours(),
      minutes: now.getMinutes(),
      seconds: now.getSeconds(),
    };
  }
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      hour12: false,
      hour: "numeric",
      minute: "numeric",
      second: "numeric",
    }).formatToParts(now);
    const map = {};
    for (const p of parts) map[p.type] = parseInt(p.value, 10);
    return {
      hours: map.hour % 24,
      minutes: map.minute || 0,
      seconds: map.second || 0,
    };
  } catch {
    return {
      hours: now.getHours(),
      minutes: now.getMinutes(),
      seconds: now.getSeconds(),
    };
  }
}

const AnalogClockFace = ({ hours, minutes, seconds, showSeconds, size }) => {
  const hourAngle = ((hours % 12) + minutes / 60) * 30;
  const minAngle = (minutes + seconds / 60) * 6;
  const secAngle = seconds * 6;
  const dim = Math.max(88, Math.min(180, size));

  return (
    <svg
      viewBox="0 0 120 120"
      style={{ width: `${dim}px`, height: `${dim}px` }}
      className="select-none shrink-0"
      aria-hidden="true"
    >
      <circle
        cx="60"
        cy="60"
        r="54"
        fill="none"
        stroke="var(--ft-border)"
        strokeWidth="2"
      />
      {Array.from({ length: 12 }).map((_, i) => {
        const angle = (i * 30 * Math.PI) / 180;
        const x1 = 60 + Math.sin(angle) * 46;
        const y1 = 60 - Math.cos(angle) * 46;
        const x2 = 60 + Math.sin(angle) * 51;
        const y2 = 60 - Math.cos(angle) * 51;
        return (
          <line
            key={i}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke="var(--ft-muted)"
            strokeWidth={i % 3 === 0 ? "2" : "1"}
            strokeLinecap="round"
          />
        );
      })}
      <line
        x1="60"
        y1="60"
        x2="60"
        y2="32"
        stroke="var(--ft-text)"
        strokeWidth="3"
        strokeLinecap="round"
        transform={`rotate(${hourAngle} 60 60)`}
      />
      <line
        x1="60"
        y1="60"
        x2="60"
        y2="20"
        stroke="var(--ft-text)"
        strokeWidth="2"
        strokeLinecap="round"
        transform={`rotate(${minAngle} 60 60)`}
      />
      {showSeconds && (
        <line
          x1="60"
          y1="66"
          x2="60"
          y2="16"
          stroke="var(--ft-accent)"
          strokeWidth="1.4"
          strokeLinecap="round"
          transform={`rotate(${secAngle} 60 60)`}
        />
      )}
      <circle cx="60" cy="60" r="3" fill="var(--ft-accent)" />
    </svg>
  );
};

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
  clockStyle = "digital",
  dateFormat = "short",
  timezone = "local",
  focusMinutes = 25,
  breakMinutes = 5,
  autoStartNext = false,
  soundEnabled = true,
  defaultTab = "clock",
  widgetStyle,
}) => {
  const { updateWidget, settings } = useDashboard();
  const gridSnap = settings?.gridSnap || 0;
  const [minW, minH] = WIDGET_MIN_SIZES.clock;
  const [liveSize, setLiveSize] = useState(null);
  const size = liveSize ?? {
    width: Math.max(initialW || 280, minW),
    height: Math.max(initialH || 200, minH),
  };

  const focusSec = Math.max(1, Math.min(120, focusMinutes || 25)) * 60;
  const breakSec = Math.max(1, Math.min(60, breakMinutes || 5)) * 60;

  const [now, setNow] = useState(() => new Date());
  const [tab, setTab] = useState(defaultTab);
  const [phase, setPhase] = useState("focus");
  const [secondsLeft, setSecondsLeft] = useState(focusSec);
  const [hasStarted, setHasStarted] = useState(false);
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
          if (soundEnabled) playGentleChime();
          const nextPhase = phaseRef.current === "focus" ? "break" : "focus";
          setPhase(nextPhase);
          if (!autoStartNext) {
            setIsRunning(false);
            setHasStarted(false);
          }
          return nextPhase === "focus" ? focusSec : breakSec;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [isRunning, focusSec, breakSec, autoStartNext, soundEnabled]);

  const tzOption =
    timezone && timezone !== "local" ? { timeZone: timezone } : {};

  let timeString;
  let dateString = "";
  try {
    timeString = now.toLocaleTimeString([], {
      ...tzOption,
      hour: "2-digit",
      minute: "2-digit",
      ...(showSeconds ? { second: "2-digit" } : {}),
      hour12: !use24h,
    });

    if (dateFormat !== "hidden") {
      dateString = now.toLocaleDateString(
        [],
        dateFormat === "long"
          ? { ...tzOption, weekday: "long", month: "long", day: "numeric" }
          : dateFormat === "numeric"
            ? { ...tzOption, year: "numeric", month: "2-digit", day: "2-digit" }
            : { ...tzOption, weekday: "short", month: "short", day: "numeric" },
      );
    }
  } catch {
    timeString = now.toLocaleTimeString();
  }

  const timeParts = getTimeParts(now, timezone);
  const effectiveSeconds =
    isRunning || hasStarted
      ? secondsLeft
      : phase === "focus"
        ? focusSec
        : breakSec;
  const mins = String(Math.floor(effectiveSeconds / 60)).padStart(2, "0");
  const secs = String(effectiveSeconds % 60).padStart(2, "0");

  const handleResize = (event, { size: newSize }) => setLiveSize(newSize);
  const handleResizeStop = (event, { size: newSize }) => {
    setLiveSize(null);
    const snapped = clampWidgetSize(
      "clock",
      gridSnap ? snapToGrid(newSize.width, gridSnap) : newSize.width,
      gridSnap ? snapToGrid(newSize.height, gridSnap) : newSize.height,
    );
    updateWidget(id, { w: snapped.w, h: snapped.h });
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
              <div className="flex-1 flex flex-col items-center justify-center px-3 text-center select-none overflow-hidden min-w-0 gap-1">
                {clockStyle === "analog" ? (
                  <AnalogClockFace
                    hours={timeParts.hours}
                    minutes={timeParts.minutes}
                    seconds={timeParts.seconds}
                    showSeconds={showSeconds}
                    size={Math.min(size.width, size.height) - 68}
                  />
                ) : (
                  <div
                    style={
                      readoutSize ? { fontSize: `${readoutSize}px` } : undefined
                    }
                    className={`${
                      clockStyle === "minimal"
                        ? "text-3xl sm:text-5xl font-light tracking-tight"
                        : "text-2xl sm:text-4xl font-semibold tracking-tight"
                    } tabular-nums text-[var(--ft-text)] max-w-full truncate`}
                  >
                    {timeString}
                  </div>
                )}

                {dateFormat !== "hidden" && dateString && (
                  <div className="text-xs sm:text-sm font-medium text-[var(--ft-muted)] max-w-full truncate">
                    {dateString}
                  </div>
                )}
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center px-4 gap-3 no-drag">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setIsRunning(false);
                      setHasStarted(false);
                      setPhase("focus");
                      setSecondsLeft(focusSec);
                    }}
                    className={`ft-pressable px-2 py-0.5 rounded-full text-[11px] font-medium cursor-pointer ${
                      phase === "focus"
                        ? "bg-[var(--ft-accent-soft)] text-[var(--ft-accent)]"
                        : "text-[var(--ft-muted)] hover:text-[var(--ft-text)]"
                    }`}
                  >
                    Focus {focusMinutes || 25}m
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsRunning(false);
                      setHasStarted(false);
                      setPhase("break");
                      setSecondsLeft(breakSec);
                    }}
                    className={`ft-pressable px-2 py-0.5 rounded-full text-[11px] font-medium cursor-pointer ${
                      phase === "break"
                        ? "bg-[var(--ft-accent-soft)] text-[var(--ft-accent)]"
                        : "text-[var(--ft-muted)] hover:text-[var(--ft-text)]"
                    }`}
                  >
                    Break {breakMinutes || 5}m
                  </button>
                </div>

                <div
                  style={
                    readoutSize ? { fontSize: `${readoutSize}px` } : undefined
                  }
                  className="text-3xl sm:text-4xl font-semibold tracking-tight tabular-nums text-[var(--ft-text)] select-none"
                >
                  {mins}:{secs}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label={isRunning ? "Pause timer" : "Start timer"}
                    onClick={() => {
                      if (!isRunning && !hasStarted) {
                        setSecondsLeft(
                          phase === "focus" ? focusSec : breakSec,
                        );
                        setHasStarted(true);
                      }
                      setIsRunning((r) => !r);
                    }}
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
                      setHasStarted(false);
                      setSecondsLeft(phase === "focus" ? focusSec : breakSec);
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

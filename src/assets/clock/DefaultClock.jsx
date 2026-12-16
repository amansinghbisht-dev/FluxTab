import { useEffect, useRef, useState } from "react";
import { Clock as ClockIcon, Pause, Play, RotateCcw, Timer } from "lucide-react";
import DraggableWrapper from "../../components/DraggableWrapper";
import WidgetFrame from "../../components/WidgetFrame";
import { useDashboard } from "../../context/useDashboard";
import { WIDGET_MIN_SIZES, clampWidgetSize } from "../../constants/widgetSizes";
import { snapToGrid } from "../../utils/layoutHelpers";

const DEFAULT_WORLD_ZONES = [
  { id: "UTC", label: "UTC" },
  { id: "America/New_York", label: "NYC" },
  { id: "Europe/London", label: "LON" },
  { id: "Asia/Tokyo", label: "TYO" },
];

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

function formatZoneTime(now, timeZone, use24h) {
  try {
    return now.toLocaleTimeString([], {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
      hour12: !use24h,
    });
  } catch {
    return "--:--";
  }
}

const AnalogClockFace = ({
  hours,
  minutes,
  seconds,
  showSeconds,
  size,
  dialStyle = "classic",
}) => {
  const hourAngle = ((hours % 12) + minutes / 60) * 30;
  const minAngle = (minutes + seconds / 60) * 6;
  const secAngle = seconds * 6;
  const dim = Math.max(88, Math.min(185, size));
  const numerals = ["12", "3", "6", "9"];

  return (
    <svg
      viewBox="0 0 120 120"
      style={{ width: `${dim}px`, height: `${dim}px` }}
      className="select-none shrink-0"
      aria-hidden="true"
    >
      {dialStyle !== "ticks" && (
        <circle
          cx="60"
          cy="60"
          r="54"
          fill={dialStyle === "bauhaus" ? "var(--ft-accent-soft)" : "none"}
          stroke="var(--ft-border)"
          strokeWidth={dialStyle === "bauhaus" ? "1.5" : "2"}
        />
      )}
      {Array.from({ length: 12 }).map((_, i) => {
        if (dialStyle === "bauhaus" && i % 3 === 0) return null;
        const angle = (i * 30 * Math.PI) / 180;
        const inner = dialStyle === "ticks" ? 44 : 46;
        const x1 = 60 + Math.sin(angle) * inner;
        const y1 = 60 - Math.cos(angle) * inner;
        const x2 = 60 + Math.sin(angle) * 51;
        const y2 = 60 - Math.cos(angle) * 51;
        return (
          <line
            key={i}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke={i % 3 === 0 ? "var(--ft-text)" : "var(--ft-muted)"}
            strokeWidth={i % 3 === 0 ? "2" : "1"}
            strokeLinecap="round"
          />
        );
      })}
      {dialStyle === "bauhaus" &&
        numerals.map((num, idx) => {
          const angle = (idx * 90 * Math.PI) / 180;
          const x = 60 + Math.sin(angle) * 42;
          const y = 60 - Math.cos(angle) * 42 + 3.5;
          return (
            <text
              key={num}
              x={x}
              y={y}
              textAnchor="middle"
              fill="var(--ft-text)"
              fontSize="10"
              fontWeight="700"
            >
              {num}
            </text>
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

const RingProgress = ({ progress, size = 132, children }) => {
  const stroke = 5;
  const r = (size - stroke * 2) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - Math.max(0, Math.min(1, progress)));

  return (
    <div
      style={{ width: `${size}px`, height: `${size}px` }}
      className="relative flex items-center justify-center shrink-0"
    >
      <svg
        width={size}
        height={size}
        className="-rotate-90 absolute inset-0 pointer-events-none"
        aria-hidden="true"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--ft-border)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--ft-accent)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 280ms ease" }}
        />
      </svg>
      <div className="relative z-10 flex flex-col items-center justify-center text-center px-2">
        {children}
      </div>
    </div>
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
  clockStyle = "digital", // "digital" | "minimal" | "3d" | "flip" | "analog" | "focus-ring" | "world"
  dialStyle = "classic",
  showModeToggle = true,
  dateFormat = "short",
  timezone = "local",
  worldZones,
  focusMinutes = 25,
  breakMinutes = 5,
  autoStartNext = false,
  soundEnabled = true,
  defaultTab = "clock",
  widgetStyle,
  onGuidesChange,
}) => {
  const { updateWidget, settings, theme } = useDashboard();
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
  const [tilt, setTilt] = useState({ x: 8, y: -10 });
  const phaseRef = useRef(phase);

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
  const displayHour = use24h
    ? timeParts.hours
    : timeParts.hours % 12 || 12;
  const hh = String(displayHour).padStart(2, "0");
  const mm = String(timeParts.minutes).padStart(2, "0");
  const ss = String(timeParts.seconds).padStart(2, "0");
  const ampm = timeParts.hours >= 12 ? "PM" : "AM";

  const effectiveSeconds =
    isRunning || hasStarted
      ? secondsLeft
      : phase === "focus"
        ? focusSec
        : breakSec;
  const totalPhaseSec = phase === "focus" ? focusSec : breakSec;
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

  const isFrameless = widgetStyle?.containerMode === "frameless";
  const isZeroChromeHero = clockStyle === "minimal" && isFrameless;
  const allow3dTilt = clockStyle === "3d" && !theme?.reducedMotion;

  const headerRight =
    showModeToggle && !isZeroChromeHero ? (
      <div
        className={`flex items-center gap-1 ${
          isFrameless
            ? "px-1.5 py-0.5 rounded-full bg-black/45 backdrop-blur-md border border-white/15"
            : ""
        }`}
      >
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
    ) : null;

  const zones =
    Array.isArray(worldZones) && worldZones.length > 0
      ? worldZones
      : DEFAULT_WORLD_ZONES;

  const handle3dPointerMove = (e) => {
    if (!allow3dTilt) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
    const ny = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
    setTilt({ x: Math.round(-ny * 22), y: Math.round(nx * 26) });
  };

  const renderClockFace = () => {
    if (clockStyle === "analog") {
      return (
        <AnalogClockFace
          hours={timeParts.hours}
          minutes={timeParts.minutes}
          seconds={timeParts.seconds}
          showSeconds={showSeconds}
          size={Math.min(size.width, size.height) - 68}
          dialStyle={dialStyle}
        />
      );
    }

    if (clockStyle === "3d") {
      const fontSize3d = readoutSize || Math.max(34, Math.min(64, Math.round(size.width * 0.16)));
      return (
        <div
          className="ft-3d-stage flex flex-col items-center justify-center w-full py-2"
          onMouseMove={handle3dPointerMove}
          onMouseLeave={() => setTilt({ x: 8, y: -10 })}
        >
          <div
            className="ft-3d-card relative flex items-baseline gap-1.5"
            style={{
              transform: theme?.reducedMotion
                ? undefined
                : `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`,
            }}
          >
            <span className="relative inline-block">
              <span
                aria-hidden="true"
                style={{
                  fontSize: `${fontSize3d}px`,
                  transform: "translateZ(-18px)",
                  color: "var(--ft-accent)",
                  opacity: 0.28,
                }}
                className="absolute inset-0 font-bold tracking-tight ft-tabular pointer-events-none select-none blur-[1px]"
              >
                {hh}:{mm}
              </span>
              <span
                aria-hidden="true"
                style={{
                  fontSize: `${fontSize3d}px`,
                  transform: "translateZ(-8px)",
                  color: "var(--ft-accent)",
                  opacity: 0.5,
                }}
                className="absolute inset-0 font-bold tracking-tight ft-tabular pointer-events-none select-none"
              >
                {hh}:{mm}
              </span>
              <span
                style={{
                  fontSize: `${fontSize3d}px`,
                  transform: "translateZ(12px)",
                  textShadow: "0 10px 28px rgba(0,0,0,0.45)",
                }}
                className="relative inline-block font-bold tracking-tight ft-tabular text-[var(--ft-text)]"
              >
                {hh}:{mm}
              </span>
            </span>
            {showSeconds && (
              <span
                style={{
                  transform: "translateZ(18px)",
                  color: "var(--ft-accent)",
                }}
                className="text-base sm:text-lg font-semibold ft-tabular"
              >
                :{ss}
              </span>
            )}
            {!use24h && (
              <span
                style={{ transform: "translateZ(10px)" }}
                className="text-xs font-semibold text-[var(--ft-muted)] ml-0.5"
              >
                {ampm}
              </span>
            )}
          </div>
        </div>
      );
    }

    if (clockStyle === "flip") {
      const cardSize = readoutSize
        ? Math.max(24, Math.round(readoutSize * 0.9))
        : Math.max(26, Math.min(44, Math.round(size.width * 0.11)));
      return (
        <div className="flex items-center gap-1.5 ft-tabular">
          {[hh, mm, ...(showSeconds ? [ss] : [])].map((seg, i) => (
            <div key={i} className="flex items-center gap-1.5">
              {i > 0 && (
                <span className="text-lg font-bold text-[var(--ft-muted)]">
                  :
                </span>
              )}
              <div
                style={{ fontSize: `${cardSize}px` }}
                className="ft-flip-digit px-2.5 py-1.5 rounded-xl font-bold tracking-tight text-[var(--ft-text)] leading-none"
              >
                {seg}
              </div>
            </div>
          ))}
          {!use24h && (
            <span className="text-[11px] font-semibold text-[var(--ft-muted)] ml-1">
              {ampm}
            </span>
          )}
        </div>
      );
    }

    if (clockStyle === "focus-ring") {
      const ringDim = Math.max(96, Math.min(168, Math.min(size.width, size.height) - 48));
      const minuteProgress = (timeParts.seconds + 1) / 60;
      return (
        <RingProgress progress={minuteProgress} size={ringDim}>
          <span
            style={readoutSize ? { fontSize: `${Math.round(readoutSize * 0.72)}px` } : undefined}
            className="text-xl sm:text-2xl font-semibold ft-tabular text-[var(--ft-text)]"
          >
            {hh}:{mm}
          </span>
          {showSeconds && (
            <span className="text-[11px] ft-tabular text-[var(--ft-accent)] font-medium">
              {ss}s {!use24h ? ampm : ""}
            </span>
          )}
        </RingProgress>
      );
    }

    if (clockStyle === "world") {
      return (
        <div className="w-full px-3 flex flex-col gap-1.5 no-drag">
          <div className="flex items-baseline justify-between border-b border-[var(--ft-border)] pb-1.5">
            <span className="text-xs font-medium text-[var(--ft-muted)]">
              Local
            </span>
            <span
              style={readoutSize ? { fontSize: `${Math.round(readoutSize * 0.75)}px` } : undefined}
              className="text-lg font-semibold ft-tabular text-[var(--ft-text)]"
            >
              {timeString}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {zones.slice(0, 4).map((z) => (
              <div
                key={z.id}
                className="flex items-center justify-between px-2 py-1 rounded-lg bg-white/5 text-xs"
              >
                <span className="text-[11px] font-medium text-[var(--ft-muted)]">
                  {z.label}
                </span>
                <span className="font-semibold ft-tabular text-[var(--ft-text)]">
                  {formatZoneTime(now, z.id, use24h)}
                </span>
              </div>
            ))}
          </div>
        </div>
      );
    }

    // "digital" or "minimal"
    const heroFont =
      clockStyle === "minimal"
        ? readoutSize
          ? `${Math.round(readoutSize * 1.2)}px`
          : "clamp(2.4rem, 5vw, 3.75rem)"
        : readoutSize
          ? `${readoutSize}px`
          : undefined;

    return (
      <div
        style={heroFont ? { fontSize: heroFont } : undefined}
        className={`${
          clockStyle === "minimal"
            ? "font-extralight tracking-tight leading-none"
            : "text-2xl sm:text-4xl font-semibold tracking-tight"
        } ft-tabular text-[var(--ft-text)] max-w-full truncate`}
      >
        {timeString}
      </div>
    );
  };

  return (
    <DraggableWrapper
      defaultPosition={{ x: initialX ?? 0, y: initialY ?? 0 }}
      onStop={handleDragStop}
      onGuidesChange={onGuidesChange}
      id={id}
      zIndex={zIndex}
    >
      <WidgetFrame
        id={id}
        title={title}
        defaultTitle={tab === "clock" ? "Clock" : "Focus Timer"}
        icon={tab === "clock" ? ClockIcon : Timer}
        headerRight={headerRight}
        editableTitle
        onTitleChange={(nextTitle) => updateWidget(id, { title: nextTitle })}
        widgetStyle={widgetStyle}
        framelessHoverActions={!isZeroChromeHero && showModeToggle}
        resizableProps={{
          width: size.width,
          height: size.height,
          minConstraints: [minW, minH],
          maxConstraints: [maxW, maxH],
          onResize: handleResize,
          onResizeStop: handleResizeStop,
        }}
      >
        {tab === "clock" ? (
          <div className="flex-1 flex flex-col items-center justify-center px-3 text-center select-none overflow-hidden min-w-0 gap-1 cursor-grab active:cursor-grabbing">
            {renderClockFace()}

            {clockStyle !== "world" &&
              dateFormat !== "hidden" &&
              dateString && (
                <div className="text-xs sm:text-sm font-medium text-[var(--ft-muted)] max-w-full truncate">
                  {dateString}
                </div>
              )}
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center px-4 gap-2.5 no-drag">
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

            {clockStyle === "focus-ring" ? (
              <RingProgress
                progress={effectiveSeconds / Math.max(1, totalPhaseSec)}
                size={Math.max(88, Math.min(126, size.height - 92))}
              >
                <span className="text-xl font-semibold ft-tabular text-[var(--ft-text)]">
                  {mins}:{secs}
                </span>
              </RingProgress>
            ) : (
              <div
                style={
                  readoutSize ? { fontSize: `${readoutSize}px` } : undefined
                }
                className="text-3xl sm:text-4xl font-semibold tracking-tight ft-tabular text-[var(--ft-text)] select-none"
              >
                {mins}:{secs}
              </div>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label={isRunning ? "Pause timer" : "Start timer"}
                onClick={() => {
                  if (!isRunning && !hasStarted) {
                    setSecondsLeft(phase === "focus" ? focusSec : breakSec);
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
      </WidgetFrame>
    </DraggableWrapper>
  );
};

export default DefaultClock;

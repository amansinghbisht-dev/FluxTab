import { useEffect, useMemo, useState } from "react";
import DraggableWrapper from "../../components/DraggableWrapper";
import WidgetFrame from "../../components/WidgetFrame";
import { useDashboard } from "../../context/useDashboard";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Clock,
  Pencil,
  Trash2,
} from "lucide-react";
import { WIDGET_MIN_SIZES, clampWidgetSize } from "../../constants/widgetSizes";
import { snapToGrid } from "../../utils/layoutHelpers";

const REFRESH_OPTIONS = [
  "Never",
  "30m",
  "1h",
  "2h",
  "3h",
  "12h",
  "Daily",
  "Weekly",
];

function getLast7Days() {
  const days = [];
  const base = new Date();
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(base);
    d.setDate(base.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString([], { weekday: "narrow" });
    days.push({ key, label, isToday: i === 0 });
  }
  return days;
}

const DefaultChecklist = ({
  id,
  initialX,
  initialY,
  initialW,
  initialH,
  zIndex,
  title,
  content,
  checklistStyle = "list", // "list" | "compact" | "habit" | "split"
  hideCompleted = false,
  widgetStyle,
  onGuidesChange,
}) => {
  const tasks = useMemo(
    () => (Array.isArray(content) ? content : []),
    [content],
  );

  const [minW, minH] = WIDGET_MIN_SIZES.checklist;
  const [liveSize, setLiveSize] = useState(null);
  const size = liveSize ?? {
    width: Math.max(initialW || 300, minW),
    height: Math.max(initialH || 400, minH),
  };

  const [newTask, setNewTask] = useState("");
  const [selectedRefresh, setSelectedRefresh] = useState("Daily");
  const [editingTaskId, setEditingTaskId] = useState(null);
  const [editingText, setEditingText] = useState("");
  const { updateWidget, settings } = useDashboard();
  const gridSnap = settings?.gridSnap || 0;

  const textSize = widgetStyle?.textSize;
  const isFrameless = widgetStyle?.containerMode === "frameless";
  const last7Days = useMemo(() => getLast7Days(), []);
  const todayKey = last7Days[last7Days.length - 1].key;

  useEffect(() => {
    const checkRefreshTimers = () => {
      if (tasks.length === 0) return;

      let hasChanges = false;
      const now = new Date();

      const updatedTasks = tasks.map((task) => {
        if (!task.done || task.refresh === "Never" || !task.lastCompleted) {
          return task;
        }

        const completedDate = new Date(task.lastCompleted);
        const diffMs = now - completedDate;
        if (diffMs < 0) return task;
        const diffMinutes = diffMs / (1000 * 60);
        const diffHours = diffMs / (1000 * 60 * 60);

        let shouldReset = false;

        if (task.refresh === "30m" && diffMinutes >= 30) shouldReset = true;
        else if (task.refresh === "1h" && diffHours >= 1) shouldReset = true;
        else if (task.refresh === "2h" && diffHours >= 2) shouldReset = true;
        else if (task.refresh === "3h" && diffHours >= 3) shouldReset = true;
        else if (task.refresh === "12h" && diffHours >= 12) shouldReset = true;
        else if (task.refresh === "Daily") {
          if (
            completedDate.getDate() !== now.getDate() ||
            completedDate.getMonth() !== now.getMonth() ||
            completedDate.getFullYear() !== now.getFullYear()
          ) {
            shouldReset = true;
          }
        } else if (task.refresh === "Weekly") {
          const diffDays = diffMs / (1000 * 60 * 60 * 24);
          if (diffDays >= 7) shouldReset = true;
        }

        if (shouldReset) {
          hasChanges = true;
          return { ...task, done: false, lastCompleted: null };
        }

        return task;
      });

      if (hasChanges) {
        updateWidget(id, { content: updatedTasks }, { skipHistory: true });
      }
    };

    checkRefreshTimers();
    const intervalId = setInterval(checkRefreshTimers, 60000);
    return () => clearInterval(intervalId);
  }, [tasks, id, updateWidget]);

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && newTask.trim() !== "") {
      e.preventDefault();

      const taskId =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const newTaskObj = {
        taskId,
        task: newTask.trim(),
        refresh: selectedRefresh,
        done: false,
        lastCompleted: null,
        streakDays: {},
      };

      updateWidget(id, { content: [...tasks, newTaskObj] });
      setNewTask("");
    }
  };

  const toggleTask = (taskId) => {
    const updatedTasks = tasks.map((t) => {
      if (t.taskId === taskId) {
        const isNowDone = !t.done;
        const streakDays = { ...(t.streakDays || {}) };
        if (isNowDone) {
          streakDays[todayKey] = true;
        } else {
          delete streakDays[todayKey];
        }
        return {
          ...t,
          done: isNowDone,
          lastCompleted: isNowDone ? new Date().toISOString() : null,
          streakDays,
        };
      }
      return t;
    });
    updateWidget(id, { content: updatedTasks });
  };

  const toggleStreakDay = (taskId, dayKey, e) => {
    e.stopPropagation();
    const updatedTasks = tasks.map((t) => {
      if (t.taskId !== taskId) return t;
      const streakDays = { ...(t.streakDays || {}) };
      if (streakDays[dayKey]) {
        delete streakDays[dayKey];
      } else {
        streakDays[dayKey] = true;
      }
      const isToday = dayKey === todayKey;
      return {
        ...t,
        streakDays,
        ...(isToday
          ? {
              done: Boolean(streakDays[dayKey]),
              lastCompleted: streakDays[dayKey]
                ? new Date().toISOString()
                : null,
            }
          : {}),
      };
    });
    updateWidget(id, { content: updatedTasks });
  };

  const updateTaskRefresh = (taskId, refresh) => {
    updateWidget(id, {
      content: tasks.map((t) => (t.taskId === taskId ? { ...t, refresh } : t)),
    });
  };

  const commitTaskEdit = (taskId) => {
    const trimmed = editingText.trim();
    if (trimmed) {
      updateWidget(id, {
        content: tasks.map((t) =>
          t.taskId === taskId ? { ...t, task: trimmed } : t,
        ),
      });
    }
    setEditingTaskId(null);
    setEditingText("");
  };

  const moveTask = (taskId, delta, e) => {
    e.stopPropagation();
    const index = tasks.findIndex((t) => t.taskId === taskId);
    if (index < 0) return;
    const targetIndex = index + delta;
    if (targetIndex < 0 || targetIndex >= tasks.length) return;
    const copy = [...tasks];
    const [item] = copy.splice(index, 1);
    copy.splice(targetIndex, 0, item);
    updateWidget(id, { content: copy });
  };

  const deleteTask = (taskId, e) => {
    e.stopPropagation();
    const updatedTasks = tasks.filter((t) => t.taskId !== taskId);
    updateWidget(id, { content: updatedTasks });
  };

  const clearCompleted = () => {
    updateWidget(id, { content: tasks.filter((t) => !t.done) });
  };

  const handleResize = (event, { size: newSize }) => {
    setLiveSize(newSize);
  };

  const handleResizeStop = (event, { size: newSize }) => {
    setLiveSize(null);
    const snapped = clampWidgetSize(
      "checklist",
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

  const doneCount = tasks.filter((t) => t.done).length;
  const progressPct = tasks.length
    ? Math.round((doneCount / tasks.length) * 100)
    : 0;
  const visibleTasks = hideCompleted ? tasks.filter((t) => !t.done) : tasks;

  const headerRight = (
    <div className="flex items-center gap-1.5">
      {tasks.length > 0 && (
        <span className="text-[10px] ft-tabular text-[var(--ft-muted)]">
          {doneCount}/{tasks.length}
        </span>
      )}
      {doneCount > 0 && (
        <button
          type="button"
          onClick={clearCompleted}
          className="text-[10px] text-[var(--ft-muted)] hover:text-[var(--ft-text)] px-1.5 py-0.5 rounded bg-white/5 hover:bg-white/10 cursor-pointer"
        >
          Clear done
        </button>
      )}
    </div>
  );

  const renderTaskRow = (element, visibleIndex, totalCount) => {
    const isEditing = editingTaskId === element.taskId;
    const isCompact = checklistStyle === "compact";

    return (
      <div
        key={element.taskId}
        className={`flex flex-col rounded-lg group hover:bg-white/5 transition-colors ${
          isCompact ? "px-1.5 py-1" : "p-2 gap-1.5"
        }`}
      >
        <div className="flex items-center justify-between gap-1.5">
          <div
            className="flex items-center gap-2.5 cursor-pointer overflow-hidden flex-1 min-w-0"
            onClick={() => !isEditing && toggleTask(element.taskId)}
          >
            <div
              className={`flex shrink-0 items-center justify-center ${
                isCompact ? "w-4 h-4" : "w-5 h-5"
              } rounded-full border transition-colors`}
              style={
                element.done
                  ? {
                      backgroundColor: "var(--ft-accent)",
                      borderColor: "var(--ft-accent)",
                    }
                  : { borderColor: "var(--ft-muted)" }
              }
            >
              {element.done && (
                <Check
                  className={isCompact ? "w-2.5 h-2.5" : "w-3.5 h-3.5"}
                  style={{ color: "var(--ft-accent-fg)" }}
                  strokeWidth={3}
                />
              )}
            </div>

            {isEditing ? (
              <input
                type="text"
                autoFocus
                value={editingText}
                onMouseDown={(e) => e.stopPropagation()}
                onPointerDown={(e) => e.stopPropagation()}
                onChange={(e) => setEditingText(e.target.value)}
                onBlur={() => commitTaskEdit(element.taskId)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    commitTaskEdit(element.taskId);
                  } else if (e.key === "Escape") {
                    setEditingTaskId(null);
                    setEditingText("");
                  }
                }}
                onClick={(e) => e.stopPropagation()}
                className="flex-1 min-w-0 bg-white/10 px-2 py-0.5 rounded border border-[var(--ft-accent)] outline-none text-sm text-[var(--ft-text)]"
              />
            ) : (
              <span
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  setEditingTaskId(element.taskId);
                  setEditingText(element.task);
                }}
                style={textSize ? { fontSize: `${textSize}px` } : undefined}
                className={`${
                  isCompact ? "text-xs" : "text-sm"
                } font-medium truncate ${
                  element.done
                    ? "line-through text-[var(--ft-muted)]"
                    : "text-[var(--ft-text)]"
                }`}
              >
                {element.task}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <label
              className="flex items-center gap-0.5 text-[10px] text-[var(--ft-muted)] hover:text-[var(--ft-text)] cursor-pointer"
              title="Auto-reset schedule"
              onClick={(e) => e.stopPropagation()}
            >
              <Clock className="w-3 h-3 shrink-0" />
              <select
                aria-label={`Reset cadence for ${element.task}`}
                value={element.refresh}
                onChange={(e) =>
                  updateTaskRefresh(element.taskId, e.target.value)
                }
                className="bg-transparent outline-none cursor-pointer text-[10px]"
              >
                {REFRESH_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </label>

            <div className="flex items-center opacity-0 group-hover:opacity-100 transition-opacity">
              {!hideCompleted && checklistStyle !== "split" && (
                <>
                  <button
                    type="button"
                    aria-label={`Move ${element.task} up`}
                    disabled={visibleIndex === 0}
                    onClick={(e) => moveTask(element.taskId, -1, e)}
                    className="p-0.5 text-[var(--ft-muted)] hover:text-[var(--ft-text)] disabled:opacity-25 cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${element.task} down`}
                    disabled={visibleIndex === totalCount - 1}
                    onClick={(e) => moveTask(element.taskId, 1, e)}
                    className="p-0.5 text-[var(--ft-muted)] hover:text-[var(--ft-text)] disabled:opacity-25 cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                </>
              )}

              <button
                type="button"
                aria-label={`Edit task ${element.task}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setEditingTaskId(element.taskId);
                  setEditingText(element.task);
                }}
                className="p-0.5 text-[var(--ft-muted)] hover:text-[var(--ft-text)] cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                aria-label={`Delete task ${element.task}`}
                onClick={(e) => deleteTask(element.taskId, e)}
                className="p-0.5 text-[var(--ft-muted)] hover:text-red-400 hover:bg-red-400/10 rounded cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {checklistStyle === "habit" && (
          <div className="flex items-center justify-between pl-7 pr-1 pt-0.5">
            <span className="text-[10px] text-[var(--ft-muted)]">7d streak</span>
            <div className="flex items-center gap-1">
              {last7Days.map((day) => {
                const filled = day.isToday
                  ? Boolean(element.done || element.streakDays?.[day.key])
                  : Boolean(element.streakDays?.[day.key]);
                return (
                  <button
                    key={day.key}
                    type="button"
                    title={`${day.key}${day.isToday ? " (Today)" : ""}`}
                    onClick={(e) => toggleStreakDay(element.taskId, day.key, e)}
                    style={
                      filled
                        ? {
                            backgroundColor: "var(--ft-accent)",
                            color: "var(--ft-accent-fg)",
                            borderColor: "var(--ft-accent)",
                          }
                        : undefined
                    }
                    className={`w-4 h-4 rounded-full text-[9px] font-semibold flex items-center justify-center border cursor-pointer transition-colors ${
                      filled
                        ? ""
                        : "border-[var(--ft-border)] text-[var(--ft-muted)] hover:border-[var(--ft-accent)]"
                    }`}
                  >
                    {day.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  };

  const pendingTasks = visibleTasks.filter((t) => !t.done);
  const completedTasks = visibleTasks.filter((t) => t.done);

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
        defaultTitle="Checklist"
        headerRight={headerRight}
        editableTitle
        onTitleChange={(nextTitle) => updateWidget(id, { title: nextTitle })}
        widgetStyle={widgetStyle}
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
        {checklistStyle === "compact" && tasks.length > 0 && (
          <div className="px-3 pt-2 shrink-0">
            <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
              <div
                style={{
                  width: `${progressPct}%`,
                  backgroundColor: "var(--ft-accent)",
                }}
                className="h-full rounded-full transition-all duration-200"
              />
            </div>
          </div>
        )}

        <div
          className={`flex-1 overflow-y-auto ft-scroll p-3 no-drag flex flex-col gap-1 ${
            isFrameless ? "pt-7" : ""
          }`}
        >
          {visibleTasks.length === 0 && (
            <div className="text-[var(--ft-muted)] text-sm text-center mt-4 italic">
              {tasks.length > 0 && hideCompleted
                ? "All tasks completed!"
                : "No tasks yet. Type below to add one!"}
            </div>
          )}

          {checklistStyle === "split" ? (
            <>
              {pendingTasks.length > 0 && (
                <div className="text-[10px] uppercase tracking-wider text-[var(--ft-muted)] px-2 pt-1">
                  To Do ({pendingTasks.length})
                </div>
              )}
              {pendingTasks.map((el, i) =>
                renderTaskRow(el, i, pendingTasks.length),
              )}

              {completedTasks.length > 0 && (
                <div className="text-[10px] uppercase tracking-wider text-[var(--ft-muted)] px-2 pt-2 border-t border-[var(--ft-border)] mt-1">
                  Done ({completedTasks.length})
                </div>
              )}
              {completedTasks.map((el, i) =>
                renderTaskRow(el, i, completedTasks.length),
              )}
            </>
          ) : (
            visibleTasks.map((el, i) =>
              renderTaskRow(el, i, visibleTasks.length),
            )
          )}
        </div>

        <div
          style={
            isFrameless ? undefined : { backgroundColor: "var(--ft-subsurface)" }
          }
          className={`flex items-center p-3 border-t border-[var(--ft-border)] shrink-0 gap-2 min-w-0 ${
            isFrameless ? "bg-transparent" : ""
          }`}
        >
          <input
            type="text"
            value={newTask}
            onChange={(e) => setNewTask(e.target.value)}
            onKeyDown={handleKeyDown}
            className="flex-1 min-w-0 bg-transparent no-drag outline-none text-[var(--ft-text)] placeholder:text-[var(--ft-muted)] text-sm font-medium"
            placeholder="Add a task..."
            spellCheck="false"
          />

          <select
            value={selectedRefresh}
            onChange={(e) => setSelectedRefresh(e.target.value)}
            className="shrink-0 text-xs px-2 py-1.5 bg-white/10 hover:bg-white/15 text-[var(--ft-text)] rounded border border-[var(--ft-border)] transition-colors cursor-pointer no-drag outline-none"
          >
            {REFRESH_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>
      </WidgetFrame>
    </DraggableWrapper>
  );
};

export default DefaultChecklist;

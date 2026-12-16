import { useEffect, useMemo, useState } from "react";
import DraggableWrapper from "../../components/DraggableWrapper";
import ResizableWrapper from "../../components/ResizableWrapper";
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
import {
  getWidgetHeaderMetrics,
  getWidgetShellStyle,
} from "../../utils/widgetStyles";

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

const DefaultChecklist = ({
  id,
  initialX,
  initialY,
  initialW,
  initialH,
  zIndex,
  title,
  content,
  hideCompleted = false,
  widgetStyle,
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

  const shellStyle = getWidgetShellStyle(widgetStyle);
  const header = getWidgetHeaderMetrics(widgetStyle);
  const textSize = widgetStyle?.textSize;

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
      };

      updateWidget(id, { content: [...tasks, newTaskObj] });
      setNewTask("");
    }
  };

  const toggleTask = (taskId) => {
    const updatedTasks = tasks.map((t) => {
      if (t.taskId === taskId) {
        const isNowDone = !t.done;
        return {
          ...t,
          done: isNowDone,
          lastCompleted: isNowDone ? new Date().toISOString() : null,
        };
      }
      return t;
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
  const visibleTasks = hideCompleted ? tasks.filter((t) => !t.done) : tasks;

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
                className="flex items-center justify-between px-3 w-full ft-widget-header shrink-0 cursor-grab active:cursor-grabbing gap-2"
              >
                <span
                  style={{ fontSize: `${header.fontSize}px` }}
                  className="font-medium text-[var(--ft-muted)] truncate"
                >
                  {title || "Checklist"}
                  {tasks.length > 0 && ` · ${doneCount}/${tasks.length}`}
                </span>
                <div className="flex items-center gap-2 shrink-0 no-drag">
                  {doneCount > 0 && (
                    <button
                      type="button"
                      onClick={clearCompleted}
                      className="text-[10px] text-[var(--ft-muted)] hover:text-[var(--ft-text)] px-1.5 py-0.5 rounded bg-white/5 hover:bg-white/10 cursor-pointer"
                    >
                      Clear done
                    </button>
                  )}
                  <div className="w-8 h-1 bg-white/20 rounded-full shrink-0" />
                </div>
              </div>
            ) : (
              <div
                title="Drag widget"
                className="h-3 w-full shrink-0 cursor-grab active:cursor-grabbing hover:bg-white/5 transition-colors"
              />
            )}

            <div className="flex-1 overflow-y-auto ft-scroll p-3 no-drag flex flex-col gap-1.5">
              {visibleTasks.length === 0 && (
                <div className="text-[var(--ft-muted)] text-sm text-center mt-4 italic">
                  {tasks.length > 0 && hideCompleted
                    ? "All tasks completed!"
                    : "No tasks yet. Type below to add one!"}
                </div>
              )}

              {visibleTasks.map((element, visibleIndex) => {
                const isEditing = editingTaskId === element.taskId;
                return (
                  <div
                    key={element.taskId}
                    className="flex items-center justify-between p-2 rounded-lg group hover:bg-white/5 transition-colors gap-1.5"
                  >
                    <div
                      className="flex items-center gap-2.5 cursor-pointer overflow-hidden flex-1 min-w-0"
                      onClick={() => !isEditing && toggleTask(element.taskId)}
                    >
                      <div
                        className="flex shrink-0 items-center justify-center w-5 h-5 rounded-full border transition-colors"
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
                            className="w-3.5 h-3.5"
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
                          style={
                            textSize ? { fontSize: `${textSize}px` } : undefined
                          }
                          className={`text-sm font-medium truncate ${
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
                        {!hideCompleted && (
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
                              disabled={visibleIndex === visibleTasks.length - 1}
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
                );
              })}
            </div>

            <div
              style={{ backgroundColor: "var(--ft-subsurface)" }}
              className="flex items-center p-3 border-t border-[var(--ft-border)] shrink-0 gap-2 min-w-0"
            >
              <input
                type="text"
                value={newTask}
                onChange={(e) => setNewTask(e.target.value)}
                onKeyDown={handleKeyDown}
                className="flex-1 min-w-0 bg-transparent no-drag outline-none text-[var(--ft-text)] placeholder:text-[var(--ft-muted)] text-sm font-medium"
                placeholder="Add a task & press Enter..."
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
          </div>
        </ResizableWrapper>
      </div>
    </DraggableWrapper>
  );
};

export default DefaultChecklist;

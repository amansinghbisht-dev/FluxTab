import { useEffect, useMemo, useState } from "react";
import DraggableWrapper from "../../components/DraggableWrapper";
import ResizableWrapper from "../../components/ResizableWrapper";
import { useDashboard } from "../../context/useDashboard";
import { Check, Trash2, Clock } from "lucide-react";
import { WIDGET_MIN_SIZES } from "../../constants/widgetSizes";

const DefaultChecklist = ({
  id,
  initialX,
  initialY,
  initialW,
  initialH,
  title,
  content,
}) => {
  const tasks = useMemo(
    () => (Array.isArray(content) ? content : []),
    [content],
  );

  const [minW, minH] = WIDGET_MIN_SIZES.checklist;
  const [size, setSize] = useState({
    width: Math.max(initialW || 300, minW),
    height: Math.max(initialH || 400, minH),
  });
  const [newTask, setNewTask] = useState("");
  const [selectedRefresh, setSelectedRefresh] = useState("Daily");
  const { updateWidget } = useDashboard();

  // --- AUTOMATIC REFRESH LOGIC (With Background Polling) ---
  useEffect(() => {
    // This function checks all tasks and un-checks them if their time is up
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

        // Evaluate all the different time options
        if (task.refresh === "30m" && diffMinutes >= 30) shouldReset = true;
        else if (task.refresh === "1h" && diffHours >= 1) shouldReset = true;
        else if (task.refresh === "2h" && diffHours >= 2) shouldReset = true;
        else if (task.refresh === "3h" && diffHours >= 3) shouldReset = true;
        else if (task.refresh === "12h" && diffHours >= 12) shouldReset = true;
        else if (task.refresh === "Daily") {
          // Reset if the calendar day has changed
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
        updateWidget(id, { content: updatedTasks });
      }
    };

    // 1. Run the check immediately when the component mounts or tasks update
    checkRefreshTimers();

    // 2. Set up a background timer to run the check every 60 seconds
    const intervalId = setInterval(checkRefreshTimers, 60000);

    // Cleanup the timer when the widget is closed or re-rendered
    return () => clearInterval(intervalId);
  }, [tasks, id, updateWidget]);

  // --- ADD TASK ---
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

  // --- TOGGLE TASK ---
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

  // --- DELETE TASK ---
  const deleteTask = (taskId, e) => {
    e.stopPropagation();
    const updatedTasks = tasks.filter((t) => t.taskId !== taskId);
    updateWidget(id, { content: updatedTasks });
  };

  const handleResize = (event, { size: newSize }) => {
    setSize(newSize);
  };

  const handleResizeStop = (event, { size: newSize }) => {
    setSize(newSize);
    updateWidget(id, { w: newSize.width, h: newSize.height });
  };

  const handleDragStop = (event, data) => {
    updateWidget(id, { x: data.x, y: data.y });
  };

  return (
    <DraggableWrapper
      defaultPosition={{ x: initialX ?? 0, y: initialY ?? 0 }}
      onStop={handleDragStop}
      id={id}
    >
      <div style={{ width: size.width, height: size.height }}>
        <ResizableWrapper
          width={size.width}
          height={size.height}
          minConstraints={[minW, minH]}
          onResize={handleResize}
          onResizeStop={handleResizeStop}
        >
          <div className="flex flex-col w-full h-full ft-widget-shell rounded-2xl shadow-2xl overflow-hidden">
            {/* Drag Handle */}
            <div className="flex items-center justify-between px-3 h-7 w-full ft-widget-header shrink-0 cursor-grab active:cursor-grabbing">
              <span className="text-[11px] font-medium text-[var(--ft-muted)] truncate">
                {title || "Checklist"}
                {tasks.length > 0 &&
                  ` · ${tasks.filter((t) => t.done).length}/${tasks.length}`}
              </span>
              <div className="w-8 h-1 bg-white/20 rounded-full shrink-0" />
            </div>

            {/* Task List */}
            <div className="flex-1 overflow-y-auto ft-scroll p-3 no-drag flex flex-col gap-2">
              {tasks.length === 0 && (
                <div className="text-[var(--ft-muted)] text-sm text-center mt-4 italic">
                  No tasks yet. Type below to add one!
                </div>
              )}

              {tasks.map((element) => (
                <div
                  key={element.taskId}
                  className="flex items-center justify-between p-2 rounded-lg group hover:bg-white/5 transition-colors"
                >
                  <div
                    className="flex items-center gap-3 cursor-pointer overflow-hidden flex-1"
                    onClick={() => toggleTask(element.taskId)}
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

                    <span
                      className={`text-sm font-medium truncate ${
                        element.done
                          ? "line-through text-[var(--ft-muted)]"
                          : "text-[var(--ft-text)]"
                      }`}
                    >
                      {element.task}
                    </span>
                  </div>

                  {/* Actions Area: Refresh Tag & Delete Button */}
                  <div className="flex items-center gap-2 shrink-0 ml-2">
                    <span className="text-[10px] text-[var(--ft-muted)] flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {element.refresh}
                    </span>

                    <button
                      type="button"
                      aria-label={`Delete task ${element.task}`}
                      onClick={(e) => deleteTask(element.taskId, e)}
                      className="p-1 text-[var(--ft-muted)] hover:text-red-400 hover:bg-red-400/10 rounded opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Input Area */}
            <div className="flex items-center p-3 border-t border-[var(--ft-border)] bg-black/20 shrink-0 gap-2">
              <input
                type="text"
                value={newTask}
                onChange={(e) => setNewTask(e.target.value)}
                onKeyDown={handleKeyDown}
                className="flex-1 bg-transparent no-drag outline-none text-[var(--ft-text)] placeholder:text-[var(--ft-muted)] text-sm font-medium"
                placeholder="Add a task & press Enter..."
                spellCheck="false"
              />

              {/* Dropdown Selector for Refresh Timing */}
              <select
                value={selectedRefresh}
                onChange={(e) => setSelectedRefresh(e.target.value)}
                className="shrink-0 text-xs px-2 py-1.5 bg-white/10 hover:bg-white/15 text-[var(--ft-text)] rounded border border-[var(--ft-border)] transition-colors cursor-pointer no-drag outline-none"
              >
                <option value="Never">Never</option>
                <option value="30m">30m</option>
                <option value="1h">1h</option>
                <option value="2h">2h</option>
                <option value="3h">3h</option>
                <option value="12h">12h</option>
                <option value="Daily">Daily</option>
                <option value="Weekly">Weekly</option>
              </select>
            </div>
          </div>
        </ResizableWrapper>
      </div>
    </DraggableWrapper>
  );
};

export default DefaultChecklist;

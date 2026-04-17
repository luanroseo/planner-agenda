import type { TaskInstanceView } from "../lib/planner";
import { usePlanner } from "../PlannerContext";
import { Countdown } from "./Countdown";
import { toDateKey } from "../lib/dates";

type Props = {
  task: TaskInstanceView;
};

const recurrenceLabel: Record<TaskInstanceView["recurrence"], string> = {
  once: "Única",
  daily: "Diária",
  count: "Por quantidade",
};

export function TaskCard({ task }: Props) {
  const { currentMember, completeTask, state } = usePlanner();
  const isAssignee =
    currentMember && currentMember.id === task.memberId && !task.completed;

  const canCheck = Boolean(isAssignee && !task.overdue);
  const canCheckLate = Boolean(isAssignee && task.overdue);

  const memberName =
    state.members.find((m) => m.id === task.memberId)?.name ?? task.memberId;

  return (
    <article
      className={[
        "rounded-2xl border p-5 shadow-xl transition-shadow",
        task.overdue
          ? "border-rose-400/40 bg-rose-950/30"
          : task.completed
            ? "border-teal-400/30 bg-teal-950/20"
            : "border-white/10 bg-white/5 hover:border-teal-400/25",
      ].join(" ")}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-semibold text-white">{task.title}</h3>
            <span className="rounded-md bg-black/30 px-2 py-0.5 text-xs text-teal-200/90">
              {recurrenceLabel[task.recurrence]}
            </span>
            {task.remainingCount != null && (
              <span className="rounded-md bg-teal-600/40 px-2 py-0.5 text-xs font-medium text-white">
                Faltam {task.remainingCount}
              </span>
            )}
          </div>
          {task.description && (
            <p className="mt-1 max-w-2xl text-sm text-teal-100/75">
              {task.description}
            </p>
          )}
          <p className="mt-2 text-xs text-teal-200/60">
            Responsável: {memberName} · Limite hoje:{" "}
            {task.deadlineAt.toLocaleTimeString("pt-BR", {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </p>
        </div>
        {task.completed && (
          <span className="rounded-lg bg-teal-600/80 px-3 py-1 text-xs font-semibold text-white">
            Concluída
          </span>
        )}
        {task.overdue && !task.completed && (
          <span className="rounded-lg bg-rose-600/90 px-3 py-1 text-xs font-semibold text-white">
            Atrasada
          </span>
        )}
      </div>

      <div className="mt-4">
        <Countdown
          target={task.deadlineAt}
          windowStart={task.windowStartAt}
        />
      </div>

      {currentMember?.id === task.memberId && !task.completed && (
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!canCheck && !canCheckLate}
            onClick={() =>
              completeTask(
                task.assignmentId,
                task.memberId,
                toDateKey(new Date()),
              )
            }
            className={[
              "rounded-xl px-4 py-2 text-sm font-semibold transition",
              canCheck || canCheckLate
                ? canCheckLate
                  ? "bg-amber-600 text-white hover:bg-amber-500"
                  : "bg-teal-500 text-white hover:bg-teal-400"
                : "cursor-not-allowed bg-white/10 text-white/40",
            ].join(" ")}
            title={
              canCheckLate
                ? "Registro fora do prazo — o gestor já pode ver no painel."
                : undefined
            }
          >
            {canCheckLate ? "Registrar conclusão (atrasada)" : "Dar check"}
          </button>
        </div>
      )}

      {currentMember &&
        currentMember.role === "manager" &&
        currentMember.id !== task.memberId && (
          <p className="mt-3 text-xs text-teal-200/50">
            Visão do gestor — quem executa é {memberName}.
          </p>
        )}
    </article>
  );
}

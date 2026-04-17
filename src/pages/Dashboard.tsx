import { useMemo } from "react";
import { usePlanner } from "../PlannerContext";
import { TaskCard } from "../components/TaskCard";
import { ManagerNotifier } from "../components/ManagerNotifier";
import { listTeamInstancesToday } from "../lib/planner";
import { toDateKey } from "../lib/dates";

export function Dashboard() {
  const {
    currentMember,
    state,
    todayInstances,
    overdueForManager,
    now,
  } = usePlanner();

  const dateKey = toDateKey(now);

  const teamToday = useMemo(() => {
    if (!currentMember || currentMember.role !== "manager") return [];
    return listTeamInstancesToday(
      state.assignments,
      state.members,
      currentMember.teamId,
      dateKey,
      state.completions,
      now,
    ).filter((t) => t.memberId !== currentMember.id);
  }, [
    currentMember,
    state.assignments,
    state.members,
    state.completions,
    dateKey,
    now,
  ]);

  if (!currentMember) {
    return (
      <div className="rounded-2xl border border-white/10 bg-white/5 p-8 text-center">
        <p className="text-lg text-white/90">
          Selecione quem está usando o sistema no canto superior direito.
        </p>
        <p className="mt-2 text-sm text-teal-200/70">
          Cada pessoa vê suas tarefas; o perfil de gestor vê alertas de atraso.
        </p>
      </div>
    );
  }

  return (
    <>
      <ManagerNotifier
        enabled={currentMember.role === "manager"}
        overdue={overdueForManager}
      />

      <div className="mb-8">
        <h2 className="text-2xl font-bold text-white">Painel</h2>
        <p className="mt-1 text-teal-100/80">
          Olá,{" "}
          <span className="font-semibold text-teal-50">{currentMember.name}</span>{" "}
          —{" "}
          {currentMember.role === "manager"
            ? "visão de gestão da sua equipe."
            : "suas entregas do dia."}
        </p>
      </div>

      {currentMember.role === "manager" && overdueForManager.length > 0 && (
        <section className="mb-10 rounded-2xl border border-rose-400/35 bg-rose-950/40 p-6 shadow-lg">
          <h3 className="text-lg font-semibold text-rose-100">
            Atenção: {overdueForManager.length} tarefa(s) fora do horário
          </h3>
          <p className="mt-1 text-sm text-rose-200/80">
            O sistema também pode avisar por notificação do navegador (com sua
            permissão). Use como gatilho para acompanhamento.
          </p>
          <ul className="mt-4 space-y-2 text-sm text-rose-50/95">
            {overdueForManager.map((t) => {
              const who = state.members.find((m) => m.id === t.memberId)?.name;
              return (
                <li key={`${t.assignmentId}-${t.memberId}-${t.dateKey}`}>
                  · <strong>{t.title}</strong> — {who}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="mb-10">
        <h3 className="mb-4 text-lg font-semibold text-white">
          Minhas tarefas ({dateKey})
        </h3>
        {todayInstances.length === 0 ? (
          <p className="rounded-xl border border-white/10 bg-white/5 px-4 py-6 text-sm text-teal-200/80">
            Nada pendente para você neste dia neste perfil.
          </p>
        ) : (
          <div className="space-y-4">
            {todayInstances.map((t) => (
              <TaskCard
                key={`${t.assignmentId}-${t.memberId}-${t.dateKey}-${t.recurrence}`}
                task={t}
              />
            ))}
          </div>
        )}
      </section>

      {currentMember.role === "manager" && teamToday.length > 0 && (
        <section>
          <h3 className="mb-4 text-lg font-semibold text-white">
            Todas as tarefas da equipe hoje
          </h3>
          <div className="space-y-4">
            {teamToday.map((t) => (
              <TaskCard
                key={`team-${t.assignmentId}-${t.memberId}-${t.dateKey}`}
                task={t}
              />
            ))}
          </div>
        </section>
      )}
    </>
  );
}

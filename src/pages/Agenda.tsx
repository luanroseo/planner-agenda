import { usePlanner } from "../PlannerContext";
import { TaskCard } from "../components/TaskCard";
import { toDateKey } from "../lib/dates";

export function Agenda() {
  const { currentMember, todayInstances } = usePlanner();
  const dateKey = toDateKey(new Date());

  if (!currentMember) {
    return (
      <p className="text-teal-200/80">
        Escolha um perfil no topo para ver a agenda.
      </p>
    );
  }

  return (
    <div>
      <h2 className="text-2xl font-bold text-white">Agenda de hoje</h2>
      <p className="mt-1 text-teal-100/75">
        {dateKey} — limite e contagem em tempo real.
      </p>
      <div className="mt-8 space-y-4">
        {todayInstances.length === 0 ? (
          <p className="text-sm text-teal-200/70">
            Sem itens para este perfil hoje.
          </p>
        ) : (
          todayInstances.map((t) => (
            <TaskCard
              key={`ag-${t.assignmentId}-${t.memberId}-${t.dateKey}`}
              task={t}
            />
          ))
        )}
      </div>
    </div>
  );
}

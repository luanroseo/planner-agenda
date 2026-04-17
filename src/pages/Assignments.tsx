import { useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { usePlanner } from "../PlannerContext";
import { isSupabaseConfigured } from "../lib/supabase-client";
import type { Assignment, Recurrence } from "../lib/types";
import { minutesToTime } from "../lib/dates";

function emptyFormDefaults() {
  return {
    teamId: "",
    title: "",
    description: "",
    recurrence: "daily" as Recurrence,
    deadlineTime: "17:00",
    windowStart: "09:00",
    onceDate: new Date().toISOString().slice(0, 10),
    totalOccurrences: 3,
    assigneeIds: [] as string[],
  };
}

export function Assignments() {
  const {
    state,
    addAssignment,
    updateAssignment,
    deleteAssignment,
    toggleAssignmentActive,
    currentMember,
  } = usePlanner();
  const useRemote = isSupabaseConfigured();
  const { isMaster } = useAuth();
  const canManageOrg = !useRemote || isMaster;

  const [editingAssignmentId, setEditingAssignmentId] = useState<
    string | null
  >(null);

  const defaults = emptyFormDefaults();
  const [teamId, setTeamId] = useState(defaults.teamId);
  const [title, setTitle] = useState(defaults.title);
  const [description, setDescription] = useState(defaults.description);
  const [recurrence, setRecurrence] = useState<Recurrence>(defaults.recurrence);
  const [deadlineTime, setDeadlineTime] = useState(defaults.deadlineTime);
  const [windowStart, setWindowStart] = useState(defaults.windowStart);
  const [onceDate, setOnceDate] = useState(defaults.onceDate);
  const [totalOccurrences, setTotalOccurrences] = useState(
    defaults.totalOccurrences,
  );
  const [assigneeIds, setAssigneeIds] = useState<string[]>(
    defaults.assigneeIds,
  );

  const membersOfTeam = state.members.filter((m) => m.teamId === teamId);

  const canUseForm = Boolean(canManageOrg && teamId);
  const canSubmit =
    canManageOrg &&
    teamId &&
    title.trim().length > 0 &&
    assigneeIds.length > 0;

  function resetForm() {
    const d = emptyFormDefaults();
    setTeamId(d.teamId);
    setTitle(d.title);
    setDescription(d.description);
    setRecurrence(d.recurrence);
    setDeadlineTime(d.deadlineTime);
    setWindowStart(d.windowStart);
    setOnceDate(d.onceDate);
    setTotalOccurrences(d.totalOccurrences);
    setAssigneeIds(d.assigneeIds);
    setEditingAssignmentId(null);
  }

  function startEdit(a: Assignment) {
    setEditingAssignmentId(a.id);
    setTeamId(a.teamId);
    setTitle(a.title);
    setDescription(a.description);
    setRecurrence(a.recurrence);
    setDeadlineTime(a.deadlineTime);
    setWindowStart(minutesToTime(a.windowStartMinutes ?? 0));
    setOnceDate(a.onceDate ?? new Date().toISOString().slice(0, 10));
    setTotalOccurrences(a.totalOccurrences ?? 3);
    setAssigneeIds([...a.assigneeIds]);
  }

  function buildPayload(): Omit<Assignment, "id" | "createdAt"> {
    const [wh, wm] = windowStart.split(":").map(Number);
    const windowStartMinutes = wh * 60 + wm;

    const base: Omit<Assignment, "id" | "createdAt"> = {
      teamId,
      title: title.trim(),
      description: description.trim(),
      recurrence,
      assigneeIds,
      deadlineTime,
      windowStartMinutes: Number.isFinite(windowStartMinutes)
        ? windowStartMinutes
        : 0,
      active: true,
    };

    if (recurrence === "once") base.onceDate = onceDate;
    if (recurrence === "count")
      base.totalOccurrences = Math.max(1, totalOccurrences);

    return base;
  }

  return (
    <div className="space-y-10">
      <div>
        <h2 className="text-2xl font-bold text-white">Atribuições</h2>
        <p className="mt-1 max-w-3xl text-sm text-teal-100/80">
          Defina tarefas <strong>diárias</strong>, <strong>únicas</strong> (uma
          data) ou por <strong>quantidade</strong> (várias conclusões no total).
          Gestores podem atribuir a <strong>qualquer equipe</strong>. O prazo do
          dia e a janela inicial alimentam o cronômetro na tela do colaborador.
        </p>
      </div>

      {!canManageOrg && (
        <p className="rounded-xl border border-amber-400/30 bg-amber-950/30 px-4 py-3 text-sm text-amber-100/90">
          Somente o master da organização cadastra e edita atribuições. Você
          visualiza as da sua equipe.
        </p>
      )}

      <section className="rounded-2xl border border-white/10 bg-white/5 p-6">
        <h3 className="text-lg font-semibold text-white">
          {editingAssignmentId ? "Editar atribuição" : "Nova atribuição"}
        </h3>
        <form
          className="mt-4 grid gap-4 md:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!canSubmit) return;

            const [wh, wm] = windowStart.split(":").map(Number);
            const windowStartMinutes = wh * 60 + wm;

            if (editingAssignmentId) {
              const existing = state.assignments.find(
                (x) => x.id === editingAssignmentId,
              );
              if (!existing) return;

              const patch: Parameters<typeof updateAssignment>[1] = {
                teamId,
                title: title.trim(),
                description: description.trim(),
                recurrence,
                assigneeIds,
                deadlineTime,
                windowStartMinutes: Number.isFinite(windowStartMinutes)
                  ? windowStartMinutes
                  : 0,
                active: existing.active,
              };
              if (recurrence === "once") patch.onceDate = onceDate;
              else patch.onceDate = undefined;
              if (recurrence === "count")
                patch.totalOccurrences = Math.max(1, totalOccurrences);
              else patch.totalOccurrences = undefined;

              updateAssignment(editingAssignmentId, patch);
              resetForm();
              return;
            }

            addAssignment(buildPayload());
            resetForm();
          }}
        >
          <div className="md:col-span-2">
            <label className="text-xs font-medium text-teal-200/80">
              Equipe
            </label>
            <select
              className="mt-1 w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-sm text-white outline-none focus:ring-2 focus:ring-teal-500"
              value={teamId}
              onChange={(e) => {
                setTeamId(e.target.value);
                setAssigneeIds([]);
              }}
              disabled={!canManageOrg}
            >
              <option value="">Selecione…</option>
              {state.teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="text-xs font-medium text-teal-200/80">
              Título
            </label>
            <input
              className="mt-1 w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-sm text-white outline-none focus:ring-2 focus:ring-teal-500"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={!canUseForm}
            />
          </div>

          <div className="md:col-span-2">
            <label className="text-xs font-medium text-teal-200/80">
              Descrição
            </label>
            <textarea
              className="mt-1 min-h-[80px] w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-sm text-white outline-none focus:ring-2 focus:ring-teal-500"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={!canUseForm}
            />
          </div>

          <div>
            <label className="text-xs font-medium text-teal-200/80">
              Recorrência
            </label>
            <select
              className="mt-1 w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-sm text-white outline-none focus:ring-2 focus:ring-teal-500"
              value={recurrence}
              onChange={(e) => setRecurrence(e.target.value as Recurrence)}
              disabled={!canUseForm}
            >
              <option value="daily">Diária</option>
              <option value="once">Única (data)</option>
              <option value="count">Quantidade (N vezes no total)</option>
            </select>
          </div>

          {recurrence === "once" && (
            <div>
              <label className="text-xs font-medium text-teal-200/80">
                Data
              </label>
              <input
                type="date"
                className="mt-1 w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-sm text-white outline-none focus:ring-2 focus:ring-teal-500"
                value={onceDate}
                onChange={(e) => setOnceDate(e.target.value)}
                disabled={!canUseForm}
              />
            </div>
          )}

          {recurrence === "count" && (
            <div>
              <label className="text-xs font-medium text-teal-200/80">
                Total de conclusões por pessoa
              </label>
              <input
                type="number"
                min={1}
                className="mt-1 w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-sm text-white outline-none focus:ring-2 focus:ring-teal-500"
                value={totalOccurrences}
                onChange={(e) =>
                  setTotalOccurrences(Number(e.target.value) || 1)
                }
                disabled={!canUseForm}
              />
            </div>
          )}

          <div>
            <label className="text-xs font-medium text-teal-200/80">
              Início da janela (contagem)
            </label>
            <input
              type="time"
              className="mt-1 w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-sm text-white outline-none focus:ring-2 focus:ring-teal-500"
              value={windowStart}
              onChange={(e) => setWindowStart(e.target.value)}
              disabled={!canUseForm}
            />
          </div>

          <div>
            <label className="text-xs font-medium text-teal-200/80">
              Limite do dia
            </label>
            <input
              type="time"
              className="mt-1 w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-sm text-white outline-none focus:ring-2 focus:ring-teal-500"
              value={deadlineTime}
              onChange={(e) => setDeadlineTime(e.target.value)}
              disabled={!canUseForm}
            />
          </div>

          <div className="md:col-span-2">
            <label className="text-xs font-medium text-teal-200/80">
              Responsáveis
            </label>
            <div className="mt-2 flex flex-wrap gap-2">
              {membersOfTeam.map((m) => {
                const on = assigneeIds.includes(m.id);
                return (
                  <button
                    type="button"
                    key={m.id}
                    disabled={!teamId || !canUseForm}
                    onClick={() => {
                      setAssigneeIds((prev) =>
                        on ? prev.filter((x) => x !== m.id) : [...prev, m.id],
                      );
                    }}
                    className={[
                      "rounded-lg border px-3 py-1.5 text-xs font-medium transition",
                      on
                        ? "border-teal-400 bg-teal-600/50 text-white"
                        : "border-white/15 bg-black/20 text-teal-100/80 hover:border-teal-400/40",
                    ].join(" ")}
                  >
                    {m.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap gap-2 md:col-span-2">
            <button
              type="submit"
              disabled={!canSubmit}
              className="rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-500 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {editingAssignmentId ? "Atualizar atribuição" : "Salvar atribuição"}
            </button>
            {editingAssignmentId && (
              <button
                type="button"
                onClick={() => resetForm()}
                className="rounded-xl border border-white/20 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/10"
              >
                Cancelar edição
              </button>
            )}
          </div>
        </form>
      </section>

      <section>
        <h3 className="text-lg font-semibold text-white">Lista</h3>
        <div className="mt-4 space-y-3">
          {state.assignments.length === 0 && (
            <p className="text-sm text-teal-200/70">Nenhuma ainda.</p>
          )}
          {state.assignments.map((a) => {
            const team = state.teams.find((t) => t.id === a.teamId);
            const hideFromPeer =
              useRemote &&
              !canManageOrg &&
              currentMember &&
              a.teamId !== currentMember.teamId;
            if (hideFromPeer) return null;

            return (
              <div
                key={a.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/25 px-4 py-3"
              >
                <div>
                  <p className="font-medium text-white">{a.title}</p>
                  <p className="text-xs text-teal-200/70">
                    {team?.name} · {a.recurrence} · até {a.deadlineTime} ·{" "}
                    {a.active ? "ativa" : "pausada"}
                  </p>
                </div>
                {canManageOrg && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => startEdit(a)}
                      className="rounded-lg border border-white/20 px-3 py-1 text-xs text-white hover:bg-white/10"
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (
                          window.confirm(
                            `Excluir a atribuição "${a.title}"? Histórico de checks desta tarefa será apagado.`,
                          )
                        ) {
                          if (editingAssignmentId === a.id) resetForm();
                          deleteAssignment(a.id);
                        }
                      }}
                      className="rounded-lg border border-rose-400/50 px-3 py-1 text-xs text-rose-200 hover:bg-rose-500/20"
                    >
                      Excluir
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleAssignmentActive(a.id)}
                      className="rounded-lg border border-white/20 px-3 py-1 text-xs text-white hover:bg-white/10"
                    >
                      {a.active ? "Pausar" : "Reativar"}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

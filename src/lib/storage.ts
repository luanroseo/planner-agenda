import type { PlannerState } from "./types";
import { toDateKey } from "./dates";

const KEY = "agenda-seven-planner-v1";
const SESSION_KEY = "agenda-seven-session-v1";

const uid = () =>
  typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `id-${Date.now()}-${Math.random().toString(36).slice(2)}`;

/** Estado inicial de exemplo (equipes, membros, atribuições). Sem `currentMemberId`. */
export function buildSeedState(): PlannerState {
  const today = toDateKey(new Date());
  const teamSupport: PlannerState["teams"][0] = {
    id: uid(),
    name: "Suporte N1",
    description: "Atendimento e rotinas diárias de suporte.",
  };
  const teamSales: PlannerState["teams"][0] = {
    id: uid(),
    name: "Comercial",
    description: "Exemplo de outra equipe com atribuições diferentes.",
  };

  const mgrSupport: PlannerState["members"][0] = {
    id: uid(),
    teamId: teamSupport.id,
    name: "Gerente (você)",
    role: "manager",
  };
  const m1: PlannerState["members"][0] = {
    id: uid(),
    teamId: teamSupport.id,
    name: "Ana — Suporte",
    role: "member",
  };
  const m2: PlannerState["members"][0] = {
    id: uid(),
    teamId: teamSupport.id,
    name: "Bruno — Suporte",
    role: "member",
  };
  const mgrSales: PlannerState["members"][0] = {
    id: uid(),
    teamId: teamSales.id,
    name: "Carla — Comercial",
    role: "manager",
  };

  const assignments: PlannerState["assignments"] = [
    {
      id: uid(),
      teamId: teamSupport.id,
      title: "Conferir fila de tickets críticos",
      description: "Revisar painel e priorizar SLA vermelho.",
      recurrence: "daily",
      assigneeIds: [m1.id, m2.id],
      deadlineTime: "10:00",
      windowStartMinutes: 8 * 60,
      createdAt: new Date().toISOString(),
      active: true,
    },
    {
      id: uid(),
      teamId: teamSupport.id,
      title: "Backup checklist semanal",
      description: "Rodar checklist na sexta (exemplo único na data).",
      recurrence: "once",
      onceDate: today,
      assigneeIds: [m1.id],
      deadlineTime: "18:00",
      createdAt: new Date().toISOString(),
      active: true,
    },
    {
      id: uid(),
      teamId: teamSales.id,
      title: "Registrar 3 follow-ups",
      description: "Três registros no CRM (ex.: recorrência por quantidade).",
      recurrence: "count",
      totalOccurrences: 3,
      assigneeIds: [mgrSales.id],
      deadlineTime: "17:00",
      windowStartMinutes: 9 * 60,
      createdAt: new Date().toISOString(),
      active: true,
    },
  ];

  return {
    teams: [teamSupport, teamSales],
    members: [mgrSupport, m1, m2, mgrSales],
    assignments,
    completions: [],
    currentMemberId: mgrSupport.id,
  };
}

export function loadSessionMemberId(): string | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as string | null;
    return typeof v === "string" ? v : null;
  } catch {
    return null;
  }
}

export function saveSessionMemberId(id: string | null): void {
  if (id == null) localStorage.removeItem(SESSION_KEY);
  else localStorage.setItem(SESSION_KEY, JSON.stringify(id));
}

export function loadState(): PlannerState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) {
      const initial = buildSeedState();
      localStorage.setItem(KEY, JSON.stringify(initial));
      return initial;
    }
    const parsed = JSON.parse(raw) as PlannerState;
    if (!parsed.teams || !parsed.members) throw new Error("invalid");
    return parsed;
  } catch {
    const initial = buildSeedState();
    localStorage.setItem(KEY, JSON.stringify(initial));
    return initial;
  }
}

export function saveState(state: PlannerState): void {
  localStorage.setItem(KEY, JSON.stringify(state));
}

export { uid };

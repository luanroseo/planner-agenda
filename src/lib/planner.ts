import type { Assignment, Completion, Member, Recurrence } from "./types";
import {
  deadlineDateTime,
  parseDateKey,
  toDateKey,
  windowStartDateTime,
} from "./dates";

export interface TaskInstanceView {
  assignmentId: string;
  title: string;
  description: string;
  teamId: string;
  recurrence: Recurrence;
  memberId: string;
  dateKey: string;
  deadlineAt: Date;
  windowStartAt: Date;
  completed: boolean;
  completedAt: string | null;
  overdue: boolean;
  /** Próxima ação: quantas faltam (só count) */
  remainingCount?: number;
}

function completionsFor(
  completions: Completion[],
  assignmentId: string,
  memberId: string,
  dateKey?: string,
): Completion[] {
  return completions.filter(
    (c) =>
      c.assignmentId === assignmentId &&
      c.memberId === memberId &&
      (dateKey === undefined || c.dateKey === dateKey),
  );
}

function countTotalForMember(
  completions: Completion[],
  assignmentId: string,
  memberId: string,
): number {
  return completions.filter(
    (c) => c.assignmentId === assignmentId && c.memberId === memberId,
  ).length;
}

/** Define se a atribuição gera pendência no dateKey para o membro. */
export function isAssignmentDueOnDate(
  a: Assignment,
  memberId: string,
  dateKey: string,
  completions: Completion[],
): boolean {
  if (!a.active || !a.assigneeIds.includes(memberId)) return false;

  if (a.recurrence === "daily") {
    return true;
  }

  if (a.recurrence === "once") {
    const target = a.onceDate ?? toDateKey(parseDateKey(a.createdAt.slice(0, 10)));
    return dateKey === target;
  }

  if (a.recurrence === "count") {
    const total = a.totalOccurrences ?? 1;
    const done = countTotalForMember(completions, a.id, memberId);
    return done < total;
  }

  return false;
}

export function buildInstanceView(
  a: Assignment,
  memberId: string,
  dateKey: string,
  completions: Completion[],
  now: Date,
): TaskInstanceView | null {
  if (!isAssignmentDueOnDate(a, memberId, dateKey, completions)) return null;

  const deadlineAt = deadlineDateTime(dateKey, a.deadlineTime);
  const windowStartAt = windowStartDateTime(dateKey, a.windowStartMinutes);

  let completed = false;
  let completedAt: string | null = null;

  if (a.recurrence === "count") {
    const list = completionsFor(completions, a.id, memberId);
    const total = a.totalOccurrences ?? 1;
    const done = list.length;
    const remaining = Math.max(0, total - done);
    if (remaining === 0) return null;

    const last = list.sort((x, y) => -x.completedAt.localeCompare(y.completedAt))[0];
    completedAt = last?.completedAt ?? null;
    completed = false;
  } else {
    const list = completionsFor(completions, a.id, memberId, dateKey);
    completed = list.length > 0;
    completedAt = list[0]?.completedAt ?? null;
  }

  const overdue =
    a.recurrence === "count"
      ? (a.totalOccurrences ?? 1) -
          countTotalForMember(completions, a.id, memberId) >
          0 && now.getTime() > deadlineAt.getTime()
      : !completed && now.getTime() > deadlineAt.getTime();

  const base: TaskInstanceView = {
    assignmentId: a.id,
    title: a.title,
    description: a.description,
    teamId: a.teamId,
    recurrence: a.recurrence,
    memberId,
    dateKey,
    deadlineAt,
    windowStartAt,
    completed,
    completedAt,
    overdue,
  };

  if (a.recurrence === "count") {
    const done = countTotalForMember(completions, a.id, memberId);
    base.remainingCount = Math.max(0, (a.totalOccurrences ?? 1) - done);
  }

  return base;
}

export function listInstancesForMemberDay(
  assignments: Assignment[],
  memberId: string,
  dateKey: string,
  completions: Completion[],
  now: Date,
): TaskInstanceView[] {
  const out: TaskInstanceView[] = [];
  for (const a of assignments) {
    const v = buildInstanceView(a, memberId, dateKey, completions, now);
    if (v) out.push(v);
  }
  return out.sort((x, y) => x.deadlineAt.getTime() - y.deadlineAt.getTime());
}

/** Alertas para gerentes: tarefas não concluídas após o prazo. */
export function listOverdueForTeamManagers(
  assignments: Assignment[],
  members: Member[],
  completions: Completion[],
  teamId: string,
  dateKey: string,
  now: Date,
): TaskInstanceView[] {
  const teamMembers = members.filter((m) => m.teamId === teamId);
  const overdue: TaskInstanceView[] = [];
  for (const m of teamMembers) {
    const instances = listInstancesForMemberDay(
      assignments.filter((a) => a.teamId === teamId),
      m.id,
      dateKey,
      completions,
      now,
    );
    for (const inst of instances) {
      if (inst.overdue) overdue.push(inst);
    }
  }
  return overdue;
}

/** Tarefas atrasadas na equipe do gerente (visão master). */
export function listTeamInstancesToday(
  assignments: Assignment[],
  members: Member[],
  teamId: string,
  dateKey: string,
  completions: Completion[],
  now: Date,
): TaskInstanceView[] {
  const teamMemberIds = members.filter((m) => m.teamId === teamId).map((m) => m.id);
  const out: TaskInstanceView[] = [];
  for (const mid of teamMemberIds) {
    out.push(
      ...listInstancesForMemberDay(
        assignments.filter((a) => a.teamId === teamId),
        mid,
        dateKey,
        completions,
        now,
      ),
    );
  }
  return out.sort((x, y) => x.deadlineAt.getTime() - y.deadlineAt.getTime());
}

export function listOverdueForManagerTeam(
  assignments: Assignment[],
  members: Member[],
  completions: Completion[],
  managerMember: Member,
  dateKey: string,
  now: Date,
): TaskInstanceView[] {
  if (managerMember.role !== "manager") return [];
  return listOverdueForTeamManagers(
    assignments,
    members,
    completions,
    managerMember.teamId,
    dateKey,
    now,
  );
}

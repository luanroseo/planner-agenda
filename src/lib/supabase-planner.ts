import type { UserProfile } from "./profile";
import type { Assignment, Completion, Member, PlannerState, Team } from "./types";
import {
  buildSeedState,
  loadSessionMemberId,
  saveSessionMemberId,
} from "./storage";
import { getSupabase } from "./supabase-client";

type TeamRow = {
  id: string;
  name: string;
  description: string | null;
};

type MemberRow = {
  id: string;
  team_id: string;
  name: string;
  role: "manager" | "member";
  user_id: string | null;
};

type AssignmentRow = {
  id: string;
  team_id: string;
  title: string;
  description: string;
  recurrence: Assignment["recurrence"];
  total_occurrences: number | null;
  once_date: string | null;
  assignee_ids: string[] | null;
  deadline_time: string;
  window_start_minutes: number | null;
  created_at: string;
  active: boolean;
};

type CompletionRow = {
  id: string;
  assignment_id: string;
  member_id: string;
  date_key: string;
  completed_at: string;
};

function mapTeam(r: TeamRow): Team {
  return {
    id: r.id,
    name: r.name,
    description: r.description ?? undefined,
  };
}

function mapMember(r: MemberRow): Member {
  return {
    id: r.id,
    teamId: r.team_id,
    name: r.name,
    role: r.role,
    userId: r.user_id ?? undefined,
  };
}

function mapAssignment(r: AssignmentRow): Assignment {
  return {
    id: r.id,
    teamId: r.team_id,
    title: r.title,
    description: r.description ?? "",
    recurrence: r.recurrence,
    totalOccurrences: r.total_occurrences ?? undefined,
    onceDate: r.once_date ?? undefined,
    assigneeIds: r.assignee_ids ?? [],
    deadlineTime: r.deadline_time,
    windowStartMinutes: r.window_start_minutes ?? undefined,
    createdAt: r.created_at,
    active: r.active,
  };
}

function mapCompletion(r: CompletionRow): Completion {
  return {
    id: r.id,
    assignmentId: r.assignment_id,
    memberId: r.member_id,
    dateKey: r.date_key,
    completedAt: r.completed_at,
  };
}

export type DomainState = Omit<PlannerState, "currentMemberId">;

export async function fetchDomainFromSupabase(): Promise<DomainState> {
  const sb = getSupabase();
  const [teamsR, membersR, assignmentsR, completionsR] = await Promise.all([
    sb.from("teams").select("*").order("name"),
    sb.from("members").select("*").order("name"),
    sb.from("assignments").select("*").order("created_at"),
    sb.from("completions").select("*").order("completed_at"),
  ]);

  if (teamsR.error) throw teamsR.error;
  if (membersR.error) throw membersR.error;
  if (assignmentsR.error) throw assignmentsR.error;
  if (completionsR.error) throw completionsR.error;

  return {
    teams: (teamsR.data as TeamRow[]).map(mapTeam),
    members: (membersR.data as MemberRow[]).map(mapMember),
    assignments: (assignmentsR.data as AssignmentRow[]).map(mapAssignment),
    completions: (completionsR.data as CompletionRow[]).map(mapCompletion),
  };
}

/**
 * Seed de exemplo só na primeira vez (banco realmente vazio).
 * Depois grava uma linha em planner_meta para nunca reaplicar ao apagar tudo ou dar F5.
 */
async function ensureInitialSeedOnce(isMaster: boolean): Promise<void> {
  const sb = getSupabase();
  const { data: meta, error: metaErr } = await sb
    .from("planner_meta")
    .select("id")
    .eq("id", 1)
    .maybeSingle();
  if (metaErr) throw metaErr;
  if (meta) return;

  const { data: anyTeam, error: teamErr } = await sb
    .from("teams")
    .select("id")
    .limit(1)
    .maybeSingle();
  if (teamErr) throw teamErr;

  if (anyTeam) {
    const { error: insErr } = await sb.from("planner_meta").insert({ id: 1 });
    if (insErr) throw insErr;
    return;
  }

  if (!isMaster) return;

  const seed = buildSeedState();
  await pushSeedToSupabase(seed);
  const { error: insMetaErr } = await sb.from("planner_meta").insert({ id: 1 });
  if (insMetaErr) throw insMetaErr;
}

export async function loadPlannerFromSupabase(
  isMaster: boolean,
  authUserId: string | null,
): Promise<PlannerState> {
  const sb0 = getSupabase();
  const { data: sess0 } = await sb0.auth.getSession();
  if (!sess0.session?.user) {
    throw new Error("Sessão não disponível. Saia e entre de novo.");
  }
  await ensureInitialSeedOnce(isMaster);
  const domain = await fetchDomainFromSupabase();
  let currentMemberId = loadSessionMemberId();

  const allowedIds = isMaster
    ? domain.members.map((m) => m.id)
    : domain.members
        .filter((m) => m.userId === authUserId)
        .map((m) => m.id);

  if (currentMemberId && !allowedIds.includes(currentMemberId)) {
    currentMemberId = null;
  }
  if (!currentMemberId) {
    if (isMaster) {
      currentMemberId =
        domain.members.find((m) => m.role === "manager")?.id ??
        domain.members[0]?.id ??
        null;
    } else {
      currentMemberId = allowedIds[0] ?? null;
    }
  }
  saveSessionMemberId(currentMemberId);
  return { ...domain, currentMemberId };
}

export async function fetchProfiles(): Promise<UserProfile[]> {
  const sb = getSupabase();
  const { data, error } = await sb
    .from("profiles")
    .select("id, email, display_name, role")
    .order("display_name");
  if (error) throw error;
  return (data ?? []).map((row) => ({
    id: row.id as string,
    email: (row.email as string | null) ?? null,
    display_name: row.display_name as string,
    role: row.role as UserProfile["role"],
  }));
}

async function pushSeedToSupabase(seed: PlannerState): Promise<void> {
  const sb = getSupabase();
  const teamsIns = seed.teams.map((t) => ({
    id: t.id,
    name: t.name,
    description: t.description ?? null,
  }));
  const { error: e1 } = await sb.from("teams").insert(teamsIns);
  if (e1) throw e1;

  const membersIns = seed.members.map((m) => ({
    id: m.id,
    team_id: m.teamId,
    name: m.name,
    role: m.role,
    user_id: m.userId ?? null,
  }));
  const { error: e2 } = await sb.from("members").insert(membersIns);
  if (e2) throw e2;

  const assignIns = seed.assignments.map(assignmentToRowInsert);
  const { error: e3 } = await sb.from("assignments").insert(assignIns);
  if (e3) throw e3;
}

function assignmentToRowInsert(a: Assignment) {
  return {
    id: a.id,
    team_id: a.teamId,
    title: a.title,
    description: a.description,
    recurrence: a.recurrence,
    total_occurrences: a.totalOccurrences ?? null,
    once_date: a.onceDate ?? null,
    assignee_ids: a.assigneeIds,
    deadline_time: a.deadlineTime,
    window_start_minutes: a.windowStartMinutes ?? null,
    created_at: a.createdAt,
    active: a.active,
  };
}

export async function remoteInsertTeam(team: Team): Promise<void> {
  const sb = getSupabase();
  const { error } = await sb.from("teams").insert({
    id: team.id,
    name: team.name,
    description: team.description ?? null,
  });
  if (error) throw error;
}

export async function remoteUpdateTeam(
  id: string,
  patch: { name?: string; description?: string | undefined },
): Promise<void> {
  const sb = getSupabase();
  const row: Record<string, unknown> = {};
  if (patch.name !== undefined) row.name = patch.name;
  if (patch.description !== undefined) row.description = patch.description ?? null;
  const { error } = await sb.from("teams").update(row).eq("id", id);
  if (error) throw error;
}

export async function remoteDeleteTeam(id: string): Promise<void> {
  const sb = getSupabase();
  const { error } = await sb.from("teams").delete().eq("id", id);
  if (error) throw error;
}

export async function remoteInsertMember(m: Member): Promise<void> {
  const sb = getSupabase();
  const { error } = await sb.from("members").insert({
    id: m.id,
    team_id: m.teamId,
    name: m.name,
    role: m.role,
    user_id: m.userId ?? null,
  });
  if (error) throw error;
}

export async function remoteUpdateMember(
  id: string,
  patch: Partial<Pick<Member, "name" | "role" | "teamId" | "userId">>,
): Promise<void> {
  const sb = getSupabase();
  const row: Record<string, unknown> = {};
  if (patch.name !== undefined) row.name = patch.name;
  if (patch.role !== undefined) row.role = patch.role;
  if (patch.teamId !== undefined) row.team_id = patch.teamId;
  if (patch.userId !== undefined) row.user_id = patch.userId ?? null;
  const { error } = await sb.from("members").update(row).eq("id", id);
  if (error) throw error;
}

export async function remoteDeleteMember(memberId: string): Promise<void> {
  const sb = getSupabase();
  const { data: rows, error: selErr } = await sb
    .from("assignments")
    .select("id, assignee_ids");
  if (selErr) throw selErr;
  for (const row of rows ?? []) {
    const ids = (row.assignee_ids as string[] | null) ?? [];
    if (!ids.includes(memberId)) continue;
    const { error: upErr } = await sb
      .from("assignments")
      .update({ assignee_ids: ids.filter((x) => x !== memberId) })
      .eq("id", row.id as string);
    if (upErr) throw upErr;
  }
  const { error } = await sb.from("members").delete().eq("id", memberId);
  if (error) throw error;
}

export async function remoteInsertAssignment(a: Assignment): Promise<void> {
  const sb = getSupabase();
  const { error } = await sb.from("assignments").insert(assignmentToRowInsert(a));
  if (error) throw error;
}

export async function remoteUpdateAssignment(
  id: string,
  patch: Partial<Omit<Assignment, "id" | "createdAt">>,
): Promise<void> {
  const sb = getSupabase();
  const row: Record<string, unknown> = {};
  if (patch.teamId !== undefined) row.team_id = patch.teamId;
  if (patch.title !== undefined) row.title = patch.title;
  if (patch.description !== undefined) row.description = patch.description;
  if (patch.recurrence !== undefined) row.recurrence = patch.recurrence;
  if (patch.totalOccurrences !== undefined)
    row.total_occurrences = patch.totalOccurrences ?? null;
  if (patch.onceDate !== undefined) row.once_date = patch.onceDate ?? null;
  if (patch.assigneeIds !== undefined) row.assignee_ids = patch.assigneeIds;
  if (patch.deadlineTime !== undefined) row.deadline_time = patch.deadlineTime;
  if (patch.windowStartMinutes !== undefined)
    row.window_start_minutes = patch.windowStartMinutes ?? null;
  if (patch.active !== undefined) row.active = patch.active;
  const { error } = await sb.from("assignments").update(row).eq("id", id);
  if (error) throw error;
}

export async function remoteDeleteAssignment(id: string): Promise<void> {
  const sb = getSupabase();
  const { error } = await sb.from("assignments").delete().eq("id", id);
  if (error) throw error;
}

export async function remoteInsertCompletion(c: Completion): Promise<void> {
  const sb = getSupabase();
  const { error } = await sb.from("completions").insert({
    id: c.id,
    assignment_id: c.assignmentId,
    member_id: c.memberId,
    date_key: c.dateKey,
    completed_at: c.completedAt,
  });
  if (error) throw error;
}

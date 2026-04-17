import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { Assignment, Member, PlannerState, Team } from "./lib/types";
import {
  loadState,
  saveSessionMemberId,
  saveState,
  uid,
} from "./lib/storage";
import { toDateKey } from "./lib/dates";
import {
  listInstancesForMemberDay,
  listOverdueForManagerTeam,
} from "./lib/planner";
import { useAuth } from "./auth/AuthContext";
import { isSupabaseConfigured } from "./lib/supabase-client";
import {
  loadPlannerFromSupabase,
  remoteDeleteAssignment,
  remoteDeleteMember,
  remoteDeleteTeam,
  remoteInsertAssignment,
  remoteInsertCompletion,
  remoteInsertMember,
  remoteInsertTeam,
  remoteUpdateAssignment,
  remoteUpdateMember,
  remoteUpdateTeam,
} from "./lib/supabase-planner";

type AssignmentUpdate = Partial<Omit<Assignment, "id" | "createdAt">>;

type TeamUpdate = Partial<Pick<Team, "name" | "description">>;

type MemberUpdate = Partial<Pick<Member, "name" | "role" | "teamId" | "userId">>;

type PlannerContextValue = {
  state: PlannerState;
  /** True quando VITE_SUPABASE_* está definido e os dados vêm do banco. */
  useRemote: boolean;
  bootstrapping: boolean;
  syncError: string | null;
  clearSyncError: () => void;
  /** Relógio de referência (atualiza a cada segundo) para prazos e atrasos. */
  now: Date;
  currentMember: Member | null;
  refresh: () => Promise<void>;
  setCurrentMemberId: (id: string | null) => void;
  addTeam: (name: string, description?: string) => void;
  updateTeam: (id: string, patch: TeamUpdate) => void;
  deleteTeam: (id: string) => void;
  addMember: (
    teamId: string,
    name: string,
    role: Member["role"],
    userId?: string | null,
  ) => void;
  updateMember: (id: string, patch: MemberUpdate) => void;
  deleteMember: (id: string) => void;
  addAssignment: (a: Omit<Assignment, "id" | "createdAt">) => void;
  updateAssignment: (id: string, patch: AssignmentUpdate) => void;
  deleteAssignment: (id: string) => void;
  toggleAssignmentActive: (id: string) => void;
  completeTask: (assignmentId: string, memberId: string, dateKey: string) => void;
  todayInstances: ReturnType<typeof listInstancesForMemberDay>;
  overdueForManager: ReturnType<typeof listOverdueForManagerTeam>;
};

const PlannerContext = createContext<PlannerContextValue | null>(null);

function persistSessionOnly(next: PlannerState) {
  if (isSupabaseConfigured()) saveSessionMemberId(next.currentMemberId);
  else saveState(next);
}

export function PlannerProvider({ children }: { children: React.ReactNode }) {
  const useRemote = isSupabaseConfigured();
  const { isMaster, user } = useAuth();
  const authUserId = user?.id ?? null;
  const [state, setState] = useState<PlannerState | null>(null);
  const [bootstrapping, setBootstrapping] = useState(true);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  const clearSyncError = useCallback(() => setSyncError(null), []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (useRemote) {
          const s = await loadPlannerFromSupabase(isMaster, authUserId);
          if (!cancelled) {
            setState(s);
            setSyncError(null);
          }
        } else if (!cancelled) {
          setState(loadState());
        }
      } catch (e) {
        if (!cancelled) {
          setSyncError(
            e instanceof Error ? e.message : "Falha ao carregar do Supabase",
          );
          setState(loadState());
        }
      } finally {
        if (!cancelled) setBootstrapping(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [useRemote, isMaster, authUserId]);

  useEffect(() => {
    const t = window.setInterval(() => setTick((x) => x + 1), 1000);
    return () => window.clearInterval(t);
  }, []);

  const refresh = useCallback(async () => {
    if (useRemote) {
      try {
        const next = await loadPlannerFromSupabase(isMaster, authUserId);
        setState(next);
        setSyncError(null);
      } catch (e) {
        setSyncError(
          e instanceof Error ? e.message : "Falha ao atualizar do Supabase",
        );
      }
    } else {
      setState(loadState());
    }
  }, [useRemote, isMaster, authUserId]);

  const update = useCallback((fn: (prev: PlannerState) => PlannerState) => {
    setState((prev) => {
      if (!prev) return prev;
      const next = fn(prev);
      persistSessionOnly(next);
      return next;
    });
  }, []);

  const setCurrentMemberId = useCallback((id: string | null) => {
    setState((prev) => {
      if (!prev) return prev;
      const next = { ...prev, currentMemberId: id };
      persistSessionOnly(next);
      return next;
    });
  }, []);

  const addTeam = useCallback(
    (name: string, description?: string) => {
      const team: Team = { id: uid(), name, description };
      setState((prev) => {
        if (!prev) return prev;
        const next = { ...prev, teams: [...prev.teams, team] };
        persistSessionOnly(next);
        return next;
      });
      if (useRemote) {
        void remoteInsertTeam(team).catch((e) =>
          setSyncError(e instanceof Error ? e.message : String(e)),
        );
      }
    },
    [useRemote],
  );

  const updateTeam = useCallback(
    (id: string, patch: TeamUpdate) => {
      update((prev) => ({
        ...prev,
        teams: prev.teams.map((t) =>
          t.id === id ? { ...t, ...patch, id: t.id } : t,
        ),
      }));
      if (useRemote) {
        void remoteUpdateTeam(id, patch).catch((e) =>
          setSyncError(e instanceof Error ? e.message : String(e)),
        );
      }
    },
    [update, useRemote],
  );

  const deleteTeam = useCallback(
    (id: string) => {
      update((prev) => {
        const removedMemberIds = new Set(
          prev.members.filter((m) => m.teamId === id).map((m) => m.id),
        );
        const removedAssignmentIds = new Set(
          prev.assignments.filter((a) => a.teamId === id).map((a) => a.id),
        );
        let currentMemberId = prev.currentMemberId;
        if (currentMemberId && removedMemberIds.has(currentMemberId)) {
          currentMemberId = null;
          saveSessionMemberId(null);
        }
        return {
          ...prev,
          currentMemberId,
          teams: prev.teams.filter((t) => t.id !== id),
          members: prev.members.filter((m) => m.teamId !== id),
          assignments: prev.assignments.filter((a) => a.teamId !== id),
          completions: prev.completions.filter(
            (c) =>
              !removedAssignmentIds.has(c.assignmentId) &&
              !removedMemberIds.has(c.memberId),
          ),
        };
      });
      if (useRemote) {
        void remoteDeleteTeam(id).catch((e) =>
          setSyncError(e instanceof Error ? e.message : String(e)),
        );
      }
    },
    [update, useRemote],
  );

  const addMember = useCallback(
    (
      teamId: string,
      name: string,
      role: Member["role"],
      userId?: string | null,
    ) => {
      const member: Member = {
        id: uid(),
        teamId,
        name,
        role,
        userId: userId ?? undefined,
      };
      setState((prev) => {
        if (!prev) return prev;
        const next = { ...prev, members: [...prev.members, member] };
        persistSessionOnly(next);
        return next;
      });
      if (useRemote) {
        void remoteInsertMember(member).catch((e) =>
          setSyncError(e instanceof Error ? e.message : String(e)),
        );
      }
    },
    [useRemote],
  );

  const updateMember = useCallback(
    (memberId: string, patch: MemberUpdate) => {
      update((prev) => ({
        ...prev,
        members: prev.members.map((m) =>
          m.id === memberId ? { ...m, ...patch, id: m.id } : m,
        ),
      }));
      if (useRemote) {
        void remoteUpdateMember(memberId, patch).catch((e) =>
          setSyncError(e instanceof Error ? e.message : String(e)),
        );
      }
    },
    [update, useRemote],
  );

  const deleteMember = useCallback(
    (memberId: string) => {
      update((prev) => {
        let currentMemberId = prev.currentMemberId;
        if (currentMemberId === memberId) {
          currentMemberId = null;
          saveSessionMemberId(null);
        }
        return {
          ...prev,
          currentMemberId,
          members: prev.members.filter((m) => m.id !== memberId),
          assignments: prev.assignments.map((a) => ({
            ...a,
            assigneeIds: a.assigneeIds.filter((x) => x !== memberId),
          })),
          completions: prev.completions.filter((c) => c.memberId !== memberId),
        };
      });
      if (useRemote) {
        void remoteDeleteMember(memberId).catch((e) =>
          setSyncError(e instanceof Error ? e.message : String(e)),
        );
      }
    },
    [update, useRemote],
  );

  const addAssignment = useCallback(
    (a: Omit<Assignment, "id" | "createdAt">) => {
      const full: Assignment = {
        ...a,
        id: uid(),
        createdAt: new Date().toISOString(),
      };
      setState((prev) => {
        if (!prev) return prev;
        const next = { ...prev, assignments: [...prev.assignments, full] };
        persistSessionOnly(next);
        return next;
      });
      if (useRemote) {
        void remoteInsertAssignment(full).catch((e) =>
          setSyncError(e instanceof Error ? e.message : String(e)),
        );
      }
    },
    [useRemote],
  );

  const updateAssignment = useCallback(
    (id: string, patch: AssignmentUpdate) => {
      update((prev) => ({
        ...prev,
        assignments: prev.assignments.map((a) =>
          a.id === id ? { ...a, ...patch, id: a.id, createdAt: a.createdAt } : a,
        ),
      }));
      if (useRemote) {
        void remoteUpdateAssignment(id, patch).catch((e) =>
          setSyncError(e instanceof Error ? e.message : String(e)),
        );
      }
    },
    [update, useRemote],
  );

  const deleteAssignment = useCallback(
    (id: string) => {
      update((prev) => ({
        ...prev,
        assignments: prev.assignments.filter((a) => a.id !== id),
        completions: prev.completions.filter((c) => c.assignmentId !== id),
      }));
      if (useRemote) {
        void remoteDeleteAssignment(id).catch((e) =>
          setSyncError(e instanceof Error ? e.message : String(e)),
        );
      }
    },
    [update, useRemote],
  );

  const toggleAssignmentActive = useCallback(
    (id: string) => {
      setState((prev) => {
        if (!prev) return prev;
        const target = prev.assignments.find((x) => x.id === id);
        const nextActive = !(target?.active ?? false);
        const next = {
          ...prev,
          assignments: prev.assignments.map((x) =>
            x.id === id ? { ...x, active: nextActive } : x,
          ),
        };
        persistSessionOnly(next);
        if (useRemote) {
          void remoteUpdateAssignment(id, { active: nextActive }).catch((e) =>
            setSyncError(e instanceof Error ? e.message : String(e)),
          );
        }
        return next;
      });
    },
    [useRemote],
  );

  const completeTask = useCallback(
    (assignmentId: string, memberId: string, dateKey: string) => {
      const completion = {
        id: uid(),
        assignmentId,
        memberId,
        dateKey,
        completedAt: new Date().toISOString(),
      };
      setState((prev) => {
        if (!prev) return prev;
        const next = {
          ...prev,
          completions: [...prev.completions, completion],
        };
        persistSessionOnly(next);
        return next;
      });
      if (useRemote) {
        void remoteInsertCompletion(completion).catch((e) =>
          setSyncError(e instanceof Error ? e.message : String(e)),
        );
      }
    },
    [useRemote],
  );

  const currentMember = useMemo(() => {
    if (!state?.currentMemberId) return null;
    return state.members.find((m) => m.id === state.currentMemberId) ?? null;
  }, [state?.currentMemberId, state?.members]);

  const now = useMemo(() => new Date(), [tick]);
  const dateKey = toDateKey(now);

  const todayInstances = useMemo(() => {
    if (!state || !currentMember) return [];
    return listInstancesForMemberDay(
      state.assignments,
      currentMember.id,
      dateKey,
      state.completions,
      now,
    );
  }, [state, currentMember, dateKey, now]);

  const overdueForManager = useMemo(() => {
    if (!state || !currentMember || currentMember.role !== "manager") return [];
    return listOverdueForManagerTeam(
      state.assignments,
      state.members,
      state.completions,
      currentMember,
      dateKey,
      now,
    );
  }, [state, currentMember, dateKey, now]);

  const value = useMemo(() => {
    const fallback = state ?? loadState();
    return {
      state: fallback,
      useRemote,
      bootstrapping,
      syncError,
      clearSyncError,
      now,
      currentMember,
      refresh,
      setCurrentMemberId,
      addTeam,
      updateTeam,
      deleteTeam,
      addMember,
      updateMember,
      deleteMember,
      addAssignment,
      updateAssignment,
      deleteAssignment,
      toggleAssignmentActive,
      completeTask,
      todayInstances,
      overdueForManager,
    };
  }, [
    state,
    useRemote,
    bootstrapping,
    syncError,
    clearSyncError,
    now,
    currentMember,
    refresh,
    setCurrentMemberId,
    addTeam,
    updateTeam,
    deleteTeam,
    addMember,
    updateMember,
    deleteMember,
    addAssignment,
    updateAssignment,
    deleteAssignment,
    toggleAssignmentActive,
    completeTask,
    todayInstances,
    overdueForManager,
  ]);

  if (bootstrapping || !state) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#0c1a18] px-4 text-center text-teal-100">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-teal-500 border-t-transparent" />
        <p className="text-sm">Carregando planner…</p>
      </div>
    );
  }

  return (
    <PlannerContext.Provider value={value}>{children}</PlannerContext.Provider>
  );
}

export function usePlanner() {
  const ctx = useContext(PlannerContext);
  if (!ctx) throw new Error("usePlanner outside PlannerProvider");
  return ctx;
}

export type Recurrence = "once" | "daily" | "count";

export interface Team {
  id: string;
  name: string;
  description?: string;
}

export interface Member {
  id: string;
  teamId: string;
  name: string;
  role: "manager" | "member";
  /** Conta Supabase vinculada (login). Só o master cadastra na UI. */
  userId?: string | null;
}

export interface Assignment {
  id: string;
  teamId: string;
  title: string;
  description: string;
  recurrence: Recurrence;
  /** recurrence === 'count': total de conclusões esperadas por pessoa. */
  totalOccurrences?: number;
  /** recurrence === 'once': data do compromisso (YYYY-MM-DD). */
  onceDate?: string;
  assigneeIds: string[];
  /** Horário limite do dia (HH:mm, 24h), fuso local. */
  deadlineTime: string;
  /** Início da janela no dia, em minutos desde meia-noite (ex.: 540 = 09:00). Opcional. */
  windowStartMinutes?: number;
  createdAt: string;
  active: boolean;
}

export interface Completion {
  id: string;
  assignmentId: string;
  memberId: string;
  /** Dia lógico da tarefa (YYYY-MM-DD). */
  dateKey: string;
  completedAt: string;
}

export interface PlannerState {
  teams: Team[];
  members: Member[];
  assignments: Assignment[];
  completions: Completion[];
  /** ID do membro em uso na sessão (quem está logado no navegador). */
  currentMemberId: string | null;
}

export function toDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d, 0, 0, 0, 0);
}

/** "HH:mm" → minutos desde meia-noite */
export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return 17 * 60;
  return h * 60 + m;
}

export function minutesToTime(total: number): string {
  const h = Math.floor(total / 60) % 24;
  const m = total % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** Deadline do dia `dateKey` no fuso local. */
export function deadlineDateTime(dateKey: string, deadlineTime: string): Date {
  const base = parseDateKey(dateKey);
  const mins = timeToMinutes(deadlineTime);
  base.setHours(Math.floor(mins / 60), mins % 60, 0, 0);
  return base;
}

/** Início da janela no dia. */
export function windowStartDateTime(
  dateKey: string,
  windowStartMinutes: number | undefined,
): Date {
  const base = parseDateKey(dateKey);
  const mins = windowStartMinutes ?? 0;
  base.setHours(Math.floor(mins / 60), mins % 60, 0, 0);
  return base;
}

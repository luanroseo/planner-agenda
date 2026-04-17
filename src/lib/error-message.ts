/** Erros do PostgREST/Supabase costumam ser objetos com `message`, não instâncias de `Error`. */
export function toErrorMessage(err: unknown): string {
  if (err == null) return "Erro desconhecido";
  if (err instanceof Error) return err.message;
  if (typeof err === "string") return err;
  if (typeof err === "object") {
    const o = err as Record<string, unknown>;
    if (typeof o.message === "string" && o.message.length > 0) return o.message;
    if (typeof o.error_description === "string")
      return o.error_description;
    if (typeof o.details === "string" && o.details.length > 0) return o.details;
    try {
      return JSON.stringify(err);
    } catch {
      return String(err);
    }
  }
  return String(err);
}

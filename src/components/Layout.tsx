import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { usePlanner } from "../PlannerContext";
import { isSupabaseConfigured } from "../lib/supabase-client";

const linkClass = ({ isActive }: { isActive: boolean }) =>
  [
    "rounded-lg px-3 py-2 text-sm font-medium transition-colors",
    isActive
      ? "bg-teal-500/20 text-teal-100"
      : "text-teal-200/80 hover:bg-white/5 hover:text-white",
  ].join(" ");

export function Layout() {
  const {
    state,
    currentMember,
    setCurrentMemberId,
    overdueForManager,
    useRemote,
    syncError,
    clearSyncError,
    refresh,
  } = usePlanner();
  const { isMaster, user, profile, signOut } = useAuth();
  const remoteConfigured = isSupabaseConfigured();
  const selectableMembers =
    !remoteConfigured || isMaster
      ? state.members
      : state.members.filter((m) => m.userId === user?.id);

  return (
    <div className="min-h-screen text-teal-50">
      {syncError && (
        <div className="border-b border-amber-500/40 bg-amber-950/80 px-4 py-2 text-center text-sm text-amber-100">
          <span>{syncError}</span>
          <button
            type="button"
            onClick={() => {
              clearSyncError();
              void refresh();
            }}
            className="ml-3 underline hover:text-white"
          >
            Tentar de novo
          </button>
        </div>
      )}
      <header className="border-b border-white/10 bg-black/20 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-600 text-lg font-bold text-white shadow-lg shadow-teal-900/40">
              P
            </div>
            <div>
              <h1 className="text-base font-semibold tracking-tight text-white">
                Planner Equipes
              </h1>
              <p className="text-xs text-teal-200/70">
                Agenda, tarefas e alertas para o gestor
              </p>
              {remoteConfigured && profile && (
                <p className="mt-0.5 text-[11px] text-teal-300/70">
                  {profile.display_name}
                  {isMaster ? " · master" : " · equipe"}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {currentMember?.role === "manager" && overdueForManager.length > 0 && (
              <span className="rounded-full bg-rose-500/90 px-3 py-1 text-xs font-semibold text-white shadow">
                {overdueForManager.length} atraso
                {overdueForManager.length > 1 ? "s" : ""}
              </span>
            )}
            {useRemote && (
              <button
                type="button"
                onClick={() => void refresh()}
                className="rounded-lg border border-white/20 px-2 py-1 text-xs text-teal-100 hover:bg-white/10"
              >
                Sincronizar
              </button>
            )}
            {remoteConfigured && (
              <button
                type="button"
                onClick={() => void signOut()}
                className="rounded-lg border border-white/20 px-2 py-1 text-xs text-teal-100 hover:bg-white/10"
              >
                Sair
              </button>
            )}
            <label className="flex items-center gap-2 text-xs text-teal-200/90">
              <span className="hidden sm:inline">Atuar como:</span>
              <select
                className="max-w-[220px] rounded-lg border border-white/15 bg-black/30 px-2 py-1.5 text-sm text-white outline-none focus:ring-2 focus:ring-teal-500"
                value={currentMember?.id ?? ""}
                onChange={(e) =>
                  setCurrentMemberId(e.target.value || null)
                }
              >
                <option value="">Selecione…</option>
                {selectableMembers.map((m) => {
                  const team = state.teams.find((t) => t.id === m.teamId);
                  return (
                    <option key={m.id} value={m.id}>
                      {m.name} — {team?.name ?? "?"} (
                      {m.role === "manager" ? "gestor" : "equipe"})
                    </option>
                  );
                })}
              </select>
            </label>
          </div>
        </div>

        <nav className="mx-auto flex max-w-6xl gap-1 px-4 pb-3">
          <NavLink to="/" end className={linkClass}>
            Painel
          </NavLink>
          <NavLink to="/agenda" className={linkClass}>
            Agenda hoje
          </NavLink>
          {(!remoteConfigured || isMaster) && (
            <>
              <NavLink to="/atribuicoes" className={linkClass}>
                Atribuições
              </NavLink>
              <NavLink to="/equipes" className={linkClass}>
                Equipes
              </NavLink>
            </>
          )}
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8">
        <Outlet />
      </main>

      <footer className="border-t border-white/10 py-6 text-center text-xs text-teal-300/50">
        {useRemote
          ? "Login obrigatório — dados no Supabase. Master cadastra equipes e atribuições; demais usuários precisam estar vinculados a um membro."
          : "Modo local: dados neste navegador. Configure VITE_SUPABASE_* para login e nuvem."}
      </footer>
    </div>
  );
}

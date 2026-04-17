import { useEffect, useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { usePlanner } from "../PlannerContext";
import type { UserProfile } from "../lib/profile";
import { fetchProfiles } from "../lib/supabase-planner";
import { isSupabaseConfigured } from "../lib/supabase-client";

export function Teams() {
  const useRemote = isSupabaseConfigured();
  const { isMaster } = useAuth();
  const canManageOrg = !useRemote || isMaster;

  const {
    state,
    addTeam,
    updateTeam,
    deleteTeam,
    addMember,
    updateMember,
    deleteMember,
  } = usePlanner();

  const [profiles, setProfiles] = useState<UserProfile[]>([]);

  const [teamName, setTeamName] = useState("");
  const [teamDesc, setTeamDesc] = useState("");
  const [memberName, setMemberName] = useState("");
  const [memberRole, setMemberRole] = useState<"manager" | "member">("member");
  const [teamForMember, setTeamForMember] = useState("");
  const [linkUserId, setLinkUserId] = useState("");

  const [editingTeam, setEditingTeam] = useState<{
    id: string;
    name: string;
    description: string;
  } | null>(null);

  const [editingMember, setEditingMember] = useState<{
    id: string;
    name: string;
    role: "manager" | "member";
    teamId: string;
    userId: string;
  } | null>(null);

  useEffect(() => {
    if (!useRemote || !canManageOrg) return;
    let cancelled = false;
    fetchProfiles()
      .then((rows) => {
        if (!cancelled) setProfiles(rows);
      })
      .catch(() => {
        if (!cancelled) setProfiles([]);
      });
    return () => {
      cancelled = true;
    };
  }, [useRemote, canManageOrg, state.members.length]);

  if (!canManageOrg) {
    return (
      <div className="rounded-2xl border border-amber-400/30 bg-amber-950/30 px-6 py-8 text-center text-sm text-amber-100/90">
        Somente o <strong>master</strong> da organização acessa esta página para
        criar equipes e membros. Peça ao administrador se precisar de alterações.
      </div>
    );
  }

  return (
    <div className="space-y-10">
      <div>
        <h2 className="text-2xl font-bold text-white">Equipes</h2>
        <p className="mt-1 max-w-2xl text-sm text-teal-100/80">
          Cadastre equipes e pessoas. Vincule cada membro a um usuário que já
          tenha conta (e-mail cadastrado) para ele ver tarefas e dar check.
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-2">
        <section className="rounded-2xl border border-white/10 bg-white/5 p-6">
          <h3 className="text-lg font-semibold text-white">Nova equipe</h3>
          <form
            className="mt-4 space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (!teamName.trim()) return;
              addTeam(teamName.trim(), teamDesc.trim() || undefined);
              setTeamName("");
              setTeamDesc("");
            }}
          >
            <input
              className="w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-sm text-white outline-none focus:ring-2 focus:ring-teal-500"
              placeholder="Nome (ex.: Suporte N2)"
              value={teamName}
              onChange={(e) => setTeamName(e.target.value)}
            />
            <input
              className="w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-sm text-white outline-none focus:ring-2 focus:ring-teal-500"
              placeholder="Descrição opcional"
              value={teamDesc}
              onChange={(e) => setTeamDesc(e.target.value)}
            />
            <button
              type="submit"
              className="rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-500"
            >
              Adicionar equipe
            </button>
          </form>
        </section>

        <section className="rounded-2xl border border-white/10 bg-white/5 p-6">
          <h3 className="text-lg font-semibold text-white">Novo membro</h3>
          <form
            className="mt-4 space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (!memberName.trim() || !teamForMember) return;
              addMember(
                teamForMember,
                memberName.trim(),
                memberRole,
                linkUserId || null,
              );
              setMemberName("");
              setLinkUserId("");
            }}
          >
            <select
              className="w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-sm text-white outline-none focus:ring-2 focus:ring-teal-500"
              value={teamForMember}
              onChange={(e) => setTeamForMember(e.target.value)}
              required
            >
              <option value="">Equipe…</option>
              {state.teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
            <input
              className="w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-sm text-white outline-none focus:ring-2 focus:ring-teal-500"
              placeholder="Nome do colaborador"
              value={memberName}
              onChange={(e) => setMemberName(e.target.value)}
            />
            {useRemote && profiles.length > 0 && (
              <div>
                <label className="text-xs text-teal-200/80">
                  Vincular a usuário (login)
                </label>
                <select
                  className="mt-1 w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-sm text-white outline-none focus:ring-2 focus:ring-teal-500"
                  value={linkUserId}
                  onChange={(e) => setLinkUserId(e.target.value)}
                >
                  <option value="">Nenhum (só cadastro interno)</option>
                  {profiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.display_name}
                      {p.email ? ` — ${p.email}` : ""}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <select
              className="w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-sm text-white outline-none focus:ring-2 focus:ring-teal-500"
              value={memberRole}
              onChange={(e) =>
                setMemberRole(e.target.value as "manager" | "member")
              }
            >
              <option value="member">Membro de equipe</option>
              <option value="manager">Gestor da equipe (alertas de atraso)</option>
            </select>
            <button
              type="submit"
              className="rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-500"
            >
              Adicionar pessoa
            </button>
          </form>
        </section>
      </div>

      <section>
        <h3 className="text-lg font-semibold text-white">Cadastro atual</h3>
        <div className="mt-4 space-y-6">
          {state.teams.map((t) => (
            <div
              key={t.id}
              className="rounded-2xl border border-white/10 bg-black/20 p-5"
            >
              {editingTeam?.id === t.id ? (
                <div className="space-y-3">
                  <input
                    className="w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-sm text-white outline-none focus:ring-2 focus:ring-teal-500"
                    value={editingTeam.name}
                    onChange={(e) =>
                      setEditingTeam({ ...editingTeam, name: e.target.value })
                    }
                  />
                  <input
                    className="w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-sm text-white outline-none focus:ring-2 focus:ring-teal-500"
                    placeholder="Descrição opcional"
                    value={editingTeam.description}
                    onChange={(e) =>
                      setEditingTeam({
                        ...editingTeam,
                        description: e.target.value,
                      })
                    }
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const name = editingTeam.name.trim();
                        if (!name) return;
                        updateTeam(t.id, {
                          name,
                          description: editingTeam.description.trim() || undefined,
                        });
                        setEditingTeam(null);
                      }}
                      className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-500"
                    >
                      Salvar equipe
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingTeam(null)}
                      className="rounded-lg border border-white/20 px-3 py-1.5 text-xs text-white hover:bg-white/10"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h4 className="font-semibold text-teal-100">{t.name}</h4>
                    {t.description && (
                      <p className="mt-1 text-sm text-teal-200/70">
                        {t.description}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setEditingTeam({
                          id: t.id,
                          name: t.name,
                          description: t.description ?? "",
                        })
                      }
                      className="rounded-lg border border-white/20 px-3 py-1 text-xs text-white hover:bg-white/10"
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (
                          window.confirm(
                            `Excluir a equipe "${t.name}"? Membros, atribuições e checks relacionados serão removidos.`,
                          )
                        ) {
                          if (editingTeam?.id === t.id) setEditingTeam(null);
                          deleteTeam(t.id);
                        }
                      }}
                      className="rounded-lg border border-rose-400/50 px-3 py-1 text-xs text-rose-200 hover:bg-rose-500/20"
                    >
                      Excluir
                    </button>
                  </div>
                </div>
              )}

              <ul className="mt-3 space-y-2 text-sm text-white/90">
                {state.members
                  .filter((m) => m.teamId === t.id)
                  .map((m) =>
                    editingMember?.id === m.id ? (
                      <li
                        key={m.id}
                        className="rounded-lg border border-white/10 bg-black/30 p-3"
                      >
                        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                          <input
                            className="min-w-[160px] flex-1 rounded-lg border border-white/15 bg-black/40 px-2 py-1.5 text-sm text-white outline-none focus:ring-2 focus:ring-teal-500"
                            value={editingMember.name}
                            onChange={(e) =>
                              setEditingMember({
                                ...editingMember,
                                name: e.target.value,
                              })
                            }
                          />
                          <select
                            className="rounded-lg border border-white/15 bg-black/40 px-2 py-1.5 text-sm text-white outline-none focus:ring-2 focus:ring-teal-500"
                            value={editingMember.teamId}
                            onChange={(e) =>
                              setEditingMember({
                                ...editingMember,
                                teamId: e.target.value,
                              })
                            }
                          >
                            {state.teams.map((team) => (
                              <option key={team.id} value={team.id}>
                                {team.name}
                              </option>
                            ))}
                          </select>
                          <select
                            className="rounded-lg border border-white/15 bg-black/40 px-2 py-1.5 text-sm text-white outline-none focus:ring-2 focus:ring-teal-500"
                            value={editingMember.role}
                            onChange={(e) =>
                              setEditingMember({
                                ...editingMember,
                                role: e.target.value as "manager" | "member",
                              })
                            }
                          >
                            <option value="member">membro</option>
                            <option value="manager">gestor</option>
                          </select>
                          {useRemote && profiles.length > 0 && (
                            <select
                              className="rounded-lg border border-white/15 bg-black/40 px-2 py-1.5 text-sm text-white outline-none focus:ring-2 focus:ring-teal-500"
                              value={editingMember.userId}
                              onChange={(e) =>
                                setEditingMember({
                                  ...editingMember,
                                  userId: e.target.value,
                                })
                              }
                            >
                              <option value="">Sem login vinculado</option>
                              {profiles.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.display_name}
                                  {p.email ? ` — ${p.email}` : ""}
                                </option>
                              ))}
                            </select>
                          )}
                        </div>
                        <div className="mt-2 flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              const name = editingMember.name.trim();
                              if (!name) return;
                              updateMember(m.id, {
                                name,
                                role: editingMember.role,
                                teamId: editingMember.teamId,
                                userId: editingMember.userId || null,
                              });
                              setEditingMember(null);
                            }}
                            className="rounded-lg bg-teal-600 px-3 py-1 text-xs font-semibold text-white hover:bg-teal-500"
                          >
                            Salvar
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingMember(null)}
                            className="rounded-lg border border-white/20 px-3 py-1 text-xs text-white hover:bg-white/10"
                          >
                            Cancelar
                          </button>
                        </div>
                      </li>
                    ) : (
                      <li
                        key={m.id}
                        className="flex flex-wrap items-center justify-between gap-2 border-b border-white/5 py-2 last:border-0"
                      >
                        <span>
                          {m.name}{" "}
                          <span className="text-teal-300/80">
                            ({m.role === "manager" ? "gestor" : "membro"})
                            {m.userId && useRemote ? " · com login" : ""}
                          </span>
                        </span>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setEditingMember({
                                id: m.id,
                                name: m.name,
                                role: m.role,
                                teamId: m.teamId,
                                userId: m.userId ?? "",
                              })
                            }
                            className="rounded-lg border border-white/20 px-2 py-0.5 text-xs text-white hover:bg-white/10"
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (
                                window.confirm(
                                  `Remover ${m.name} da equipe? Atribuições e histórico de checks desta pessoa serão ajustados.`,
                                )
                              ) {
                                if (editingMember?.id === m.id) {
                                  setEditingMember(null);
                                }
                                deleteMember(m.id);
                              }
                            }}
                            className="rounded-lg border border-rose-400/50 px-2 py-0.5 text-xs text-rose-200 hover:bg-rose-500/20"
                          >
                            Excluir
                          </button>
                        </div>
                      </li>
                    ),
                  )}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

import { useState } from "react";
import { useAuth } from "../auth/AuthContext";

export function Login() {
  const { signIn, signUp, authError, clearAuthError } = useAuth();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [loading, setLoading] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLocalError(null);
    clearAuthError();
    setInfo(null);
    setLoading(true);
    try {
      if (mode === "login") {
        await signIn(email.trim(), password);
      } else {
        if (!displayName.trim()) {
          setLocalError("Informe seu nome.");
          return;
        }
        await signUp(email.trim(), password, displayName.trim());
        setInfo(
          "Conta criada. Se o projeto exigir confirmação por e-mail, abra a caixa de entrada antes de entrar.",
        );
        setMode("login");
      }
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  const err = localError || authError;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#0c1a18] px-4 py-12 text-teal-50">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-white/5 p-8 shadow-xl">
        <h1 className="text-center text-2xl font-bold text-white">
          Planner Equipes
        </h1>
        <p className="mt-2 text-center text-sm text-teal-200/80">
          {mode === "login"
            ? "Entre com seu e-mail e senha."
            : "Crie sua conta. O primeiro cadastro vira master da organização."}
        </p>

        <div className="mt-6 flex rounded-xl bg-black/30 p-1">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setInfo(null);
            }}
            className={[
              "flex-1 rounded-lg py-2 text-sm font-medium",
              mode === "login"
                ? "bg-teal-600 text-white"
                : "text-teal-200/80 hover:text-white",
            ].join(" ")}
          >
            Entrar
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("register");
              setInfo(null);
            }}
            className={[
              "flex-1 rounded-lg py-2 text-sm font-medium",
              mode === "register"
                ? "bg-teal-600 text-white"
                : "text-teal-200/80 hover:text-white",
            ].join(" ")}
          >
            Cadastrar
          </button>
        </div>

        <form className="mt-6 space-y-4" onSubmit={onSubmit}>
          {mode === "register" && (
            <div>
              <label className="text-xs font-medium text-teal-200/80">
                Nome
              </label>
              <input
                className="mt-1 w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-sm text-white outline-none focus:ring-2 focus:ring-teal-500"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                autoComplete="name"
              />
            </div>
          )}
          <div>
            <label className="text-xs font-medium text-teal-200/80">
              E-mail
            </label>
            <input
              type="email"
              className="mt-1 w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-sm text-white outline-none focus:ring-2 focus:ring-teal-500"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
            />
          </div>
          <div>
            <label className="text-xs font-medium text-teal-200/80">
              Senha
            </label>
            <input
              type="password"
              className="mt-1 w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-sm text-white outline-none focus:ring-2 focus:ring-teal-500"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={
                mode === "login" ? "current-password" : "new-password"
              }
              required
              minLength={6}
            />
          </div>

          {err && (
            <p className="rounded-lg border border-rose-400/40 bg-rose-950/50 px-3 py-2 text-sm text-rose-100">
              {err}
            </p>
          )}
          {info && (
            <p className="rounded-lg border border-teal-400/40 bg-teal-950/40 px-3 py-2 text-sm text-teal-100">
              {info}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-teal-600 py-2.5 text-sm font-semibold text-white hover:bg-teal-500 disabled:opacity-50"
          >
            {loading
              ? "Aguarde…"
              : mode === "login"
                ? "Entrar"
                : "Criar conta"}
          </button>
        </form>
      </div>
    </div>
  );
}

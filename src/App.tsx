import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./auth/AuthContext";
import { PlannerProvider } from "./PlannerContext";
import { Layout } from "./components/Layout";
import { Dashboard } from "./pages/Dashboard";
import { Agenda } from "./pages/Agenda";
import { Assignments } from "./pages/Assignments";
import { Teams } from "./pages/Teams";
import { Login } from "./pages/Login";
import { isSupabaseConfigured } from "./lib/supabase-client";

function BootSpinner({ label }: { label: string }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#0c1a18] px-4 text-center text-teal-100">
      <div className="h-10 w-10 animate-spin rounded-full border-2 border-teal-500 border-t-transparent" />
      <p className="text-sm">{label}</p>
    </div>
  );
}

function ProfileBlockedScreen() {
  const { authError, signOut, refreshProfile } = useAuth();
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#0c1a18] px-6 text-center text-teal-100">
      <p className="max-w-md text-sm leading-relaxed text-teal-200/90">
        Não foi possível carregar seu perfil neste projeto Supabase. Isso costuma
        acontecer quando existe usuário em Authentication mas falta a linha em{" "}
        <code className="text-teal-300">public.profiles</code>, ou quando o app
        aponta para outro projeto (URL/chave) do que o SQL que você rodou.
      </p>
      {authError ? (
        <p className="max-w-lg text-xs text-amber-200/90">{authError}</p>
      ) : null}
      <div className="flex flex-wrap justify-center gap-3">
        <button
          type="button"
          className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-teal-500"
          onClick={() => void refreshProfile()}
        >
          Tentar de novo
        </button>
        <button
          type="button"
          className="rounded-lg border border-white/20 px-4 py-2 text-sm text-teal-100 hover:bg-white/5"
          onClick={() => void signOut()}
        >
          Sair
        </button>
      </div>
    </div>
  );
}

function AppRoutes() {
  const useRemote = isSupabaseConfigured();
  const { session, sessionReady, plannerGateReady, profileResolved, profile } =
    useAuth();

  if (!sessionReady) {
    return <BootSpinner label="Carregando sessão…" />;
  }

  if (useRemote && !session) {
    return (
      <Routes>
        <Route path="*" element={<Login />} />
      </Routes>
    );
  }

  if (useRemote && session && profileResolved && !profile) {
    return <ProfileBlockedScreen />;
  }

  if (useRemote && session && !plannerGateReady) {
    return <BootSpinner label="Carregando seu perfil…" />;
  }

  return (
    <PlannerProvider>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="agenda" element={<Agenda />} />
          <Route path="atribuicoes" element={<Assignments />} />
          <Route path="equipes" element={<Teams />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </PlannerProvider>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}

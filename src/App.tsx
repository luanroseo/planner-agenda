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

function AppRoutes() {
  const useRemote = isSupabaseConfigured();
  const { session, sessionReady, plannerGateReady } = useAuth();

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

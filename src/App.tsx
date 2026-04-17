import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { PlannerProvider } from "./PlannerContext";
import { Layout } from "./components/Layout";
import { Dashboard } from "./pages/Dashboard";
import { Agenda } from "./pages/Agenda";
import { Assignments } from "./pages/Assignments";
import { Teams } from "./pages/Teams";

export default function App() {
  return (
    <PlannerProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Layout />}>
            <Route index element={<Dashboard />} />
            <Route path="agenda" element={<Agenda />} />
            <Route path="atribuicoes" element={<Assignments />} />
            <Route path="equipes" element={<Teams />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </PlannerProvider>
  );
}

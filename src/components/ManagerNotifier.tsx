import { useEffect, useRef } from "react";
import type { TaskInstanceView } from "../lib/planner";

type Props = {
  enabled: boolean;
  overdue: TaskInstanceView[];
};

/** Avisa o gestor no sistema (notificação do navegador) quando houver atraso. */
export function ManagerNotifier({ enabled, overdue }: Props) {
  const seen = useRef(new Set<string>());

  useEffect(() => {
    if (!enabled || overdue.length === 0) return;

    const ask = async () => {
      if (!("Notification" in window)) return;
      if (Notification.permission === "default") {
        await Notification.requestPermission();
      }
      if (Notification.permission !== "granted") return;

      for (const o of overdue) {
        const key = `${o.assignmentId}-${o.memberId}-${o.dateKey}`;
        if (seen.current.has(key)) continue;
        seen.current.add(key);
        new Notification("Planner Equipes — tarefa fora do prazo", {
          body: `${o.title} — verifique o painel.`,
          tag: key,
        });
      }
    };

    void ask();
  }, [enabled, overdue]);

  return null;
}

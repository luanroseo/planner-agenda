import { useEffect, useState } from "react";

type Props = {
  target: Date;
  windowStart: Date;
};

function formatRemaining(ms: number): string {
  if (ms <= 0) return "Prazo encerrado";
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, "0")}m`;
  if (m > 0) return `${m}m ${String(sec).padStart(2, "0")}s`;
  return `${sec}s`;
}

export function Countdown({ target, windowStart }: Props) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  const untilOpen = windowStart.getTime() - now;
  const untilDeadline = target.getTime() - now;

  if (untilOpen > 0) {
    return (
      <p className="text-sm text-amber-200/90">
        Janela abre em{" "}
        <span className="font-mono font-semibold">
          {formatRemaining(untilOpen)}
        </span>
      </p>
    );
  }

  if (untilDeadline <= 0) {
    return (
      <p className="text-sm font-medium text-rose-300">
        Fora do horário solicitado
      </p>
    );
  }

  return (
    <p className="text-sm text-teal-100/90">
      Tempo até o limite:{" "}
      <span className="font-mono text-lg font-semibold text-white">
        {formatRemaining(untilDeadline)}
      </span>
    </p>
  );
}

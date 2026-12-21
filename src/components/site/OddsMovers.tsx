import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowDownRight, ArrowUpRight, Pause, Play } from "lucide-react";
import { changePct, formatOdd, formatPct, initialMovers } from "@/data/site";
import { cn } from "@/lib/utils";

export function OddsMovers({ limit, live = true }: { limit?: number; live?: boolean }) {
  const [rows, setRows] = useState(initialMovers);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (!live || paused) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => {
      setRows((prev) => {
        const i = Math.floor(Math.random() * prev.length);
        return prev.map((r, idx) =>
          idx === i
            ? {
                ...r,
                current: Math.max(
                  1.01,
                  Math.round((r.current + (Math.random() - 0.5) * 0.1) * 100) / 100,
                ),
              }
            : r,
        );
      });
    }, 3000);
    return () => window.clearInterval(id);
  }, [live, paused]);

  const shown = limit ? rows.slice(0, limit) : rows;

  return (
    <div className="overflow-hidden rounded-2xl border bg-card shadow-2xl">
      <div className="flex items-center justify-between gap-3 border-b px-5 py-4">
        <div className="min-w-0">
          <h2 className="truncate text-base font-bold text-card-foreground">
            Oranı en çok değişen maçlar
          </h2>
          <p className="text-xs text-muted-foreground">Açılış → güncel oran farkı</p>
        </div>
        {live && (
          <div className="flex shrink-0 items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-up/15 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-up">
              <span className={cn("size-1.5 rounded-full bg-up", !paused && "animate-pulse")} />
              {paused ? "Durdu" : "Canlı"}
            </span>
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              aria-label={paused ? "Canlı güncellemeyi başlat" : "Canlı güncellemeyi durdur"}
              className="flex size-7 items-center justify-center rounded-md border text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              {paused ? <Play className="size-3.5" /> : <Pause className="size-3.5" />}
            </button>
          </div>
        )}
      </div>
      <ul className="divide-y">
        {shown.map((m) => {
          const pct = changePct(m);
          const up = pct >= 0;
          return (
            <li
              key={m.id}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-5 py-3 transition-colors hover:bg-accent/50"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-card-foreground">
                  {m.home} – {m.away}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {m.league} · {m.time} · <span className="text-brand">{m.market}</span>
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <div className="text-right font-mono text-sm tabular-nums">
                  <span className="text-muted-foreground line-through">{formatOdd(m.open)}</span>
                  <span className="mx-1.5 text-muted-foreground">→</span>
                  <span className="font-bold text-card-foreground">{formatOdd(m.current)}</span>
                </div>
                <span
                  className={cn(
                    "inline-flex w-[76px] items-center justify-center gap-0.5 rounded-md px-1.5 py-1 font-mono text-xs font-bold tabular-nums",
                    up ? "bg-up/15 text-up" : "bg-down/15 text-down",
                  )}
                >
                  {up ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}
                  {formatPct(pct)}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
      <div className="border-t px-5 py-3">
        <Link
          to="/araclar/$slug"
          params={{ slug: "oran-hareketleri" }}
          className="text-sm font-semibold text-brand hover:underline"
        >
          Tüm oran hareketlerini gör →
        </Link>
      </div>
    </div>
  );
}

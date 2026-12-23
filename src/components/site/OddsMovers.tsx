import { Link } from "@tanstack/react-router";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { changePct, formatOdd, formatPct } from "@/data/site";
import { useSummary } from "@/lib/real-data";
import { cn } from "@/lib/utils";

const when = (t: string) =>
  new Date(t).toLocaleString("tr-TR", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Istanbul",
  });

export function OddsMovers() {
  const { data, error } = useSummary();
  const rows = data?.hareketler ?? [];
  const note =
    error ?? (!data ? "Yükleniyor…" : rows.length === 0 ? "Henüz oran değişimi yok." : "");

  return (
    <div className="overflow-hidden rounded-2xl border bg-card shadow-2xl">
      <div className="border-b px-5 py-4">
        <h2 className="text-base font-bold text-card-foreground">Oranı en çok değişen maçlar</h2>
        <p className="text-xs text-muted-foreground">
          İlk görülen → kapanış · son 24 saat ve yaklaşan maçlar
        </p>
      </div>
      {note && <p className="px-5 py-8 text-center text-sm text-muted-foreground">{note}</p>}
      <ul className="divide-y">
        {rows.map((m) => {
          const pct = changePct({ open: m.ilk, current: m.son });
          const up = pct >= 0;
          return (
            <li key={m.id} className="px-5 py-3">
              <p className="truncate text-sm font-semibold text-card-foreground">
                {m.ev} – {m.dep}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {[m.lig, when(m.tarih)].filter(Boolean).join(" · ")} ·{" "}
                <span className="text-brand">{m.pazar}</span>
              </p>
              <div className="mt-1 flex items-center justify-between gap-3">
                <div className="font-mono text-sm tabular-nums">
                  <span className="text-muted-foreground line-through">{formatOdd(m.ilk)}</span>
                  <span className="mx-1.5 text-muted-foreground">→</span>
                  <span className="font-bold text-card-foreground">{formatOdd(m.son)}</span>
                </div>
                <span
                  className={cn(
                    "inline-flex items-center gap-0.5 rounded-md px-1.5 py-1 font-mono text-xs font-bold tabular-nums",
                    up ? "bg-up/15 text-up" : "bg-down/15 text-down",
                  )}
                >
                  {up ? (
                    <ArrowUpRight className="size-3.5" />
                  ) : (
                    <ArrowDownRight className="size-3.5" />
                  )}
                  {formatPct(pct)}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
      <div className="border-t px-5 py-3">
        <Link to="/bulten" className="text-sm font-semibold text-brand hover:underline">
          Bültene git →
        </Link>
      </div>
    </div>
  );
}

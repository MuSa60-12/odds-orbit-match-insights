import type { HistoricMatch, OddsStage } from "@/lib/odds-analysis";
import { summarizeSimilar, type SummaryGroup } from "@/lib/similar-matches";
import { cn } from "@/lib/utils";

const pctText = (n: number) => `%${n.toFixed(1).replace(".", ",")}`;

function Group({ g }: { g: SummaryGroup }) {
  return (
    <div className="px-5 py-4 sm:px-6">
      <h3 className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
        {g.title}
      </h3>
      {g.total === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">Veri yok.</p>
      ) : (
        <ul className="mt-3 grid gap-2.5">
          {g.rows.map((r) => (
            <li key={r.key} className="grid grid-cols-[64px_minmax(0,1fr)_auto] items-center gap-3">
              <span
                className={cn("text-sm font-bold", r.top ? "text-brand" : "text-card-foreground")}
              >
                {r.label}
              </span>
              <div
                role="progressbar"
                aria-label={`${r.label} gerçekleşme oranı`}
                aria-valuenow={r.pct}
                aria-valuemin={0}
                aria-valuemax={100}
                className="h-2.5 overflow-hidden rounded-full bg-muted"
              >
                <div
                  className={cn("h-full rounded-full", r.top ? "bg-primary" : "bg-primary/45")}
                  style={{ width: `${r.pct}%` }}
                />
              </div>
              <div className="w-20 text-right">
                <span className="font-mono text-sm font-bold tabular-nums text-card-foreground">
                  {pctText(r.pct)}
                </span>
                <span className="block text-[11px] text-muted-foreground">
                  {r.hits} / {g.total}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Benzer oranlı maçların MS, 2,5 gol, KG ve İY özeti. */
export function SimilarSummary({
  history,
  active,
  stage,
}: {
  history: HistoricMatch[];
  active: Parameters<typeof summarizeSimilar>[1];
  stage: OddsStage;
}) {
  const result = summarizeSimilar(history, active, stage);
  if (result.total === 0) return null;
  return (
    <div className="overflow-hidden rounded-2xl border bg-card">
      <h3 className="border-b px-5 py-4 font-display text-2xl font-bold text-card-foreground sm:px-6">
        Benzer maçlarda genel sonuçlar
      </h3>
      <div className="divide-y">
        {result.groups.map((g) => (
          <Group key={g.key} g={g} />
        ))}
      </div>
    </div>
  );
}

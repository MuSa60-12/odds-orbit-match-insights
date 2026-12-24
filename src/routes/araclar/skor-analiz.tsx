import { useMemo } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { MatchOddsForm } from "@/components/site/MatchOddsForm";
import { SimilarSummary } from "@/components/site/SimilarSummary";
import { PageHeader } from "@/components/site/PageHeader";
import { formatOdd, pageHead } from "@/data/site";
import { stageLabel } from "@/lib/odds-analysis";
import { useHistory, useTodayMatches } from "@/lib/real-data";
import { ODD_KEYS, ODD_LABELS, oddsOf, stageOf, validateOddsSearch } from "@/lib/odds-search";
import { analyzeScores, hasAnyOdd, type ScoreRow } from "@/lib/score-analysis";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/araclar/skor-analiz")({
  validateSearch: validateOddsSearch,
  head: () =>
    pageHead(
      "Skor Analizi",
      "Bültenden bir maç seçin ya da oranları elle girin; benzer oranlı geçmiş maçlarda İY, MS ve İY/MS skor olasılıklarını görün.",
    ),
  component: Page,
});

const pctText = (n: number) => `%${n.toFixed(1).replace(".", ",")}`;

function ScoreCard({ title, rows, total }: { title: string; rows: ScoreRow[]; total: number }) {
  return (
    <div className="overflow-hidden rounded-2xl border bg-card shadow-2xl">
      <div className="border-b px-5 py-4">
        <h3 className="font-display text-2xl font-bold text-card-foreground">{title}</h3>
      </div>
      {rows.length === 0 ? (
        <p className="px-5 py-8 text-center text-sm text-muted-foreground">Veri yok.</p>
      ) : (
        <ul className="divide-y">
          {rows.map((r, i) => (
            <li
              key={r.key}
              className={cn(
                "grid grid-cols-[56px_minmax(0,1fr)_auto] items-center gap-3 px-5 py-3",
                i === 0 && "bg-primary/8",
              )}
            >
              <span className="font-mono text-sm font-bold tabular-nums text-card-foreground">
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
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${Math.min(100, r.pct * 2)}%` }}
                />
              </div>
              <div className="w-20 text-right">
                <span className="font-mono text-sm font-bold tabular-nums text-card-foreground">
                  {pctText(r.pct)}
                </span>
                <span className="block text-[11px] text-muted-foreground">
                  {r.hits} / {total}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Page() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();

  const active = useMemo(() => oddsOf(search), [search]);
  const stage = stageOf(search);
  const stageName = stageLabel(stage);
  const fixture = useTodayMatches().find((f) => f.id === search.mac);

  const history = useHistory(hasAnyOdd(active) ? active : null, stage);
  const result = useMemo(
    () => (history.data ? analyzeScores(history.data, active, stage) : null),
    [history.data, active, stage],
  );

  return (
    <>
      <PageHeader
        eyebrow="Oran Analizi"
        title="Skor ve Benzer Maçlar"
        description="Bültenden bir maç seçin ya da oranları elle yazın. Benzer oranla açılan geçmiş maçlarda İY, MS ve İY/MS skorlarının dağılımını görün."
      />

      <section className="mx-auto w-full max-w-4xl px-4 py-12 sm:px-6">
        <MatchOddsForm
          initial={search}
          onSubmit={(next) => void navigate({ to: ".", search: next })}
        />

        <div aria-live="polite" className="mt-8 grid gap-5">
          {history.loading && <p className="text-sm text-muted-foreground">Arşiv taranıyor…</p>}
          {history.error && <p className="text-sm text-destructive">{history.error}</p>}
          {history.data && <SimilarSummary history={history.data} active={active} stage={stage} />}
          {result && (
            <>
              <div className="rounded-2xl border bg-card px-5 py-4 sm:px-6">
                <h2 className="font-display text-3xl font-bold text-card-foreground">
                  {fixture ? `${fixture.home} – ${fixture.away}` : "Girilen oranlar"}
                </h2>
                <p className="mt-1 font-mono text-sm text-brand">
                  {stageName}:{" "}
                  {ODD_KEYS.filter((k) => active[k] !== undefined)
                    .map((k) => `${ODD_LABELS[k]} ${formatOdd(active[k] as number)}`)
                    .join("  ·  ")}
                </p>
                <p className="mt-2 text-sm text-muted-foreground">
                  {stageName} oranı ±{result.tolerance.toFixed(2).replace(".", ",")} yakınında olan{" "}
                  <span className="font-semibold text-card-foreground">
                    {result.total.toLocaleString("tr-TR")} örnek maç
                  </span>{" "}
                  bulundu.
                  {!result.enough &&
                    result.total > 0 &&
                    " Örnek sayısı az; sonuçları dikkatle yorumlayın."}
                </p>
              </div>

              {result.total === 0 ? (
                <p className="rounded-2xl border bg-card px-5 py-10 text-center text-sm text-muted-foreground">
                  Bu oranlarla açılmış örnek maç yok. Oranları değiştirip tekrar deneyin.
                </p>
              ) : (
                <>
                  <ScoreCard title="İlk Yarı Skoru" rows={result.ht} total={result.htTotal} />
                  <ScoreCard title="Maç Sonu Skoru" rows={result.ft} total={result.total} />
                  <ScoreCard title="İY / MS" rows={result.htft} total={result.htTotal} />
                </>
              )}
            </>
          )}
        </div>
      </section>
    </>
  );
}

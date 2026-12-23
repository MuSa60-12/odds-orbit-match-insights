import { useMemo } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { MatchOddsForm } from "@/components/site/MatchOddsForm";
import { PageHeader } from "@/components/site/PageHeader";
import { formatOdd, pageHead } from "@/data/site";
import { stageLabel } from "@/lib/odds-analysis";
import { useHistory, useTodayMatches } from "@/lib/real-data";
import { ODD_KEYS, ODD_LABELS, oddsOf, stageOf, validateOddsSearch } from "@/lib/odds-search";
import { hasAnyOdd } from "@/lib/score-analysis";
import { summarizeSimilar, type SummaryGroup } from "@/lib/similar-matches";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/araclar/benzer-oranli-maclar")({
  validateSearch: validateOddsSearch,
  head: () =>
    pageHead(
      "Benzer Oranlı Maçlar",
      "Bültenden bir maç seçin ya da oranları elle girin; benzer oranlı geçmiş maçların genel sonuçlarını (MS, 2,5 gol, KG, İY) tek bakışta görün.",
    ),
  component: Page,
});

const pctText = (n: number) => `%${n.toFixed(1).replace(".", ",")}`;

function Group({ g }: { g: SummaryGroup }) {
  return (
    <div className="px-5 py-4 sm:px-6">
      <h3 className="text-xs font-bold uppercase tracking-widest text-muted-foreground">{g.title}</h3>
      {g.total === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">Veri yok.</p>
      ) : (
        <ul className="mt-3 grid gap-2.5">
          {g.rows.map((r) => (
            <li key={r.key} className="grid grid-cols-[64px_minmax(0,1fr)_auto] items-center gap-3">
              <span className={cn("text-sm font-bold", r.top ? "text-brand" : "text-card-foreground")}>{r.label}</span>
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
                <span className="font-mono text-sm font-bold tabular-nums text-card-foreground">{pctText(r.pct)}</span>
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

function Page() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();

  const active = useMemo(() => oddsOf(search), [search]);
  const stage = stageOf(search);
  const stageName = stageLabel(stage);
  const fixture = useTodayMatches().find((f) => f.id === search.mac);

  const history = useHistory(hasAnyOdd(active) ? active : null, stage);
  const result = useMemo(
    () => (history.data ? summarizeSimilar(history.data, active, stage) : null),
    [history.data, active, stage],
  );

  return (
    <>
      <PageHeader
        eyebrow="Oran Analizi"
        title="Benzer Oranlı Maçlar"
        description="Hızlı tarama: benzer oranla açılan geçmiş maçların genel sonuçlarını (MS, 2,5 gol, KG, İY) tek bakışta görün."
      />

      <section className="mx-auto w-full max-w-4xl px-4 py-12 sm:px-6">
        <MatchOddsForm initial={search} onSubmit={(next) => void navigate({ to: ".", search: next })} />

        <div aria-live="polite" className="mt-8">
          {history.loading && <p className="text-sm text-muted-foreground">Arşiv taranıyor…</p>}
          {history.error && <p className="text-sm text-destructive">{history.error}</p>}
          {result && (
            <div className="overflow-hidden rounded-2xl border bg-card shadow-2xl">
              <div className="border-b px-5 py-4 sm:px-6">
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
                  {!result.enough && result.total > 0 && " Örnek sayısı az; sonuçları dikkatle yorumlayın."}
                </p>
              </div>

              {result.total === 0 ? (
                <p className="px-5 py-10 text-center text-sm text-muted-foreground sm:px-6">
                  Bu oranlarla açılmış örnek maç yok. Oranları değiştirip tekrar deneyin.
                </p>
              ) : (
                <>
                  <div className="divide-y">
                    {result.groups.map((g) => (
                      <Group key={g.key} g={g} />
                    ))}
                  </div>
                  <div className="border-t px-5 py-4 sm:px-6">
                    <Link
                      to="/araclar/skor-analiz"
                      search={search}
                      className="inline-flex items-center gap-1.5 text-sm font-bold text-brand hover:underline"
                    >
                      Detaylı skor için Skor Analizi'ne git <ArrowRight className="size-4" />
                    </Link>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </section>
    </>
  );
}

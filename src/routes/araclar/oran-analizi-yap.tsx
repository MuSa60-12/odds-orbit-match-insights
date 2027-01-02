import { useMemo, useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/site/PageHeader";
import { StageToggle } from "@/components/site/StageToggle";
import { useHistory } from "@/lib/real-data";
import { formatOdd, pageHead } from "@/data/site";
import {
  analyzeOdds,
  isMarketKey,
  isStage,
  MARKETS,
  marketOf,
  MAX_ODD,
  MIN_ODD,
  parseOdd,
  stageLabel,
  type MarketKey,
  type OddsStage,
} from "@/lib/odds-analysis";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/araclar/oran-analizi-yap")({
  validateSearch: (
    s: Record<string, unknown>,
  ): { market?: string; oran?: number; asama?: string } => {
    const market = s["market"];
    const oran = typeof s["oran"] === "number" ? s["oran"] : Number(s["oran"]);
    return {
      ...(typeof market === "string" ? { market } : {}),
      ...(isStage(s["asama"]) ? { asama: s["asama"] } : {}),
      ...(Number.isFinite(oran) && oran > 0 ? { oran } : {}),
    };
  },
  head: () =>
    pageHead(
      "Oran Analizi Yap",
      "Market ve açılış oranını girin; aynı oranla açılan geçmiş maçların hangi sonuçlarla bittiğini yüzdelerle görün.",
    ),
  component: Page,
});

function Page() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const activeMarket: MarketKey = isMarketKey(search.market) ? search.market : "ms1";
  const activeOdd =
    search.oran !== undefined && search.oran >= MIN_ODD && search.oran <= MAX_ODD
      ? Math.round(search.oran * 100) / 100
      : null;

  const activeStage: OddsStage = isStage(search.asama) ? search.asama : "acilis";
  const stageName = stageLabel(activeStage);

  const [stage, setStage] = useState<OddsStage>(activeStage);
  const [market, setMarket] = useState<MarketKey>(activeMarket);
  const [oddText, setOddText] = useState(activeOdd === null ? "" : activeOdd.toFixed(2));
  const [error, setError] = useState("");

  const history = useHistory(
    activeOdd === null ? null : { [activeMarket]: activeOdd },
    activeStage,
  );
  const result = useMemo(
    () =>
      activeOdd === null || !history.data
        ? null
        : analyzeOdds(history.data, activeMarket, activeOdd, activeStage),
    [history.data, activeMarket, activeOdd, activeStage],
  );

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const odd = parseOdd(oddText);
    if (odd === null) {
      setError("Geçerli bir oran yazın (örneğin 1.50).");
      return;
    }
    setError("");
    void navigate({ to: ".", search: { market, oran: odd, asama: stage } });
  };

  return (
    <>
      <PageHeader
        eyebrow="Oran Analizi"
        title="Oran Analizi Yap"
        description="Bir market seçin, açılış oranını yazın. Aynı oranla açılan geçmiş maçların nasıl sonuçlandığını görün."
      />

      <section className="mx-auto w-full max-w-4xl px-4 py-12 sm:px-6">
        <form
          onSubmit={onSubmit}
          noValidate
          className="grid gap-4 rounded-2xl border bg-card p-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end sm:p-6"
        >
          <div className="grid gap-2 sm:col-span-3">
            <Label>Oran türü</Label>
            <StageToggle value={stage} onChange={setStage} className="w-full sm:w-72" />
          </div>
          <div className="grid gap-2 sm:col-span-3">
            <Label>Market</Label>
            <div role="group" aria-label="Market" className="grid grid-cols-3 gap-1 sm:grid-cols-6">
              {MARKETS.map((m) => (
                <button
                  key={m.key}
                  type="button"
                  aria-pressed={market === m.key}
                  onClick={() => setMarket(m.key)}
                  className={cn(
                    "min-h-11 rounded-lg px-2 text-xs font-bold",
                    market === m.key ? "bg-primary text-primary-foreground" : "bg-secondary",
                  )}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="oran">{stageLabel(stage)} Oranı</Label>
            <Input
              id="oran"
              inputMode="decimal"
              placeholder="1.50"
              value={oddText}
              onChange={(e) => setOddText(e.target.value)}
              aria-invalid={error ? true : undefined}
              aria-describedby="oran-yardim"
              className="h-11 font-mono text-base tabular-nums"
            />
          </div>
          <Button type="submit" size="lg" className="h-11 font-bold uppercase tracking-wide">
            <Search /> Analiz Et
          </Button>
          <p
            id="oran-yardim"
            role={error ? "alert" : undefined}
            className={cn("text-xs sm:col-span-3", error ? "text-down" : "text-muted-foreground")}
          >
            {error ||
              (market === "au25"
                ? `2.5 Alt/Üst için 2,5 Üst ${stageLabel(stage).toLowerCase()} oranını yazın.`
                : `Girdiğiniz oranın ±0,05 yakınındaki ${stageLabel(stage).toLowerCase()} oranlı maçlar taranır.`)}
          </p>
        </form>

        <div aria-live="polite" className="mt-8">
          {history.loading && <p className="text-sm text-muted-foreground">Arşiv taranıyor…</p>}
          {history.error && <p className="text-sm text-destructive">{history.error}</p>}
          {result && activeOdd !== null && (
            <div className="overflow-hidden rounded-2xl border bg-card shadow-2xl">
              <div className="border-b px-5 py-4 sm:px-6">
                <h2 className="font-display text-3xl font-bold text-card-foreground">
                  {marketOf(activeMarket).short}{" "}
                  <span className="text-brand">{formatOdd(activeOdd)}</span> için sonuçlar{" "}
                  <span className="text-base font-semibold text-muted-foreground">
                    ({stageName})
                  </span>
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {stageName} oranı {formatOdd(result.low)} – {formatOdd(result.high)} arasında olan{" "}
                  <span className="font-semibold text-card-foreground">
                    {result.total.toLocaleString("tr-TR")} örnek maç
                  </span>{" "}
                  bulundu.
                </p>
              </div>

              {result.total === 0 ? (
                <p className="px-5 py-10 text-center text-sm text-muted-foreground sm:px-6">
                  Bu market için bu oranlı örnek maç yok. Farklı bir oran deneyin.
                </p>
              ) : (
                <>
                  <ul className="divide-y">
                    {result.rows.map((r) => (
                      <li
                        key={r.key}
                        className={cn(
                          "grid grid-cols-[84px_minmax(0,1fr)_auto] items-center gap-4 px-5 py-3.5 sm:px-6",
                          r.selected && "bg-primary/8",
                        )}
                      >
                        <span className="text-sm font-bold text-card-foreground">{r.label}</span>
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
                            style={{ width: `${r.pct}%` }}
                          />
                        </div>
                        <div className="w-24 text-right">
                          <span className="font-mono text-sm font-bold tabular-nums text-card-foreground">
                            %{r.pct.toFixed(1).replace(".", ",")}
                          </span>
                          <span className="block text-[11px] text-muted-foreground">
                            {r.hits} / {result.total} maç
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          )}
        </div>
      </section>
    </>
  );
}

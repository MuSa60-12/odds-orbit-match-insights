import { useMemo, useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Crown, Lock, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PageHeader } from "@/components/site/PageHeader";
import { getHistory } from "@/data/history";
import { formatOdd, pageHead } from "@/data/site";
import {
  analyzeOdds,
  isMarketKey,
  LOCKED_OUTCOMES,
  MARKETS,
  marketOf,
  MAX_ODD,
  MIN_ODD,
  parseOdd,
  type MarketKey,
} from "@/lib/odds-analysis";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/araclar/oran-analizi-yap")({
  validateSearch: (s: Record<string, unknown>): { market?: string; oran?: number } => {
    const market = s["market"];
    const oran = typeof s["oran"] === "number" ? s["oran"] : Number(s["oran"]);
    return {
      ...(typeof market === "string" ? { market } : {}),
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

const LOCKED_PREVIEW = [62, 38, 81];

function Page() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const activeMarket: MarketKey = isMarketKey(search.market) ? search.market : "ms1";
  const activeOdd =
    search.oran !== undefined && search.oran >= MIN_ODD && search.oran <= MAX_ODD
      ? Math.round(search.oran * 100) / 100
      : null;

  const [market, setMarket] = useState<MarketKey>(activeMarket);
  const [oddText, setOddText] = useState(activeOdd === null ? "" : activeOdd.toFixed(2));
  const [error, setError] = useState("");

  const result = useMemo(
    () => (activeOdd === null ? null : analyzeOdds(getHistory(), activeMarket, activeOdd)),
    [activeMarket, activeOdd],
  );

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const odd = parseOdd(oddText);
    if (odd === null) {
      setError("Geçerli bir oran yazın (örneğin 1.50).");
      return;
    }
    setError("");
    void navigate({ to: ".", search: { market, oran: odd } });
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
          <div className="grid gap-2">
            <Label htmlFor="market">Market</Label>
            <Select value={market} onValueChange={(v) => isMarketKey(v) && setMarket(v)}>
              <SelectTrigger id="market" className="h-11 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {MARKETS.map((m) => (
                  <SelectItem key={m.key} value={m.key}>
                    {m.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="oran">Açılış Oranı</Label>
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
                ? "2.5 Alt/Üst için 2,5 Üst açılış oranını yazın."
                : "Girdiğiniz oranın ±0,05 yakınında açılan maçlar taranır.")}
          </p>
        </form>

        <div aria-live="polite" className="mt-8">
          {result && activeOdd !== null && (
            <div className="overflow-hidden rounded-2xl border bg-card shadow-2xl">
              <div className="border-b px-5 py-4 sm:px-6">
                <h2 className="font-display text-3xl font-bold text-card-foreground">
                  {marketOf(activeMarket).short}{" "}
                  <span className="text-brand">{formatOdd(activeOdd)}</span> için sonuçlar
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Açılış oranı {formatOdd(result.low)} – {formatOdd(result.high)} arasında olan{" "}
                  <span className="font-semibold text-card-foreground">
                    {result.total.toLocaleString("tr-TR")} örnek maç
                  </span>{" "}
                  bulundu.
                </p>
              </div>

              {result.total === 0 ? (
                <p className="px-5 py-10 text-center text-sm text-muted-foreground sm:px-6">
                  Bu market için bu oranla açılmış örnek maç yok. Farklı bir oran deneyin.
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
                          <div className="h-full rounded-full bg-primary" style={{ width: `${r.pct}%` }} />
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
                  <ul className="divide-y border-t" aria-hidden>
                    {LOCKED_OUTCOMES.slice(0, LOCKED_PREVIEW.length).map((label, i) => (
                      <li
                        key={label}
                        className="grid grid-cols-[84px_minmax(0,1fr)_auto] items-center gap-4 px-5 py-3.5 opacity-60 sm:px-6"
                      >
                        <span className="truncate text-sm font-bold text-muted-foreground">{label}</span>
                        <div className="h-2.5 overflow-hidden rounded-full bg-muted blur-[3px]">
                          <div
                            className="h-full rounded-full bg-primary"
                            style={{ width: `${LOCKED_PREVIEW[i] ?? 50}%` }}
                          />
                        </div>
                        <span className="flex w-24 justify-end text-muted-foreground">
                          <Lock className="size-4" />
                        </span>
                      </li>
                    ))}
                  </ul>
                  <div className="grid grid-cols-1 items-center gap-4 border-t bg-primary/8 px-5 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:px-6">
                    <p className="flex min-w-0 items-center gap-2 text-sm font-bold text-card-foreground">
                      <Lock className="size-4 shrink-0 text-brand" />
                      {LOCKED_OUTCOMES.length} sonuç daha VIP'te
                    </p>
                    <Button asChild className="font-bold uppercase tracking-wide">
                      <Link to="/vip">
                        <Crown /> VIP Ol
                      </Link>
                    </Button>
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

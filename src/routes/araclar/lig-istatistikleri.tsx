import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHeader } from "@/components/site/PageHeader";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/data/site";
import { useLeagueDetail, useLeagueStats, type LeagueSummary } from "@/lib/real-data";
import { formatAvg, formatShare } from "@/lib/format";

export const Route = createFileRoute("/araclar/lig-istatistikleri")({
  validateSearch: (s: Record<string, unknown>): { lig?: string } => {
    const lig = s["lig"];
    return typeof lig === "string" || typeof lig === "number" ? { lig: String(lig) } : {};
  },
  head: () => pageHead("Lig İstatistikleri", "Liglerin gol, 2,5 üst, KG var ve sonuç dağılımı."),
  component: Page,
});

type League = LeagueSummary["ligler"][number];

const SORTS: { label: string; value: (l: League) => number }[] = [
  { label: "Maç sayısı", value: (l) => l.matches },
  { label: "Gol ortalaması", value: (l) => l.goalsAvg },
  { label: "2,5 Üst", value: (l) => l.overPct },
  { label: "KG Var", value: (l) => l.bttsPct },
];
const MIN_TOP = 100;
const field = "w-full rounded-md border border-border bg-background px-3 py-2 text-foreground";
const box = "rounded-xl border border-border bg-card p-4";

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-border px-2 py-1">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="font-bold text-foreground">{value}</p>
    </div>
  );
}

function ResultSplit({ l }: { l: League }) {
  return (
    <div className="mt-2">
      <div className="flex h-1.5 overflow-hidden rounded-full bg-muted">
        <span className="bg-up" style={{ width: `${l.homePct}%` }} />
        <span className="bg-muted-foreground" style={{ width: `${l.drawPct}%` }} />
        <span className="bg-down" style={{ width: `${l.awayPct}%` }} />
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        1 {formatShare(l.homePct)} · X {formatShare(l.drawPct)} · 2 {formatShare(l.awayPct)}
      </p>
    </div>
  );
}

function Bar({ label, pct, note }: { label: string; pct: number; note?: string }) {
  return (
    <div className="flex items-center gap-2 text-sm text-foreground">
      <span className="w-20 shrink-0">{label}</span>
      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
        <span className="block h-full bg-primary" style={{ width: `${pct}%` }} />
      </span>
      <span className="shrink-0 tabular-nums">
        {formatShare(pct)}
        {note}
      </span>
    </div>
  );
}

function Detail({ league }: { league: League }) {
  const { data, error } = useLeagueDetail(league.kod);
  return (
    <div className="space-y-3">
      <Button asChild variant="outline">
        <Link to="/araclar/lig-istatistikleri" search={{}}>
          ← Bütün ligler
        </Link>
      </Button>
      <div>
        <p className="text-sm text-muted-foreground">
          {league.country} · {league.matches.toLocaleString("tr-TR")} biten maç
        </p>
        <h2 className="font-display text-3xl font-bold text-foreground">{league.league}</h2>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Stat label="Maç başına gol" value={formatAvg(league.goalsAvg)} />
        <Stat label="2,5 Üst" value={formatShare(league.overPct)} />
        <Stat label="KG Var" value={formatShare(league.bttsPct)} />
        <Stat
          label="Favori kazandı"
          value={data?.favori.mac ? formatShare(data.favori.yuzde) : "–"}
        />
      </div>
      <div className={box}>
        <p className="text-sm text-muted-foreground">
          Ev {formatAvg(league.homeGoalsAvg)} gol · Deplasman {formatAvg(league.awayGoalsAvg)} gol
        </p>
        <ResultSplit l={league} />
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      {!data && !error && <p className="text-sm text-muted-foreground">Yükleniyor…</p>}
      {data && league.matches > 0 && (
        <>
          <div className={`${box} space-y-2`}>
            <h3 className="font-bold text-foreground">Gol çizgileri</h3>
            {data.cizgiler.map((c) => (
              <Bar key={c.ad} label={c.ad} pct={c.yuzde} />
            ))}
          </div>
          <div className={`${box} space-y-2`}>
            <h3 className="font-bold text-foreground">En sık skorlar</h3>
            {data.skorlar.map((s) => (
              <Bar key={s.skor} label={s.skor} pct={s.yuzde} note={` · ${s.adet} maç`} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function Page() {
  const { lig } = Route.useSearch();
  const { data, error } = useLeagueStats();
  const [country, setCountry] = useState("");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState(0);
  const [shown, setShown] = useState(30);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [lig]);

  const leagues = data?.ligler ?? [];
  const selected = leagues.find((l) => l.kod === lig);
  const countries = [...new Set(leagues.map((l) => l.country).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, "tr"),
  );
  const q = query.trim().toLocaleLowerCase("tr-TR");
  const value = SORTS[sort]!.value;
  const list = leagues
    .filter(
      (l) =>
        (!country || l.country === country) &&
        (!q || l.league.toLocaleLowerCase("tr-TR").includes(q)),
    )
    .sort((a, b) => value(b) - value(a));
  const top = leagues.filter((l) => l.matches >= MIN_TOP);
  const g = data?.genel;

  return (
    <>
      <PageHeader
        eyebrow="İstatistik & Maçlar"
        title="Lig İstatistikleri"
        description="Arşiv ve bültendeki tüm ligler."
      />
      <section className="mx-auto w-full max-w-4xl space-y-3 px-4 py-6 sm:px-6">
        {error && <p className="text-sm text-destructive">{error}</p>}
        {!data && !error && <p className="text-sm text-muted-foreground">Yükleniyor…</p>}
        {selected ? (
          <Detail league={selected} />
        ) : (
          data && (
            <>
              {g && (
                <div className={box}>
                  <p className="text-xs text-muted-foreground">Maç başına gol</p>
                  <p className="text-4xl font-bold text-primary">{formatAvg(g.goalsAvg)}</p>
                  <ResultSplit l={g as League} />
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    <Stat label="2,5 Üst" value={formatShare(g.overPct)} />
                    <Stat label="KG Var" value={formatShare(g.bttsPct)} />
                    <Stat label="Lig" value={String(leagues.length)} />
                  </div>
                </div>
              )}
              {SORTS.slice(1).map((s) => (
                <details key={s.label} className={box}>
                  <summary className="font-bold text-foreground">Öne çıkanlar: {s.label}</summary>
                  <p className="mt-1 text-xs text-muted-foreground">En az {MIN_TOP} maç</p>
                  {[...top]
                    .sort((a, b) => s.value(b) - s.value(a))
                    .slice(0, 5)
                    .map((l, i) => (
                      <Link
                        key={l.kod}
                        to="/araclar/lig-istatistikleri"
                        search={{ lig: l.kod }}
                        className="mt-2 flex justify-between gap-3 text-sm text-foreground"
                      >
                        <span>
                          {i + 1}. {l.league} · {l.country}
                        </span>
                        <span className="font-bold">
                          {s.label === "Gol ortalaması"
                            ? formatAvg(s.value(l))
                            : formatShare(s.value(l))}
                        </span>
                      </Link>
                    ))}
                </details>
              ))}
              <select
                value={country}
                onChange={(e) => {
                  setCountry(e.target.value);
                  setShown(30);
                }}
                aria-label="Ülke"
                className={field}
              >
                <option value="">Tüm ülkeler</option>
                {countries.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Lig ara"
                aria-label="Lig ara"
                className={field}
              />
              <div className="flex gap-2 overflow-x-auto">
                {SORTS.map((s, i) => (
                  <Button
                    key={s.label}
                    variant={sort === i ? "default" : "outline"}
                    onClick={() => setSort(i)}
                  >
                    {s.label}
                  </Button>
                ))}
              </div>
              <p className="text-sm text-muted-foreground">{list.length} lig</p>
              {list.slice(0, shown).map((l) => (
                <Link
                  key={l.kod}
                  to="/araclar/lig-istatistikleri"
                  search={{ lig: l.kod }}
                  className={`block ${box}`}
                >
                  <div className="flex justify-between gap-3">
                    <p className="font-bold text-foreground">{l.league}</p>
                    <p className="shrink-0 text-xs text-muted-foreground">
                      {l.matches.toLocaleString("tr-TR")} maç
                    </p>
                  </div>
                  <p className="text-xs text-muted-foreground">{l.country}</p>
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    <Stat label="Gol ort." value={formatAvg(l.goalsAvg)} />
                    <Stat label="2,5 Üst" value={formatShare(l.overPct)} />
                    <Stat label="KG Var" value={formatShare(l.bttsPct)} />
                  </div>
                  <ResultSplit l={l} />
                </Link>
              ))}
              {list.length > shown && (
                <Button variant="outline" onClick={() => setShown(shown + 30)}>
                  Daha fazla göster
                </Button>
              )}
            </>
          )
        )}
      </section>
    </>
  );
}

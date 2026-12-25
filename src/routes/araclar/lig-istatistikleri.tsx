import { useEffect, useState, type ReactNode } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/data/site";
import { useLeagueDetail, useLeagueStats, type LeagueSummary } from "@/lib/real-data";
import type { MatchStats } from "@/lib/football-stats";
import { formatAvg, formatShare } from "@/lib/format";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/araclar/lig-istatistikleri")({
  validateSearch: (s: Record<string, unknown>): { lig?: string } => {
    const lig = s["lig"];
    return typeof lig === "string" || typeof lig === "number" ? { lig: String(lig) } : {};
  },
  head: () => pageHead("Lig İstatistikleri", "Liglerin gol, 2,5 üst, KG var ve sonuç dağılımı."),
  component: Page,
});

type League = LeagueSummary["ligler"][number];

const num = (n: number) => n.toLocaleString("tr-TR");

const SORTS: { label: string; value: (l: League) => number }[] = [
  { label: "Maç sayısı", value: (l) => l.matches },
  { label: "Gol ortalaması", value: (l) => l.goalsAvg },
  { label: "2,5 Üst", value: (l) => l.overPct },
  { label: "KG Var", value: (l) => l.bttsPct },
  { label: "Ev kazanır", value: (l) => l.homePct },
  { label: "Beraberlik", value: (l) => l.drawPct },
];

const HIGHLIGHTS: {
  title: string;
  note: string;
  value: (l: League) => number;
  format: (n: number) => string;
  lowest?: boolean;
}[] = [
  { title: "En gollü ligler", note: "Maç başına gol", value: (l) => l.goalsAvg, format: formatAvg },
  {
    title: "En az gollü ligler",
    note: "Maç başına gol",
    value: (l) => l.goalsAvg,
    format: formatAvg,
    lowest: true,
  },
  {
    title: "2,5 üstün en sık olduğu ligler",
    note: "2,5 gol üstü biten maç oranı",
    value: (l) => l.overPct,
    format: formatShare,
  },
  {
    title: "Karşılıklı golün en sık olduğu ligler",
    note: "İki takımın da gol attığı maç oranı",
    value: (l) => l.bttsPct,
    format: formatShare,
  },
];

const MIN_TOP = 100;
const card = "rounded-2xl border border-border bg-card";
const caps = "text-xs font-semibold uppercase tracking-wider text-muted-foreground";
const wrap = "mx-auto w-full max-w-7xl px-4 sm:px-6";
const h2 = "font-display text-3xl font-bold text-foreground sm:text-4xl";

function Crumbs({ current, toList }: { current: string; toList?: boolean }) {
  return (
    <nav aria-label="Sayfa yolu" className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
      <Link to="/" className="hover:text-foreground">
        Ana Sayfa
      </Link>
      <span aria-hidden>›</span>
      <Link to="/istatistik-maclar" className="hover:text-foreground">
        İstatistik & Maçlar
      </Link>
      {toList && (
        <>
          <span aria-hidden>›</span>
          <Link to="/araclar/lig-istatistikleri" search={{}} className="hover:text-foreground">
            Lig İstatistikleri
          </Link>
        </>
      )}
      <span aria-hidden>›</span>
      <span className="text-foreground">{current}</span>
    </nav>
  );
}

/** 1 · X · 2 parçalı çubuk: sarı ev sahibi, gri beraberlik, açık gri deplasman. */
function SplitBar({ s, className }: { s: Pick<MatchStats, "homePct" | "drawPct" | "awayPct">; className?: string }) {
  return (
    <div className={cn("min-w-0", className)}>
      <div
        role="img"
        aria-label={`1: ${formatShare(s.homePct)}, X: ${formatShare(s.drawPct)}, 2: ${formatShare(s.awayPct)}`}
        className="flex h-1.5 overflow-hidden rounded-full bg-muted"
      >
        <span className="bg-primary" style={{ width: `${s.homePct}%` }} />
        <span className="bg-muted-foreground/60" style={{ width: `${s.drawPct}%` }} />
        <span className="bg-foreground/75" style={{ width: `${s.awayPct}%` }} />
      </div>
      <p className="mt-1.5 flex flex-wrap gap-x-3 text-xs tabular-nums text-muted-foreground">
        {(
          [
            ["1", s.homePct],
            ["X", s.drawPct],
            ["2", s.awayPct],
          ] as const
        ).map(([k, v]) => (
          <span key={k}>
            {k} <b className="font-semibold text-foreground">{formatShare(v)}</b>
          </span>
        ))}
      </p>
    </div>
  );
}

function Mini({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="rounded-xl bg-background/60 px-3 py-2.5">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={cn("mt-0.5 text-lg font-bold tabular-nums", accent ? "text-primary" : "text-foreground")}>
        {value}
      </p>
    </div>
  );
}

function Kpi({ label, value, children }: { label: string; value: string; children: ReactNode }) {
  return (
    <div className={`${card} p-5`}>
      <p className={caps}>{label}</p>
      <p className="mt-1 text-4xl font-bold tabular-nums text-primary">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{children}</p>
    </div>
  );
}

/** Lig değerinin genel ortalamaya göre farkı. */
function Delta({ diff, unit, near }: { diff: number; unit: string; near: number }) {
  if (Math.abs(diff) < near) return <>ortalamaya yakın</>;
  const amount = unit === "gol" ? formatAvg(Math.abs(diff)) : Math.abs(diff).toFixed(1).replace(".", ",");
  return (
    <span className={diff > 0 ? "text-up" : "text-down"}>
      {diff > 0 ? "▲" : "▼"} ortalamanın {amount} {unit} {diff > 0 ? "üstünde" : "altında"}
    </span>
  );
}

function BarRow({ label, pct, value }: { label: ReactNode; pct: number; value: string }) {
  return (
    <div className="grid grid-cols-[5.5rem_minmax(0,1fr)_auto] items-center gap-3 text-sm text-foreground">
      <span className="truncate">{label}</span>
      <span className="h-1.5 overflow-hidden rounded-full bg-muted">
        <span className="block h-full rounded-full bg-primary" style={{ width: `${Math.min(100, pct)}%` }} />
      </span>
      <span className="text-right font-semibold tabular-nums">{value}</span>
    </div>
  );
}

function Detail({
  league,
  overall,
  others,
}: {
  league: League;
  overall: MatchStats | null;
  others: League[];
}) {
  const { data, error } = useLeagueDetail(league.kod);
  const name = [league.country, league.league].filter(Boolean).join(" ");
  const top = data?.skorlar[0];
  const maxScore = Math.max(1, ...(data?.skorlar ?? []).map((s) => s.yuzde));
  const faq = [
    {
      q: `${name} liginde maç başına kaç gol atılıyor?`,
      a: `Arşivdeki ${num(league.matches)} sonuçlanmış maçta maç başına ortalama ${formatAvg(league.goalsAvg)} gol atıldı; ev sahibi ${formatAvg(league.homeGoalsAvg)}, deplasman ${formatAvg(league.awayGoalsAvg)} gol buluyor.`,
    },
    {
      q: `${league.league} maçlarının yüzde kaçı 2,5 üst bitiyor?`,
      a: `Maçların ${formatShare(league.overPct)}'i 2,5 gol üstü bitti.`,
    },
    {
      q: `${league.league} maçlarının yüzde kaçında karşılıklı gol oluyor?`,
      a: `Maçların ${formatShare(league.bttsPct)}'inde iki takım da gol attı.`,
    },
    {
      q: `${league.league} liginde ev sahibi ne sıklıkla kazanıyor?`,
      a: `Maçların ${formatShare(league.homePct)}'ini ev sahibi, ${formatShare(league.awayPct)}'ini deplasman kazandı; ${formatShare(league.drawPct)}'i berabere bitti.`,
    },
  ];

  return (
    <>
      <section className="hero-backdrop border-b">
        <div className={`${wrap} py-8 md:py-10`}>
          <Crumbs current={league.league} toList />
          <h1 className="mt-6 font-display text-4xl font-bold leading-[1.05] text-foreground sm:text-5xl">
            {name} İstatistikleri
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-muted-foreground">
            {num(league.matches)} sonuçlanmış maçtan gol, 2,5 üst, karşılıklı gol ve sonuç dağılımı;
            değerler bütün liglerin ortalamasıyla karşılaştırılır.
          </p>
          <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Kpi label="Maç Başına Gol" value={formatAvg(league.goalsAvg)}>
              {overall ? <Delta diff={league.goalsAvg - overall.goalsAvg} unit="gol" near={0.1} /> : "–"}
            </Kpi>
            <Kpi label="2,5 Üst" value={formatShare(league.overPct)}>
              {overall ? <Delta diff={league.overPct - overall.overPct} unit="puan" near={0.05} /> : "–"}
            </Kpi>
            <Kpi label="KG Var" value={formatShare(league.bttsPct)}>
              {overall ? <Delta diff={league.bttsPct - overall.bttsPct} unit="puan" near={0.05} /> : "–"}
            </Kpi>
            <Kpi label="Favori Kazandı" value={data?.favori.mac ? formatShare(data.favori.yuzde) : "–"}>
              {data ? `${num(data.favori.mac)} açılış oranlı maç` : error ? "veri alınamadı" : "Yükleniyor…"}
            </Kpi>
          </div>
        </div>
      </section>

      <section className={`${wrap} space-y-4 py-8`}>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <div className="grid gap-4 lg:grid-cols-2">
          <div className={`${card} space-y-3 p-5`}>
            <h2 className="text-lg font-bold text-foreground">Gol çizgileri</h2>
            {!data && !error && <p className="text-sm text-muted-foreground">Yükleniyor…</p>}
            {data?.cizgiler.map((c) => (
              <BarRow key={c.ad} label={c.ad} pct={c.yuzde} value={formatShare(c.yuzde)} />
            ))}
          </div>
          <div className={`${card} space-y-3 p-5`}>
            <h2 className="text-lg font-bold text-foreground">Sonuç dağılımı</h2>
            <p className={caps}>Maç sonucu</p>
            <SplitBar s={league} />
            <div className="grid grid-cols-2 gap-2 pt-2">
              <Mini label="Ev sahibi gol ort." value={formatAvg(league.homeGoalsAvg)} />
              <Mini label="Deplasman gol ort." value={formatAvg(league.awayGoalsAvg)} />
            </div>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <div className={`${card} space-y-3 p-5`}>
            <h2 className="text-lg font-bold text-foreground">En sık skorlar</h2>
            {!data && !error && <p className="text-sm text-muted-foreground">Yükleniyor…</p>}
            {data?.skorlar.length === 0 && (
              <p className="text-sm text-muted-foreground">Bu ligde henüz biten maç yok.</p>
            )}
            {data?.skorlar.map((s, i) => (
              <BarRow
                key={s.skor}
                label={
                  <>
                    <span className="mr-2 text-muted-foreground">{i + 1}.</span>
                    <b className="font-mono">{s.skor}</b>
                  </>
                }
                pct={(s.yuzde / maxScore) * 100}
                value={`${formatShare(s.yuzde)} · ${num(s.adet)}`}
              />
            ))}
          </div>
          <div className={`${card} space-y-3 p-5 text-sm leading-relaxed text-muted-foreground`}>
            <h2 className="text-lg font-bold text-foreground">Özet</h2>
            <p>
              {name} için arşivimizde {num(league.matches)} sonuçlanmış maç var. Maç başına ortalama{" "}
              {formatAvg(league.goalsAvg)} gol atılıyor
              {overall && `; bütün liglerin ortalaması ${formatAvg(overall.goalsAvg)} gol`}.
            </p>
            <p>
              Maçların {formatShare(league.overPct)}'i 2,5 gol üstü, {formatShare(league.bttsPct)}'inde
              iki takım da gol attı. Ev sahibi maç başına {formatAvg(league.homeGoalsAvg)}, deplasman{" "}
              {formatAvg(league.awayGoalsAvg)} gol buluyor; maçların {formatShare(league.homePct)}'ini ev
              sahibi, {formatShare(league.awayPct)}'ini deplasman kazandı, {formatShare(league.drawPct)}'i
              berabere bitti.
            </p>
            {data && data.favori.mac > 0 && (
              <p>
                Açılış oranına göre favori olan taraf, açılış oranı bulunan {num(data.favori.mac)} maçın{" "}
                {formatShare(data.favori.yuzde)}'ini kazandı.
              </p>
            )}
            {top && (
              <p>
                En sık görülen skor {top.skor} ({formatShare(top.yuzde)}).
              </p>
            )}
            <p className="text-xs">
              Geçmiş dağılım bir sonraki maçın sonucunu belirlemez. Bu sayfa bilgi amaçlıdır.
            </p>
          </div>
        </div>

        <div className="grid gap-8 pt-6 lg:grid-cols-2">
          <div>
            <h2 className={h2}>Sık sorulan sorular</h2>
            <Accordion type="single" collapsible className={`${card} mt-4 px-4`}>
              {faq.map((f) => (
                <AccordionItem key={f.q} value={f.q} className="last:border-b-0">
                  <AccordionTrigger className="text-left font-semibold text-foreground">
                    {f.q}
                  </AccordionTrigger>
                  <AccordionContent className="text-muted-foreground">{f.a}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
          <div>
            <h2 className={h2}>{league.country ? `${league.country} diğer ligler` : "Diğer ligler"}</h2>
            {others.length === 0 && (
              <p className="mt-4 text-sm text-muted-foreground">Bu ülkeden başka lig yok.</p>
            )}
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {others.map((l) => (
                <Link
                  key={l.kod}
                  to="/araclar/lig-istatistikleri"
                  search={{ lig: l.kod }}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-3 py-2.5 hover:border-primary"
                >
                  <span className="min-w-0 truncate text-sm font-semibold text-foreground">{l.league}</span>
                  <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                    {formatAvg(l.goalsAvg)} gol
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

function Page() {
  const { lig } = Route.useSearch();
  const { data, error } = useLeagueStats();
  const [pick, setPick] = useState("");
  const [country, setCountry] = useState("");
  const [sort, setSort] = useState(0);
  const [shown, setShown] = useState(30);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [lig]);

  const leagues = data?.ligler ?? [];
  const g = data?.genel ?? null;
  const selected = leagues.find((l) => l.kod === lig);
  const countries = [...new Set(leagues.map((l) => l.country).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, "tr"),
  );
  const active = SORTS[sort] ?? SORTS[0]!;
  const list = leagues
    .filter((l) => !country || l.country === country)
    .sort((a, b) => active.value(b) - active.value(a));
  const top = leagues.filter((l) => l.matches >= MIN_TOP);

  if (selected) {
    return (
      <Detail
        league={selected}
        overall={g}
        others={leagues
          .filter((l) => l.country === selected.country && l.kod !== selected.kod)
          .sort((a, b) => b.matches - a.matches)
          .slice(0, 8)}
      />
    );
  }

  return (
    <>
      <section className="hero-backdrop border-b">
        <div className={`${wrap} py-8 md:py-10`}>
          <Crumbs current="Lig İstatistikleri" />
          <div className="mt-8 grid items-center gap-8 lg:grid-cols-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-brand">
                Arşiv
                {data && ` · ${num(leagues.length)} lig`}
                {g && ` · ${num(g.matches)} maç`}
              </p>
              <h1 className="mt-3 font-display text-4xl font-bold leading-[1.05] text-foreground sm:text-6xl">
                Lig İstatistikleri
              </h1>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-foreground sm:text-lg">
                Her lig için maç başına gol ortalaması, 2,5 üst ve karşılıklı gol oranı ile maç sonucu
                dağılımı.
              </p>
              <p className="mt-2 max-w-xl text-sm text-muted-foreground">
                Değerler arşivdeki sonuçlanmış maçlardan hesaplanır ve her satırda maç sayısı yazar.
              </p>
            </div>
            {g && (
              <div className={`${card} p-5 sm:p-6`}>
                <p className={caps}>Maç Başına Gol</p>
                <div className="flex items-end justify-between gap-4">
                  <p className="text-5xl font-bold tabular-nums text-primary sm:text-6xl">
                    {formatAvg(g.goalsAvg)}
                  </p>
                  <p className="pb-1 text-right text-xs text-muted-foreground">
                    {num(g.matches)} maç
                    <br />
                    {num(leagues.length)} lig ortalaması
                  </p>
                </div>
                <p className={`${caps} mt-4 mb-2`}>Maç Sonucu Dağılımı</p>
                <SplitBar s={g} />
                <div className="mt-4 grid grid-cols-3 gap-2">
                  <Mini label="2,5 Üst" value={formatShare(g.overPct)} />
                  <Mini label="KG Var" value={formatShare(g.bttsPct)} />
                  <Mini label="Lig" value={num(leagues.length)} accent />
                </div>
              </div>
            )}
          </div>
          {error && <p className="mt-6 text-sm text-destructive">{error}</p>}
          {!data && !error && <p className="mt-6 text-sm text-muted-foreground">Yükleniyor…</p>}
        </div>
      </section>

      {data && (
        <>
          <section className={`${wrap} py-10`}>
            <div className="flex flex-wrap items-end justify-between gap-2">
              <h2 className={h2}>Öne çıkan ligler</h2>
              <p className="text-sm text-muted-foreground">
                En az {MIN_TOP} maçı olan ligler karşılaştırılır.
              </p>
            </div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {HIGHLIGHTS.map((h) => {
                const rows = [...top]
                  .sort((a, b) => (h.lowest ? h.value(a) - h.value(b) : h.value(b) - h.value(a)))
                  .slice(0, 5);
                const max = Math.max(1, ...rows.map(h.value));
                return (
                  <div key={h.title} className={`${card} p-5`}>
                    <h3 className="font-bold text-foreground">{h.title}</h3>
                    <p className="text-xs text-muted-foreground">{h.note}</p>
                    {rows.length === 0 && (
                      <p className="mt-4 text-sm text-muted-foreground">Yeterli maçı olan lig yok.</p>
                    )}
                    <ol className="mt-3 space-y-3">
                      {rows.map((l, i) => (
                        <li key={l.kod}>
                          <Link
                            to="/araclar/lig-istatistikleri"
                            search={{ lig: l.kod }}
                            className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2.5 gap-y-1.5"
                          >
                            <span
                              className={cn(
                                "row-span-2 flex size-6 items-center justify-center self-start rounded-full text-xs font-bold",
                                i === 0 ? "bg-primary/20 text-primary" : "bg-muted text-muted-foreground",
                              )}
                            >
                              {i + 1}
                            </span>
                            <span className="truncate text-sm">
                              <b className="font-semibold text-foreground">{l.league}</b>
                              {l.country && <span className="text-muted-foreground"> · {l.country}</span>}
                            </span>
                            <span className="text-sm font-bold tabular-nums text-primary">
                              {h.format(h.value(l))}
                            </span>
                            <span className="col-span-2 h-0.5 overflow-hidden rounded-full bg-muted">
                              <span
                                className="block h-full bg-primary/80"
                                style={{ width: `${(h.value(l) / max) * 100}%` }}
                              />
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ol>
                  </div>
                );
              })}
            </div>
          </section>

          <section className={`${wrap} pb-12`}>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className={h2}>Bütün ligler</h2>
                <p className="text-sm text-muted-foreground">
                  {num(list.length)} lig · sıralama:{" "}
                  <b className="font-semibold text-foreground">{active.label}</b>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <label htmlFor="lig-ulke" className={caps}>
                  Ülke
                </label>
                <select
                  id="lig-ulke"
                  value={pick}
                  onChange={(e) => setPick(e.target.value)}
                  className="h-10 min-w-0 max-w-44 rounded-md border border-border bg-background px-3 text-sm text-foreground"
                >
                  <option value="">Tümü</option>
                  {countries.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
                <Button
                  onClick={() => {
                    setCountry(pick);
                    setShown(30);
                  }}
                >
                  Göster
                </Button>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {SORTS.map((s, i) => (
                <button
                  key={s.label}
                  type="button"
                  aria-pressed={sort === i}
                  onClick={() => setSort(i)}
                  className={cn(
                    "rounded-full border px-4 py-2 text-sm",
                    sort === i
                      ? "border-primary bg-primary/15 font-semibold text-primary"
                      : "border-border text-muted-foreground hover:text-foreground",
                  )}
                >
                  {s.label}
                </button>
              ))}
            </div>
            <div className={`${card} mt-4 overflow-x-auto`}>
              <table className="w-full min-w-[760px] text-sm">
                <thead>
                  <tr className={`${caps} border-b border-border`}>
                    <th className="px-4 py-3 text-left font-semibold">Lig</th>
                    <th className="px-3 py-3 text-right font-semibold">Maç</th>
                    <th className="px-3 py-3 text-right font-semibold">Gol ort.</th>
                    <th className="px-3 py-3 text-right font-semibold">2,5 Üst</th>
                    <th className="px-3 py-3 text-right font-semibold">KG Var</th>
                    <th className="px-3 py-3 text-left font-semibold">1 · X · 2</th>
                    <th className="px-4 py-3 text-right font-semibold">Favori</th>
                  </tr>
                </thead>
                <tbody>
                  {list.slice(0, shown).map((l) => (
                    <tr key={l.kod} className="border-b border-border last:border-b-0 hover:bg-muted/40">
                      <td className="px-4 py-3">
                        <Link
                          to="/araclar/lig-istatistikleri"
                          search={{ lig: l.kod }}
                          className="font-bold text-foreground hover:text-primary"
                        >
                          {l.league}
                        </Link>
                        <p className="text-xs text-muted-foreground">{l.country || "–"}</p>
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums text-muted-foreground">
                        {num(l.matches)} maç
                      </td>
                      <td className="px-3 py-3 text-right font-bold tabular-nums text-foreground">
                        {formatAvg(l.goalsAvg)}
                      </td>
                      <td className="px-3 py-3 text-right font-bold tabular-nums text-foreground">
                        {formatShare(l.overPct)}
                      </td>
                      <td className="px-3 py-3 text-right font-bold tabular-nums text-foreground">
                        {formatShare(l.bttsPct)}
                      </td>
                      <td className="w-[30%] px-3 py-3">
                        <SplitBar s={l} />
                      </td>
                      <td className="px-4 py-3 text-right font-bold tabular-nums text-muted-foreground">
                        –
                      </td>
                    </tr>
                  ))}
                  {list.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-4 py-6 text-center text-muted-foreground">
                        Lig bulunamadı.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            {list.length > shown && (
              <Button variant="outline" className="mt-4" onClick={() => setShown(shown + 30)}>
                Daha fazla göster
              </Button>
            )}
          </section>
        </>
      )}
    </>
  );
}

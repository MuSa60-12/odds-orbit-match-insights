import { useEffect, useState, type ReactNode } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/data/site";
import { useApi, useLeagueStats, type TeamMatch } from "@/lib/real-data";
import { formatAvg, formatShare } from "@/lib/format";
import {
  summarizeTeam,
  teamGoals,
  teamResult,
  type Rate,
  type TeamResult,
  type TeamSummary,
} from "@/lib/team-detail";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/araclar/takim-istatistikleri")({
  validateSearch: (s: Record<string, unknown>): { takim?: string; ad?: string } => ({
    ...(s["takim"] ? { takim: String(s["takim"]) } : {}),
    ...(s["ad"] ? { ad: String(s["ad"]) } : {}),
  }),
  head: () => pageHead("Takım İstatistikleri", "Takımların galibiyet, gol ve form istatistikleri."),
  component: Page,
});

type Team = {
  id: number;
  name: string;
  count: number;
  kod: string;
  league: string;
  country: string;
};

const card = "rounded-2xl border border-border bg-card";
const caps = "text-xs font-semibold uppercase tracking-wider text-muted-foreground";
const wrap = "mx-auto w-full max-w-7xl px-4 sm:px-6";
const h2 = "font-display text-3xl font-bold text-foreground sm:text-4xl";

const num = (n: number) => n.toLocaleString("tr-TR");
/** 61 → "%61", 56.7 → "%56,7", değer yoksa "–" */
const share = (p: number | null) => (p === null ? "–" : formatShare(p).replace(/,0$/, ""));
const avg = (n: number | null) => (n === null ? "–" : formatAvg(n));

function Crumbs({ current }: { current?: string }) {
  return (
    <nav
      aria-label="Sayfa yolu"
      className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground"
    >
      <Link to="/" className="hover:text-foreground">
        Ana Sayfa
      </Link>
      <span aria-hidden>›</span>
      <Link to="/istatistik-maclar" className="hover:text-foreground">
        İstatistik & Maçlar
      </Link>
      <span aria-hidden>›</span>
      {current ? (
        <>
          <Link to="/araclar/takim-istatistikleri" search={{}} className="hover:text-foreground">
            Takımlar
          </Link>
          <span aria-hidden>›</span>
          <span className="text-foreground">{current}</span>
        </>
      ) : (
        <span className="text-foreground">Takımlar</span>
      )}
    </nav>
  );
}

/* ------------------------------ Takım detayı ------------------------------ */

const TONE: Record<TeamResult, string> = {
  G: "border-up/40 bg-up/15 text-up",
  B: "border-border bg-muted text-foreground",
  M: "border-down/40 bg-down/15 text-down",
};
const RESULT_NAME: Record<TeamResult, string> = {
  G: "Galibiyet",
  B: "Beraberlik",
  M: "Mağlubiyet",
};

function ResultBadge({ result }: { result: TeamResult }) {
  return (
    <span
      title={RESULT_NAME[result]}
      className={cn(
        "inline-flex size-7 shrink-0 items-center justify-center rounded-md border text-xs font-bold",
        TONE[result],
      )}
    >
      {result}
      <span className="sr-only"> ({RESULT_NAME[result]})</span>
    </span>
  );
}

/** Yeşil galibiyet, gri beraberlik, kırmızı mağlubiyet. */
function WdlBar({ s }: { s: TeamSummary }) {
  const part = (n: number) => `${s.matches ? (100 * n) / s.matches : 0}%`;
  return (
    <div
      role="img"
      aria-label={`${s.won} galibiyet, ${s.drawn} beraberlik, ${s.lost} mağlubiyet`}
      className="flex h-2.5 overflow-hidden rounded-full bg-muted"
    >
      <span className="bg-up" style={{ width: part(s.won) }} />
      <span className="bg-muted-foreground/50" style={{ width: part(s.drawn) }} />
      <span className="bg-down" style={{ width: part(s.lost) }} />
    </div>
  );
}

function RateCard({ label, rate, unit = "maç" }: { label: string; rate: Rate; unit?: string }) {
  return (
    <div className={`${card} p-5`}>
      <p className={caps}>{label}</p>
      <p className="mt-2 text-3xl font-bold tabular-nums text-foreground">{share(rate.pct)}</p>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-primary" style={{ width: `${rate.pct ?? 0}%` }} />
      </div>
      <p className="mt-2 text-xs tabular-nums text-muted-foreground">
        {rate.count} / {rate.of} {unit}
      </p>
    </div>
  );
}

function SideCard({ title, s }: { title: string; s: TeamSummary }) {
  return (
    <div className={`${card} p-5`}>
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-display text-xl font-bold text-foreground">{title}</h3>
        <span className="text-xs tabular-nums text-muted-foreground">{s.matches} maç</span>
      </div>
      <div className="mt-3">
        <WdlBar s={s} />
      </div>
      <dl className="mt-4 grid grid-cols-3 gap-3">
        {(
          [
            ["Galibiyet", share(s.winPct)],
            ["Gol / maç", avg(s.goalsAvg)],
            ["2,5 üst", share(s.over25.pct)],
          ] as const
        ).map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="mt-1 text-xl font-bold tabular-nums text-foreground">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

const COMPARE: [string, (s: TeamSummary) => string][] = [
  ["Galibiyet / Beraberlik / Mağlubiyet", (s) => `${s.won} / ${s.drawn} / ${s.lost}`],
  ["Galibiyet oranı", (s) => share(s.winPct)],
  ["Attığı gol (maç başı)", (s) => avg(s.forAvg)],
  ["Yediği gol (maç başı)", (s) => avg(s.againstAvg)],
  ["1,5 üst", (s) => share(s.over15.pct)],
  ["2,5 üst", (s) => share(s.over25.pct)],
  ["Karşılıklı gol", (s) => share(s.btts.pct)],
  ["Gol yemediği maç", (s) => share(s.cleanSheet.pct)],
  ["Gol atamadığı maç", (s) => share(s.failedToScore.pct)],
  ["İlk yarıyı önde kapattı", (s) => share(s.htLead.pct)],
  ["İlk yarı 0,5 üst", (s) => share(s.htOver05.pct)],
];

const dayOf = (iso: string, options: Intl.DateTimeFormatOptions) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? "–"
    : d.toLocaleDateString("tr-TR", { timeZone: "Europe/Istanbul", ...options });
};

function MatchCard({ m }: { m: TeamMatch }) {
  const [gf, ga] = teamGoals(m);
  const hasHt = m.iy_ev !== null && m.iy_dep !== null;
  const ht = m.evde ? `${m.iy_ev}-${m.iy_dep}` : `${m.iy_dep}-${m.iy_ev}`;
  return (
    <li className={`${card} grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4 py-3`}>
      <div className="text-center">
        <p className="text-lg font-bold tabular-nums text-foreground">
          {dayOf(m.tarih, { day: "2-digit", month: "2-digit" })}
        </p>
        <p className="text-xs tabular-nums text-muted-foreground">
          {dayOf(m.tarih, { year: "numeric" })}
        </p>
      </div>
      <div className="min-w-0">
        <p className="flex min-w-0 items-center gap-2">
          <span
            className={cn(
              "shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold",
              m.evde ? "bg-primary/15 text-primary" : "bg-muted text-foreground",
            )}
          >
            {m.evde ? "İç" : "Dış"}
          </span>
          <span className="truncate font-bold text-foreground">
            {(m.evde ? m.dep_ad : m.ev_ad) || "–"}
          </span>
        </p>
        <p className="mt-1 truncate text-xs text-muted-foreground">
          {m.lig || "–"}
          {hasHt ? ` · İY ${ht}` : ""}
          {m.id ? (
            <Link
              to="/araclar/mac-analizleri"
              search={{ mac: m.id }}
              className="ml-2 font-bold text-primary"
            >
              Analiz
            </Link>
          ) : null}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <span className="text-xl font-bold tabular-nums text-foreground">
          {gf}-{ga}
        </span>
        <ResultBadge result={teamResult(m)} />
      </div>
    </li>
  );
}

function Detail({ id, name, team }: { id: string; name: string; team: Team | undefined }) {
  const { data, error } = useApi<TeamMatch[]>(`/takim?id=${encodeURIComponent(id)}`);
  const [shown, setShown] = useState(20);
  const list = data ?? [];
  const total = summarizeTeam(list);
  const home = summarizeTeam(list.filter((m) => m.evde));
  const away = summarizeTeam(list.filter((m) => !m.evde));
  const first = list[list.length - 1];
  const last = list[0];
  const full: Intl.DateTimeFormatOptions = { day: "2-digit", month: "2-digit", year: "numeric" };

  return (
    <>
      <section className={`${wrap} py-6`}>
        <Crumbs current={name} />
        <div className="mt-8 grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,34rem)]">
          <div className="min-w-0">
            {team && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-primary/50 bg-primary/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-primary">
                  {team.country}
                </span>
                <Link
                  to="/araclar/lig-istatistikleri"
                  search={{ lig: team.kod }}
                  className="rounded-full border border-border px-3 py-1 text-xs font-semibold text-foreground hover:border-primary"
                >
                  {team.league} istatistikleri →
                </Link>
              </div>
            )}
            <h1 className="mt-4 font-display text-4xl font-bold text-foreground sm:text-5xl">
              {name} İstatistikleri
            </h1>
            {error && <p className="mt-4 text-sm text-destructive">{error}</p>}
            {!data && !error && <p className="mt-4 text-sm text-muted-foreground">Yükleniyor…</p>}
            {data && (
              <>
                <p className="mt-4 max-w-2xl text-base leading-relaxed text-foreground/90">
                  Arşivimizdeki <b className="text-foreground">{num(total.matches)}</b> sonuçlanmış{" "}
                  {name} maçında {total.won} galibiyet, {total.drawn} beraberlik, {total.lost}{" "}
                  mağlubiyet var. Maç başına ortalama{" "}
                  <b className="text-primary">{avg(total.goalsAvg)}</b> gol atıldı; 2,5 üst oranı{" "}
                  <b className="text-foreground">{share(total.over25.pct)}</b>, karşılıklı gol oranı{" "}
                  <b className="text-foreground">{share(total.btts.pct)}</b>.
                </p>
                <p className="mt-3 text-xs text-muted-foreground">
                  Kapsam: {first ? dayOf(first.tarih, full) : "–"} –{" "}
                  {last ? dayOf(last.tarih, full) : "–"} · yalnız sonuçlanmış maçlar
                </p>
              </>
            )}
          </div>

          {data && (
            <div className={`${card} p-6`}>
              <p className={caps}>Galibiyet oranı</p>
              <div className="mt-1 flex items-end justify-between gap-4">
                <p className="font-display text-6xl font-bold tabular-nums text-primary">
                  {share(total.winPct)}
                </p>
                <p className="text-right text-xs leading-relaxed tabular-nums text-muted-foreground">
                  {num(total.matches)} maç
                  <br />
                  {home.matches} iç · {away.matches} dış
                </p>
              </div>
              <div className="mt-4">
                <WdlBar s={total} />
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                {(
                  [
                    ["Galibiyet", total.won, "text-up"],
                    ["Beraberlik", total.drawn, "text-foreground"],
                    ["Mağlubiyet", total.lost, "text-down"],
                  ] as const
                ).map(([label, value, color]) => (
                  <div key={label} className="rounded-xl bg-background/60 px-2 py-3">
                    <p className={cn("text-xl font-bold tabular-nums", color)}>{value}</p>
                    <p className="text-xs text-muted-foreground">{label}</p>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-4">
                <span className={caps}>Son 5 maç</span>
                {list.length === 0 && <span className="text-sm text-muted-foreground">–</span>}
                {list.slice(0, 5).map((m, i) => (
                  <ResultBadge key={i} result={teamResult(m)} />
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {data && (
        <>
          <section className={`${wrap} border-t border-border py-10`}>
            <h2 className={h2}>Gol ve skor istatistikleri</h2>
            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className={`${card} p-5`}>
                <p className={caps}>Maç başına gol</p>
                <p className="mt-2 text-3xl font-bold tabular-nums text-primary">
                  {avg(total.goalsAvg)}
                </p>
                <p className="mt-2 text-xs tabular-nums text-muted-foreground">
                  {avg(total.forAvg)} attı · {avg(total.againstAvg)} yedi
                </p>
              </div>
              <RateCard label="2,5 Üst" rate={total.over25} />
              <RateCard label="Karşılıklı gol" rate={total.btts} />
              <RateCard label="1,5 Üst" rate={total.over15} />
              <RateCard label="Gol yemediği maç" rate={total.cleanSheet} />
              <RateCard label="Gol atamadığı maç" rate={total.failedToScore} />
              <RateCard label="İlk yarıyı önde kapattı" rate={total.htLead} unit="İY skorlu maç" />
              <RateCard label="İlk yarı 0,5 Üst" rate={total.htOver05} unit="İY skorlu maç" />
            </div>
          </section>

          <section className={`${wrap} py-10`}>
            <h2 className={h2}>İç saha ve deplasman karşılaştırması</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Her yüzde, sütun başındaki maç sayısından hesaplanır. İlk yarı satırları yalnızca ilk
              yarı skoru kayıtlı maçları sayar.
            </p>
            <div className="mt-5 grid gap-3 md:grid-cols-2">
              <SideCard title="İç saha" s={home} />
              <SideCard title="Deplasman" s={away} />
            </div>
            <div className={`${card} mt-3 overflow-x-auto`}>
              <table className="w-full min-w-[34rem] text-sm">
                <thead>
                  <tr className="border-b border-border text-right">
                    <th className="px-5 py-3" />
                    {(
                      [
                        ["Genel", total],
                        ["İç saha", home],
                        ["Deplasman", away],
                      ] as const
                    ).map(([label, s]) => (
                      <th key={label} scope="col" className="px-5 py-3 font-normal">
                        <span className="block text-xs font-bold uppercase tracking-wider text-foreground">
                          {label}
                        </span>
                        <span className="text-xs tabular-nums text-muted-foreground">
                          {s.matches} maç
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {COMPARE.map(([label, value]) => (
                    <tr key={label} className="border-b border-border last:border-0">
                      <th
                        scope="row"
                        className="px-5 py-3.5 text-left font-semibold text-foreground"
                      >
                        {label}
                      </th>
                      <td className="px-5 py-3.5 text-right font-bold tabular-nums text-foreground">
                        {value(total)}
                      </td>
                      <td className="px-5 py-3.5 text-right tabular-nums text-foreground/80">
                        {value(home)}
                      </td>
                      <td className="px-5 py-3.5 text-right tabular-nums text-foreground/80">
                        {value(away)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className={`${wrap} pb-12 pt-4`}>
            <div className="flex flex-wrap items-end justify-between gap-2">
              <h2 className={h2}>Son maçlar</h2>
              <p className="text-xs text-muted-foreground">
                Son {Math.min(shown, list.length)} sonuçlanmış maç
              </p>
            </div>
            {list.length === 0 && (
              <p className="mt-4 text-sm text-muted-foreground">Sonuçlanmış maç yok.</p>
            )}
            <ul className="mt-5 grid gap-2 md:grid-cols-2">
              {list.slice(0, shown).map((m, i) => (
                <MatchCard key={i} m={m} />
              ))}
            </ul>
            {list.length > shown && (
              <Button variant="outline" className="mt-4" onClick={() => setShown(shown + 20)}>
                Daha fazla göster
              </Button>
            )}
          </section>
        </>
      )}
    </>
  );
}

/* ------------------------------ Takım listesi ----------------------------- */

const LETTERS = "ABCÇDEFGHIİJKLMNOÖPQRSŞTUÜVWXYZ#".split("");
const FIRST = [
  "Türkiye",
  "Almanya",
  "Fransa",
  "Hollanda",
  "İngiltere",
  "İspanya",
  "İtalya",
  "Portekiz",
];
const rank = (c: string) => (FIRST.includes(c) ? FIRST.indexOf(c) : FIRST.length);
const lower = (t: string) => t.toLocaleLowerCase("tr-TR");
const letterOf = (name: string) => {
  const first = name.charAt(0).toLocaleUpperCase("tr-TR");
  return LETTERS.includes(first) ? first : "#";
};

function Chevron({ open }: { open: boolean }) {
  return (
    <span
      aria-hidden
      className={cn("text-muted-foreground transition-transform", open && "rotate-90")}
    >
      ›
    </span>
  );
}

/** Açılır kapanır başlık; içerik yalnız açıkken çizilir. */
function Fold({
  defaultOpen,
  header,
  className,
  children,
}: {
  defaultOpen: boolean;
  header: (open: boolean) => ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className={className}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between gap-3 text-left"
      >
        {header(open)}
      </button>
      {open && children}
    </div>
  );
}

/** Favori takımlar; "|" ile ayrılanlar aynı takımın olası yazılışlarıdır. */
const FAVORITES: Record<string, string[]> = {
  Türkiye: ["Başakşehir", "Fenerbahçe", "Galatasaray", "Samsunspor", "Trabzonspor"],
  Almanya: [
    "Bayern Münih|B. Münih",
    "B. Dortmund|Dortmund|Borussia Dortmund",
    "Freiburg",
    "Mainz|Mainz 05",
    "Stuttgart",
  ],
  Fransa: ["PSG|Paris SG|Paris St Germain", "Marseille|Marsilya", "Lyon", "Monaco", "Lille"],
  Hollanda: ["Ajax", "PSV|PSV Eindhoven", "Feyenoord", "AZ|AZ Alkmaar", "Twente"],
  İngiltere: [
    "Arsenal",
    "Liverpool",
    "Manchester City|M. City|Man City",
    "Chelsea",
    "Manchester United|M. United|Man United",
  ],
  İspanya: [
    "Barcelona",
    "Real Madrid",
    "Atletico Madrid|A. Madrid|Atl. Madrid",
    "Villarreal",
    "Real Betis|Betis",
  ],
  İtalya: ["Inter", "Milan|AC Milan", "Juventus", "Napoli", "Roma|AS Roma"],
  Portekiz: [
    "Benfica",
    "Porto|FC Porto",
    "Sporting|Sporting Lizbon|Sporting CP",
    "Braga|Sporting Braga",
    "Guimaraes|Vitoria Guimaraes",
  ],
};
const plain = (t: string) =>
  lower(t)
    .replace(/ı/g, "i")
    .normalize("NFD")
    .replace(/[^a-z0-9]/g, "");

function TeamLink({ t }: { t: Team }) {
  return (
    <Link
      to="/araclar/takim-istatistikleri"
      search={{ takim: String(t.id), ad: t.name }}
      className="flex items-center justify-between gap-2 rounded-xl border border-border bg-background/60 px-4 py-3 text-sm text-foreground transition-colors hover:border-primary"
    >
      <span className="truncate font-bold">{t.name}</span>
      <span className="shrink-0 font-mono text-xs tabular-nums text-muted-foreground">
        {num(t.count)} maç
      </span>
    </Link>
  );
}

function Favorites({ all }: { all: Team[] }) {
  const groups = Object.entries(FAVORITES)
    .map(([country, names]) => {
      const pool = all.filter((t) => t.country === country);
      const teams = names.flatMap((alias) => {
        const keys = alias.split("|").map(plain);
        const hit = pool
          .filter((t) => keys.includes(plain(t.name)))
          .sort((a, b) => b.count - a.count)[0];
        return hit ? [hit] : [];
      });
      return { country, teams };
    })
    .filter((g) => g.teams.length > 0);
  if (!groups.length) return null;

  return (
    <section className={`${wrap} space-y-5 border-t border-border py-8`}>
      <h2 className={h2}>Favori takımlar</h2>
      <div className="flex flex-wrap gap-1.5">
        {groups.map((g) => (
          <button
            key={g.country}
            type="button"
            onClick={() =>
              document.getElementById(`favori-${g.country}`)?.scrollIntoView({ behavior: "smooth" })
            }
            className="rounded-full border border-border bg-card px-3 py-1.5 text-sm font-semibold text-foreground hover:border-primary"
          >
            {g.country}{" "}
            <span className="ml-1 font-normal text-muted-foreground">{g.teams.length}</span>
          </button>
        ))}
      </div>
      {groups.map((g) => (
        <div
          key={g.country}
          id={`favori-${g.country}`}
          className={`${card} scroll-mt-20 p-5 sm:p-6`}
        >
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-display text-3xl font-bold text-foreground">{g.country}</h3>
            <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              {g.teams.length} takım
            </span>
          </div>
          <p className={`${caps} mt-3`}>{g.teams[0]?.league}</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {g.teams.map((t) => (
              <TeamLink key={t.id} t={t} />
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}

function Picker({
  all,
  loading,
  error,
}: {
  all: Team[];
  loading: boolean;
  error: string | undefined;
}) {
  const [query, setQuery] = useState("");
  const [letter, setLetter] = useState("");
  const [country, setCountry] = useState("");
  const [shown, setShown] = useState(FIRST.length);

  const countries = new Map<string, number>();
  const letters = new Set<string>();
  for (const t of all) {
    countries.set(t.country, (countries.get(t.country) ?? 0) + 1);
    letters.add(letterOf(t.name));
  }
  const names = [...countries.keys()].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b, "tr"));

  const q = lower(query.trim());
  const groups = new Map<string, Map<string, Team[]>>();
  for (const t of all) {
    if (country && t.country !== country) continue;
    if (letter && letterOf(t.name) !== letter) continue;
    if (q && !lower(t.name).includes(q)) continue;
    const inCountry = groups.get(t.country) ?? new Map<string, Team[]>();
    groups.set(t.country, inCountry);
    inCountry.set(t.league, [...(inCountry.get(t.league) ?? []), t]);
  }
  const visible = names.filter((n) => groups.has(n));
  const filtered = !!q || !!letter || !!country;
  const reset = () => setShown(FIRST.length);
  const pill = (on: boolean) =>
    cn(
      "rounded-full border px-3 py-1.5 text-sm font-semibold transition-colors",
      on
        ? "border-primary bg-primary/10 text-primary"
        : "border-border bg-card text-foreground hover:border-primary",
    );

  return (
    <>
      <section className={`${wrap} py-6`}>
        <Crumbs />
        <div className="mt-8 grid items-end gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,33rem)]">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wider text-primary">
              Takım İstatistikleri
            </p>
            <h1 className="mt-3 font-display text-4xl font-bold text-foreground sm:text-5xl">
              Futbol Takımları
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-foreground/90">
              {all.length ? `${num(all.length)} takımın` : "Takımların"} arşivdeki maçlarından
              çıkarılmış istatistikleri: galibiyet oranı, maç başına gol, 2,5 üst ve karşılıklı gol
              yüzdeleri, iç saha / deplasman farkı ve son maçlar.
            </p>
            <p className="mt-2 max-w-xl text-sm text-muted-foreground">
              Her yüzde kaç maçtan hesaplandığıyla birlikte gösterilir. Bu bir geçmiş sayımıdır,
              tahmin değildir.
            </p>
            <form
              role="search"
              className="mt-5 flex max-w-xl gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                document.getElementById("takim-listesi")?.scrollIntoView({ block: "start" });
              }}
            >
              <input
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  reset();
                }}
                placeholder="Takım ara (ör. Galatasaray)"
                aria-label="Takım ara"
                className="min-w-0 flex-1 rounded-xl border border-border bg-card px-4 py-3 text-foreground placeholder:text-muted-foreground focus-visible:border-primary focus-visible:outline-hidden"
              />
              <Button type="submit" className="h-auto rounded-xl px-5 font-bold">
                Ara
              </Button>
            </form>
          </div>
          <dl className="grid grid-cols-3 gap-3 text-center">
            {(
              [
                ["Takım", all.length],
                ["Ülke", countries.size],
                ["Lig", new Set(all.map((t) => `${t.country}/${t.league}`)).size],
              ] as const
            ).map(([label, value]) => (
              <div key={label} className={`${card} px-2 py-5`}>
                <dd className="text-3xl font-bold tabular-nums text-primary sm:text-4xl">
                  {loading ? "–" : num(value)}
                </dd>
                <dt className="mt-1 text-xs font-bold uppercase tracking-wider text-foreground">
                  {label}
                </dt>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {!filtered && <Favorites all={all} />}

      <section
        id="takim-listesi"
        className={`${wrap} scroll-mt-20 space-y-5 border-t border-border py-8`}
      >
        <h2 className={h2}>Tüm ligler</h2>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Baş harfe göre süz">
          {["", ...LETTERS].map((l) => {
            const on = letter === l;
            const empty = l !== "" && !letters.has(l);
            return (
              <button
                key={l}
                type="button"
                disabled={empty}
                aria-pressed={on}
                onClick={() => {
                  setLetter(l);
                  reset();
                }}
                className={cn(
                  "h-9 min-w-9 rounded-xl border px-2 text-sm font-bold transition-colors",
                  on
                    ? "border-primary bg-primary/10 text-primary"
                    : empty
                      ? "border-transparent text-muted-foreground/60"
                      : "border-border bg-card text-foreground hover:border-primary",
                )}
              >
                {l || "TÜMÜ"}
              </button>
            );
          })}
        </div>
        <div
          className="flex max-h-32 flex-wrap gap-1.5 overflow-y-auto"
          role="group"
          aria-label="Ülkeye göre süz"
        >
          {names.map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={country === n}
              onClick={() => {
                setCountry(country === n ? "" : n);
                reset();
              }}
              className={pill(country === n)}
            >
              {n}{" "}
              <span className="ml-1 font-normal tabular-nums text-muted-foreground">
                {countries.get(n)}
              </span>
            </button>
          ))}
        </div>

        {error && <p className="text-sm text-destructive">{error}</p>}
        {loading && <p className="text-sm text-muted-foreground">Yükleniyor…</p>}
        {!loading && !error && visible.length === 0 && (
          <p className="text-sm text-muted-foreground">Takım bulunamadı.</p>
        )}

        {visible.slice(0, shown).map((n) => {
          const inCountry = [...(groups.get(n) ?? [])].sort((a, b) => b[1].length - a[1].length);
          const count = inCountry.reduce((sum, [, list]) => sum + list.length, 0);
          return (
            <Fold
              key={`${n}|${filtered}`}
              defaultOpen={filtered || FIRST.includes(n)}
              className={`${card} p-5 sm:p-6`}
              header={(open) => (
                <>
                  <span className="flex min-w-0 items-center gap-3">
                    <Chevron open={open} />
                    <span className="truncate font-display text-2xl font-bold text-foreground sm:text-3xl">
                      {n}
                    </span>
                  </span>
                  <span className="shrink-0 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                    {num(count)} takım
                  </span>
                </>
              )}
            >
              <div className="mt-4 space-y-4">
                {inCountry.map(([league, list]) => (
                  <Fold
                    key={league}
                    defaultOpen={filtered}
                    header={(open) => (
                      <span className={`${caps} flex min-w-0 items-center gap-2`}>
                        <Chevron open={open} />
                        <span className="truncate">{league}</span>
                        <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 tabular-nums text-foreground">
                          {list.length}
                        </span>
                      </span>
                    )}
                  >
                    <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                      {[...list]
                        .sort((a, b) => a.name.localeCompare(b.name, "tr"))
                        .map((t) => (
                          <TeamLink key={t.id} t={t} />
                        ))}
                    </div>
                  </Fold>
                ))}
              </div>
            </Fold>
          );
        })}
        {visible.length > shown && (
          <Button variant="outline" onClick={() => setShown(shown + 8)}>
            Daha fazla ülke göster
          </Button>
        )}
      </section>
    </>
  );
}

function Page() {
  const { takim, ad } = Route.useSearch();
  const leagues = useLeagueStats();
  const teams = useApi<[number, string, number, string][]>("/takim-dizini");
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [takim]);

  const byCode = new Map((leagues.data?.ligler ?? []).map((l) => [l.kod, l]));
  const all: Team[] = (teams.data ?? []).map(([id, name, count, kod]) => ({
    id,
    name,
    count: count ?? 0,
    kod,
    league: byCode.get(kod)?.league ?? `Lig ${kod}`,
    country: byCode.get(kod)?.country || "Diğer",
  }));
  const error = leagues.error ?? teams.error;
  const team = takim ? all.find((t) => String(t.id) === takim) : undefined;

  return (
    <>
      {/* Seçici gizli tutulur; geri dönünce süzgeçler korunur */}
      <div hidden={!!takim}>
        <Picker all={all} loading={!error && (!teams.data || !leagues.data)} error={error} />
      </div>
      {takim && <Detail key={takim} id={takim} name={ad ?? team?.name ?? "Takım"} team={team} />}
    </>
  );
}

import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PageHeader } from "@/components/site/PageHeader";
import { ResultBar } from "@/components/site/ResultBar";
import { useLeagueStats } from "@/lib/real-data";
import { pageHead } from "@/data/site";
import {
  LEAGUE_SORT_KEYS,
  sortLeagues,
  statsOf,
  type LeagueSortKey,
  type LeagueStats,
} from "@/lib/football-stats";
import { formatAvg, formatShare } from "@/lib/format";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/araclar/lig-istatistikleri")({
  validateSearch: (s: Record<string, unknown>): { sirala?: string; yon?: string } => {
    const sirala = s["sirala"];
    const yon = s["yon"];
    return {
      ...(typeof sirala === "string" ? { sirala } : {}),
      ...(typeof yon === "string" ? { yon } : {}),
    };
  },
  head: () =>
    pageHead(
      "Lig İstatistikleri",
      "Liglerin maç başına gol ortalaması, 2.5 üst ve KG var yüzdeleri ile 1-X-2 sonuç dağılımını karşılaştırın.",
    ),
  component: Page,
});

const COLUMNS: { key: LeagueSortKey; label: string; right?: boolean }[] = [
  { key: "lig", label: "Lig" },
  { key: "mac", label: "Maç", right: true },
  { key: "gol", label: "Gol Ort.", right: true },
  { key: "ust", label: "2.5 Üst %", right: true },
  { key: "kg", label: "KG Var %", right: true },
  { key: "ev", label: "1-X-2 Dağılımı" },
];

const HIGHLIGHTS: { title: string; value: (l: LeagueStats) => number; show: (l: LeagueStats) => string }[] = [
  { title: "En gollü ligler", value: (l) => l.goalsAvg, show: (l) => formatAvg(l.goalsAvg) },
  { title: "2.5 üst en sık olduğu ligler", value: (l) => l.overPct, show: (l) => formatShare(l.overPct) },
  { title: "KG var en sık olduğu ligler", value: (l) => l.bttsPct, show: (l) => formatShare(l.bttsPct) },
  { title: "Ev sahibinin en çok kazandığı ligler", value: (l) => l.homePct, show: (l) => formatShare(l.homePct) },
];

function Page() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const sortKey = LEAGUE_SORT_KEYS.find((k) => k === search.sirala) ?? "mac";
  const dir: "asc" | "desc" =
    search.yon === "asc" || search.yon === "desc" ? search.yon : sortKey === "lig" ? "asc" : "desc";

  const { data, error } = useLeagueStats();
  const overall = data?.genel ?? statsOf([]);
  const leagues = data?.ligler ?? [];
  const countryOf = (league: string) => leagues.find((l) => l.league === league)?.country ?? "";
  const [query, setQuery] = useState("");
  const q = query.trim().toLocaleLowerCase("tr-TR");
  const rows = (sortLeagues(leagues, sortKey, dir) as typeof leagues).filter(
    (l) => !q || `${countryOf(l.league)} ${l.league}`.toLocaleLowerCase("tr-TR").includes(q),
  );
  const note = error ?? (data ? "Arşiv ve bültendeki tüm ligler · öne çıkanlarda en az 20 maç" : "Yükleniyor…");

  const sortBy = (key: LeagueSortKey) => {
    const next = key === sortKey ? (dir === "asc" ? "desc" : "asc") : key === "lig" ? "asc" : "desc";
    void navigate({ to: ".", replace: true, resetScroll: false, search: { sirala: key, yon: next } });
  };

  return (
    <>
      <PageHeader
        eyebrow="İstatistik & Maçlar"
        title="Lig İstatistikleri"
        description="Liglerin gol eğilimini ve maç sonucu dağılımını yan yana görün, istediğiniz sütuna göre sıralayın."
      />
      <p className="px-4 pt-4 text-center text-sm text-muted-foreground">{note}</p>
      <div className="mx-auto w-full max-w-4xl px-4 pt-3">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Tabloda ülke veya lig ara"
          aria-label="Tabloda ülke veya lig ara"
          className="w-full rounded-md border border-border bg-background px-3 py-2 text-foreground"
        />
      </div>

      <section className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border bg-card p-5 sm:p-6">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Maç Başına Gol
            </h2>
            <p className="mt-2 font-display text-6xl font-bold text-brand">{formatAvg(overall.goalsAvg)}</p>
            <p className="text-xs text-muted-foreground">
              {leagues.length} lig · {overall.matches.toLocaleString("tr-TR")} maç
            </p>
            <dl className="mt-5 grid grid-cols-2 gap-3 border-t pt-4 text-sm">
              <div>
                <dt className="text-xs text-muted-foreground">Ev sahibi gol ort.</dt>
                <dd className="font-mono text-lg font-bold tabular-nums text-card-foreground">
                  {formatAvg(overall.homeGoalsAvg)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Deplasman gol ort.</dt>
                <dd className="font-mono text-lg font-bold tabular-nums text-card-foreground">
                  {formatAvg(overall.awayGoalsAvg)}
                </dd>
              </div>
            </dl>
          </div>
          <div className="rounded-2xl border bg-card p-5 sm:p-6">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Maç Sonucu Dağılımı
            </h2>
            <div className="mt-4 grid grid-cols-3 gap-3 text-center">
              {[
                { label: "Ev sahibi (1)", value: overall.homePct, tone: "text-brand" },
                { label: "Beraberlik (X)", value: overall.drawPct, tone: "text-muted-foreground" },
                { label: "Deplasman (2)", value: overall.awayPct, tone: "text-down" },
              ].map((x) => (
                <div key={x.label} className="min-w-0">
                  <p className={cn("font-display text-2xl font-bold sm:text-4xl", x.tone)}>{formatShare(x.value)}</p>
                  <p className="truncate text-xs text-muted-foreground">{x.label}</p>
                </div>
              ))}
            </div>
            <ResultBar home={overall.homePct} draw={overall.drawPct} away={overall.awayPct} className="mt-6" />
          </div>
        </div>

        <h2 className="mt-12 font-display text-3xl font-bold text-foreground">Öne çıkan ligler</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {HIGHLIGHTS.map((h) => (
            <div key={h.title} className="rounded-xl border bg-card p-5">
              <h3 className="text-sm font-bold text-card-foreground">{h.title}</h3>
              <ol className="mt-3 grid gap-2.5">
                {leagues
                  .filter((l) => l.matches >= 20)
                  .sort((a, b) => h.value(b) - h.value(a))
                  .slice(0, 3)
                  .map((l, i) => (
                    <li key={l.league} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2.5 text-sm">
                      <span className="flex size-6 items-center justify-center rounded-full bg-primary/15 font-mono text-xs font-bold text-brand">
                        {i + 1}
                      </span>
                      <span className="truncate text-card-foreground">{l.league}</span>
                      <span className="font-mono font-bold tabular-nums text-card-foreground">{h.show(l)}</span>
                    </li>
                  ))}
              </ol>
            </div>
          ))}
        </div>

        <h2 className="mt-12 font-display text-3xl font-bold text-foreground">Tüm ligler</h2>
        <div className="mt-5 overflow-x-auto rounded-2xl border bg-card">
          <Table className="min-w-[860px]">
            <TableHeader>
              <TableRow>
                {COLUMNS.map((c) => {
                  const active = c.key === sortKey;
                  const Icon = !active ? ArrowUpDown : dir === "asc" ? ArrowUp : ArrowDown;
                  return (
                    <TableHead
                      key={c.key}
                      aria-sort={active ? (dir === "asc" ? "ascending" : "descending") : "none"}
                      className={cn("first:pl-5 last:pr-5", c.right && "text-right")}
                    >
                      <button
                        type="button"
                        onClick={() => sortBy(c.key)}
                        className={cn(
                          "inline-flex items-center gap-1 font-semibold hover:text-foreground",
                          active && "text-brand",
                        )}
                      >
                        {c.label}
                        <Icon className="size-3.5" />
                      </button>
                    </TableHead>
                  );
                })}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((l) => (
                <TableRow key={l.league}>
                  <TableCell className="pl-5">
                    <span className="font-semibold text-card-foreground">{l.league}</span>
                    <span className="block text-xs text-muted-foreground">{countryOf(l.league)}</span>
                  </TableCell>
                  <TableCell className="text-right font-mono tabular-nums">{l.matches}</TableCell>
                  <TableCell className="text-right font-mono font-bold tabular-nums text-card-foreground">
                    {formatAvg(l.goalsAvg)}
                  </TableCell>
                  <TableCell className="text-right font-mono tabular-nums">{formatShare(l.overPct)}</TableCell>
                  <TableCell className="text-right font-mono tabular-nums">{formatShare(l.bttsPct)}</TableCell>
                  <TableCell className="w-[300px] pr-5">
                    <ResultBar home={l.homePct} draw={l.drawPct} away={l.awayPct} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <p className="mt-4 text-xs text-muted-foreground">
          1-X-2 sütunu ev sahibi galibiyet yüzdesine göre sıralanır. Ligler ve sonuçlar örnek veridir.
        </p>
      </section>
    </>
  );
}

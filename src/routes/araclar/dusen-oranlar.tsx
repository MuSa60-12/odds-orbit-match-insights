import { createFileRoute } from "@tanstack/react-router";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MasaButton } from "@/components/site/MasaButton";
import { PageHeader } from "@/components/site/PageHeader";
import { Sparkline } from "@/components/site/Sparkline";
import { useMoves } from "@/lib/real-data";
import { formatOdd, formatPct, pageHead } from "@/data/site";
import { useAnalysisTable } from "@/hooks/use-analysis-table";
import {
  DROP_THRESHOLDS,
  dropPct,
  filterDrops,
  summarizeDrops,
  type DropDay,
  type DropDirection,
} from "@/lib/dropping";
import { formatShare } from "@/lib/format";
import { isMarketKey, marketOf, type MarketKey } from "@/lib/odds-analysis";
import { cn } from "@/lib/utils";

interface DropSearch {
  gun?: string;
  yon?: string;
  esik?: number;
  market?: string;
}

export const Route = createFileRoute("/araclar/dusen-oranlar")({
  validateSearch: (s: Record<string, unknown>): DropSearch => {
    const out: DropSearch = {};
    const gun = s["gun"];
    const yon = s["yon"];
    const market = s["market"];
    const esik = Number(s["esik"]);
    if (typeof gun === "string") out.gun = gun;
    if (typeof yon === "string") out.yon = yon;
    if (typeof market === "string") out.market = market;
    if (Number.isFinite(esik) && esik > 0) out.esik = esik;
    return out;
  },
  head: () =>
    pageHead(
      "Düşen Oranlar",
      "Açılıştan bu yana oranı en çok düşen ve yükselen marketleri güne, değişim büyüklüğüne ve markete göre süzün.",
    ),
  component: Page,
});

const DAYS: { key: DropDay; label: string }[] = [
  { key: "bugun", label: "Bugün" },
  { key: "dun", label: "Dün" },
];
const DIRECTIONS: { key: DropDirection; label: string }[] = [
  { key: "dusen", label: "Düşenler" },
  { key: "yukselen", label: "Yükselenler" },
];
const ALL = "tum";
const MARKET_TABS: { key: MarketKey; label: string }[] = [
  { key: "ms1", label: "MS 1" },
  { key: "msx", label: "MS X" },
  { key: "ms2", label: "MS 2" },
  { key: "au25", label: "2.5 ÜST" },
  { key: "kg", label: "KG VAR" },
];

const pill = (active: boolean) =>
  cn(
    "rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors",
    active
      ? "border-primary bg-primary text-primary-foreground"
      : "text-muted-foreground hover:bg-accent hover:text-foreground",
  );

interface Filters {
  gun: DropDay;
  yon: DropDirection | "tum";
  esik: number;
  market: string;
}

function Page() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const table = useAnalysisTable().items;

  const current: Filters = {
    gun: search.gun === "dun" ? "dun" : "bugun",
    yon: search.yon === "yukselen" ? "yukselen" : search.yon === ALL ? ALL : "dusen",
    esik: DROP_THRESHOLDS.find((t) => t === search.esik) ?? 0,
    market: isMarketKey(search.market) ? search.market : ALL,
  };

  const update = (patch: Partial<Filters>) => {
    const n = { ...current, ...patch };
    void navigate({
      to: ".",
      replace: true,
      resetScroll: false,
      search: {
        ...(n.gun !== "bugun" ? { gun: n.gun } : {}),
        ...(n.yon !== "dusen" ? { yon: n.yon } : {}),
        ...(n.esik ? { esik: n.esik } : {}),
        ...(n.market !== ALL ? { market: n.market } : {}),
      },
    });
  };

  const { rows: moves, note } = useMoves();
  const all = moves.flatMap((m) =>
    m.day === "yarin" ? [] : [{ ...m, day: m.day, series: [m.open, m.current] }],
  );
  const dayRows = all.filter((r) => r.day === current.gun);
  const summary = summarizeDrops(dayRows);
  const dayFixtures = new Set(dayRows.map((r) => r.id.split("-")[0])).size;
  const rows = filterDrops(all, {
    day: current.gun,
    ...(current.yon !== ALL ? { direction: current.yon } : {}),
    ...(current.esik ? { threshold: current.esik } : {}),
    ...(current.market !== ALL ? { market: current.market } : {}),
  });

  const cards = [
    {
      label: "İki Oranı Da Bulunan Maç",
      value: String(summary.matches),
      note: `${dayFixtures} maç içinden`,
    },
    {
      label: "% Düşen Market",
      value: formatShare(summary.droppedPct),
      note: `${dayRows.length} market içinden`,
    },
    {
      label: "% Yükselen Market",
      value: formatShare(summary.risingPct),
      note: `${dayRows.length} market içinden`,
    },
    {
      label: "En Sert Düşüş",
      value: summary.hardest ? formatPct(dropPct(summary.hardest)) : "–",
      note: summary.hardest
        ? `${summary.hardest.home} – ${summary.hardest.away} · ${marketOf(summary.hardest.market).short}`
        : "Düşüş yok",
    },
  ];

  return (
    <>
      <PageHeader
        eyebrow="Oran Analizi"
        title="Düşen Oranlar"
        description="Açılış oranı ile güncel oranı karşılaştırın; en sert düşen ve yükselen marketleri tek listede görün."
      />
      {note && <p className="px-4 pt-4 text-center text-sm text-muted-foreground">{note}</p>}

      <section className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {cards.map((c) => (
            <div key={c.label} className="min-w-0 rounded-xl border bg-card p-4 sm:p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {c.label}
              </p>
              <p className="mt-2 font-display text-4xl font-bold text-card-foreground">{c.value}</p>
              <p className="truncate text-xs text-muted-foreground">{c.note}</p>
            </div>
          ))}
        </div>

        <div className="mt-8 rounded-2xl border bg-card">
          <div className="grid gap-4 border-b p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
              <Tabs
                value={current.gun}
                onValueChange={(v) => update({ gun: v === "dun" ? "dun" : "bugun" })}
              >
                <TabsList className="h-10">
                  {DAYS.map((d) => (
                    <TabsTrigger
                      key={d.key}
                      value={d.key}
                      className="px-4 font-semibold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
                    >
                      {d.label}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
              <div role="group" aria-label="Hızlı filtreler" className="flex flex-wrap gap-2">
                {DIRECTIONS.map((d) => (
                  <button
                    key={d.key}
                    type="button"
                    aria-pressed={current.yon === d.key}
                    onClick={() => update({ yon: current.yon === d.key ? ALL : d.key })}
                    className={pill(current.yon === d.key)}
                  >
                    {d.label}
                  </button>
                ))}
                {DROP_THRESHOLDS.map((t) => (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={current.esik === t}
                    onClick={() => update({ esik: current.esik === t ? 0 : t })}
                    className={pill(current.esik === t)}
                  >
                    &gt;%{t}
                  </button>
                ))}
              </div>
            </div>
            <div className="overflow-x-auto">
              <Tabs value={current.market} onValueChange={(v) => update({ market: v })}>
                <TabsList aria-label="Market" className="h-10 w-max">
                  <TabsTrigger value={ALL} className="px-3.5 font-semibold">
                    Tüm marketler
                  </TabsTrigger>
                  {MARKET_TABS.map((m) => (
                    <TabsTrigger key={m.key} value={m.key} className="px-3.5 font-semibold">
                      {m.label}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 px-4 py-3 text-xs text-muted-foreground sm:px-5">
            <p aria-live="polite">
              <span className="font-bold text-card-foreground">{rows.length}</span> market
              listeleniyor
            </p>
            <p>
              Analiz Masam: <span className="font-bold text-brand">{table.length}</span> seçim
            </p>
          </div>

          <div className="overflow-x-auto border-t">
            <Table className="min-w-[920px]">
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-5">Saat</TableHead>
                  <TableHead>Maç</TableHead>
                  <TableHead>Market</TableHead>
                  <TableHead className="text-right">Açılış → Güncel</TableHead>
                  <TableHead className="text-center">Seyir</TableHead>
                  <TableHead className="text-center">Değişim</TableHead>
                  <TableHead className="pr-5 text-right">
                    <span className="sr-only">Masa</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.length === 0 && (
                  <TableRow>
                    <TableCell
                      colSpan={7}
                      className="py-12 text-center text-sm text-muted-foreground"
                    >
                      Bu filtrelere uyan market yok.
                    </TableCell>
                  </TableRow>
                )}
                {rows.map((r) => {
                  const p = dropPct(r);
                  const up = p > 0;
                  return (
                    <TableRow key={r.id}>
                      <TableCell className="pl-5 font-mono tabular-nums text-muted-foreground">
                        {r.time}
                      </TableCell>
                      <TableCell>
                        <span className="font-semibold text-card-foreground">
                          {r.home} – {r.away}
                        </span>
                        <span className="block text-xs text-muted-foreground">{r.league}</span>
                      </TableCell>
                      <TableCell className="font-semibold text-brand">
                        {marketOf(r.market).short}
                      </TableCell>
                      <TableCell className="text-right font-mono tabular-nums">
                        <span className="text-muted-foreground line-through">
                          {formatOdd(r.open)}
                        </span>
                        <span className="mx-1.5 text-muted-foreground">→</span>
                        <span className="font-bold text-card-foreground">
                          {formatOdd(r.current)}
                        </span>
                      </TableCell>
                      <TableCell>
                        <Sparkline values={r.series} className="mx-auto" />
                      </TableCell>
                      <TableCell className="text-center">
                        <span
                          className={cn(
                            "inline-flex w-[76px] items-center justify-center gap-0.5 rounded-md px-1.5 py-1 font-mono text-xs font-bold tabular-nums",
                            up ? "bg-up/15 text-up" : "bg-down/15 text-down",
                          )}
                        >
                          {up ? (
                            <ArrowUpRight className="size-3.5" />
                          ) : (
                            <ArrowDownRight className="size-3.5" />
                          )}
                          {formatPct(p)}
                        </span>
                      </TableCell>
                      <TableCell className="pr-5 text-right">
                        <MasaButton
                          item={{
                            id: r.id,
                            home: r.home,
                            away: r.away,
                            league: r.league,
                            time: r.time,
                            market: marketOf(r.market).short,
                            open: r.open,
                            current: r.current,
                          }}
                        />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </div>
        <p className="mt-4 text-xs text-muted-foreground">
          Güncel oranı henüz gelmeyen maçlar listeye alınmaz. Listelenen maçlar ve oranlar örnek
          veridir.
        </p>
      </section>
    </>
  );
}

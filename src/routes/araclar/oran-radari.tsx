import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Dna,
  Flame,
  ScanSearch,
  Search,
  TriangleAlert,
} from "lucide-react";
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
import { Switch } from "@/components/ui/switch";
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
import { useMoves } from "@/lib/real-data";
import { formatOdd, formatPct, pageHead } from "@/data/site";
import { isMarketKey, MARKETS, marketOf } from "@/lib/odds-analysis";
import {
  filterRadar,
  isAnomaly,
  movePct,
  STRONG_SCORE,
  summarizeRadar,
  type RadarDay,
  type RadarMatch,
} from "@/lib/radar";
import { cn } from "@/lib/utils";

interface RadarSearch {
  gun?: string;
  q?: string;
  ulke?: string;
  lig?: string;
  market?: string;
  anormal?: boolean;
}

export const Route = createFileRoute("/araclar/oran-radari")({
  validateSearch: (s: Record<string, unknown>): RadarSearch => {
    const out: RadarSearch = {};
    const text = (k: string) => {
      const v = s[k];
      return typeof v === "string" ? v : typeof v === "number" ? String(v) : "";
    };
    const gun = text("gun");
    const q = text("q");
    const ulke = text("ulke");
    const lig = text("lig");
    const market = text("market");
    if (gun) out.gun = gun;
    if (q) out.q = q;
    if (ulke) out.ulke = ulke;
    if (lig) out.lig = lig;
    if (market) out.market = market;
    if (s["anormal"] === true) out.anormal = true;
    return out;
  },
  head: () =>
    pageHead(
      "Oran Radarı",
      "Açılıştan bu yana oranı hareket eden maçları gün, ülke, lig ve markete göre süzün; radar skoru ve anomalileri görün.",
    ),
  component: Page,
});

const DAYS: { key: RadarDay; label: string }[] = [
  { key: "dun", label: "Dün" },
  { key: "bugun", label: "Bugün" },
  { key: "yarin", label: "Yarın" },
];
const ALL = "tum";
const uniq = (list: string[]) => [...new Set(list)].sort((a, b) => a.localeCompare(b, "tr"));
interface Filters {
  gun: RadarDay;
  q: string;
  ulke: string;
  lig: string;
  market: string;
  anormal: boolean;
}

function Page() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { rows: moves, note } = useMoves();
  // Maç başına en büyük hareket; skor = |değişim %| × 5, en çok 100
  const best = new Map<string, RadarMatch>();
  for (const m of moves) {
    const id = m.id.split("-")[0]!;
    const score = Math.min(100, Math.round(Math.abs(movePct(m)) * 5));
    if (score >= (best.get(id)?.score ?? 0)) best.set(id, { ...m, score });
  }
  const radarMatches = [...best.values()];
  const COUNTRIES = uniq(radarMatches.map((m) => m.country));
  const RADAR_MARKETS = MARKETS.filter((mk) => radarMatches.some((m) => m.market === mk.key));

  const day = DAYS.find((d) => d.key === search.gun)?.key ?? "bugun";
  const country = search.ulke && COUNTRIES.includes(search.ulke) ? search.ulke : ALL;
  const leagues = uniq(
    radarMatches.filter((m) => country === ALL || m.country === country).map((m) => m.league),
  );
  const league = search.lig && leagues.includes(search.lig) ? search.lig : ALL;
  const market = isMarketKey(search.market) ? search.market : ALL;
  const current: Filters = {
    gun: day,
    q: search.q ?? "",
    ulke: country,
    lig: league,
    market,
    anormal: search.anormal === true,
  };
  const [query, setQuery] = useState(current.q);

  const update = (patch: Partial<Filters>) => {
    const n = { ...current, ...patch };
    void navigate({
      to: ".",
      replace: true,
      resetScroll: false,
      search: {
        ...(n.gun !== "bugun" ? { gun: n.gun } : {}),
        ...(n.q.trim() ? { q: n.q } : {}),
        ...(n.ulke !== ALL ? { ulke: n.ulke } : {}),
        ...(n.lig !== ALL ? { lig: n.lig } : {}),
        ...(n.market !== ALL ? { market: n.market } : {}),
        ...(n.anormal ? { anormal: true } : {}),
      },
    });
  };

  const dayMatches = radarMatches.filter((m) => m.day === day);
  const summary = summarizeRadar(dayMatches);
  const rows = filterRadar(radarMatches, {
    day,
    q: current.q,
    ...(country !== ALL ? { country } : {}),
    ...(league !== ALL ? { league } : {}),
    ...(market !== ALL ? { market } : {}),
    onlyAnomaly: current.anormal,
  });
  const filtered =
    current.q !== "" || country !== ALL || league !== ALL || market !== ALL || current.anormal;
  const dayLabel = DAYS.find((d) => d.key === day)?.label ?? "Bugün";

  const cards = [
    { label: "Taranan Maç", value: summary.scanned, icon: ScanSearch },
    { label: "Aktif Hareket", value: summary.active, icon: Activity },
    { label: "Güçlü Radar", value: summary.strong, icon: Flame },
    { label: "Anomali", value: summary.anomaly, icon: TriangleAlert },
  ];

  return (
    <>
      <PageHeader
        eyebrow="Oran Analizi"
        title="Oran Radarı"
        description="Açılıştan bu yana oranı hareket eden maçları tarayın; güçlü hareketleri ve anormal değişimleri tek bakışta görün."
      />
      {note && <p className="px-4 pt-4 text-center text-sm text-muted-foreground">{note}</p>}

      <section className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {cards.map((c) => (
            <div key={c.label} className="rounded-xl border bg-card p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="min-w-0 truncate text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {c.label}
                </p>
                <c.icon className="size-4 shrink-0 text-brand" />
              </div>
              <p className="mt-2 font-display text-4xl font-bold text-card-foreground">{c.value}</p>
              <p className="text-xs text-muted-foreground">{dayLabel}</p>
            </div>
          ))}
        </div>

        <div className="mt-8 rounded-2xl border bg-card">
          <div className="grid gap-4 border-b p-4 sm:p-5">
            <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-[auto_minmax(0,1fr)]">
              <Tabs value={day} onValueChange={(v) => update({ gun: v as RadarDay })}>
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
              <div className="relative min-w-0">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="search"
                  aria-label="Takım ara"
                  placeholder="Takım ara…"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    update({ q: e.target.value });
                  }}
                  className="h-10 pl-9"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:grid-cols-[repeat(3,minmax(0,1fr))_auto] lg:items-center">
              <Select value={country} onValueChange={(v) => update({ ulke: v, lig: ALL })}>
                <SelectTrigger aria-label="Ülke" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>Tüm ülkeler</SelectItem>
                  {COUNTRIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={league} onValueChange={(v) => update({ lig: v })}>
                <SelectTrigger aria-label="Lig" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>Tüm ligler</SelectItem>
                  {leagues.map((l) => (
                    <SelectItem key={l} value={l}>
                      {l}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={market} onValueChange={(v) => update({ market: v })}>
                <SelectTrigger aria-label="Market" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>Tüm marketler</SelectItem>
                  {RADAR_MARKETS.map((m) => (
                    <SelectItem key={m.key} value={m.key}>
                      {m.short}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <div className="flex items-center gap-2 sm:col-span-3 lg:col-span-1 lg:pl-2">
                <Switch
                  id="anormal"
                  checked={current.anormal}
                  onCheckedChange={(v) => update({ anormal: v })}
                />
                <Label htmlFor="anormal" className="cursor-pointer whitespace-nowrap">
                  Yalnız anormal
                </Label>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 px-4 py-3 text-xs text-muted-foreground sm:px-5">
            <p aria-live="polite">
              <span className="font-bold text-card-foreground">{rows.length}</span> maç listeleniyor
            </p>
            {filtered && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  update({ q: "", ulke: ALL, lig: ALL, market: ALL, anormal: false });
                }}
                className="font-semibold text-brand hover:underline"
              >
                Filtreleri temizle
              </button>
            )}
          </div>

          {/* Telefon: her maç tek kartta, yatay kaydırma yok */}
          <ul className="divide-y border-t xl:hidden">
            {rows.length === 0 && (
              <li className="py-12 text-center text-sm text-muted-foreground">
                Bu filtrelere uyan maç yok.
              </li>
            )}
            {rows.map((m) => {
              const pct = movePct(m);
              const up = pct >= 0;
              return (
                <li key={m.id} className="space-y-2 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <p className="min-w-0 text-xs text-muted-foreground">
                      <span className="font-mono">{m.time}</span> · {m.country} · {m.league}
                    </p>
                    <span
                      className={cn(
                        "shrink-0 rounded-md px-2 py-1 font-mono text-xs font-bold tabular-nums",
                        m.score >= STRONG_SCORE
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted text-muted-foreground",
                      )}
                    >
                      Radar {m.score}
                    </span>
                  </div>
                  <p className="font-semibold break-words text-card-foreground">
                    {m.home} – {m.away}
                  </p>
                  {isAnomaly(m) && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-brand">
                      <TriangleAlert className="size-3" /> Anomali
                    </span>
                  )}
                  <div className="flex items-center justify-between gap-2 font-mono text-sm tabular-nums">
                    <span className="font-bold text-brand">{marketOf(m.market).short}</span>
                    <span>
                      <span className="text-muted-foreground line-through">
                        {formatOdd(m.open)}
                      </span>
                      <span className="mx-1.5 text-muted-foreground">→</span>
                      <span className="font-bold text-card-foreground">{formatOdd(m.current)}</span>
                    </span>
                    <span
                      className={cn(
                        "rounded-md px-2 py-1 text-xs font-bold",
                        up ? "bg-up/15 text-up" : "bg-down/15 text-down",
                      )}
                    >
                      {up ? "↗" : "↘"} {formatPct(pct)}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 *:w-full">
                    <MasaButton
                      item={{
                        id: m.id,
                        home: m.home,
                        away: m.away,
                        league: m.league,
                        time: m.time,
                        market: marketOf(m.market).short,
                        open: m.open,
                        current: m.current,
                      }}
                    />
                    <Button asChild size="sm" variant="outline" className="font-semibold">
                      <Link
                        to="/araclar/oran-analizi-yap"
                        search={{ market: m.market, oran: m.open }}
                      >
                        <Dna /> DNA'yı İncele
                      </Link>
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>

          <div className="hidden overflow-x-auto border-t xl:block">
            <Table className="min-w-[1020px]">
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-5">Saat</TableHead>
                  <TableHead>Maç</TableHead>
                  <TableHead>Lig</TableHead>
                  <TableHead>Seçim</TableHead>
                  <TableHead className="text-right">Açılış → Güncel</TableHead>
                  <TableHead className="text-center">Değişim</TableHead>
                  <TableHead className="text-center">Radar</TableHead>
                  <TableHead className="pr-5 text-right">
                    <span className="sr-only">İşlem</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.length === 0 && (
                  <TableRow>
                    <TableCell
                      colSpan={8}
                      className="py-12 text-center text-sm text-muted-foreground"
                    >
                      Bu filtrelere uyan maç yok.
                    </TableCell>
                  </TableRow>
                )}
                {rows.map((m) => {
                  const pct = movePct(m);
                  const up = pct >= 0;
                  return (
                    <TableRow key={m.id}>
                      <TableCell className="pl-5 font-mono tabular-nums text-muted-foreground">
                        {m.time}
                      </TableCell>
                      <TableCell>
                        <span className="font-semibold text-card-foreground">
                          {m.home} – {m.away}
                        </span>
                        {isAnomaly(m) && (
                          <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-brand">
                            <TriangleAlert className="size-3" /> Anomali
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        <span className="text-card-foreground">{m.league}</span>
                        <span className="block text-xs text-muted-foreground">{m.country}</span>
                      </TableCell>
                      <TableCell className="font-semibold text-brand">
                        {marketOf(m.market).short}
                      </TableCell>
                      <TableCell className="text-right font-mono tabular-nums">
                        <span className="text-muted-foreground line-through">
                          {formatOdd(m.open)}
                        </span>
                        <span className="mx-1.5 text-muted-foreground">→</span>
                        <span className="font-bold text-card-foreground">
                          {formatOdd(m.current)}
                        </span>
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
                          {formatPct(pct)}
                        </span>
                      </TableCell>
                      <TableCell className="text-center">
                        <span
                          className={cn(
                            "inline-flex min-w-10 justify-center rounded-md px-2 py-1 font-mono text-xs font-bold tabular-nums",
                            m.score >= STRONG_SCORE
                              ? "bg-primary text-primary-foreground"
                              : "bg-muted text-muted-foreground",
                          )}
                        >
                          {m.score}
                        </span>
                      </TableCell>
                      <TableCell className="pr-5">
                        <div className="flex justify-end gap-2">
                          <MasaButton
                            item={{
                              id: m.id,
                              home: m.home,
                              away: m.away,
                              league: m.league,
                              time: m.time,
                              market: marketOf(m.market).short,
                              open: m.open,
                              current: m.current,
                            }}
                          />
                          <Button asChild size="sm" variant="outline" className="font-semibold">
                            <Link
                              to="/araclar/oran-analizi-yap"
                              search={{ market: m.market, oran: m.open }}
                            >
                              <Dna /> DNA'yı İncele
                            </Link>
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </div>
        <p className="mt-4 text-xs text-muted-foreground">
          Radar skoru 0–100 arasındadır; {STRONG_SCORE} ve üzeri güçlü radar, %12 ve üzeri oran
          değişimi anomali sayılır. Listelenen maçlar örnek veridir.
        </p>
      </section>
    </>
  );
}

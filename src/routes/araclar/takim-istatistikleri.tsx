import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHeader } from "@/components/site/PageHeader";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/data/site";
import { useApi, useLeagueStats, type TeamMatch } from "@/lib/real-data";
import { formatAvg, formatShare } from "@/lib/format";

export const Route = createFileRoute("/araclar/takim-istatistikleri")({
  validateSearch: (s: Record<string, unknown>): { takim?: string; ad?: string } => ({
    ...(s["takim"] ? { takim: String(s["takim"]) } : {}),
    ...(s["ad"] ? { ad: String(s["ad"]) } : {}),
  }),
  head: () => pageHead("Takım İstatistikleri", "Takımların galibiyet, gol ve form istatistikleri."),
  component: Page,
});

const field = "w-full rounded-md border border-border bg-background px-3 py-2 text-foreground";
const box = "rounded-xl border border-border bg-card p-4";

const goals = (m: TeamMatch) => (m.evde ? [m.skor_ev, m.skor_dep] : [m.skor_dep, m.skor_ev]);
const result = (m: TeamMatch) => {
  const [a, y] = goals(m);
  return a! > y! ? "G" : a! < y! ? "M" : "B";
};
const tone = { G: "bg-up/15 text-up", B: "bg-muted text-foreground", M: "bg-down/15 text-down" };

function summary(list: TeamMatch[]) {
  const n = list.length;
  const share = (test: (m: TeamMatch) => boolean, of = list) =>
    of.length ? formatShare((100 * of.filter(test).length) / of.length) : "–";
  const avg = (value: (m: TeamMatch) => number) =>
    n ? formatAvg(list.reduce((s, m) => s + value(m), 0) / n) : "–";
  const ht = list.filter((m) => m.iy_ev !== null && m.iy_dep !== null);
  return [
    ["Maç", String(n)],
    [
      "G / B / M",
      ["G", "B", "M"].map((r) => list.filter((m) => result(m) === r).length).join(" / "),
    ],
    ["Galibiyet", share((m) => result(m) === "G")],
    ["Attığı gol", avg((m) => goals(m)[0]!)],
    ["Yediği gol", avg((m) => goals(m)[1]!)],
    ["1,5 Üst", share((m) => m.skor_ev + m.skor_dep > 1)],
    ["2,5 Üst", share((m) => m.skor_ev + m.skor_dep > 2)],
    ["KG Var", share((m) => m.skor_ev > 0 && m.skor_dep > 0)],
    ["Gol yemediği", share((m) => goals(m)[1] === 0)],
    ["Gol atamadığı", share((m) => goals(m)[0] === 0)],
    ["İY önde", share((m) => (m.evde ? m.iy_ev! > m.iy_dep! : m.iy_dep! > m.iy_ev!), ht)],
    ["İY 0,5 Üst", share((m) => m.iy_ev! + m.iy_dep! > 0, ht)],
  ] as const;
}

function Detail({ id, name }: { id: string; name: string }) {
  const { data, error } = useApi<TeamMatch[]>(`/takim?id=${encodeURIComponent(id)}`);
  const [side, setSide] = useState(0);
  const [shown, setShown] = useState(20);
  const list = (data ?? []).filter((m) => side === 0 || m.evde === (side === 1));

  return (
    <div className="space-y-3">
      <Button variant="outline" onClick={() => window.history.back()}>
        ← Takımlar
      </Button>
      <h2 className="font-display text-3xl font-bold text-foreground">{name}</h2>
      {error && <p className="text-sm text-destructive">{error}</p>}
      {!data && !error && <p className="text-sm text-muted-foreground">Yükleniyor…</p>}
      {data && (
        <>
          <div className="flex gap-2">
            {["Genel", "İç saha", "Deplasman"].map((label, i) => (
              <Button
                key={label}
                variant={side === i ? "default" : "outline"}
                onClick={() => setSide(i)}
              >
                {label}
              </Button>
            ))}
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            Son 5:
            {list.slice(0, 5).map((m, i) => (
              <span key={i} className={`rounded-md px-2 py-1 font-bold ${tone[result(m)]}`}>
                {result(m)}
              </span>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-2">
            {summary(list).map(([label, value]) => (
              <div key={label} className="rounded-md border border-border px-2 py-1">
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="font-bold text-foreground">{value}</p>
              </div>
            ))}
          </div>
          {list.slice(0, shown).map((m, i) => (
            <div key={i} className={`${box} flex items-center justify-between gap-3`}>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-foreground">
                  {m.ev_ad} {m.skor_ev}-{m.skor_dep} {m.dep_ad}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {new Date(m.tarih).toLocaleDateString("tr-TR")}
                  {m.lig ? ` · ${m.lig}` : ""}
                  {m.iy_ev !== null ? ` · İY ${m.iy_ev}-${m.iy_dep}` : ""}
                </p>
              </div>
              <span className={`rounded-md px-2 py-1 text-sm font-bold ${tone[result(m)]}`}>
                {result(m)}
              </span>
            </div>
          ))}
          {list.length > shown && (
            <Button variant="outline" onClick={() => setShown(shown + 20)}>
              Daha fazla göster
            </Button>
          )}
        </>
      )}
    </div>
  );
}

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
const chip = (on: boolean) =>
  `rounded-md border px-3 py-1.5 text-sm ${
    on ? "border-primary bg-primary text-primary-foreground" : "border-border text-foreground"
  }`;

type Team = { id: number; name: string; count: number; league: string; country: string };

function Picker() {
  const leagues = useLeagueStats();
  const teams = useApi<[number, string, number, string][]>("/takim-dizini");
  const [query, setQuery] = useState("");
  const [letter, setLetter] = useState("");
  const [country, setCountry] = useState("");
  const [shown, setShown] = useState(8);

  const byCode = new Map((leagues.data?.ligler ?? []).map((l) => [l.kod, l]));
  const all: Team[] = (teams.data ?? []).map(([id, name, count, kod]) => ({
    id,
    name,
    count,
    league: byCode.get(kod)?.league ?? `Lig ${kod}`,
    country: byCode.get(kod)?.country || "Diğer",
  }));
  const countries = new Map<string, number>();
  for (const t of all) countries.set(t.country, (countries.get(t.country) ?? 0) + 1);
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
  const reset = () => setShown(8);
  const error = leagues.error ?? teams.error;
  const loading = !error && (!teams.data || !leagues.data);

  return (
    <div className="space-y-4">
      <input
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          reset();
        }}
        placeholder="Takım ara (ör. Galatasaray)"
        aria-label="Takım ara"
        className={field}
      />
      <div className="grid grid-cols-3 gap-2 text-center">
        {[
          ["Takım", all.length],
          ["Ülke", countries.size],
          ["Lig", new Set(all.map((t) => `${t.country}/${t.league}`)).size],
        ].map(([label, value]) => (
          <div key={label} className={box}>
            <p className="text-2xl font-bold text-primary">{Number(value).toLocaleString("tr-TR")}</p>
            <p className="text-xs uppercase text-muted-foreground">{label}</p>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {["", ...LETTERS].map((l) => (
          <button
            key={l}
            type="button"
            onClick={() => {
              setLetter(l);
              reset();
            }}
            className={chip(letter === l)}
          >
            {l || "Tümü"}
          </button>
        ))}
      </div>
      <div className="flex max-h-32 flex-wrap gap-1.5 overflow-y-auto">
        {names.map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => {
              setCountry(country === n ? "" : n);
              reset();
            }}
            className={chip(country === n)}
          >
            {n} {countries.get(n)}
          </button>
        ))}
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      {loading && <p className="text-sm text-muted-foreground">Yükleniyor…</p>}
      {!loading && !error && visible.length === 0 && (
        <p className="text-sm text-muted-foreground">Takım bulunamadı.</p>
      )}
      {visible.slice(0, shown).map((n) => {
        const inCountry = [...groups.get(n)!].sort((a, b) => b[1].length - a[1].length);
        return (
          <div key={n} className={`${box} space-y-3`}>
            <div className="flex justify-between gap-3">
              <h2 className="font-display text-2xl font-bold text-foreground">{n}</h2>
              <span className="text-xs text-muted-foreground">
                {inCountry.reduce((sum, [, list]) => sum + list.length, 0)} takım
              </span>
            </div>
            {inCountry.map(([league, list]) => (
              <details key={league} open={inCountry[0]![0] === league || !!q || !!country}>
                <summary className="text-xs font-bold uppercase text-muted-foreground">
                  {league} · {list.length}
                </summary>
                <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  {list
                    .sort((a, b) => a.name.localeCompare(b.name, "tr"))
                    .map((t) => (
                      <Link
                        key={t.id}
                        to="/araclar/takim-istatistikleri"
                        search={{ takim: String(t.id), ad: t.name }}
                        className="flex justify-between gap-2 rounded-md border border-border px-3 py-2 text-sm text-foreground hover:border-primary"
                      >
                        <span className="truncate font-bold">{t.name}</span>
                        <span className="shrink-0 text-xs text-muted-foreground">
                          {t.count} maç
                        </span>
                      </Link>
                    ))}
                </div>
              </details>
            ))}
          </div>
        );
      })}
      {visible.length > shown && (
        <Button variant="outline" onClick={() => setShown(shown + 8)}>
          Daha fazla ülke göster
        </Button>
      )}
    </div>
  );
}

function Page() {
  const { takim, ad } = Route.useSearch();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [takim]);

  return (
    <>
      <PageHeader
        eyebrow="İstatistik & Maçlar"
        title="Futbol Takımları"
        description="Arşiv ve bültendeki tüm liglerin takımları."
      />
      <section className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6">
        {/* Seçici gizli tutulur; geri dönünce lig seçimi korunur */}
        <div hidden={!!takim}>
          <Picker />
        </div>
        {takim && <Detail key={takim} id={takim} name={ad ?? "Takım"} />}
      </section>
    </>
  );
}

import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHeader } from "@/components/site/PageHeader";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/data/site";
import { useApi, useLeagueStats, type TeamMatch, type TeamRow } from "@/lib/real-data";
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

function Picker() {
  const leagues = useLeagueStats();
  const [country, setCountry] = useState("");
  const [kod, setKod] = useState("");
  const [query, setQuery] = useState("");
  const [term, setTerm] = useState("");
  // Her harfte istek atmamak için kısa bekleme
  useEffect(() => {
    const t = setTimeout(() => setTerm(query.trim()), 400);
    return () => clearTimeout(t);
  }, [query]);

  const all = leagues.data?.ligler ?? [];
  const countries = [...new Set(all.map((l) => l.country).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, "tr"),
  );
  const path =
    term.length >= 2
      ? `/takimlar?q=${encodeURIComponent(term)}`
      : kod
        ? `/takimlar?kod=${encodeURIComponent(kod)}`
        : "";
  const teams = useApi<TeamRow[]>(path);
  const error = leagues.error ?? teams.error;

  return (
    <div className="space-y-3">
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Takım ara (en az 2 harf)"
        aria-label="Takım ara"
        className={field}
      />
      <select
        value={country}
        onChange={(e) => {
          setCountry(e.target.value);
          setKod("");
        }}
        aria-label="Ülke"
        className={field}
      >
        <option value="">Tüm ülkeler</option>
        {countries.map((c) => (
          <option key={c}>{c}</option>
        ))}
      </select>
      <select
        value={kod}
        onChange={(e) => setKod(e.target.value)}
        aria-label="Lig"
        className={field}
      >
        <option value="">{leagues.data ? "Lig seçin" : "Yükleniyor…"}</option>
        {all
          .filter((l) => !country || l.country === country)
          .map((l) => (
            <option key={l.kod} value={l.kod}>
              {l.country ? `${l.country} · ` : ""}
              {l.league}
            </option>
          ))}
      </select>
      {error && <p className="text-sm text-destructive">{error}</p>}
      {path && !teams.data && !teams.error && (
        <p className="text-sm text-muted-foreground">Yükleniyor…</p>
      )}
      {teams.data && <p className="text-sm text-muted-foreground">{teams.data.length} takım</p>}
      {teams.data?.map((t) => (
        <Link
          key={t.id}
          to="/araclar/takim-istatistikleri"
          search={{ takim: String(t.id), ad: t.ad }}
          className={`${box} flex justify-between gap-3 text-foreground`}
        >
          <span className="font-bold">{t.ad}</span>
          <span className="text-xs text-muted-foreground">{t.mac} maç</span>
        </Link>
      ))}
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
        title="Takım İstatistikleri"
        description="Arşiv ve bültendeki tüm liglerin takımları."
      />
      <section className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6">
        {/* Seçici gizli tutulur; geri dönünce lig seçimi korunur */}
        <div hidden={!!takim}>
          <Picker />
        </div>
        {takim && <Detail key={takim} id={takim} name={ad ?? "Takım"} />}
      </section>
    </>
  );
}

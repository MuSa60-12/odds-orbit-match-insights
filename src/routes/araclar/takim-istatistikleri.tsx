import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FormBadge } from "@/components/site/FormBadge";
import { PageHeader } from "@/components/site/PageHeader";
import { getTeams, LEAGUES } from "@/data/football";
import { pageHead } from "@/data/site";
import { formatShare } from "@/lib/format";
import { cn } from "@/lib/utils";

interface TeamSearch {
  q?: string;
  harf?: string;
  ulke?: string;
}

export const Route = createFileRoute("/araclar/takim-istatistikleri")({
  validateSearch: (s: Record<string, unknown>): TeamSearch => {
    const out: TeamSearch = {};
    const text = (k: string) => {
      const v = s[k];
      return typeof v === "string" ? v : typeof v === "number" ? String(v) : "";
    };
    const q = text("q");
    const harf = text("harf");
    const ulke = text("ulke");
    if (q) out.q = q;
    if (harf) out.harf = harf;
    if (ulke) out.ulke = ulke;
    return out;
  },
  head: () =>
    pageHead(
      "Takım İstatistikleri",
      "Takımları arayın, harfe ve ülkeye göre süzün; galibiyet oranı, son maç formu ve iç saha / deplasman karnesini inceleyin.",
    ),
  component: Page,
});

const ALL = "tum";
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
const COUNTRIES = [...new Set(LEAGUES.map((l) => l.country))].sort((a, b) => a.localeCompare(b, "tr"));
const norm = (s: string) => s.toLocaleLowerCase("tr").trim();

interface Filters {
  q: string;
  harf: string;
  ulke: string;
}

function Page() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const teams = getTeams();
  const used = new Set(teams.map((t) => t.name.charAt(0).toUpperCase()));

  const current: Filters = {
    q: search.q ?? "",
    harf: search.harf && LETTERS.includes(search.harf) ? search.harf : ALL,
    ulke: search.ulke && COUNTRIES.includes(search.ulke) ? search.ulke : ALL,
  };
  const [query, setQuery] = useState(current.q);

  const update = (patch: Partial<Filters>) => {
    const n = { ...current, ...patch };
    void navigate({
      to: ".",
      replace: true,
      resetScroll: false,
      search: {
        ...(n.q.trim() ? { q: n.q } : {}),
        ...(n.harf !== ALL ? { harf: n.harf } : {}),
        ...(n.ulke !== ALL ? { ulke: n.ulke } : {}),
      },
    });
  };

  const q = norm(current.q);
  const shown = teams.filter(
    (t) =>
      (!q || norm(t.name).includes(q)) &&
      (current.harf === ALL || t.name.charAt(0).toUpperCase() === current.harf) &&
      (current.ulke === ALL || t.country === current.ulke),
  );
  const groups = LEAGUES.map((l) => ({
    league: l.name,
    country: l.country,
    teams: shown.filter((t) => t.league === l.name).sort((a, b) => a.name.localeCompare(b.name, "tr")),
  })).filter((g) => g.teams.length > 0);
  const filtered = current.q !== "" || current.harf !== ALL || current.ulke !== ALL;

  const letter = (active: boolean) =>
    cn(
      "flex h-8 min-w-8 items-center justify-center rounded-md border px-2 text-xs font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-30",
      active
        ? "border-primary bg-primary text-primary-foreground"
        : "text-muted-foreground enabled:hover:bg-accent enabled:hover:text-foreground",
    );

  return (
    <>
      <PageHeader
        eyebrow="İstatistik & Maçlar"
        title="Takım İstatistikleri"
        description="Bir takım seçin; galibiyet oranını, son maçlardaki formunu ve iç saha / deplasman karnesini görün."
      />

      <section className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid gap-4 rounded-2xl border bg-card p-4 sm:p-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_220px]">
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
            <Select value={current.ulke} onValueChange={(v) => update({ ulke: v })}>
              <SelectTrigger aria-label="Ülke" className="h-10 w-full">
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
          </div>
          <div role="group" aria-label="Harfe göre süz" className="flex flex-wrap gap-1.5">
            <button
              type="button"
              aria-pressed={current.harf === ALL}
              onClick={() => update({ harf: ALL })}
              className={letter(current.harf === ALL)}
            >
              Tümü
            </button>
            {LETTERS.map((l) => (
              <button
                key={l}
                type="button"
                disabled={!used.has(l)}
                aria-pressed={current.harf === l}
                onClick={() => update({ harf: current.harf === l ? ALL : l })}
                className={letter(current.harf === l)}
              >
                {l}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between gap-3 text-xs text-muted-foreground">
          <p aria-live="polite">
            <span className="font-bold text-foreground">{shown.length}</span> takım listeleniyor
          </p>
          {filtered && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                update({ q: "", harf: ALL, ulke: ALL });
              }}
              className="font-semibold text-brand hover:underline"
            >
              Filtreleri temizle
            </button>
          )}
        </div>

        {groups.length === 0 && (
          <p className="mt-6 rounded-2xl border bg-card px-5 py-12 text-center text-sm text-muted-foreground">
            Bu filtrelere uyan takım yok.
          </p>
        )}

        {groups.map((g) => (
          <section key={g.league} aria-label={g.league} className="mt-10">
            <div className="flex items-baseline gap-3">
              <h2 className="font-display text-3xl font-bold text-foreground">{g.league}</h2>
              <p className="text-sm text-muted-foreground">
                {g.country} · {g.teams.length} takım
              </p>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {g.teams.map((t) => (
                <Link
                  key={t.slug}
                  to="/araclar/takim-istatistikleri/$takim"
                  params={{ takim: t.slug }}
                  className="group grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-xl border bg-card p-4 transition-all hover:-translate-y-0.5 hover:border-primary/60 hover:shadow-glow focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <span className="flex size-11 items-center justify-center rounded-lg bg-primary/12 font-display text-xl font-bold text-brand">
                    {t.name.charAt(0)}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-bold text-card-foreground">{t.name}</span>
                    <span className="block text-xs text-muted-foreground">
                      Galibiyet {formatShare(t.stats.total.winPct)}
                    </span>
                    <span className="mt-1.5 flex gap-1">
                      {t.stats.last5.map((o, i) => (
                        <FormBadge key={i} outcome={o} small />
                      ))}
                    </span>
                  </span>
                </Link>
              ))}
            </div>
          </section>
        ))}
        <p className="mt-10 text-xs text-muted-foreground">Takımlar ve maç sonuçları örnek veridir.</p>
      </section>
    </>
  );
}

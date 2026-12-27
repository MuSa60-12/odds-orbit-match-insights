import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { PageHeader } from "@/components/site/PageHeader";
import { Button } from "@/components/ui/button";
import { StormReport, type Grafik } from "@/components/site/StormReport";
import { StormMascot } from "@/components/site/StormMascot";

const API = "https://mac-takip-api.onrender.com";
const KEY = "oranradar.apiKey";
const PAGE = 50;

export const Route = createFileRoute("/bulten")({
  head: () => ({ meta: [{ title: "Bülten | OranRadar" }] }),
  component: BultenPage,
});

type Odds = Record<string, number | string | null> | null;
type Match = {
  id: number;
  tarih: string;
  lig_kodu: number | string | null;
  ev: string;
  dep: string;
  skor: [number, number] | null;
  bitti: boolean;
  acilis: Odds;
  kapanis: Odds;
};
type League = { lig_kodu: number | string | null; ad: string | null; ulke: string | null };

async function get<T>(path: string): Promise<T> {
  let key = "";
  try {
    key = localStorage.getItem(KEY) ?? "";
  } catch {
    /* depolama kapalı */
  }
  const res = await fetch(API + path, { headers: { "X-Api-Key": key } });
  if (res.status === 401) throw new Error("Erişim anahtarı eksik ya da hatalı.");
  if (!res.ok) throw new Error(`Sunucu hatası (${res.status})`);
  return (await res.json()) as T;
}

/** Türkiye saatine göre bugünden n gün sonrası, YYYY-AA-GG. */
const day = (n: number) =>
  new Date(Date.now() + n * 86_400_000).toLocaleDateString("en-CA", {
    timeZone: "Europe/Istanbul",
  });

const time = (t: string) =>
  new Date(t).toLocaleTimeString("tr-TR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Istanbul",
  });

const odd = (o: Odds, k: string) => {
  const n = Number(o?.[k]);
  return n > 1
    ? n.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : "–";
};

const COLUMNS = [
  ["1", "ms1"],
  ["X", "msx"],
  ["2", "ms2"],
  ["2,5 Alt", "au25_alt"],
  ["2,5 Üst", "au25_ust"],
  ["KG Var", "kg_var"],
] as const;

function BultenPage() {
  const [offset, setOffset] = useState(0);
  const [matches, setMatches] = useState<Match[] | null>(null);
  const [leagues, setLeagues] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [finished, setFinished] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    get<League[]>("/lig-listesi")
      .then((rows) =>
        setLeagues(
          Object.fromEntries(
            rows.map((l) => [
              String(l.lig_kodu),
              [l.ulke, l.ad].filter(Boolean).join(" · ") || `Lig ${l.lig_kodu}`,
            ]),
          ),
        ),
      )
      .catch(() => undefined);
  }, [retry]);

  useEffect(() => {
    let active = true;
    setMatches(null);
    setError("");
    setShown(PAGE);
    get<{ maclar: Match[] }>(`/maclar?bas=${day(offset)}&limit=1000`)
      .then((d) => active && setMatches(d.maclar))
      .catch(
        (e: unknown) =>
          active && setError(e instanceof Error ? e.message : "Sunucuya ulaşılamadı."),
      );
    return () => {
      active = false;
    };
  }, [offset, retry]);

  const league = (m: Match) => leagues[String(m.lig_kodu)] ?? "Lig";
  const q = query.trim().toLocaleLowerCase("tr-TR");
  const list = (matches ?? []).filter(
    (m) =>
      (finished || !m.bitti) &&
      (!q || `${m.ev} ${m.dep} ${league(m)}`.toLocaleLowerCase("tr-TR").includes(q)),
  );

  return (
    <>
      <PageHeader eyebrow="Maçlar" title="Bülten" description="Gerçek maçlar ve iddaa oranları." />
      <section className="mx-auto w-full max-w-4xl space-y-3 px-4 py-6 sm:px-6">
        <div className="flex gap-2">
          {["Dün", "Bugün", "Yarın"].map((label, i) => (
            <Button
              key={label}
              variant={offset === i - 1 ? "default" : "outline"}
              onClick={() => {
                setOffset(i - 1);
                setFinished(i === 0);
              }}
            >
              {label}
            </Button>
          ))}
        </div>
        <input
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setShown(PAGE);
          }}
          placeholder="Takım veya lig ara"
          aria-label="Takım veya lig ara"
          className="w-full rounded-md border border-border bg-background px-3 py-2 text-foreground"
        />
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          <input
            type="checkbox"
            checked={finished}
            onChange={(e) => setFinished(e.target.checked)}
          />
          Biten maçları göster
        </label>

        {error && (
          <div className="space-y-2">
            <p className="text-sm text-destructive">{error}</p>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setRetry((n) => n + 1)}>
                Tekrar dene
              </Button>
              <Button asChild variant="outline">
                <Link to="/veri">Anahtar gir</Link>
              </Button>
            </div>
          </div>
        )}
        {!matches && !error && <p className="text-sm text-muted-foreground">Yükleniyor…</p>}
        {matches && <p className="text-sm text-muted-foreground">{list.length} maç</p>}

        <ul className="space-y-3">
          {list.slice(0, shown).map((m) => (
            <MatchCard key={m.id} match={m} league={league(m)} />
          ))}
        </ul>
        {list.length > shown && (
          <Button variant="outline" onClick={() => setShown((n) => n + PAGE)}>
            Daha fazla göster
          </Button>
        )}
      </section>
    </>
  );
}

function MatchCard({ match: m, league }: { match: Match; league: string }) {
  const odds = m.kapanis ?? m.acilis;
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);

  const [engine, setEngine] = useState("");
  const [grafik, setGrafik] = useState<Grafik | null>(null);

  async function toggle(name: string) {
    if (open && engine === name) return setOpen(false);
    setEngine(name);
    setOpen(true);
    setText("İnceleniyor…");
    setGrafik(null);
    try {
      const d = await get<{ metin: string; grafik?: Grafik }>(`/mac/${m.id}/analiz?motor=${name}`);
      setText(d.metin.replaceAll("**", ""));
      setGrafik(d.grafik ?? null);
    } catch {
      setText("Bu maç için analiz alınamadı.");
    }
  }

  return (
    <li className="rounded-xl border border-border bg-card p-4">
      <p className="text-xs text-muted-foreground">
        {time(m.tarih)} · {league}
      </p>
      <p className="mt-1 font-bold text-foreground">
        {m.ev} {m.skor ? `${m.skor[0]}-${m.skor[1]}` : "–"} {m.dep}
      </p>
      {odds ? (
        <>
          <p className="mt-2 text-xs text-muted-foreground">
            {!m.kapanis ? "Açılış oranı" : m.bitti ? "Kapanış oranı" : "Güncel oran"}
          </p>
          <dl className="mt-1 grid grid-cols-3 gap-2 text-center sm:grid-cols-6">
            {COLUMNS.map(([label, k]) => (
              <div key={k} className="rounded-md border border-border py-1">
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="font-bold text-foreground">{odd(odds, k)}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-3 flex flex-wrap gap-2">
            {["storm", "gemini", "evren"].map((name) => (
              <Button
                key={name}
                variant={open && engine === name ? "default" : "outline"}
                onClick={() => void toggle(name)}
              >
                {name === "storm" ? "Storm" : name === "gemini" ? "Gemini" : "EVREN"}
              </Button>
            ))}
          </div>
          {open && engine === "storm" && (
            <StormMascot state={text === "İnceleniyor…" ? "analiz" : "hazir"} />
          )}
          {open && engine === "storm" && grafik ? (
            <>
              <StormReport grafik={grafik} opening={m.acilis} current={odds} />
              <details className="mt-3 text-sm text-foreground">
                <summary className="cursor-pointer font-bold text-brand">Yazılı açıklama</summary>
                <p className="mt-2 whitespace-pre-line">{text}</p>
              </details>
            </>
          ) : (
            open && <p className="mt-3 whitespace-pre-line text-sm text-foreground">{text}</p>
          )}
        </>
      ) : (
        <p className="mt-2 text-sm text-muted-foreground">Oran yok</p>
      )}
    </li>
  );
}

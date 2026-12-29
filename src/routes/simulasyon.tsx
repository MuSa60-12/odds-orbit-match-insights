import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Absences } from "@/components/site/Absences";
import { PageHeader } from "@/components/site/PageHeader";
import { pageHead } from "@/data/site";
import { playMatch, simulate, type Goal, type Scenario } from "@/lib/simulation";
import { cn } from "@/lib/utils";

const API = "https://mac-takip-api.onrender.com";
const KEY = "oranradar.apiKey";

export const Route = createFileRoute("/simulasyon")({
  validateSearch: (search: Record<string, unknown>): { mac?: number } => {
    const mac = Number(search["mac"]);
    return Number.isInteger(mac) && mac > 0 ? { mac } : {};
  },
  head: () =>
    pageHead("Maç Simülasyonu", "Storm ile maçı sanal olarak oynatın ve olasılıkları görün."),
  component: Page,
});

type Window = {
  n: number;
  ev: number;
  dep: number;
  form: boolean;
  ev_mac: number;
  dep_mac: number;
};
type Data = { ev: string; dep: string; tarih: string; pencereler: Window[] };

const num = (n: number, d = 0) => n.toLocaleString("tr-TR", { maximumFractionDigits: d });

function Bar({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <p className="flex justify-between gap-3 text-sm">
        <span className="min-w-0 truncate">{label}</span>
        <b className="tabular-nums">%{num(value, 1)}</b>
      </p>
      <div className="h-2 rounded-full bg-muted">
        <div className="h-2 rounded-full bg-primary" style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

/** Tek örnek maç: dakika akar, goller sırayla tabelaya düşer. */
function Scene({ data, goals }: { data: Data; goals: Goal[] | null }) {
  const [minute, setMinute] = useState(0);

  useEffect(() => {
    if (!goals) return setMinute(0);
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return setMinute(90);
    setMinute(0);
    const timer = setInterval(() => {
      setMinute((m) => {
        if (m >= 89) clearInterval(timer);
        return Math.min(90, m + 1);
      });
    }, 130);
    return () => clearInterval(timer);
  }, [goals]);

  const seen = (goals ?? []).filter((g) => g.minute <= minute);
  const score = (side: Goal["side"]) => seen.filter((g) => g.side === side).length;
  const last = seen[seen.length - 1];
  const celebrating = last !== undefined && minute < 90 && minute - last.minute < 5;

  return (
    <div className="space-y-3 rounded-2xl border border-border bg-card p-4 text-center">
      <img
        src="/storm/storm-maskot.jpg"
        alt="Storm"
        className={cn(
          "mx-auto size-28 rounded-full object-cover ring-2 ring-primary",
          celebrating && "motion-safe:animate-bounce",
        )}
      />
      <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
        {!goals ? "Karşılaşma" : minute >= 90 ? "Maç sonu" : `${minute}. dakika`}
      </p>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <p className="min-w-0 font-bold text-card-foreground">{data.ev}</p>
        <p className="font-display text-4xl font-bold tabular-nums text-brand" aria-live="polite">
          {goals ? `${score("ev")} - ${score("dep")}` : "VS"}
        </p>
        <p className="min-w-0 font-bold text-card-foreground">{data.dep}</p>
      </div>
      <div className="h-1 rounded-full bg-muted">
        <div className="h-1 rounded-full bg-primary" style={{ width: `${(minute / 90) * 100}%` }} />
      </div>
      {celebrating && <p className="font-display text-2xl font-bold text-up">GOL!</p>}
      <ul className="space-y-1 text-sm">
        {seen.map((g, i) => (
          <li key={i} className={g.side === "ev" ? "text-left" : "text-right"}>
            {g.minute}' ⚽ {g.side === "ev" ? data.ev : data.dep}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Simulator({ data }: { data: Data }) {
  const [size, setSize] = useState(
    data.pencereler.find((w) => w.n === 10)?.n ?? data.pencereler[0]!.n,
  );
  const [scenario, setScenario] = useState<Scenario>("normal");
  const [goals, setGoals] = useState<Goal[] | null>(null);
  const win = data.pencereler.find((w) => w.n === size) ?? data.pencereler[0]!;
  const result = useMemo(() => simulate(win.ev, win.dep, scenario), [win, scenario]);

  const scenarios: [Scenario, string][] = [
    ["normal", "Normal"],
    ["ev", `İlk gol ${data.ev}`],
    ["dep", `İlk gol ${data.dep}`],
  ];

  return (
    <>
      <div className="space-y-2">
        <p className="text-sm font-bold">Form için son maç sayısı</p>
        <div className="grid grid-cols-4 gap-2">
          {data.pencereler.map((w) => (
            <Button
              key={w.n}
              variant={size === w.n ? "default" : "outline"}
              aria-pressed={size === w.n}
              onClick={() => {
                setSize(w.n);
                setGoals(null);
              }}
            >
              {w.n}
            </Button>
          ))}
        </div>
        <p className="text-sm font-bold">Senaryo</p>
        <div className="grid gap-2 sm:grid-cols-3">
          {scenarios.map(([value, label]) => (
            <Button
              key={value}
              variant={scenario === value ? "default" : "outline"}
              aria-pressed={scenario === value}
              className="h-auto whitespace-normal"
              onClick={() => {
                setScenario(value);
                setGoals(null);
              }}
            >
              {label}
            </Button>
          ))}
        </div>
      </div>

      <Scene data={data} goals={goals} />
      <Button
        className="w-full font-bold"
        onClick={() => setGoals(playMatch(win.ev, win.dep, scenario))}
      >
        {goals ? "Yeniden oynat" : "Maçı oynat"}
      </Button>
      <p className="text-xs text-muted-foreground">
        Sahnedeki maç olası sonuçlardan yalnız biridir. Tahmin, aşağıdaki denemelerin toplamıdır.
      </p>

      <div className="space-y-2 rounded-xl border border-border bg-card p-4">
        <p className="font-bold">{num(result.trials)} denemenin sonucu</p>
        <Bar label={`${data.ev} kazanır`} value={result.home} />
        <Bar label="Beraberlik" value={result.draw} />
        <Bar label={`${data.dep} kazanır`} value={result.away} />
        <Bar label="1,5 Üst" value={result.over15} />
        <Bar label="2,5 Üst" value={result.over25} />
        <Bar label="3,5 Üst" value={result.over35} />
        <Bar label="Karşılıklı gol var" value={result.btts} />
        <p className="pt-2 text-sm font-bold">En olası skorlar</p>
        <div className="grid grid-cols-5 gap-2 text-center">
          {result.scores.map((s) => (
            <div key={s.score} className="rounded-md border border-border py-1">
              <p className="font-bold tabular-nums">{s.score}</p>
              <p className="text-xs text-muted-foreground">%{num(s.pct)}</p>
            </div>
          ))}
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        Beklenen gol: {data.ev} {num(win.ev, 2)} · {data.dep} {num(win.dep, 2)}.{" "}
        {win.form
          ? `Oranlar ve form (${win.ev_mac} / ${win.dep_mac} maç) kullanıldı.`
          : "Yeterli form yok; yalnız oranlar kullanıldı."}{" "}
        Kadro, sakatlık ve oyuncu verisi hesaba katılmaz. Senaryoda ilk gol 20. dakikada sayılır.
      </p>
    </>
  );
}

function Page() {
  const { mac } = Route.useSearch();
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!mac) return;
    let active = true;
    setData(null);
    setError("");
    let key = "";
    try {
      key = localStorage.getItem(KEY) ?? "";
    } catch {
      /* depolama kapalı */
    }
    fetch(`${API}/mac/${mac}/simulasyon`, { headers: { "X-Api-Key": key } })
      .then(async (res) => {
        if (res.status === 401) throw new Error("Erişim anahtarı eksik ya da hatalı.");
        if (res.status === 422) throw new Error("Bu maç için yeterli oran ve form verisi yok.");
        if (!res.ok) throw new Error(`Sunucu hatası (${res.status})`);
        const body = (await res.json()) as Data;
        if (active) setData(body);
      })
      .catch((e: unknown) => {
        if (active) setError(e instanceof Error ? e.message : "Sunucuya ulaşılamadı.");
      });
    return () => {
      active = false;
    };
  }, [mac]);

  return (
    <>
      <PageHeader
        eyebrow="Storm"
        title="Maç Simülasyonu"
        description="Maçı sanal olarak oynatın."
      />
      <section className="mx-auto w-full max-w-2xl space-y-4 px-4 py-6 sm:px-6">
        {!mac && <p className="text-sm">Bültenden bir maç seçip Simülasyon'a basın.</p>}
        {mac && !data && !error && <p className="text-sm text-muted-foreground">Hazırlanıyor…</p>}
        {error && <p className="text-sm text-destructive">{error}</p>}
        {data && <Simulator key={mac} data={data} />}
        {data && mac && <Absences macId={mac} home={data.ev} away={data.dep} />}
        <Button asChild variant="outline">
          <Link to="/bulten">Bültene dön</Link>
        </Button>
      </section>
    </>
  );
}

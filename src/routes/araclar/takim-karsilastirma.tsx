import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/site/PageHeader";
import {
  box,
  Choice,
  Form,
  GoalChart,
  Matches,
  result,
  SIZES,
  stats,
  TeamPicker,
  type Team,
} from "@/components/site/TeamTools";
import { pageHead } from "@/data/site";
import { useApi, type TeamMatch } from "@/lib/real-data";

export const Route = createFileRoute("/araclar/takim-karsilastirma")({
  head: () => pageHead("Takım Karşılaştırma", "İki takımı istatistiklerle yan yana görün."),
  component: Page,
});

type Odds = Record<string, number | string | null> | null;
type Fixture = { id: number; tarih: string; ev: string; dep: string };
type Detail = {
  ev: string;
  dep: string;
  ev_id?: number | null;
  dep_id?: number | null;
  acilis: Odds;
  kapanis: Odds;
};

function Bulletin({ value, set }: { value: number; set: (id: number) => void }) {
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" });
  const { data, error } = useApi<{ maclar: Fixture[] }>(`/maclar?bas=${today}&limit=1000`);
  return (
    <div className={`${box} space-y-2`}>
      <p className="text-sm font-bold">Bültenden maç seç</p>
      <select
        aria-label="Bültenden maç seç"
        className="w-full rounded-md border border-border bg-background px-3 py-2"
        value={value || ""}
        onChange={(e) => set(Number(e.target.value))}
      >
        <option value="">{data ? "Bugünün maçları" : (error ?? "Yükleniyor…")}</option>
        {data?.maclar.map((m) => (
          <option key={m.id} value={m.id}>
            {new Date(m.tarih).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}{" "}
            {m.ev} – {m.dep}
          </option>
        ))}
      </select>
    </div>
  );
}

function Page() {
  const [a, setA] = useState<Team | null>(null);
  const [b, setB] = useState<Team | null>(null);
  const one = useApi<TeamMatch[]>(a ? `/takim?id=${a.id}` : "");
  const two = useApi<TeamMatch[]>(b ? `/takim?id=${b.id}` : "");
  const [n, setN] = useState(15);
  const [match, setMatch] = useState(0);
  const detail = useApi<Detail>(match ? `/mac/${match}` : "");
  const d = detail.data;
  useEffect(() => {
    if (!d) return;
    setA(d.ev_id ? { id: d.ev_id, name: d.ev } : null);
    setB(d.dep_id ? { id: d.dep_id, name: d.dep } : null);
  }, [d]);
  const odds = d && a?.id === d.ev_id && b?.id === d.dep_id ? (d.kapanis ?? d.acilis) : null;
  const x = (one.data ?? []).slice(0, n);
  const y = (two.data ?? []).slice(0, n);
  const home = (one.data ?? []).filter((m) => m.evde).slice(0, n);
  const away = (two.data ?? []).filter((m) => !m.evde).slice(0, n);
  const awayStats = stats(away);
  const right = stats(y);
  const h2h = (one.data ?? []).filter((m) => (m.evde ? m.dep_ad : m.ev_ad) === b?.name);
  const won = (r: string) => h2h.filter((m) => result(m) === r).length;
  const goalAvg = h2h.length ? h2h.reduce((t, m) => t + m.skor_ev + m.skor_dep, 0) / h2h.length : 0;
  const error = one.error ?? two.error;
  return (
    <>
      <PageHeader
        eyebrow="İstatistik & Maçlar"
        title="Takım Karşılaştırma"
        description="İki takımın son 5, 10 ya da 15 maçı ve aralarındaki maçlar."
      />
      <div className="mx-auto max-w-3xl space-y-4 px-4 py-6">
        <Bulletin value={match} set={setMatch} />
        <TeamPicker label="Ev sahibi takım" value={a} onPick={setA} />
        <TeamPicker label="Deplasman takımı" value={b} onPick={setB} />
        {error && <p className="text-down">{error}</p>}
        {a && b && !error && (!one.data || !two.data) && (
          <p className="text-foreground">Yükleniyor…</p>
        )}
        {a && b && one.data && two.data && (
          <>
            <Choice items={SIZES} value={n} set={setN} />
            <section className={`${box} grid grid-cols-2 gap-3 text-center`}>
              {(
                [
                  [a, x],
                  [b, y],
                ] as const
              ).map(([team, list], i) => {
                const st = stats(list);
                return (
                  <div key={i} className="space-y-1">
                    <b className={i ? "text-up" : "text-brand"}>{team.name}</b>
                    <p className="text-3xl font-bold">%{st[0]![1]}</p>
                    <p className="text-xs text-muted-foreground">galibiyet · {list.length} maç</p>
                    <p className="text-sm">
                      Gol {st[2]![1]} – {st[3]![1]}
                    </p>
                    <div className="flex justify-center">
                      <Form list={list.slice(0, 5)} />
                    </div>
                  </div>
                );
              })}
              {odds && (
                <p className="col-span-2 text-sm">
                  Oranlar: 1 <b>{odds["ms1"] ?? "–"}</b> · X <b>{odds["msx"] ?? "–"}</b> · 2{" "}
                  <b>{odds["ms2"] ?? "–"}</b>
                </p>
              )}
            </section>
            <section className={`${box} space-y-3 text-sm`}>
              <p className="flex justify-between gap-2 font-bold">
                <span className="text-brand">{a.name}</span>
                <span className="text-right text-up">{b.name}</span>
              </p>
              {stats(x).map(([label, v, unit], i) => {
                const w = right[i]![1];
                const share = v + w ? (100 * v) / (v + w) : 50;
                return (
                  <div key={label}>
                    <p className="flex justify-between">
                      <b>
                        {unit}
                        {v}
                      </b>
                      <span>{label}</span>
                      <b>
                        {unit}
                        {w}
                      </b>
                    </p>
                    <div className="flex h-2 overflow-hidden rounded bg-up">
                      <div className="bg-primary" style={{ width: `${share}%` }} />
                    </div>
                  </div>
                );
              })}
            </section>
            {(
              [
                [a, x],
                [b, y],
              ] as const
            ).map(([team, list], i) => (
              <section key={i} className={`${box} space-y-3`}>
                <b>{team.name}</b>
                <Form list={list} />
                <GoalChart list={list} />
              </section>
            ))}
            <section className={`${box} text-sm`}>
              <b>
                İç saha ({home.length} maç) · Deplasman ({away.length} maç)
              </b>
              {stats(home).map(([label, v, unit], i) => (
                <p key={label} className="flex justify-between border-b border-border py-1">
                  <b className="text-brand">
                    {unit}
                    {v}
                  </b>
                  <span>{label}</span>
                  <b className="text-up">
                    {unit}
                    {awayStats[i]![1]}
                  </b>
                </p>
              ))}
            </section>
            <section className={box}>
              <b>Aralarındaki maçlar</b>
              {h2h.length > 0 && (
                <p className="text-sm">
                  {h2h.length} maç · {a.name} {won("G")} · beraberlik {won("B")} · {b.name}{" "}
                  {won("M")} · maç başı {goalAvg.toFixed(2)} gol
                </p>
              )}
              {h2h.length ? (
                <Matches list={h2h.slice(0, 15)} />
              ) : (
                <p className="text-sm text-muted-foreground">Arşivde yok.</p>
              )}
            </section>
          </>
        )}
      </div>
    </>
  );
}

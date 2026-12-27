import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/site/PageHeader";
import {
  box,
  Form,
  GoalChart,
  Matches,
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

function Page() {
  const [a, setA] = useState<Team | null>(null);
  const [b, setB] = useState<Team | null>(null);
  const one = useApi<TeamMatch[]>(a ? `/takim?id=${a.id}` : "");
  const two = useApi<TeamMatch[]>(b ? `/takim?id=${b.id}` : "");
  const x = (one.data ?? []).slice(0, 10);
  const y = (two.data ?? []).slice(0, 10);
  const right = stats(y);
  const h2h = (one.data ?? [])
    .filter((m) => (m.evde ? m.dep_ad : m.ev_ad) === b?.name)
    .slice(0, 10);
  const error = one.error ?? two.error;
  return (
    <>
      <PageHeader
        eyebrow="İstatistik & Maçlar"
        title="Takım Karşılaştırma"
        description="İki takımın son 10 maçı ve aralarındaki maçlar."
      />
      <div className="mx-auto max-w-3xl space-y-4 px-4 py-6">
        <TeamPicker label="1. takımı ara" value={a} onPick={setA} />
        <TeamPicker label="2. takımı ara" value={b} onPick={setB} />
        {error && <p className="text-down">{error}</p>}
        {a && b && !error && (!one.data || !two.data) && (
          <p className="text-foreground">Yükleniyor…</p>
        )}
        {a && b && one.data && two.data && (
          <>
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
            <section className={box}>
              <b>Aralarındaki maçlar</b>
              {h2h.length ? (
                <Matches list={h2h} />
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

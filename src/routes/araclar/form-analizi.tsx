import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/site/PageHeader";
import {
  box,
  Choice,
  Form,
  GoalChart,
  Matches,
  stats,
  TeamPicker,
  type Team,
} from "@/components/site/TeamTools";
import { pageHead } from "@/data/site";
import { useApi, type TeamMatch } from "@/lib/real-data";

export const Route = createFileRoute("/araclar/form-analizi")({
  head: () => pageHead("Form Analizi", "Takımların son maçlardaki iç saha ve deplasman formu."),
  component: Page,
});

function Page() {
  const [team, setTeam] = useState<Team | null>(null);
  const [side, setSide] = useState(0);
  const [n, setN] = useState(10);
  const { data, error } = useApi<TeamMatch[]>(team ? `/takim?id=${team.id}` : "");
  const list = (data ?? []).filter((m) => !side || m.evde === (side === 1)).slice(0, n);
  return (
    <>
      <PageHeader
        eyebrow="İstatistik & Maçlar"
        title="Form Analizi"
        description="Son maç formu, gol grafiği ve oranlar."
      />
      <div className="mx-auto max-w-3xl space-y-4 px-4 py-6">
        <TeamPicker label="Takım ara" value={team} onPick={setTeam} />
        {error && <p className="text-down">{error}</p>}
        {team && !data && !error && <p className="text-foreground">Yükleniyor…</p>}
        {team && data && (
          <>
            <Choice
              items={[
                [0, "Tümü"],
                [1, "İç saha"],
                [2, "Deplasman"],
              ]}
              value={side}
              set={setSide}
            />
            <Choice
              items={[
                [5, "Son 5"],
                [10, "Son 10"],
                [20, "Son 20"],
              ]}
              value={n}
              set={setN}
            />
            <section className={`${box} space-y-3`}>
              <Form list={list} />
              <GoalChart list={list} />
            </section>
            <section className={`${box} space-y-2 text-sm`}>
              {stats(list).map(([label, v, unit]) => (
                <div key={label}>
                  <p className="flex justify-between">
                    <span>{label}</span>
                    <b>
                      {unit}
                      {v}
                    </b>
                  </p>
                  <div className="h-2 rounded bg-muted">
                    <div
                      className="h-2 rounded bg-primary"
                      style={{ width: `${unit ? v : Math.min(100, v * 25)}%` }}
                    />
                  </div>
                </div>
              ))}
            </section>
            <section className={box}>
              <Matches list={list} />
            </section>
          </>
        )}
      </div>
    </>
  );
}

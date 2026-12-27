import { useCallback, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/site/PageHeader";
import {
  box,
  Choice,
  Form,
  GoalChart,
  Matches,
  Markets,
  useBulletin,
  SIZES,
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
  const [pair, setPair] = useState<Team[]>([]);
  const onTeams = useCallback((h: Team | null, w: Team | null) => {
    setPair([h, w].filter((t): t is Team => t !== null));
    setTeam(h ?? w);
  }, []);
  const { picker, detail } = useBulletin(onTeams);
  const [side, setSide] = useState(0);
  const [n, setN] = useState(15);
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
        {picker}
        {pair.length === 2 && team && (
          <Choice
            items={pair.map((t): [number, string] => [t.id, t.name])}
            value={team.id}
            set={(id) => setTeam(pair.find((t) => t.id === id) ?? null)}
          />
        )}
        <TeamPicker
          label="Takım seç"
          value={team}
          onPick={(t) => {
            setTeam(t);
            setPair([]);
          }}
        />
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
            <Choice items={SIZES} value={n} set={setN} />
            <p className="text-xs text-muted-foreground">{list.length} maç hesaba katıldı</p>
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
            <Markets
              columns={[{ label: `Son ${n}`, list, away: team.id === detail?.dep_id }]}
              odds={
                team.id === detail?.ev_id || team.id === detail?.dep_id
                  ? (detail?.kapanis ?? detail?.acilis)
                  : null
              }
            />
            <section className={box}>
              <Matches list={list} />
            </section>
          </>
        )}
      </div>
    </>
  );
}

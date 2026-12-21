import { createFileRoute, Link, notFound, type ErrorComponentProps } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { FormBadge } from "@/components/site/FormBadge";
import { PageHeader } from "@/components/site/PageHeader";
import { getTeam } from "@/data/football";
import { BRAND } from "@/data/site";
import type { SideStats } from "@/lib/football-stats";
import { formatAvg, formatDate, formatShare } from "@/lib/format";

export const Route = createFileRoute("/araclar/takim-istatistikleri_/$takim")({
  loader: ({ params }) => {
    const team = getTeam(params.takim);
    if (!team) throw notFound();
    return { name: team.name, league: team.league };
  },
  head: ({ loaderData }) => {
    if (!loaderData) {
      return { meta: [{ title: `Takım bulunamadı | ${BRAND}` }, { name: "robots", content: "noindex" }] };
    }
    const title = `${loaderData.name} İstatistikleri | ${BRAND}`;
    const description = `${loaderData.name} (${loaderData.league}) galibiyet oranı, son 5 maç formu, iç saha / deplasman karnesi ve son maç skorları.`;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
      ],
    };
  },
  component: Page,
  notFoundComponent: Missing,
  errorComponent: Failed,
});

function Missing() {
  return (
    <div className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center px-4 py-24 text-center">
      <h1 className="font-display text-5xl font-bold text-foreground">Takım bulunamadı</h1>
      <p className="mt-3 text-sm text-muted-foreground">Aradığınız takım listemizde yok.</p>
      <Button asChild className="mt-6">
        <Link to="/araclar/takim-istatistikleri">Tüm takımlara dön</Link>
      </Button>
    </div>
  );
}

function Failed({ error }: ErrorComponentProps) {
  console.error(error);
  return (
    <div className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center px-4 py-24 text-center">
      <h1 className="font-display text-5xl font-bold text-foreground">Sayfa yüklenemedi</h1>
      <Button asChild className="mt-6">
        <Link to="/araclar/takim-istatistikleri">Tüm takımlara dön</Link>
      </Button>
    </div>
  );
}

const COMPARE: { label: string; value: (s: SideStats) => string }[] = [
  { label: "Maç", value: (s) => String(s.played) },
  { label: "Galibiyet", value: (s) => String(s.won) },
  { label: "Beraberlik", value: (s) => String(s.drawn) },
  { label: "Mağlubiyet", value: (s) => String(s.lost) },
  { label: "Attığı gol", value: (s) => String(s.gf) },
  { label: "Yediği gol", value: (s) => String(s.ga) },
  { label: "Galibiyet oranı", value: (s) => formatShare(s.winPct) },
  { label: "Maç başına gol", value: (s) => formatAvg(s.goalsAvg) },
];

function Page() {
  const { takim } = Route.useParams();
  const team = getTeam(takim);
  if (!team) return <Missing />;
  const { total, home, away, last5, recent } = team.stats;

  return (
    <>
      <PageHeader
        eyebrow="Takım İstatistikleri"
        title={team.name}
        description={`${team.league} · ${team.country} · ${total.played} maç`}
      >
        <Button asChild variant="outline">
          <Link to="/araclar/takim-istatistikleri">← Tüm takımlar</Link>
        </Button>
      </PageHeader>

      <section className="mx-auto w-full max-w-5xl px-4 py-12 sm:px-6">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border bg-card p-5 sm:p-6">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Galibiyet Oranı
            </h2>
            <p className="mt-2 font-display text-6xl font-bold text-brand">{formatShare(total.winPct)}</p>
            <div
              role="progressbar"
              aria-label="Galibiyet oranı"
              aria-valuenow={total.winPct}
              aria-valuemin={0}
              aria-valuemax={100}
              className="mt-3 h-2.5 overflow-hidden rounded-full bg-muted"
            >
              <div className="h-full rounded-full bg-primary" style={{ width: `${total.winPct}%` }} />
            </div>
            <dl className="mt-5 grid grid-cols-4 gap-2 border-t pt-4 text-center">
              {[
                { label: "Galibiyet", value: total.won },
                { label: "Beraberlik", value: total.drawn },
                { label: "Mağlubiyet", value: total.lost },
                { label: "Gol (A–Y)", value: `${total.gf}–${total.ga}` },
              ].map((x) => (
                <div key={x.label} className="min-w-0">
                  <dd className="font-mono text-lg font-bold tabular-nums text-card-foreground">{x.value}</dd>
                  <dt className="truncate text-[11px] text-muted-foreground">{x.label}</dt>
                </div>
              ))}
            </dl>
          </div>

          <div className="rounded-2xl border bg-card p-5 sm:p-6">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Son 5 Maç
            </h2>
            <div className="mt-4 flex gap-2">
              {last5.map((o, i) => (
                <FormBadge key={i} outcome={o} />
              ))}
            </div>
            <p className="mt-3 text-xs text-muted-foreground">En yeni maç solda.</p>
            <dl className="mt-5 grid grid-cols-3 gap-2 border-t pt-4 text-center">
              {[
                { label: "Galibiyet", value: last5.filter((o) => o === "G").length },
                { label: "Beraberlik", value: last5.filter((o) => o === "B").length },
                { label: "Mağlubiyet", value: last5.filter((o) => o === "M").length },
              ].map((x) => (
                <div key={x.label}>
                  <dd className="font-mono text-lg font-bold tabular-nums text-card-foreground">{x.value}</dd>
                  <dt className="text-[11px] text-muted-foreground">{x.label}</dt>
                </div>
              ))}
            </dl>
          </div>
        </div>

        <h2 className="mt-12 font-display text-3xl font-bold text-foreground">İç saha / Deplasman</h2>
        <div className="mt-5 overflow-hidden rounded-2xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-5">
                  <span className="sr-only">Ölçüt</span>
                </TableHead>
                <TableHead className="text-right">İç Saha</TableHead>
                <TableHead className="pr-5 text-right">Deplasman</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {COMPARE.map((c) => (
                <TableRow key={c.label}>
                  <TableCell className="pl-5 text-muted-foreground">{c.label}</TableCell>
                  <TableCell className="text-right font-mono font-bold tabular-nums text-card-foreground">
                    {c.value(home)}
                  </TableCell>
                  <TableCell className="pr-5 text-right font-mono font-bold tabular-nums text-card-foreground">
                    {c.value(away)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        <h2 className="mt-12 font-display text-3xl font-bold text-foreground">Son maçlar</h2>
        <ul className="mt-5 divide-y overflow-hidden rounded-2xl border bg-card">
          {recent.map((m) => {
            const homeName = m.atHome ? team.name : m.opponent;
            const awayName = m.atHome ? m.opponent : team.name;
            const hg = m.atHome ? m.gf : m.ga;
            const ag = m.atHome ? m.ga : m.gf;
            return (
              <li key={m.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-5 py-3.5">
                <div className="min-w-0">
                  <p className="truncate text-sm text-card-foreground">
                    <span className={m.atHome ? "font-bold" : "text-muted-foreground"}>{homeName}</span>
                    <span className="mx-2 font-mono font-bold tabular-nums text-brand">
                      {hg} – {ag}
                    </span>
                    <span className={m.atHome ? "text-muted-foreground" : "font-bold"}>{awayName}</span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatDate(m.date)} · {m.atHome ? "İç saha" : "Deplasman"}
                  </p>
                </div>
                <FormBadge outcome={m.outcome} />
              </li>
            );
          })}
        </ul>
        <p className="mt-4 text-xs text-muted-foreground">Maç sonuçları örnek veridir.</p>
      </section>
    </>
  );
}

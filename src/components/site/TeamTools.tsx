import { useEffect, useRef, useState } from "react";
import { useApi, type TeamMatch } from "@/lib/real-data";

export const box = "rounded-xl border border-border bg-card p-4 text-foreground";
export type Team = { id: number; name: string };
type Row = [number, string, number, string | null];

type League = { lig_kodu: string | number | null; ad: string | null; ulke: string | null };
const field = "w-full rounded-md border border-border bg-background px-3 py-2 text-foreground";

export const SIZES: [number, string][] = [
  [5, "Son 5"],
  [10, "Son 10"],
  [15, "Son 15"],
];

export function TeamPicker(props: {
  label: string;
  value: Team | null;
  onPick: (t: Team | null) => void;
}) {
  const [q, setQ] = useState("");
  const teams = useApi<Row[]>("/takim-dizini");
  const leagues = useApi<League[]>("/lig-listesi");
  const [country, setCountry] = useState("");
  const [league, setLeague] = useState("");
  const needle = q.trim().toLocaleLowerCase("tr");
  const hits =
    needle.length < 2
      ? []
      : (teams.data ?? [])
          .filter((r) => r[1].toLocaleLowerCase("tr").includes(needle))
          .sort((a, b) => b[2] - a[2])
          .slice(0, 8);
  const used = new Set((teams.data ?? []).map((r) => String(r[3])));
  const open = (leagues.data ?? []).filter((l) => used.has(String(l.lig_kodu)));
  const countries = [...new Set(open.map((l) => l.ulke || "Diğer"))].sort((a, b) =>
    a.localeCompare(b, "tr"),
  );
  const inCountry = open
    .filter((l) => (l.ulke || "Diğer") === country)
    .sort((a, b) => (a.ad ?? "").localeCompare(b.ad ?? "", "tr"));
  const inLeague = (teams.data ?? [])
    .filter((r) => league && String(r[3]) === league)
    .sort((a, b) => a[1].localeCompare(b[1], "tr"));
  if (props.value)
    return (
      <div className={`${box} flex justify-between gap-2`}>
        <b>{props.value.name}</b>
        <button className="text-sm text-brand" onClick={() => props.onPick(null)}>
          Değiştir
        </button>
      </div>
    );
  return (
    <div className={`${box} space-y-2`}>
      <p className="text-sm font-bold">{props.label}</p>
      <select
        aria-label="Ülke"
        className={field}
        value={country}
        onChange={(e) => {
          setCountry(e.target.value);
          setLeague("");
        }}
      >
        <option value="">Ülke seç</option>
        {countries.map((c) => (
          <option key={c}>{c}</option>
        ))}
      </select>
      <select
        aria-label="Lig"
        className={field}
        value={league}
        disabled={!country}
        onChange={(e) => setLeague(e.target.value)}
      >
        <option value="">Lig seç</option>
        {inCountry.map((l) => (
          <option key={String(l.lig_kodu)} value={String(l.lig_kodu)}>
            {l.ad}
          </option>
        ))}
      </select>
      <select
        aria-label="Takım"
        className={field}
        value=""
        disabled={!league}
        onChange={(e) => {
          const r = inLeague.find((x) => String(x[0]) === e.target.value);
          if (r) props.onPick({ id: r[0], name: r[1] });
        }}
      >
        <option value="">Takım seç</option>
        {inLeague.map((r) => (
          <option key={r[0]} value={r[0]}>
            {r[1]}
          </option>
        ))}
      </select>
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="veya takım adı yaz"
        aria-label={props.label}
        className="w-full rounded-md border border-border bg-background px-3 py-2"
      />
      {teams.error && <p className="text-sm text-down">{teams.error}</p>}
      {needle.length >= 2 && !teams.data && !teams.error && <p className="text-sm">Yükleniyor…</p>}
      {hits.map((r) => (
        <button
          key={r[0]}
          className="block w-full border-b border-border py-2 text-left text-sm"
          onClick={() => {
            props.onPick({ id: r[0], name: r[1] });
            setQ("");
          }}
        >
          {r[1]} <span className="text-muted-foreground">({r[2]} maç)</span>
        </button>
      ))}
    </div>
  );
}

const goals = (m: TeamMatch) =>
  (m.evde ? [m.skor_ev, m.skor_dep] : [m.skor_dep, m.skor_ev]) as [number, number];
export const result = (m: TeamMatch) => {
  const [a, b] = goals(m);
  return a > b ? "G" : a < b ? "M" : "B";
};

export function stats(list: TeamMatch[]): [string, number, string][] {
  const n = list.length || 1;
  const pct = (f: (m: TeamMatch) => boolean) => Math.round((100 * list.filter(f).length) / n);
  const avg = (i: 0 | 1) => Math.round((100 * list.reduce((s, m) => s + goals(m)[i], 0)) / n) / 100;
  return [
    ["Galibiyet", pct((m) => result(m) === "G"), "%"],
    ["Beraberlik", pct((m) => result(m) === "B"), "%"],
    ["Attığı gol (ort.)", avg(0), ""],
    ["Yediği gol (ort.)", avg(1), ""],
    ["2,5 Üst", pct((m) => m.skor_ev + m.skor_dep > 2), "%"],
    ["KG Var", pct((m) => m.skor_ev > 0 && m.skor_dep > 0), "%"],
    ["Gol yemediği", pct((m) => goals(m)[1] === 0), "%"],
  ];
}

const tone = { G: "bg-up/20 text-up", B: "bg-muted", M: "bg-down/20 text-down" };

export function Form({ list }: { list: TeamMatch[] }) {
  return (
    <div className="flex flex-wrap gap-1">
      {list.map((m, i) => (
        <span key={i} className={`w-6 rounded text-center text-sm font-bold ${tone[result(m)]}`}>
          {result(m)}
        </span>
      ))}
    </div>
  );
}

export function GoalChart({ list }: { list: TeamMatch[] }) {
  const old = [...list].reverse();
  const max = Math.max(1, ...old.flatMap(goals));
  return (
    <div>
      <div className="flex h-28 items-end gap-1">
        {old.map((m, i) => (
          <div key={i} className="flex h-full flex-1 items-end gap-px">
            {goals(m).map((g, j) => (
              <div
                key={j}
                title={String(g)}
                className={`flex-1 ${j ? "bg-down" : "bg-up"}`}
                style={{ height: `${Math.max(3, (100 * g) / max)}%` }}
              />
            ))}
          </div>
        ))}
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        Soldan sağa eskiden yeniye · yeşil attığı, kırmızı yediği
      </p>
    </div>
  );
}

export function Matches({ list }: { list: TeamMatch[] }) {
  return (
    <ul className="divide-y divide-border text-sm">
      {list.map((m, i) => (
        <li key={i} className="flex justify-between gap-2 py-2">
          <span>
            {m.ev_ad} – {m.dep_ad}
            <span className="block text-xs text-muted-foreground">
              {new Date(m.tarih).toLocaleDateString("tr-TR")} {m.lig ? `· ${m.lig}` : ""}
            </span>
          </span>
          <b className="shrink-0">
            {m.skor_ev}-{m.skor_dep}
          </b>
        </li>
      ))}
    </ul>
  );
}

export function Choice<T extends string | number>(props: {
  items: [T, string][];
  value: T;
  set: (v: T) => void;
}) {
  return (
    <div className="flex gap-2">
      {props.items.map(([v, label]) => (
        <button
          key={v}
          onClick={() => props.set(v)}
          className={`rounded-md border px-3 py-2 text-sm font-semibold ${v === props.value ? "border-primary text-brand" : "border-border text-foreground"}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

type Odds = Record<string, number | string | null> | null;
export type Detail = {
  ev: string;
  dep: string;
  ev_id?: number | null;
  dep_id?: number | null;
  acilis: Odds;
  kapanis: Odds;
};

/** Bugünün bülteninden maç seçer; iki takımı ve oranları döndürür. */
export function useBulletin(onTeams: (home: Team | null, away: Team | null) => void) {
  const [match, setMatch] = useState(0);
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" });
  const list = useApi<{ maclar: { id: number; tarih: string; ev: string; dep: string }[] }>(
    `/maclar?bas=${today}&limit=1000`,
  );
  const detail = useApi<Detail>(match ? `/mac/${match}` : "");
  const d = detail.data;
  const done = useRef<Detail | undefined>(undefined);
  useEffect(() => {
    if (!d || done.current === d) return;
    done.current = d;
    onTeams(
      d.ev_id ? { id: d.ev_id, name: d.ev } : null,
      d.dep_id ? { id: d.dep_id, name: d.dep } : null,
    );
  }, [d, onTeams]);
  const missing = d && (!d.ev_id || !d.dep_id);
  const picker = (
    <div className={`${box} space-y-2`}>
      <p className="text-sm font-bold">Bültenden maç seç</p>
      <select
        aria-label="Bültenden maç seç"
        className={field}
        value={match || ""}
        onChange={(e) => setMatch(Number(e.target.value))}
      >
        <option value="">{list.data ? "Bugünün maçları" : (list.error ?? "Yükleniyor…")}</option>
        {list.data?.maclar.map((m) => (
          <option key={m.id} value={m.id}>
            {new Date(m.tarih).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}{" "}
            {m.ev} – {m.dep}
          </option>
        ))}
      </select>
      {match > 0 && !d && <p className="text-sm">{detail.error ?? "Maç bilgisi alınıyor…"}</p>}
      {missing && (
        <p className="text-sm text-down">Takımlardan biri arşivde bulunamadı, listeden seçin.</p>
      )}
    </div>
  );
  return { picker, detail: d };
}

const MARKETS: [string, string, (ev: number, dep: number) => boolean][] = [
  ["MS 1", "ms1", (a, b) => a > b],
  ["MS X", "msx", (a, b) => a === b],
  ["MS 2", "ms2", (a, b) => a < b],
  ["1,5 Üst", "au15_ust", (a, b) => a + b > 1],
  ["1,5 Alt", "au15_alt", (a, b) => a + b < 2],
  ["2,5 Üst", "au25_ust", (a, b) => a + b > 2],
  ["2,5 Alt", "au25_alt", (a, b) => a + b < 3],
  ["3,5 Üst", "au35_ust", (a, b) => a + b > 3],
  ["3,5 Alt", "au35_alt", (a, b) => a + b < 4],
  ["KG Var", "kg_var", (a, b) => a > 0 && b > 0],
  ["KG Yok", "kg_yok", (a, b) => a === 0 || b === 0],
];

/** away: liste deplasman takımınındır; MS 1 ilk takımın kazanması demektir. */
export type Column = { label: string; list: TeamMatch[]; away?: boolean };

export function Markets({ columns, odds }: { columns: Column[]; odds?: Odds }) {
  return (
    <section className={`${box} space-y-2`}>
      <b>Pazar analizi</b>
      <div className="overflow-x-auto">
        <table className="w-full text-center text-sm tabular-nums">
          <thead className="text-xs text-muted-foreground">
            <tr>
              <th className="text-left">Pazar</th>
              {columns.map((c) => (
                <th key={c.label}>
                  {c.label} ({c.list.length})
                </th>
              ))}
              {odds && <th>Oran</th>}
              {odds && <th>Fark</th>}
            </tr>
          </thead>
          <tbody>
            {MARKETS.map(([label, key, hit]) => {
              const values = columns.map((c) => {
                if (!c.list.length) return null;
                const n = c.list.filter((m) => {
                  const [own, other] = m.evde ? [m.skor_ev, m.skor_dep] : [m.skor_dep, m.skor_ev];
                  return c.away ? hit(other, own) : hit(own, other);
                }).length;
                return Math.round((100 * n) / c.list.length);
              });
              const known = values.filter((v): v is number => v !== null);
              const odd = Number(odds?.[key]);
              const diff =
                odd > 1 && known.length
                  ? Math.round(known.reduce((a, b) => a + b, 0) / known.length - 100 / odd)
                  : null;
              return (
                <tr key={key} className="border-t border-border">
                  <td className="py-1 text-left">{label}</td>
                  {values.map((v, i) => (
                    <td key={i}>{v === null ? "–" : `%${v}`}</td>
                  ))}
                  {odds && <td>{odd > 1 ? odd.toFixed(2) : "–"}</td>}
                  {odds && (
                    <td className={diff === null ? "" : diff > 0 ? "text-up" : "text-down"}>
                      {diff === null ? "–" : `${diff > 0 ? "+" : ""}${diff}`}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {odds && (
        <p className="text-xs text-muted-foreground">
          Fark: geçmiş sıklık ortalaması eksi oranın ima ettiği olasılık (puan, marj dahil). Tahmin
          ya da öneri değildir.
        </p>
      )}
    </section>
  );
}

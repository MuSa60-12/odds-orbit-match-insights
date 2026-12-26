import { useState, type CSSProperties, type ReactNode } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { pageHead } from "@/data/site";
import { useApi, useSummary, type TeamMatch } from "@/lib/real-data";

export const Route = createFileRoute("/araclar/mac-analizleri")({
  validateSearch: (s: Record<string, unknown>): { mac?: number; gun?: number } => ({
    ...(Number(s["mac"]) ? { mac: Number(s["mac"]) } : {}),
    ...(Number(s["gun"]) ? { gun: Number(s["gun"]) } : {}),
  }),
  head: () => pageHead("Maç Analizleri", "Maçların oran tabloları ve takımların son maçları."),
  component: Page,
});

type Odds = Record<string, number | string | null> | null;
interface Match {
  id: number;
  tarih: string;
  lig_kodu: string | number | null;
  ev: string;
  dep: string;
  skor: [number, number] | null;
  acilis: Odds;
  kapanis: Odds;
}
interface League {
  lig_kodu: string | number | null;
  ad: string | null;
  ulke: string | null;
}
interface Detail extends Match {
  ev_id?: number | null;
  dep_id?: number | null;
  iy: [number, number] | null;
  lig_ad: string | null;
  lig_ulke: string | null;
  pazarlar: {
    tip: number;
    ad: string;
    satirlar: { sov: string; sonuclar: { no: number; ad: string | null; oran: number }[] }[];
  }[];
}

const box = "rounded-xl border border-border bg-card p-4 text-foreground";
const TZ = "Europe/Istanbul";
const DAYS = [-1, 0, 1, 2, 3];

const day = (offset: number) =>
  new Date(Date.now() + offset * 86400000).toLocaleDateString("en-CA", { timeZone: TZ });
const dayLabel = (o: number) =>
  o === -1
    ? "Dün"
    : o === 0
      ? "Bugün"
      : o === 1
        ? "Yarın"
        : new Date(day(o)).toLocaleDateString("tr-TR", { day: "numeric", month: "short" });
const time = (t: string) =>
  new Date(t).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit", timeZone: TZ });
const odd = (o: Odds, k: string) => {
  const v = Number(o?.[k]);
  return v > 1 ? v.toFixed(2) : "–";
};

const THEME = {
  "--background": "#000000",
  "--foreground": "#f5f5f5",
  "--card": "#111113",
  "--card-foreground": "#f5f5f5",
  "--border": "#26262a",
  "--muted": "#1c1c1f",
  "--muted-foreground": "#9a9aa2",
  "--primary": "#ffc21a",
  "--brand": "#ffc21a",
} as CSSProperties;

const long = (t: string | Date) =>
  new Date(t).toLocaleDateString("tr-TR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: TZ,
  });
const short = (t: string) => new Date(t).toLocaleDateString("tr-TR", { timeZone: TZ });
const nf = (v: number, d = 1) => v.toFixed(d).replace(".", ",");

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="overflow-hidden rounded-xl border border-border bg-card text-foreground">
      <h2 className="border-b border-border px-4 py-3 text-xs font-bold uppercase tracking-wide text-muted-foreground">
        ● {title}
      </h2>
      <div className="px-4 py-2 text-sm">{children}</div>
    </section>
  );
}

function List({ offset }: { offset: number }) {
  const yesterday = useApi<{ maclar: Match[] }>(`/maclar?bas=${day(-1)}&limit=1000`);
  const today = useApi<{ maclar: Match[] }>(`/maclar?bas=${day(0)}&limit=1000`);
  const next = useApi<{ maclar: Match[] }>(`/maclar?bas=${day(1)}&limit=1000`);
  const later = useApi<{ maclar: Match[] }>(`/maclar?bas=${day(2)}&limit=1000`);
  const leagues = useApi<League[]>("/lig-listesi");
  const summary = useSummary();
  const [q, setQ] = useState("");
  const [archive, setArchive] = useState("");
  const past = useApi<{ maclar: Match[] }>(archive ? `/maclar?bas=${archive}&limit=1000` : "");

  const byOffset = new Map([
    [0, today],
    [1, next],
    [2, later],
    [-1, yesterday],
  ]);
  const current = archive ? past : (byOffset.get(offset) ?? today);
  const date = archive || day(offset);

  const names = new Map(
    (leagues.data ?? []).map((l) => [
      String(l.lig_kodu),
      [l.ulke, l.ad].filter(Boolean).join(" · "),
    ]),
  );
  const needle = q.trim().toLocaleLowerCase("tr");
  const groups = new Map<string, Match[]>();
  for (const m of current.data?.maclar ?? []) {
    const league = names.get(String(m.lig_kodu)) || `Lig ${m.lig_kodu ?? "?"}`;
    if (needle && !`${league} ${m.ev} ${m.dep}`.toLocaleLowerCase("tr").includes(needle)) continue;
    groups.set(league, [...(groups.get(league) ?? []), m]);
  }
  const count = [...groups.values()].reduce((a, l) => a + l.length, 0);
  const stats: [string, string | number][] = [
    ["Arşiv başlangıcı", summary.data?.ilk_yil ?? "–"],
    ["Bugün", today.data?.maclar.length ?? "–"],
    ["Lig", summary.data?.lig ?? "–"],
  ];

  return (
    <div className="space-y-4">
      <div>
        <p className="text-xs font-bold tracking-widest text-brand">
          MAÇ ANALİZLERİ · AÇILIŞ VE KAPANIŞ ORANLARI
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold">Maç analiz sayfaları</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Her maçın kendi analiz sayfası var: açılış ve kapanış oranları, ikisi arasındaki hareket,
          market karşılaştırması ve maç bittiğinde gerçekleşen sonuç.
        </p>
      </div>
      <section className={`${box} border-l-4 border-l-primary text-sm`}>
        <p className="text-xs font-bold text-brand">KISA CEVAP</p>
        <p className="mt-1">Sayılar arşivden hesaplanır; tahmin ya da kazanç vaadi değildir.</p>
      </section>
      <section className={box}>
        <p className="text-xs text-muted-foreground">ARŞİVDEKİ MAÇ</p>
        <p className="text-4xl font-bold text-brand">
          {summary.data?.mac.toLocaleString("tr-TR") ?? "–"}
        </p>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {stats.map(([k, v]) => (
            <div key={k} className="rounded-lg bg-muted p-2">
              <p className="text-xs text-muted-foreground">{k}</p>
              <p className="text-lg font-bold">{v}</p>
            </div>
          ))}
        </div>
      </section>

      <nav className="flex gap-2 overflow-x-auto">
        {[...byOffset].map(([o, r]) => (
          <Link
            key={o}
            to="/araclar/mac-analizleri"
            search={o ? { gun: o } : {}}
            onClick={() => setArchive("")}
            className={`flex shrink-0 items-center gap-3 rounded-xl border px-3 py-2 text-sm ${!archive && o === offset ? "border-primary bg-card" : "border-border"}`}
          >
            <span>
              <b className="block">
                {new Date(day(o)).toLocaleDateString("tr-TR", { weekday: "long" })}
              </b>
              <span className="text-xs text-muted-foreground">
                {new Date(day(o)).toLocaleDateString("tr-TR", { day: "numeric", month: "long" })}
              </span>
            </span>
            <span className="rounded-full bg-muted px-2 text-xs text-brand">
              {r.data?.maclar.length ?? "…"}
            </span>
          </Link>
        ))}
        <label className="shrink-0 rounded-xl border border-dashed border-border px-3 py-2 text-xs text-muted-foreground">
          Arşiv
          <input
            type="date"
            value={archive}
            max={day(0)}
            onChange={(e) => setArchive(e.target.value)}
            className="block bg-transparent text-foreground [color-scheme:dark]"
          />
        </label>
      </nav>
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Lig ya da takım ara"
        aria-label="Lig ya da takım ara"
        className="w-full rounded-md border border-border bg-card px-3 py-2"
      />
      <div>
        <h2 className="text-xl font-bold">
          {long(date)}{" "}
          <span className="text-muted-foreground">
            {new Date(date).toLocaleDateString("tr-TR", { weekday: "long" })}
          </span>
        </h2>
        <p className="text-sm text-muted-foreground">
          {count} maç · {groups.size} lig
        </p>
      </div>
      {current.error && <p className="text-down">{current.error}</p>}
      {!current.data && !current.error && <p className="text-muted-foreground">Yükleniyor…</p>}
      {current.data && !count && <p className="text-muted-foreground">Maç bulunamadı.</p>}
      {[...groups].map(([league, list]) => (
        <section key={league}>
          <h3 className="flex justify-between gap-2 border-b border-border pb-2 text-sm font-bold">
            <span>🏆 {league}</span>
            <span className="shrink-0 text-xs text-muted-foreground">{list.length} maç</span>
          </h3>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {list.map((m) => (
              <Link
                key={m.id}
                to="/araclar/mac-analizleri"
                search={{ mac: m.id, ...(offset ? { gun: offset } : {}) }}
                className={`${box} !p-3 text-sm`}
              >
                <span className="flex flex-wrap justify-between gap-1 text-xs">
                  <span className="text-brand">◷ {time(m.tarih)}</span>
                  <span className="rounded-full bg-muted px-2">
                    {m.skor
                      ? m.skor.join(" - ")
                      : Date.parse(m.tarih) > Date.now()
                        ? "Oynanacak"
                        : "Oynanıyor"}
                  </span>
                </span>
                <b className="mt-2 block break-words">{m.ev}</b>
                <b className="block break-words">{m.dep}</b>
                <span className="mt-2 block text-xs text-brand">Oranları ve analizi gör ↗</span>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

const TABLES: [string, [string, string][]][] = [
  [
    "Maç Sonucu",
    [
      ["ms1", "1"],
      ["msx", "X"],
      ["ms2", "2"],
    ],
  ],
  [
    "Çifte Şans",
    [
      ["cs1x", "1-X"],
      ["cs12", "1-2"],
      ["csx2", "X-2"],
    ],
  ],
  [
    "İlk Yarı",
    [
      ["iy1", "1"],
      ["iyx", "X"],
      ["iy2", "2"],
    ],
  ],
  [
    "Alt / Üst",
    [
      ["au15_alt", "1,5 Alt"],
      ["au15_ust", "1,5 Üst"],
      ["au25_alt", "2,5 Alt"],
      ["au25_ust", "2,5 Üst"],
      ["au35_alt", "3,5 Alt"],
      ["au35_ust", "3,5 Üst"],
      ["iyau15_alt", "İY 1,5 Alt"],
      ["iyau15_ust", "İY 1,5 Üst"],
    ],
  ],
  [
    "Karşılıklı Gol",
    [
      ["kg_var", "Var"],
      ["kg_yok", "Yok"],
    ],
  ],
  [
    "Toplam Gol",
    [
      ["tga_01", "0-1"],
      ["tga_23", "2-3"],
      ["tga_45", "4-5"],
      ["tga_6p", "6+"],
    ],
  ],
  [
    "İlk Yarı / Maç Sonucu",
    ["11", "1x", "12", "x1", "xx", "x2", "21", "2x", "22"].map((k): [string, string] => [
      `iyms_${k}`,
      `${k[0]}/${k[1]}`.toUpperCase(),
    ]),
  ],
];

function TeamCard({ name, list }: { name: string; list: TeamMatch[] }) {
  const n = list.length;
  const goals = (x: TeamMatch) =>
    (x.evde ? [x.skor_ev, x.skor_dep] : [x.skor_dep, x.skor_ev]) as [number, number];
  const res = (x: TeamMatch) => {
    const [a, b] = goals(x);
    return a > b ? "G" : a < b ? "M" : "B";
  };
  const num = (r: string) => list.filter((x) => res(x) === r).length;
  const avg = (i: 0 | 1) => (n ? nf(list.reduce((a, x) => a + goals(x)[i], 0) / n) : "–");
  return (
    <section className={`${box} !p-3 text-sm`}>
      <b>{name}</b>
      <p className="text-xs text-muted-foreground">Son {n} maç</p>
      <p className="mt-2">
        G-B-M: {num("G")}-{num("B")}-{num("M")}
      </p>
      <p>
        Gol ort. (at/ye): {avg(0)} / {avg(1)}
      </p>
      <p>
        2,5 üst: {list.filter((x) => x.skor_ev + x.skor_dep > 2).length}/{n}
      </p>
      <p>
        KG var: {list.filter((x) => x.skor_ev > 0 && x.skor_dep > 0).length}/{n}
      </p>
      <p className="mt-2 flex gap-1">
        {list.slice(0, 5).map((x, i) => (
          <span
            key={i}
            className={`w-5 rounded bg-muted text-center text-xs font-bold ${res(x) === "G" ? "text-up" : res(x) === "M" ? "text-down" : ""}`}
          >
            {res(x)}
          </span>
        ))}
      </p>
    </section>
  );
}

function Rows({ list }: { list: { tarih: string; a: string; b: string; skor: string }[] }) {
  return (
    <ul className="divide-y divide-border">
      {list.map((x, i) => (
        <li key={i} className="flex justify-between gap-2 py-2">
          <span>
            {x.a} - {x.b}
          </span>
          <span className="shrink-0 text-xs text-muted-foreground">
            {short(x.tarih)} · {x.skor}
          </span>
        </li>
      ))}
    </ul>
  );
}

const change = (m: Detail, k: string) => {
  const a = Number(m.acilis?.[k]);
  const b = Number(m.kapanis?.[k]);
  return a > 1 && b > 1 ? (100 * (b - a)) / a : null;
};

function Change({ v }: { v: number | null }) {
  if (v === null) return <span className="text-muted-foreground">—</span>;
  return (
    <span className={v > 0 ? "text-up" : v < 0 ? "text-down" : ""}>
      {v > 0 ? "▲ +" : v < 0 ? "▼ " : ""}
      {nf(v)}%
    </span>
  );
}

const probs = (o: Odds) => {
  const inv = ["ms1", "msx", "ms2"].map((k) => 1 / Number(o?.[k]));
  const sum = inv.reduce((a, b) => a + b, 0);
  return inv.every((x) => x > 0 && x < 1) ? inv.map((x) => Math.round((100 * x) / sum)) : null;
};

function MatchPage({ id }: { id: number }) {
  const { data: m, error } = useApi<Detail>(`/mac/${id}`);
  const home = useApi<TeamMatch[]>(m?.ev_id ? `/takim?id=${m.ev_id}` : "");
  const away = useApi<TeamMatch[]>(m?.dep_id ? `/takim?id=${m.dep_id}` : "");
  const others = useApi<{ maclar: Match[] }>(
    m?.lig_kodu != null
      ? `/maclar?lig=${encodeURIComponent(String(m.lig_kodu))}&bas=${day(-90)}&bit=${day(0)}&sira=yeni&limit=30`
      : "",
  );
  if (error) return <p className="text-down">{error}</p>;
  if (!m) return <p className="text-muted-foreground">Yükleniyor…</p>;

  const state = m.skor
    ? "Bitti"
    : Date.parse(m.tarih) > Date.now()
      ? "Oynanmadı"
      : "Sonuç bekleniyor";
  const all = TABLES.flatMap(([title, cols]) =>
    cols.map(([k, label]) => ({
      k,
      label: title.startsWith("Maç") ? `MS ${label}` : `${title}: ${label}`,
      v: change(m, k),
    })),
  );
  const moved = all
    .filter((x): x is { k: string; label: string; v: number } => x.v !== null)
    .sort((a, b) => Math.abs(b.v) - Math.abs(a.v));
  const before = (l?: TeamMatch[]) =>
    (l ?? []).filter((x) => Date.parse(x.tarih) < Date.parse(m.tarih));
  const h2h = before(home.data).filter((x) => (x.evde ? x.dep_ad : x.ev_ad) === m.dep);
  const first = m.acilis ?? m.kapanis;
  const p1 = Number(first?.["ms1"]);
  const p2 = Number(first?.["ms2"]);
  const info: [string, string | number][] = [
    ["Ev sahibi", m.ev],
    ["Deplasman", m.dep],
    ["Lig", m.lig_ad ?? "–"],
    ["Ülke", m.lig_ulke ?? "–"],
    ["Tarih", short(m.tarih)],
    ["Saat", time(m.tarih)],
    ["Durum", state],
    ["Diğer pazar", m.pazarlar.length],
  ];

  return (
    <div className="space-y-4">
      <div>
        <p className="flex flex-wrap gap-2 text-xs font-bold uppercase">
          {[m.lig_ad, m.lig_ulke, state].filter(Boolean).map((x) => (
            <span key={x} className="rounded-full bg-muted px-3 py-1 text-brand">
              {x}
            </span>
          ))}
        </p>
        <h1 className="mt-3 font-display text-2xl font-bold">
          {m.ev} – {m.dep}
        </h1>
        <p className="text-sm text-muted-foreground">
          {long(m.tarih)} · {time(m.tarih)}
        </p>
      </div>
      <section className={`${box} grid grid-cols-[1fr_auto_1fr] items-center gap-3 font-bold`}>
        <span className="text-right">{m.ev}</span>
        <span className="text-center text-xl">
          {m.skor ? m.skor.join(" - ") : "VS"}
          <span className="block text-xs text-brand">
            {m.iy ? `İY ${m.iy.join("-")}` : time(m.tarih)}
          </span>
        </span>
        <span>{m.dep}</span>
      </section>

      {p1 > 1 && p2 > 1 && (
        <Card title="Oranlar ne anlatıyor?">
          <p className="py-1">
            Daha düşük fiyatlanan taraf {p1 <= p2 ? m.ev : m.dep} ({nf(Math.min(p1, p2), 2)}); bu
            oranın ima ettiği olasılık %{nf(100 / Math.min(p1, p2))} (marj dahil).
          </p>
          {moved[0] && moved[0].v !== 0 && (
            <p className="py-1">
              En çok değişen market {moved[0].label}: <Change v={moved[0].v} />
            </p>
          )}
          <p className="py-1 text-xs text-muted-foreground">
            Oranların düz anlatımıdır; tahmin ya da öneri değildir.
          </p>
        </Card>
      )}
      <Card title="Maç bilgileri">
        <div className="grid grid-cols-2 gap-3 py-1">
          {info.map(([k, v]) => (
            <div key={k}>
              <p className="text-xs uppercase text-muted-foreground">{k}</p>
              <p>{v}</p>
            </div>
          ))}
        </div>
      </Card>
      {moved.length > 0 && (
        <Card title="Oran değişimi (açılış → kapanış)">
          {moved.slice(0, 6).map((x) => (
            <p
              key={x.k}
              className="flex justify-between gap-2 border-b border-border py-2 last:border-0"
            >
              <span>{x.label}</span>
              <span className="shrink-0">
                {odd(m.acilis, x.k)} → <b>{odd(m.kapanis, x.k)}</b> <Change v={x.v} />
              </span>
            </p>
          ))}
        </Card>
      )}
      <Card title="1 · X · 2 olasılıkları">
        {(
          [
            ["Açılış", probs(m.acilis)],
            ["Kapanış", probs(m.kapanis)],
          ] as const
        ).map(([label, p]) =>
          p ? (
            <div key={label} className="flex items-center gap-2 py-1 text-xs">
              <span className="w-14 text-muted-foreground">{label}</span>
              <div className="flex flex-1 overflow-hidden rounded">
                {p.map((v, i) => (
                  <span
                    key={i}
                    style={{ width: `${v}%` }}
                    className={`whitespace-nowrap py-1 text-center font-bold ${i === 0 ? "bg-primary text-black" : i === 1 ? "bg-muted" : "bg-border"}`}
                  >
                    {["1", "X", "2"][i]} %{v}
                  </span>
                ))}
              </div>
            </div>
          ) : null,
        )}
        <p className="text-xs text-muted-foreground">Bülten payı ayıklanmıştır.</p>
      </Card>

      <h2 className="text-xl font-bold">Maç Oranları ve Marketler</h2>
      {TABLES.map(([title, cols]) => {
        const shown = cols.filter(([k]) => odd(m.acilis, k) !== "–" || odd(m.kapanis, k) !== "–");
        if (!shown.length) return null;
        return (
          <Card key={title} title={title}>
            <table className="w-full text-center tabular-nums">
              <thead className="text-xs text-muted-foreground">
                <tr>
                  <th className="text-left">Market</th>
                  <th>Açılış</th>
                  <th>Kapanış</th>
                  <th>Değişim</th>
                </tr>
              </thead>
              <tbody>
                {shown.map(([k, label]) => (
                  <tr key={k} className="border-t border-border">
                    <td className="py-2 text-left">{label}</td>
                    <td>{odd(m.acilis, k)}</td>
                    <td>{odd(m.kapanis, k)}</td>
                    <td>
                      <Change v={change(m, k)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        );
      })}
      {m.pazarlar.length > 0 && (
        <Card title="Handikap ve diğer pazarlar">
          {m.pazarlar.map((p) => (
            <details
              key={p.tip}
              open={p.ad.toLocaleLowerCase("tr").includes("handikap")}
              className="border-b border-border py-2 last:border-0"
            >
              <summary className="cursor-pointer font-semibold">{p.ad}</summary>
              {p.satirlar.map((s) => (
                <div key={s.sov} className="mt-2 flex flex-wrap items-center gap-1 text-xs">
                  {Number(s.sov) !== 0 && <span className="text-muted-foreground">{s.sov}</span>}
                  {s.sonuclar.map((o) => (
                    <span key={o.no} className="rounded bg-muted px-2 py-1">
                      {o.ad ?? o.no}: <b>{o.oran > 1 ? o.oran.toFixed(2) : "–"}</b>
                    </span>
                  ))}
                </div>
              ))}
            </details>
          ))}
        </Card>
      )}

      <h2 className="text-xl font-bold">
        {m.ev} – {m.dep} İstatistikleri
      </h2>
      {(home.error || away.error) && <p className="text-down">{home.error || away.error}</p>}
      <div className="grid grid-cols-2 gap-2">
        <TeamCard name={m.ev} list={before(home.data).slice(0, 10)} />
        <TeamCard name={m.dep} list={before(away.data).slice(0, 10)} />
      </div>
      <Card title="Aralarındaki geçmiş maçlar">
        {h2h.length === 0 && <p className="py-2 text-muted-foreground">Arşivde karşılaşma yok.</p>}
        <Rows
          list={h2h
            .slice(0, 10)
            .map((x) => ({
              tarih: x.tarih,
              a: x.ev_ad,
              b: x.dep_ad,
              skor: `${x.skor_ev} - ${x.skor_dep}`,
            }))}
        />
      </Card>
      {moved.length > 0 && (
        <p className="text-sm text-muted-foreground">
          Oran hareketi: {moved.length} markette iki oran da var. Düşen{" "}
          {moved.filter((x) => x.v < 0).length}, yükselen {moved.filter((x) => x.v > 0).length},
          değişmeyen {moved.filter((x) => x.v === 0).length}.
        </p>
      )}
      <Card title="Analiz araçları">
        {(
          [
            ["benzer-oranli-maclar", "Benzer Oranlı Maçlar", "Aynı orandaki maçlar nasıl bitti?"],
            ["oran-analizi-yap", "Oran Analizi", "Açılış ve kapanış oranına göre geçmiş sonuçlar"],
            ["skor-analiz", "Skor Analizi", "Geçmiş skor dağılımı"],
          ] as const
        ).map(([slug, title, text]) => (
          <Link
            key={slug}
            to={`/araclar/${slug}`}
            className="block border-b border-border py-2 last:border-0"
          >
            <b className="block">{title}</b>
            <span className="text-xs text-muted-foreground">{text}</span>
          </Link>
        ))}
      </Card>
      <Card title={`${m.lig_ad ?? "Lig"}: diğer maçlar`}>
        <Rows
          list={(others.data?.maclar ?? [])
            .filter((x) => x.skor && x.id !== m.id)
            .slice(0, 8)
            .map((x) => ({ tarih: x.tarih, a: x.ev, b: x.dep, skor: x.skor!.join(" - ") }))}
        />
      </Card>
    </div>
  );
}

function Page() {
  const { mac, gun = 0 } = Route.useSearch();
  return (
    <div style={THEME} className="bg-background text-foreground">
      <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
        <p className="mb-4 text-sm text-muted-foreground">
          <Link to="/">Ana Sayfa</Link> ›{" "}
          <Link
            to="/araclar/mac-analizleri"
            search={gun ? { gun } : {}}
            className={mac ? "" : "text-foreground"}
          >
            Maç Analizleri
          </Link>
        </p>
        {mac ? <MatchPage key={mac} id={mac} /> : <List offset={gun} />}
      </div>
    </div>
  );
}

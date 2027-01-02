import { useState, type ReactNode } from "react";

export type Grafik = {
  benzer: Yuzde | null;
  lig: Yuzde | null;
  form?: FormBilgisi;
  tahmin?: { pazar: string; secim: string; olasilik: number }[];
  pazarlar?: Pazar[];
  evren?: { kararlar: Karar[]; gemini: boolean };
};
type Tek = { secim: string; olasilik: number };
type Karar = Tek & { kod: string; pazar: string; storm: Tek; gemini: Tek | null };
type Secenek = { ad: string; oran: number; piyasa: number; storm: number | null };
type Pazar = {
  ad: string;
  cizgi: string | null;
  secim: string;
  oran: number;
  piyasa: number;
  storm: number | null;
  secenekler: Secenek[];
};
type Takim = {
  mac_sayisi: number;
  galibiyet: number;
  beraberlik: number;
  maglubiyet: number;
  atilan_ort: number;
  yenilen_ort: number;
  ust25_yuzde: number;
  kg_var_yuzde: number;
  son5: string;
};
export type FormBilgisi = {
  ev_ad: string;
  dep_ad: string;
  ev: Takim | null;
  dep: Takim | null;
  h2h: {
    mac_sayisi: number;
    ev_galibiyet: number;
    beraberlik: number;
    dep_galibiyet: number;
    gol_ortalamasi: number;
    ust25_yuzde: number;
    kg_var_yuzde: number;
  } | null;
  h2h_maclar: { tarih: string; ev: string; dep: string; skor: [number, number] }[];
};
type Yuzde = {
  mac_sayisi: number;
  ev_yuzde: number;
  beraberlik_yuzde: number;
  deplasman_yuzde: number;
  ust25_yuzde: number;
  kg_var_yuzde: number;
};
type Odds = Record<string, number | string | null> | null | undefined;

const num = (v: number, d = 0) => v.toFixed(d).replace(".", ",");

/** Orandan marjı ayıklanmış olasılık (yüzde); oran eksikse null. */
function implied(odds: Odds, keys: string[]) {
  const inv = keys.map((k) => 1 / Number(odds?.[k]));
  const sum = inv.reduce((a, b) => a + b, 0);
  return inv.every((x) => x > 0 && x < 1) ? inv.map((x) => (100 * x) / sum) : null;
}

const RESULT_COLOR: Record<string, string> = {
  G: "bg-up text-background",
  B: "bg-muted text-foreground",
  M: "bg-down text-background",
};

function TeamForm({ name, data }: { name: string; data: Takim | null }) {
  return (
    <div className="min-w-0 rounded-lg border border-border p-2 text-xs">
      <p className="truncate font-bold">{name}</p>
      {data ? (
        <>
          <div className="mt-1 flex gap-1" aria-label="Son 5 maç, yeniden eskiye">
            {[...data.son5].map((r, i) => (
              <span
                key={i}
                className={`flex size-5 items-center justify-center rounded text-[10px] font-bold ${RESULT_COLOR[r] ?? ""}`}
              >
                {r}
              </span>
            ))}
          </div>
          <p className="mt-1">
            Son {data.mac_sayisi}: {data.galibiyet}G {data.beraberlik}B {data.maglubiyet}M
          </p>
          <p>
            Gol: {num(data.atilan_ort, 1)} atılan · {num(data.yenilen_ort, 1)} yenilen
          </p>
          <p>2,5 Üst %{num(data.ust25_yuzde)}</p>
          <p>KG Var %{num(data.kg_var_yuzde)}</p>
        </>
      ) : (
        <p className="mt-1 text-muted-foreground">Arşivde maç yok</p>
      )}
    </div>
  );
}

export function FormSection({ form }: { form: FormBilgisi }) {
  const h = form.h2h;
  return (
    <>
      <p className="text-sm font-bold">Takım formu</p>
      <div className="grid grid-cols-2 gap-2">
        <TeamForm name={form.ev_ad} data={form.ev} />
        <TeamForm name={form.dep_ad} data={form.dep} />
      </div>
      <p className="text-sm font-bold">Aralarındaki maçlar</p>
      {h ? (
        <div className="rounded-lg border border-border p-2 text-xs">
          <div className="grid grid-cols-3 gap-2 text-center">
            {[
              [form.ev_ad, h.ev_galibiyet],
              ["Beraberlik", h.beraberlik],
              [form.dep_ad, h.dep_galibiyet],
            ].map(([label, value], i) => (
              <div key={i} className="min-w-0">
                <p className="truncate text-muted-foreground">{label}</p>
                <p className="text-lg font-bold">{value}</p>
              </div>
            ))}
          </div>
          <p className="mt-1 text-center text-muted-foreground">
            {h.mac_sayisi} maç · gol ort. {num(h.gol_ortalamasi, 1)} · 2,5 Üst %{num(h.ust25_yuzde)}{" "}
            · KG %{num(h.kg_var_yuzde)}
          </p>
          <ul className="mt-2 space-y-1">
            {form.h2h_maclar.map((m, i) => (
              <li key={i} className="flex items-center gap-2 border-t border-border pt-1">
                <span className="text-muted-foreground">
                  {new Date(m.tarih).toLocaleDateString("tr-TR")}
                </span>
                <span className="min-w-0 flex-1 truncate text-right">{m.ev}</span>
                <b className="tabular-nums">
                  {m.skor[0]}-{m.skor[1]}
                </b>
                <span className="min-w-0 flex-1 truncate">{m.dep}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">Arşivde karşılaşma yok.</p>
      )}
    </>
  );
}

const marketName = (p: Pazar) => (p.cizgi ? `${p.ad} (${p.cizgi.replace(".", ",")})` : p.ad);

function TopPicks({ markets }: { markets: Pazar[] }) {
  // Çifte şans doğası gereği yüksek çıkar; öne çıkanlara alınmaz.
  const top = markets
    .filter((p) => p.ad !== "Çifte Şans")
    .sort((a, b) => (b.storm ?? b.piyasa) - (a.storm ?? a.piyasa))
    .slice(0, 5);
  return (
    <>
      {top.length > 0 && (
        <>
          <p className="text-sm font-bold">En olası seçimler</p>
          <ul className="space-y-1 rounded-lg border border-border p-2 text-xs">
            {top.map((p, i) => (
              <li key={i} className="flex items-center gap-2">
                <span className="min-w-0 flex-1">
                  {marketName(p)}: <b>{p.secim}</b>
                </span>
                <span className="tabular-nums text-muted-foreground">{num(p.oran, 2)}</span>
                <b className="w-10 text-right tabular-nums text-brand">
                  %{num(p.storm ?? p.piyasa)}
                </b>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

function AllMarkets({ markets }: { markets: Pazar[] }) {
  return (
    <details>
      <summary className="cursor-pointer text-sm font-bold text-brand">
        Tüm pazarlar ({markets.length})
      </summary>
      <p className="mt-1 text-xs text-muted-foreground">
        Piyasa: orandan marjı ayıklanmış olasılık. Storm: form ve arşivle birlikte; “–” olan yerde
        yalnızca piyasa verisi var.
      </p>
      <div className="mt-2 space-y-1">
        {markets.map((p, i) => (
          <details key={i} className="rounded-lg border border-border p-2 text-xs">
            <summary className="cursor-pointer">
              {marketName(p)}: <b>{p.secim}</b>{" "}
              <b className="text-brand">%{num(p.storm ?? p.piyasa)}</b>
            </summary>
            <table className="mt-2 w-full tabular-nums">
              <thead className="text-muted-foreground">
                <tr>
                  <th className="text-left font-normal">Seçim</th>
                  <th className="text-right font-normal">Oran</th>
                  <th className="text-right font-normal">Piyasa</th>
                  <th className="text-right font-normal">Storm</th>
                </tr>
              </thead>
              <tbody>
                {p.secenekler.map((o) => (
                  <tr key={o.ad} className={o.ad === p.secim ? "font-bold" : ""}>
                    <td>{o.ad}</td>
                    <td className="text-right">{num(o.oran, 2)}</td>
                    <td className="text-right">%{num(o.piyasa)}</td>
                    <td className="text-right">{o.storm === null ? "–" : `%${num(o.storm)}`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        ))}
      </div>
    </details>
  );
}

function Decisions({ items }: { items: Karar[] }) {
  return (
    <>
      <p className="text-sm font-bold">Storm kararı</p>
      <ul className="rounded-2xl bg-secondary px-3">
        {items.map((k) => (
          <li
            key={k.kod}
            className="flex items-center justify-between gap-3 border-b border-border py-2 last:border-0"
          >
            <span className="min-w-0">
              <span className="block truncate text-sm font-bold">{k.secim}</span>
              <span className="block text-[11px] text-muted-foreground">{k.pazar}</span>
            </span>
            <span className="shrink-0 text-right">
              <span className="block text-lg font-bold text-brand">%{num(k.olasilik)}</span>
              <span className="block text-[11px] text-muted-foreground">
                {k.olasilik >= 70 ? "güçlü" : k.olasilik >= 60 ? "orta" : "zayıf"}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

const TABS = ["Yorum", "Form", "Oran"] as const;

/** Analizin görsel özeti: karar hep üstte; yorum, form ve oran sekmelerde. */
export function StormReport({
  grafik,
  opening,
  current,
  comment,
  absences,
}: {
  grafik: Grafik;
  opening: Odds;
  current: Odds;
  comment?: string;
  absences?: ReactNode;
}) {
  const [tab, setTab] = useState<(typeof TABS)[number]>("Yorum");
  const ms = implied(current, ["ms1", "msx", "ms2"]);
  const au = implied(current, ["au25_ust", "au25_alt"]);
  const kg = implied(current, ["kg_var", "kg_yok"]);
  const { benzer: b, lig: l } = grafik;
  const rows: [string, (number | undefined)[]][] = [
    ["MS 1", [ms?.[0], b?.ev_yuzde, l?.ev_yuzde]],
    ["Beraberlik", [ms?.[1], b?.beraberlik_yuzde, l?.beraberlik_yuzde]],
    ["MS 2", [ms?.[2], b?.deplasman_yuzde, l?.deplasman_yuzde]],
    ["2,5 Üst", [au?.[0], b?.ust25_yuzde, l?.ust25_yuzde]],
    ["KG Var", [kg?.[0], b?.kg_var_yuzde, l?.kg_var_yuzde]],
  ];
  const sources = [
    ["Piyasa", "bg-primary"],
    [`Benzer (${b?.mac_sayisi ?? 0})`, "bg-up"],
    ["Lig", "bg-muted-foreground"],
  ] as const;
  const moves = [
    ["1", "ms1"],
    ["X", "msx"],
    ["2", "ms2"],
  ] as const;

  return (
    <div className="mt-3 space-y-3 text-foreground">
      {grafik.evren?.kararlar.length ? <Decisions items={grafik.evren.kararlar} /> : null}
      {!grafik.evren && grafik.tahmin?.length ? (
        <>
          <p className="text-sm font-bold">Storm olası sonuçlar</p>
          <div className="grid grid-cols-2 gap-2">
            {grafik.tahmin.map((t) => (
              <div key={t.pazar} className="min-w-0 rounded-lg border border-border p-2 text-xs">
                <p className="text-muted-foreground">{t.pazar}</p>
                <p className="truncate font-bold">{t.secim}</p>
                <p className="font-bold text-brand">%{num(t.olasilik)}</p>
              </div>
            ))}
          </div>
        </>
      ) : null}
      <div role="tablist" className="grid grid-cols-3 gap-1 rounded-lg border border-border p-1">
        {TABS.map((name) => (
          <button
            key={name}
            type="button"
            role="tab"
            aria-selected={tab === name}
            onClick={() => setTab(name)}
            className={`rounded-md py-2 text-sm font-bold ${tab === name ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
          >
            {name}
          </button>
        ))}
      </div>
      <div role="tabpanel" hidden={tab !== "Yorum"} className="space-y-3">
        {comment && <p className="whitespace-pre-line text-sm">{comment}</p>}
        {grafik.pazarlar?.length ? <TopPicks markets={grafik.pazarlar} /> : null}
      </div>
      <div role="tabpanel" hidden={tab !== "Form"} className="space-y-3">
        {grafik.form && <FormSection form={grafik.form} />}
        {absences}
      </div>
      <div role="tabpanel" hidden={tab !== "Oran"} className="space-y-3">
        <p className="text-sm font-bold">Piyasa, benzer maçlar, lig</p>
        <div className="flex flex-wrap gap-3 text-xs">
          {sources.map(([name, color]) => (
            <span key={name} className="flex items-center gap-1">
              <span className={`size-3 rounded-sm ${color}`} /> {name}
            </span>
          ))}
        </div>
        {rows.map(([label, values]) => (
          <div key={label} className="rounded-lg border border-border p-2">
            <p className="text-xs font-bold">{label}</p>
            {values.map((v, i) => (
              <div key={i} className="mt-1 flex items-center gap-2">
                <div className="h-2 flex-1 rounded bg-muted">
                  <div
                    className={`h-2 rounded ${sources[i]![1]}`}
                    style={{ width: `${v ?? 0}%` }}
                  />
                </div>
                <span className="w-10 text-right text-xs tabular-nums">
                  {v === undefined ? "–" : `%${num(v)}`}
                </span>
              </div>
            ))}
          </div>
        ))}
        <div className="grid grid-cols-3 gap-2 text-center text-xs">
          {moves.map(([label, key]) => {
            const a = Number(opening?.[key]);
            const c = Number(current?.[key]);
            if (!(a > 1 && c > 1)) return null;
            const d = (100 * (c - a)) / a;
            return (
              <div key={key} className="rounded-lg border border-border p-2">
                <p className="text-muted-foreground">{label} oran hareketi</p>
                <p>
                  {num(a, 2)} → <b>{num(c, 2)}</b>
                </p>
                <p className={`font-bold ${d < 0 ? "text-down" : "text-up"}`}>
                  {d < 0 ? "▼" : "▲"} %{num(Math.abs(d))}
                </p>
              </div>
            );
          })}
        </div>
      </div>
      {grafik.pazarlar?.length ? <AllMarkets markets={grafik.pazarlar} /> : null}
    </div>
  );
}

export type Grafik = {
  benzer: Yuzde | null;
  lig: Yuzde | null;
  form?: FormBilgisi;
  tahmin?: { pazar: string; secim: string; olasilik: number }[];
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
type FormBilgisi = {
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

function FormSection({ form }: { form: FormBilgisi }) {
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

/** Storm analizinin görsel özeti: tahmin, form, H2H, piyasa/benzer/lig karşılaştırması. */
export function StormReport({
  grafik,
  opening,
  current,
}: {
  grafik: Grafik;
  opening: Odds;
  current: Odds;
}) {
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
      {grafik.tahmin?.length ? (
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
      {grafik.form && <FormSection form={grafik.form} />}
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
                <div className={`h-2 rounded ${sources[i]![1]}`} style={{ width: `${v ?? 0}%` }} />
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
  );
}

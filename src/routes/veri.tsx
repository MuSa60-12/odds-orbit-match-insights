import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/site/PageHeader";
import { Button } from "@/components/ui/button";

const API = "https://mac-takip-api.onrender.com";
const KEY = "oranradar.apiKey";

export const Route = createFileRoute("/veri")({
  head: () => ({ meta: [{ title: "Veri | OranRadar" }] }),
  component: VeriPage,
});

type Durum = {
  maclar: number;
  arsiv: number;
  acilis: number;
  kapanis: number;
  son_acilis: string | null;
  son_kapanis: string | null;
};
type Cekim = {
  hata: string | null;
  calismalar: { id: number; durum: string; sonuc: string | null; baslangic: string }[];
};

const when = (t: string | null) =>
  t ? new Date(t).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul" }) : "–";

function readKey() {
  try {
    return localStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}

async function call<T>(path: string, method = "GET"): Promise<T> {
  const res = await fetch(API + path, { method, headers: { "X-Api-Key": readKey() } });
  if (res.status === 401) throw new Error("Erişim anahtarı hatalı.");
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { detail?: string } | null;
    throw new Error(body?.detail ?? `Sunucu hatası (${res.status})`);
  }
  return (await res.json()) as T;
}

type Toplu = {
  calisiyor: boolean;
  aday: number;
  islenen: number;
  iyms_yazilan: number;
  iyms_yok: number;
  hata: number;
  engel: boolean;
  engel_bitis_dk: number;
};

function Araclar() {
  const [toplu, setToplu] = useState<Toplu | null>(null);
  const [text, setText] = useState("");

  async function run(job: () => Promise<void>) {
    setText("");
    try {
      await job();
    } catch (e) {
      setText(e instanceof Error ? e.message : "Sunucuya ulaşılamadı.");
    }
  }
  const status = async () => setToplu(await call<Toplu>("/morebets/durum"));

  return (
    <div className="space-y-3 rounded-xl border border-border bg-card p-4 text-sm text-foreground">
      <p className="font-bold">İY/MS toplu doldurma</p>
      <div className="flex flex-wrap gap-2">
        <Button
          onClick={() =>
            void run(async () => {
              await call("/morebets/doldur?limit=40", "POST");
              await status();
            })
          }
        >
          Doldurmayı başlat
        </Button>
        <Button variant="outline" onClick={() => void run(status)}>
          Durumu göster
        </Button>
        <Button
          variant="outline"
          onClick={() => void run(async () => setText(JSON.stringify(await call("/tani/canli"))))}
        >
          Canlı skor testi
        </Button>
      </div>
      {toplu && (
        <p>
          {toplu.calisiyor ? "Çalışıyor" : "Boşta"} · aday {toplu.aday} · işlenen {toplu.islenen} ·
          yazılan {toplu.iyms_yazilan} · bulunamayan {toplu.iyms_yok} · hata {toplu.hata}
          {toplu.engel ? ` · engel: ${toplu.engel_bitis_dk} dk bekleyin` : ""}
        </p>
      )}
      {text && <p className="max-h-72 overflow-auto break-all text-xs">{text}</p>}
    </div>
  );
}

type Tahminler = {
  sayilar: Record<string, { toplam: number; bugun: number }>;
  son: { ev: string; dep: string; pazar: string; secim: string; oran: number | null }[];
  is_durumu: {
    calisiyor: boolean;
    son_calisma: string | null;
    yeni: number;
    analiz: number;
    hata: string;
  };
};

const ENGINES = [
  ["secim", "Storm seçimleri"],
  ["storm", "Storm"],
  ["gemini", "Gemini"],
  ["evren", "EVREN"],
] as const;

function TahminKaydi() {
  const [data, setData] = useState<Tahminler | null>(null);
  const [text, setText] = useState("");

  async function run(start: boolean) {
    setText("");
    try {
      if (start) {
        await call("/tahmin/uret", "POST");
        setText("Kayıt başladı. 1-2 dakika sonra durumu yenileyin.");
      }
      setData(await call<Tahminler>("/tahmin/durum"));
    } catch (e) {
      setText(e instanceof Error ? e.message : "Sunucuya ulaşılamadı.");
    }
  }

  return (
    <div className="space-y-3 rounded-xl border border-border bg-card p-4 text-sm text-foreground">
      <p className="font-bold">Tahmin kaydı</p>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => void run(true)}>Şimdi kaydet</Button>
        <Button variant="outline" onClick={() => void run(false)}>
          Durumu göster
        </Button>
      </div>
      {text && <p>{text}</p>}
      {data && (
        <>
          <ul>
            {ENGINES.map(([key, label]) => (
              <li key={key} className="flex justify-between gap-3">
                <span>{label}</span>
                <span className="tabular-nums">
                  bugün {data.sayilar[key]?.bugun ?? 0} · toplam {data.sayilar[key]?.toplam ?? 0}
                </span>
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted-foreground">
            {data.is_durumu.calisiyor ? "Çalışıyor" : "Boşta"} · son çalışma{" "}
            {when(data.is_durumu.son_calisma)} · yeni maç {data.is_durumu.yeni} · analiz{" "}
            {data.is_durumu.analiz}
          </p>
          {data.is_durumu.hata && <p className="text-xs text-destructive">{data.is_durumu.hata}</p>}
          <ul className="space-y-1 text-xs">
            {data.son.map((x, i) => (
              <li key={i} className="border-t border-border pt-1">
                {x.ev} – {x.dep} · {x.pazar}: <b>{x.secim}</b>
                {x.oran ? ` · ${x.oran.toLocaleString("tr-TR", { minimumFractionDigits: 2 })}` : ""}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

type Test = {
  is_durumu: { calisiyor: boolean; islenen: number; toplam: number; hata: string };
  tarih: string | null;
  sonuc: {
    mac: number;
    yetersiz: boolean;
    sinama_mac?: number;
    oneri?: boolean;
    secenekler?: {
      ad: string;
      agirlik: Record<"piyasa" | "benzer" | "form" | "h2h", number>;
      n: number;
      brier: number;
      isabet: number;
    }[];
    pazarlar?: { pazar: string; n: number; isabet: number }[];
  } | null;
};

function GecmisTesti() {
  const [data, setData] = useState<Test | null>(null);
  const [text, setText] = useState("");

  async function run(start: boolean) {
    setText("");
    try {
      if (start) {
        await call("/test/calistir", "POST");
        setText("Test başladı. Birkaç dakika sürebilir; sonucu sonra gösterin.");
      }
      setData(await call<Test>("/test/sonuc"));
    } catch (e) {
      setText(e instanceof Error ? e.message : "Sunucuya ulaşılamadı.");
    }
  }

  const result = data?.sonuc;
  const pct = (n: number) => `%${Math.round(n * 100)}`;

  return (
    <div className="space-y-3 rounded-xl border border-border bg-card p-4 text-sm text-foreground">
      <p className="font-bold">Geçmiş testi (Storm)</p>
      <p className="text-xs text-muted-foreground">
        Biten maçlarda yalnız maç öncesi veriyle sınar; canlı karneye karışmaz.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => void run(true)}>Testi başlat</Button>
        <Button variant="outline" onClick={() => void run(false)}>
          Sonucu göster
        </Button>
      </div>
      {text && <p>{text}</p>}
      {data?.is_durumu.calisiyor && (
        <p>
          Çalışıyor: {data.is_durumu.islenen} / {data.is_durumu.toplam || "…"}
        </p>
      )}
      {data?.is_durumu.hata && <p className="text-destructive">{data.is_durumu.hata}</p>}
      {data && !result && !data.is_durumu.calisiyor && <p>Henüz sonuç yok.</p>}
      {result?.yetersiz && <p>Yeterli maç bulunamadı ({result.mac}).</p>}
      {result?.secenekler && (
        <>
          <p className="text-xs text-muted-foreground">
            {when(data?.tarih ?? null)} · {result.mac} maç · karşılaştırma en yeni{" "}
            {result.sinama_mac} maçta
          </p>
          <ul className="space-y-2">
            {result.secenekler.map((s) => (
              <li key={s.ad} className="rounded-lg border border-border p-2">
                <p className="flex justify-between gap-2 font-bold">
                  <span>{s.ad}</span>
                  <span className="tabular-nums">
                    isabet %{s.isabet.toLocaleString("tr-TR")} · puan{" "}
                    {s.brier.toLocaleString("tr-TR")}
                  </span>
                </p>
                <p className="text-xs text-muted-foreground">
                  piyasa {pct(s.agirlik.piyasa)} · benzer {pct(s.agirlik.benzer)} · form{" "}
                  {pct(s.agirlik.form)} · H2H {pct(s.agirlik.h2h)}
                </p>
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted-foreground">Puanda düşük olan daha iyidir.</p>
          <p className="font-bold">
            {result.oneri
              ? "Ölçümle seçilen ağırlık daha iyi çıktı."
              : "Ağırlık değiştirmeyi gerektirecek bir fark çıkmadı."}
          </p>
          <ul className="text-xs">
            {result.pazarlar?.map((p) => (
              <li key={p.pazar} className="flex justify-between gap-2">
                <span>{p.pazar}</span>
                <span className="tabular-nums">
                  isabet %{p.isabet.toLocaleString("tr-TR")} · {p.n} maç
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

/** Teşhis: Maçkolik sayfasını sunucudan çekip dosya olarak indirir. */
function SayfaTesti() {
  const [url, setUrl] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);

  async function download(path: string) {
    setBusy(true);
    setText("İndiriliyor…");
    try {
      let key = "";
      try {
        key = localStorage.getItem("oranradar.apiKey") ?? "";
      } catch {
        /* depolama kapalı */
      }
      const res = await fetch(`https://mac-takip-api.onrender.com${path}`, {
        headers: { "X-Api-Key": key },
      });
      if (!res.ok) throw new Error(`Sunucu hatası (${res.status})`);
      const body = await res.text();
      const link = document.createElement("a");
      link.href = URL.createObjectURL(new Blob([body], { type: "text/plain" }));
      link.download = `mackolik-sayfa-${Date.now()}.txt`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
      setText(
        path === "/tani/paket"
          ? `Veri paketi indirildi (${Math.round(body.length / 1024)} KB).`
          : (body.split("----- SAYFA -----")[0] ?? "İndirildi."),
      );
    } catch (e) {
      setText(e instanceof Error ? e.message : "Sunucuya ulaşılamadı.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3 rounded-xl border border-border bg-card p-4 text-sm text-foreground">
      <p className="font-bold">Maçkolik sayfa testi</p>
      <input
        type="url"
        value={url}
        onChange={(e) => setUrl(e.target.value)}
        placeholder="Maçkolik sayfa adresini yapıştırın"
        aria-label="Maçkolik sayfa adresi"
        className="w-full rounded-md border border-border bg-background px-3 py-2"
      />
      <div className="flex flex-wrap gap-2">
        <Button
          onClick={() => void download(`/tani/sayfa?url=${encodeURIComponent(url.trim())}`)}
          disabled={busy || !url.trim()}
        >
          Sayfayı indir
        </Button>
        <Button variant="outline" onClick={() => void download("/tani/paket")} disabled={busy}>
          Veri paketini indir
        </Button>
      </div>
      {text && <p className="whitespace-pre-line break-all text-xs">{text}</p>}
    </div>
  );
}

function VeriPage() {
  const [hasKey, setHasKey] = useState(false);
  const [draft, setDraft] = useState("");
  const [durum, setDurum] = useState<Durum | null>(null);
  const [cekim, setCekim] = useState<Cekim | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const ok = readKey() !== "";
    setHasKey(ok);
    if (!ok) return;
    setBusy(true);
    try {
      setDurum(await call<Durum>("/durum"));
      setCekim(await call<Cekim>("/cekim/durum"));
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Sunucuya ulaşılamadı.");
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function saveKey(value: string) {
    try {
      if (value) localStorage.setItem(KEY, value);
      else localStorage.removeItem(KEY);
    } catch {
      setMessage("Tarayıcı anahtarı saklayamıyor.");
      return;
    }
    setDraft("");
    setMessage("");
    setDurum(null);
    setCekim(null);
    void load();
  }

  async function start(mod: string) {
    setBusy(true);
    setMessage("");
    try {
      await call(`/cekim/${mod}`, "POST");
      setMessage("Çekim başlatıldı. Sonucu görmek için biraz sonra yenileyin.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Sunucuya ulaşılamadı.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader eyebrow="Sistem" title="Veri" description="Arşiv durumu ve bülten çekimi." />
      <section className="mx-auto w-full max-w-4xl space-y-4 px-4 py-8 sm:px-6">
        {message && <p className="text-sm text-foreground">{message}</p>}
        {!hasKey ? (
          <div className="space-y-3 rounded-xl border border-border bg-card p-4">
            <input
              type="password"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Erişim anahtarı"
              aria-label="Erişim anahtarı"
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-foreground"
            />
            <Button onClick={() => saveKey(draft.trim())} disabled={!draft.trim()}>
              Kaydet
            </Button>
          </div>
        ) : (
          <>
            {durum && (
              <div className="grid grid-cols-2 gap-3">
                {[
                  ["Maç", durum.maclar],
                  ["Arşiv oranı", durum.arsiv],
                  ["Açılış", durum.acilis],
                  ["Kapanış", durum.kapanis],
                ].map(([label, n]) => (
                  <div key={label} className="rounded-xl border border-border bg-card p-4">
                    <p className="text-xs text-muted-foreground">{label}</p>
                    <p className="text-xl font-bold text-foreground">
                      {Number(n).toLocaleString("tr-TR")}
                    </p>
                  </div>
                ))}
              </div>
            )}
            {durum && (
              <p className="text-sm text-muted-foreground">
                Son açılış: {when(durum.son_acilis)}
                <br />
                Son kapanış: {when(durum.son_kapanis)}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              {[
                ["acilis", "Açılış çek"],
                ["kapanis", "Kapanış çek"],
                ["sonuc", "Sonuç çek"],
              ].map(([mod, label]) => (
                <Button key={mod} disabled={busy} onClick={() => void start(mod!)}>
                  {label}
                </Button>
              ))}
              <Button variant="outline" disabled={busy} onClick={() => void load()}>
                {busy ? "Bekleyin…" : "Yenile"}
              </Button>
            </div>
            {cekim?.hata && <p className="text-sm text-destructive">{cekim.hata}</p>}
            <ul className="space-y-2">
              {cekim?.calismalar.map((r) => (
                <li
                  key={r.id}
                  className="flex justify-between gap-3 rounded-md border border-border px-3 py-2 text-sm text-foreground"
                >
                  <span>{when(r.baslangic)}</span>
                  <span>
                    {r.sonuc === "success"
                      ? "Başarılı"
                      : r.sonuc === "failure"
                        ? "Hatalı"
                        : (r.sonuc ?? "Sürüyor")}
                  </span>
                </li>
              ))}
            </ul>
            <details className="rounded-2xl bg-card p-3">
              <summary className="cursor-pointer text-sm font-bold text-brand">
                Gelişmiş araçlar ve testler
              </summary>
              <div className="mt-3 space-y-3">
                <TahminKaydi />
                <GecmisTesti />
                <SayfaTesti />
                <Araclar />
              </div>
            </details>
            <Button variant="outline" onClick={() => saveKey("")}>
              Anahtarı bu cihazdan sil
            </Button>
          </>
        )}
      </section>
    </>
  );
}

import { Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { StormIcon } from "@/components/site/StormMascot";

const API = "https://mac-takip-api.onrender.com";
const KEY = "oranradar.apiKey";

type Pick = {
  id: number;
  tarih: string | null;
  ev: string;
  dep: string;
  lig: string | number | null;
  pazar: string;
  secim: string;
  oran: number;
  olasilik: number;
  uyum: string;
  sinyal_sayisi: number;
  benzer_mac: number;
  pazarlar?: { pazar: string; secim: string; olasilik: number; oran: number | null }[];
};
type Data = { taranan: number; secimler: Pick[] };

const num = (n: number, d: number) =>
  n.toLocaleString("tr-TR", { minimumFractionDigits: d, maximumFractionDigits: d });

const when = (t: string | null) =>
  t
    ? new Date(t).toLocaleString("tr-TR", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Europe/Istanbul",
      })
    : "";

export const PICKS_CACHE = "oranradar.stormPicks";

export function StormPicks() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [needKey, setNeedKey] = useState(false);
  const [draft, setDraft] = useState("");

  const load = useCallback(async () => {
    let key = "";
    try {
      key = localStorage.getItem(KEY) ?? "";
    } catch {
      /* depolama kapalı */
    }
    if (!key) {
      setNeedKey(true);
      return;
    }
    setNeedKey(false);
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`${API}/storm/secimler`, { headers: { "X-Api-Key": key } });
      if (res.status === 401) {
        setNeedKey(true);
        setError("Erişim anahtarı hatalı.");
        return;
      }
      if (!res.ok) throw new Error(String(res.status));
      setData((await res.json()) as Data);
    } catch {
      setError("Sunucuya ulaşılamadı. Uyanması bir dakika sürebilir.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function save() {
    try {
      localStorage.setItem(KEY, draft.trim());
    } catch {
      setError("Tarayıcı anahtarı saklayamıyor.");
      return;
    }
    setDraft("");
    void load();
  }

  useEffect(() => {
    if (!data) return;
    try {
      const tags = Object.fromEntries(
        data.secimler.map((p) => [p.id, `${p.pazar}: ${p.secim} %${Math.round(p.olasilik)}`]),
      );
      sessionStorage.setItem(PICKS_CACHE, JSON.stringify(tags));
    } catch {
      /* depolama kapalı */
    }
  }, [data]);

  return (
    <div className="space-y-4">
      <h2 className="flex items-center gap-3 font-display text-3xl font-bold text-foreground">
        <StormIcon size="size-14" /> Storm seçimleri
      </h2>
      {error && <p className="text-sm text-destructive">{error}</p>}

      {needKey && (
        <div className="space-y-3 rounded-xl border border-border bg-card p-4">
          <p className="text-sm text-muted-foreground">
            Gerçek verileri görmek için erişim anahtarını bir kez girin. Yalnızca bu cihazda
            saklanır.
          </p>
          <input
            type="password"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Erişim anahtarı"
            aria-label="Erişim anahtarı"
            className="w-full rounded-md border border-border bg-background px-3 py-2 text-foreground"
          />
          <Button onClick={save} disabled={!draft.trim()}>
            Kaydet
          </Button>
        </div>
      )}

      {loading && <p className="text-sm text-muted-foreground">Storm maçları tarıyor…</p>}
      {!loading && !needKey && error && (
        <Button variant="outline" onClick={() => void load()}>
          Tekrar dene
        </Button>
      )}

      {data && !needKey && (
        <>
          <p className="text-sm text-muted-foreground">
            Önümüzdeki 36 saatten {data.taranan} maç tarandı. Olasılığı %60 ve üstü olan seçimler.
          </p>
          {data.secimler.length === 0 && (
            <p className="text-sm text-foreground">Şu an ölçütlere uyan maç yok.</p>
          )}
          <ul className="space-y-3">
            {data.secimler.map((p) => (
              <li key={p.id} className="rounded-xl border border-border bg-card p-4">
                <p className="text-xs text-muted-foreground">
                  {p.lig} · {when(p.tarih)}
                </p>
                <p className="mt-1 font-bold text-foreground">
                  {p.ev} – {p.dep}
                </p>
                <div className="mt-2 flex items-center justify-between gap-3">
                  <p className="text-sm text-foreground">
                    {p.pazar}: <span className="font-bold text-primary">{p.secim}</span> ·{" "}
                    {num(p.oran, 2)}
                  </p>
                  <span className="shrink-0 rounded-md bg-primary px-2 py-1 text-sm font-bold text-primary-foreground">
                    {p.olasilik >= 70 ? "Güçlü" : "Orta"} %{num(p.olasilik, 1)}
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Alt oran sınırı {num(100 / p.olasilik, 2)}
                  {p.oran < 100 / p.olasilik && (
                    <span className="ml-2 font-bold text-destructive">oran düşük</span>
                  )}
                </p>
                {p.pazarlar && (
                  <details className="mt-3">
                    <summary className="flex cursor-pointer items-center gap-2 text-xs font-bold text-brand">
                      <StormIcon size="size-7" /> Olası sonuçlar
                    </summary>
                    {p.pazarlar.map((t) => (
                      <div key={t.pazar} className="mt-2 text-xs text-foreground">
                        <p className="flex justify-between gap-2">
                          <span>
                            {t.pazar}: <b>{t.secim}</b>
                            {t.oran ? ` · ${num(t.oran, 2)}` : ""}
                          </span>
                          <b>%{num(t.olasilik, 1)}</b>
                        </p>
                        <div className="mt-1 h-1.5 rounded bg-muted">
                          <div
                            className="h-1.5 rounded bg-primary"
                            style={{ width: `${t.olasilik}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </details>
                )}
                <p className="mt-2 text-xs text-muted-foreground">
                  Sinyal uyumu {p.uyum} ({p.sinyal_sayisi} sinyal) · benzer maç {p.benzer_mac}
                </p>
                <Button asChild variant="outline" className="mt-3 w-full font-bold">
                  <Link to="/simulasyon" search={{ mac: p.id }}>
                    Simülasyon
                  </Link>
                </Button>
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted-foreground">
            İstatistiksel özettir, kesin tahmin değildir. Sonuçlar Karne sekmesinde.
          </p>
        </>
      )}
    </div>
  );
}

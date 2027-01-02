import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

const API = "https://mac-takip-api.onrender.com";
const KEY = "oranradar.apiKey";
const GOSTER = 5;

type Count = {
  kazandi: number;
  kaybetti: number;
  yuzde: number | null;
  kar: number;
  bahis: number;
};
type Score = { motorlar: { secim?: { dun?: Count } } };
type Pick = {
  id: number;
  tarih: string | null;
  ev: string;
  dep: string;
  pazar: string;
  secim: string;
  oran: number;
  olasilik: number;
};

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

function useApi<T>(path: string, key: string, retry: number) {
  const [state, setState] = useState<{ data?: T; error?: boolean }>({});
  useEffect(() => {
    if (!key) return;
    let active = true;
    setState({});
    fetch(API + path, { headers: { "X-Api-Key": key } })
      .then(async (res) => {
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as T;
        if (active) setState({ data });
      })
      .catch(() => active && setState({ error: true }));
    return () => {
      active = false;
    };
  }, [path, key, retry]);
  return state;
}

/** Ana sayfa: dünün karnesi ve günün seçimleri. */
export function HomeDaily() {
  const [key, setKey] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    try {
      setKey(localStorage.getItem(KEY) ?? "");
    } catch {
      setKey("");
    }
  }, []);
  const score = useApi<Score>("/tahmin/karne?gun=7", key ?? "", retry);
  const picks = useApi<{ secimler: Pick[] }>("/storm/secimler", key ?? "", retry);

  const dun = score.data?.motorlar.secim?.dun;
  const settled = dun ? dun.kazandi + dun.kaybetti : 0;
  const all = picks.data?.secimler ?? [];
  const strong = all.filter((p) => p.olasilik >= 70);
  const list = (strong.length ? strong : all).slice(0, GOSTER);

  return (
    <section className="mx-auto w-full max-w-7xl px-4 pt-14 sm:px-6">
      <p className="text-xs font-bold uppercase tracking-widest text-brand">Günlük Özet</p>
      <h2 className="mt-2 font-display text-4xl font-bold text-foreground sm:text-5xl">
        Karne ve seçimler
      </h2>

      {key === "" && (
        <p className="mt-6 text-sm text-muted-foreground">
          Görmek için{" "}
          <Link to="/veri" className="font-bold text-brand underline">
            Veri sayfasından
          </Link>{" "}
          erişim anahtarını girin.
        </p>
      )}

      {key !== "" && (
        <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <div className="self-start rounded-2xl border bg-card p-5">
            <h3 className="text-base font-bold text-card-foreground">Dünün karnesi</h3>
            {score.error ? (
              <p className="mt-3 text-sm text-muted-foreground">Karne alınamadı.</p>
            ) : !score.data ? (
              <p className="mt-3 text-sm text-muted-foreground">Yükleniyor…</p>
            ) : !dun || !settled ? (
              <p className="mt-3 text-sm text-muted-foreground">Dünden sonuçlanan seçim yok.</p>
            ) : (
              <>
                <p className="mt-2 font-display text-4xl font-bold text-brand">
                  {dun.kazandi}/{settled}
                </p>
                <p className="text-sm text-muted-foreground">
                  seçim tuttu
                  {dun.bahis ? ` · ${dun.kar > 0 ? "+" : ""}${num(dun.kar, 2)} birim` : ""}
                </p>
              </>
            )}
          </div>

          <div className="overflow-hidden rounded-2xl border bg-card">
            <h3 className="border-b px-5 py-4 text-base font-bold text-card-foreground">
              {strong.length ? "Günün güçlü seçimleri" : "Günün seçimleri"}
            </h3>
            {picks.error ? (
              <div className="space-y-3 px-5 py-6 text-sm text-muted-foreground">
                <p>Seçimler alınamadı. Sunucunun uyanması bir dakika sürebilir.</p>
                <Button variant="outline" onClick={() => setRetry((n) => n + 1)}>
                  Tekrar dene
                </Button>
              </div>
            ) : !picks.data ? (
              <p className="px-5 py-6 text-sm text-muted-foreground">Yükleniyor…</p>
            ) : !list.length ? (
              <p className="px-5 py-6 text-sm text-muted-foreground">Şu an uygun maç yok.</p>
            ) : (
              <ul className="divide-y">
                {list.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 px-5 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-card-foreground">
                        {p.ev} – {p.dep}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {when(p.tarih)} · {p.pazar}: <b className="text-brand">{p.secim}</b> ·{" "}
                        {num(p.oran, 2)}
                        {p.oran < 100 / p.olasilik && (
                          <span className="font-bold text-destructive"> · oran düşük</span>
                        )}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-md bg-primary px-2 py-1 text-xs font-bold text-primary-foreground">
                      %{num(p.olasilik, 0)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <Link
              to="/araclar/$slug"
              params={{ slug: "model-tahminleri" }}
              className="block border-t px-5 py-3 text-sm font-bold text-brand"
            >
              Tüm seçimler ve karne →
            </Link>
          </div>
        </div>
      )}
    </section>
  );
}

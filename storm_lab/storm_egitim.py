"""Storm laboratuvari: Elo + son 20 mac ile egitim ve sinav. Veritabanina YAZMAZ.
Kullanim: DATABASE_URL=... python storm_egitim.py   |   python storm_egitim.py veri.csv"""
import csv, heapq, os, sys
from collections import defaultdict, deque
from datetime import datetime, timedelta

import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

K, BASLANGIC, EV_AVANTAJI, PENCERE, MIN_MAC = 30, 1500.0, 100.0, 20, 5

SQL = """
select m.tarih, m.lig_kodu, m.ev_ad, m.dep_ad, m.skor_ev, m.skor_dep,
  a.ms1 as a1, a.msx as ax, a.ms2 as a2,
  coalesce(r.ms1, k.ms1) as k1, coalesce(r.msx, k.msx) as kx, coalesce(r.ms2, k.ms2) as k2
from matches m
left join odds_snapshots a on a.mac_id = m.id and a.asama = 'acilis'
left join odds_snapshots k on k.mac_id = m.id and k.asama = 'kapanis'
left join odds_snapshots r on r.mac_id = m.id and r.asama = 'arsiv'
where m.skor_ev is not null and m.skor_dep is not null and m.tarih < now() - interval '150 minutes'
order by m.tarih, m.id
"""


def yukle():
    if len(sys.argv) > 1:
        with open(sys.argv[1], encoding="utf-8") as f:
            satirlar = list(csv.DictReader(f))
        for r in satirlar:
            r["tarih"] = datetime.fromisoformat(r["tarih"])
        return sorted(satirlar, key=lambda r: r["tarih"])
    import psycopg
    from psycopg.rows import dict_row
    with psycopg.connect(os.environ["DATABASE_URL"], row_factory=dict_row) as c:
        c.read_only = True
        return c.execute(SQL).fetchall()


def olasilik(r, on):
    """Oranlardan buro payi cikarilmis [ev, beraber, deplasman]; oran yoksa None."""
    try:
        o = [float(r[on + s]) for s in ("1", "x", "2")]
    except (TypeError, ValueError):
        return None
    if min(o) <= 1:
        return None
    t = np.array([1 / x for x in o])
    return t / t.sum()


def hazirla(maclar):
    """Zaman sirasiyla ozellik cikarir. Bir sonuc, mac bitmeden (150 dk) kullanilmaz."""
    elo = defaultdict(lambda: BASLANGIC)
    son = defaultdict(lambda: deque(maxlen=PENCERE))
    bekleyen, ornekler = [], []

    def isle(ev, dep, sev, sdep):
        beklenen = 1 / (1 + 10 ** (-(elo[ev] + EV_AVANTAJI - elo[dep]) / 400))
        gercek = 1.0 if sev > sdep else 0.5 if sev == sdep else 0.0
        d = K * (gercek - beklenen)
        elo[ev] += d
        elo[dep] -= d
        for t, a, y in ((ev, sev, sdep), (dep, sdep, sev)):
            son[t].append((3 if a > y else 1 if a == y else 0, a, y))

    for i, r in enumerate(maclar):
        while bekleyen and bekleyen[0][0] <= r["tarih"]:
            isle(*heapq.heappop(bekleyen)[2])
        ev, dep = r["ev_ad"].strip().lower(), r["dep_ad"].strip().lower()
        sev, sdep = int(r["skor_ev"]), int(r["skor_dep"])
        if len(son[ev]) >= MIN_MAC and len(son[dep]) >= MIN_MAC:
            form = [v for t in (ev, dep) for v in np.mean(son[t], axis=0)]
            ornekler.append(dict(
                elo=[(elo[ev] + EV_AVANTAJI - elo[dep]) / 400], form=form,
                y=0 if sev > sdep else 1 if sev == sdep else 2,
                acilis=olasilik(r, "a"), kapanis=olasilik(r, "k"), ham=r))
        heapq.heappush(bekleyen, (r["tarih"] + timedelta(minutes=150), i, (ev, dep, sev, sdep)))
    return ornekler


def olc(p, y):
    p, y = np.asarray(p), np.asarray(y)
    return ((p - np.eye(3)[y]) ** 2).sum(1).mean(), 100 * (p.argmax(1) == y).mean()


def egit(egitim, sinav, alanlar):
    def X(liste):
        return np.array([sum((list(o[a]) for a in alanlar), []) for o in liste])
    model = make_pipeline(StandardScaler(), LogisticRegression(max_iter=2000))
    model.fit(X(egitim), [o["y"] for o in egitim])
    return model.predict_proba(X(sinav))


def terfi_sinavi(egitim, sinav):
    """Storm piyasanin ustune bir sey katiyor mu? Ayni maclar, ayni model, tek fark Elo + form."""
    def hazir(liste):
        return [dict(o, piyasa=list(np.log(o["kapanis"]))) for o in liste if o["kapanis"] is not None]
    eg, sn = hazir(egitim), hazir(sinav)
    if len(eg) < 1000 or len(sn) < 500:
        print("\nTerfi sinavi: oranli mac yetersiz")
        return
    y = np.array([o["y"] for o in sn])
    adaylar = {"Ham piyasa": np.array([o["kapanis"] for o in sn]),
               "Piyasa (ayarli)": egit(eg, sn, ["piyasa"]),
               "Piyasa+Elo+form": egit(eg, sn, ["piyasa", "elo", "form"])}
    print(f"\nTERFI SINAVI: egitim {len(eg)} | sinav {len(sn)} mac")
    for ad, p in adaylar.items():
        b, i = olc(p, y)
        print(f"{ad:16s} Brier {b:.4f}  isabet %{i:.1f}")

    def mac_hatasi(p):
        return ((p - np.eye(3)[y]) ** 2).sum(1)

    yeni = mac_hatasi(adaylar["Piyasa+Elo+form"])
    gecti = True
    for ad in ("Ham piyasa", "Piyasa (ayarli)"):
        fark = mac_hatasi(adaylar[ad]) - yeni  # arti: Storm daha iyi
        hata = 1.96 * fark.std(ddof=1) / np.sqrt(len(fark))
        yari = len(fark) // 2
        print(f"{ad} farki: {fark.mean():+.5f} (+/- {hata:.5f}), "
              f"ilk yari {fark[:yari].mean():+.5f}, son yari {fark[yari:].mean():+.5f}")
        gecti &= bool(fark.mean() > hata and fark[:yari].mean() > 0 and fark[yari:].mean() > 0)
    print("KARAR:", "GECTI - golge denemeye aday" if gecti else "KALDI - canliya alinmaz")


def main():
    ornekler = hazirla(yukle())
    if len(ornekler) < 500:
        sys.exit(f"Yetersiz veri: {len(ornekler)} ornek (en az 500)")
    kes = int(len(ornekler) * 0.8)
    egitim, sinav = ornekler[:kes], ornekler[kes:]
    y = [o["y"] for o in sinav]
    print(f"Egitim {len(egitim)} | Sinav {len(sinav)} mac (daha yeni, egitimde gorulmedi)")
    print(f"Hep ev sahibi: isabet %{100 * np.mean(np.array(y) == 0):.1f}\n")
    tahminler = {ad: egit(egitim, sinav, alan) for ad, alan in (
        ("Yalniz form", ["form"]), ("Yalniz Elo", ["elo"]), ("Elo + form", ["elo", "form"]))}
    for ad, p in tahminler.items():
        b, i = olc(p, y)
        print(f"{ad:12s} Brier {b:.4f}  isabet %{i:.1f}")

    # Piyasa kiyasi: ayni maclarda
    idx = [n for n, o in enumerate(sinav) if o["kapanis"] is not None]
    if idx:
        yk = [y[n] for n in idx]
        print(f"\nKapanis orani olan {len(idx)} mac:")
        for ad, p in [("Piyasa", [sinav[n]["kapanis"] for n in idx]),
                      ("Elo + form", tahminler["Elo + form"][idx])]:
            b, i = olc(p, yk)
            print(f"{ad:12s} Brier {b:.4f}  isabet %{i:.1f}")

    # CLV: acilista secilen taraf kapanisa dogru kisaldi mi
    clv, kar = [], []
    for o, p in zip(sinav, tahminler["Elo + form"]):
        if o["acilis"] is None or o["ham"]["a1"] is None or o["ham"]["k1"] is None:
            continue
        s = int(np.argmax(p - o["acilis"]))
        ek = ("1", "x", "2")[s]
        try:
            a, k = float(o["ham"]["a" + ek]), float(o["ham"]["k" + ek])
        except (TypeError, ValueError):
            continue
        clv.append(a / k - 1)
        kar.append(a - 1 if o["y"] == s else -1)
    if clv:
        print(f"\nAcilis-kapanis ({len(clv)} mac): ortalama CLV %{100 * np.mean(clv):+.2f}, "
              f"birim basina getiri %{100 * np.mean(kar):+.2f}")


    terfi_sinavi(egitim, sinav)


if __name__ == "__main__":
    main()

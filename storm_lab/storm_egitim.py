"""Storm laboratuvari: Elo + son 20 mac ile egitim ve sinav. Veritabanina YAZMAZ.
Kullanim: DATABASE_URL=... python storm_egitim.py   |   python storm_egitim.py veri.csv"""
import csv, difflib, heapq, os, sys
from collections import Counter, defaultdict, deque
from datetime import datetime, timedelta

import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

K, BASLANGIC, EV_AVANTAJI, PENCERE, MIN_MAC = 30, 1500.0, 100.0, 20, 5

SQL = """
select m.tarih, m.lig_kodu, m.ev_ad, m.dep_ad, m.ev_id, m.dep_id, m.skor_ev, m.skor_dep,
  a.ms1 as a1, a.msx as ax, a.ms2 as a2,
  coalesce(k.ms1, r.ms1) as k1, coalesce(k.msx, r.msx) as kx, coalesce(k.ms2, r.ms2) as k2,
  k.ms1 as c1, k.msx as cx, k.ms2 as c2,
  r.ms1 as r1, r.msx as rx, r.ms2 as r2
from matches m
left join odds_snapshots a on a.mac_id = m.id and a.asama = 'acilis'
left join odds_snapshots k on k.mac_id = m.id and k.asama = 'kapanis'
left join odds_snapshots r on r.mac_id = m.id and r.asama = 'arsiv'
where m.skor_ev is not null and m.skor_dep is not null and m.tarih < now() - interval '150 minutes'
order by m.tarih, m.id
"""


DOKUM_SQL = """
with x as (
  select m.id,
    (m.skor_ev is not null and m.skor_dep is not null) as sonuclu,
    bool_or(o.asama = 'acilis') as acilis,
    bool_or(o.asama = 'kapanis') as kapanis,
    bool_or(o.asama = 'arsiv') as arsiv
  from matches m left join odds_snapshots o on o.mac_id = m.id
  group by m.id, m.skor_ev, m.skor_dep
)
select count(*) as "toplam mac",
  count(*) filter (where sonuclu) as "sonuclu mac",
  count(*) filter (where arsiv) as "arsiv orani olan",
  count(*) filter (where acilis) as "acilis olan",
  count(*) filter (where kapanis) as "kapanis olan",
  count(*) filter (where acilis and kapanis) as "acilis + kapanis",
  count(*) filter (where acilis and kapanis and sonuclu) as "acilis + kapanis + sonuc"
from x
"""


def dokum():
    if len(sys.argv) > 1:
        return
    import psycopg
    with psycopg.connect(os.environ["DATABASE_URL"]) as c:
        c.read_only = True
        cur = c.execute(DOKUM_SQL)
        print("VERI DOKUMU")
        for sutun, deger in zip(cur.description, cur.fetchone()):
            print(f"  {sutun.name:26s} {deger}")
    print()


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


def takim_anahtari(maclar):
    """Takimi kimligiyle tanir. Kimliksiz satirda ad tek bir kimlige aitse o kimlik kullanilir."""
    adlar = defaultdict(set)
    for r in maclar:
        for t in ("ev", "dep"):
            if r.get(t + "_id"):
                adlar[r[t + "_ad"].strip().lower()].add(str(r[t + "_id"]))
    bos = 0
    for r in maclar:
        for t in ("ev", "dep"):
            ad, kim = r[t + "_ad"].strip().lower(), r.get(t + "_id")
            if not kim and len(adlar.get(ad, ())) == 1:
                kim = next(iter(adlar[ad]))
            bos += not kim
            r[t + "_k"] = str(kim) if kim else "ad:" + ad
    print(f"Takim kimligi: {2 * len(maclar) - bos} kayit kimlikle, {bos} kayit adla taniniyor")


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
        ev, dep = r["ev_k"], r["dep_k"]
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


def canli_sinav(ornekler):
    """Arsivle egitir, kaydedilen gercek acilis + kapanis maclarinda sinar."""
    canli = [o for o in ornekler if o["acilis"] is not None and olasilik(o["ham"], "c") is not None]
    if len(canli) < 100:
        print(f"\nCanli sinav: yetersiz ({len(canli)} mac)")
        return
    ilk = min(o["ham"]["tarih"] for o in canli)
    eg = [dict(o, piyasa=list(np.log(o["kapanis"]))) for o in ornekler
          if o["ham"]["tarih"] < ilk - timedelta(minutes=150) and o["kapanis"] is not None]
    sn = [dict(o, piyasa=list(np.log(o["acilis"]))) for o in canli]  # karar aninda yalniz acilis bilinir
    p = egit(eg, sn, ["piyasa", "elo", "form"])
    y = [o["y"] for o in sn]
    kapanis = [olasilik(o["ham"], "c") for o in sn]
    print(f"\nCANLI SINAV: arsiv egitimi {len(eg)} | acilis+kapanis sinavi {len(sn)} mac")
    for ad, t in (("Acilis orani", [o["acilis"] for o in sn]), ("Storm (acilista)", p),
                  ("Kapanis orani", kapanis)):
        br, i = olc(t, y)
        print(f"{ad:18s} Brier {br:.4f}  isabet %{i:.1f}")
    clv, kar = [], []
    for o, t in zip(sn, p):
        sec = int(np.argmax(t - o["acilis"]))
        ek = ("1", "x", "2")[sec]
        a, k = float(o["ham"]["a" + ek]), float(o["ham"]["c" + ek])
        clv.append(a / k - 1)
        kar.append(a - 1 if o["y"] == sec else -1)
    for ad, v in (("CLV", np.array(clv)), ("Getiri", np.array(kar))):
        hata = 1.96 * v.std(ddof=1) / np.sqrt(len(v))
        print(f"{ad}: %{100 * v.mean():+.2f} (+/- {100 * hata:.2f})")

    ortak = [o for o in canli if olasilik(o["ham"], "r") is not None]
    if ortak:
        fark = np.mean([np.abs(olasilik(o["ham"], "r") - olasilik(o["ham"], "c")).max() for o in ortak])
        print(f"Arsiv - kapanis uyumu ({len(ortak)} ortak mac): ortalama olasilik farki {100 * fark:.2f} puan")


def ad_dokumu(maclar):
    """Acilis+kapanis+sonuc maclarinin kaci canli sinava giremiyor ve neden?
    Takim ada gore tanindigi icin farkli yazim, gecmisi olmayan yeni takim gibi gorunur."""
    sayac, giren, toplam, eksik, adlar = Counter(), 0, 0, Counter(), {}
    for r in maclar:
        takimlar = [r["ev_k"], r["dep_k"]]
        adi = {r["ev_k"]: r["ev_ad"].strip().lower(), r["dep_k"]: r["dep_ad"].strip().lower()}
        adlar.update(adi)
        if olasilik(r, "a") is not None and olasilik(r, "c") is not None:
            toplam += 1
            az = [t for t in takimlar if sayac[t] < MIN_MAC]
            giren += not az
            eksik.update(az)
        sayac.update(takimlar)
    print(f"AD ESLESME DOKUMU: {toplam} acilis+kapanis+sonuc macinin {giren} tanesinde "
          f"iki takimin da en az {MIN_MAC} gecmis maci var")
    print(f"  Gecmisi yetersiz takim sayisi: {len(eksik)}. En sik 30 (benzer yazimli adaylarla):")
    koklu = {adlar[t] for t, n in sayac.items() if n >= 20}
    for anahtar, n in eksik.most_common(30):
        ad = adlar[anahtar]
        aday = difflib.get_close_matches(ad, [t for t in koklu if t != ad], n=3, cutoff=0.6)
        print(f"  {ad!r} (toplam {sayac[anahtar]} mac, {n} kez elendi) -> {aday or 'benzeri yok'}")
    print()


def lig_sinavi(ornekler):
    """Elo + form bazi liglerde piyasaya bir sey katiyor mu? Once sec, sonra ayri donemde dogrula."""
    veri = [dict(o, piyasa=list(np.log(o["kapanis"]))) for o in ornekler if o["kapanis"] is not None]
    a, b = int(len(veri) * 0.6), int(len(veri) * 0.8)
    egitim, secme, onay = veri[:a], veri[a:b], veri[b:]
    if len(egitim) < 1000 or len(secme) < 500:
        print("\nLig sinavi: veri yetersiz")
        return

    def farklar(donem):
        """Lig -> mac basina kazanc (arti: Storm daha iyi); iki piyasa olcusunun zor olanina karsi."""
        y = np.array([o["y"] for o in donem])
        hata = lambda p: ((p - np.eye(3)[y]) ** 2).sum(1)
        yeni = hata(egit(egitim, donem, ["piyasa", "elo", "form"]))
        eskiler = [hata(egit(egitim, donem, ["piyasa"])), hata(np.array([o["kapanis"] for o in donem]))]
        ligler = defaultdict(list)
        for n, o in enumerate(donem):
            ligler[o["ham"]["lig_kodu"]].append(n)
        return {lig: [e[idx] - yeni[idx] for e in eskiler] for lig, idx in ligler.items()}

    def ozet(liste):  # en zayif kiyas
        sonuc = [(f.mean(), 1.96 * f.std(ddof=1) / np.sqrt(len(f))) for f in liste]
        return min(sonuc, key=lambda x: x[0] - x[1])

    s_, o_ = farklar(secme), farklar(onay)
    sinanan = {lig: v for lig, v in s_.items() if len(v[0]) >= 200}
    adaylar = [lig for lig, v in sinanan.items() if ozet(v)[0] > ozet(v)[1]]
    print(f"\nLIG SINAVI: {len(sinanan)} lig sinandi (secme doneminde en az 200 mac)")
    print(f"  Sans eseri beklenen aday: en cok ~{0.025 * len(sinanan):.1f} | secmeyi gecen: {len(adaylar)}")
    onayli = []
    for lig in sorted(adaylar, key=lambda x: -ozet(sinanan[x])[0]):
        sf, sh = ozet(sinanan[lig])
        satir = f"  {lig}: secme {sf:+.4f} (+/- {sh:.4f}, {len(sinanan[lig][0])} mac)"
        if lig not in o_ or len(o_[lig][0]) < 100:
            print(satir + " | onay: mac yetersiz")
            continue
        of, oh = ozet(o_[lig])
        gecti = bool(of > oh)
        onayli += [lig] if gecti else []
        print(satir + f" | onay {of:+.4f} (+/- {oh:.4f}) {'GECTI' if gecti else 'KALDI'}")
    print("LIG KARARI:", f"golge denemeye aday: {', '.join(onayli)}" if onayli else "hicbir lig dogrulanmadi")


def main():
    dokum()
    maclar = yukle()
    takim_anahtari(maclar)
    ad_dokumu(maclar)
    ornekler = hazirla(maclar)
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

    terfi_sinavi(egitim, sinav)
    canli_sinav(ornekler)
    lig_sinavi(ornekler)


if __name__ == "__main__":
    main()

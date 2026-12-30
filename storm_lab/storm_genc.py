"""Genc / Ergen evresi: yeni sinyal sinavlari, guven karnesi ve sut istatistigi hazirligi. Veritabanina YAZMAZ."""
import os, sys

import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

import storm_egitim as se


def sinyal_sinavi(ornekler):
    """Dinlenme gunu ve lig gol ortalamasi: her biri tek basina piyasaya bir sey katiyor mu?"""
    print("\nGENC: YENI SINYALLER (arti kazanc iyi; kiyas ayarli piyasa ve ham piyasa)")

    def ms_piyasa(o):
        return o["kapanis"]

    def ikili_piyasa(evet, hayir):
        def f(o):
            q = se.ikili(o["ham"], evet, hayir)
            if q is None:
                return None
            q = min(max(q, 0.01), 0.99)
            return np.array([1 - q, q])
        return f

    pazarlar = (("Mac sonucu", ms_piyasa, lambda o: o["y"]),
                ("2,5 Ust", ikili_piyasa("au_e", "au_h"), lambda o: int(o["sev"] + o["sdep"] >= 3)),
                ("KG Var", ikili_piyasa("kg_e", "kg_h"), lambda o: int(o["sev"] > 0 and o["sdep"] > 0)))
    for ad, piyasa, sonuc in pazarlar:
        veri = [(o, q, sonuc(o)) for o in ornekler if (q := piyasa(o)) is not None]
        kes = int(len(veri) * 0.8)
        egitim, sinav = veri[:kes], veri[kes:]
        if len(egitim) < 1000 or len(sinav) < 500:
            print(f"  {ad}: oranli mac yetersiz")
            continue
        y = np.array([s for _, _, s in sinav])
        ham = np.array([q for _, q, _ in sinav])

        def hata(p):
            return ((p - np.eye(p.shape[1])[y]) ** 2).sum(1)

        def tahmin(ek):
            X = lambda liste: np.array([list(np.log(q)) + [v for a in ek for v in o[a]] for o, q, _ in liste])
            model = make_pipeline(StandardScaler(), LogisticRegression(max_iter=2000))
            return model.fit(X(egitim), [s for _, _, s in egitim]).predict_proba(X(sinav))

        kiyaslar = [hata(ham), hata(tahmin([]))]
        for sinyal in ("dinlenme", "lig_gol"):
            yeni = hata(tahmin([sinyal]))
            gecti, kazanc = True, []
            for eski in kiyaslar:
                fark = eski - yeni
                yari = len(fark) // 2
                kazanc.append(fark.mean())
                gecti &= bool(fark.mean() > 1.96 * fark.std(ddof=1) / np.sqrt(len(fark))
                              and fark[:yari].mean() > 0 and fark[yari:].mean() > 0)
            print(f"  {ad:10s} + {sinyal:8s} ({len(sinav)} mac): kazanc {min(kazanc):+.5f} "
                  f"{'GECTI' if gecti else 'KALDI'}")


def guven_karnesi(ornekler):
    """Storm '%60' dediginde gercekten %60 tutuyor mu? Tutmadigi yerde 'fikrim yok' demeli."""
    print("\nERGEN: GUVEN KARNESI (soyledigi -> tutan)")
    kes = int(len(ornekler) * 0.8)
    egitim, sinav = ornekler[:kes], ornekler[kes:]
    for baslik, alanlar, oranli in (("Oran yokken (Elo + form)", ["elo", "form"], False),
                                    ("Oran varken (piyasa + Elo + form)", ["piyasa", "elo", "form"], True)):
        def hazir(liste):
            if not oranli:
                return liste
            return [dict(o, piyasa=list(np.log(o["kapanis"]))) for o in liste if o["kapanis"] is not None]
        eg, sn = hazir(egitim), hazir(sinav)
        if len(eg) < 1000 or len(sn) < 500:
            print(f"  {baslik}: veri yetersiz")
            continue
        p = se.egit(eg, sn, alanlar)
        en, tuttu = p.max(1), p.argmax(1) == np.array([o["y"] for o in sn])
        az = np.array([o["gecmis"] < 10 for o in sn])
        print(f"  {baslik}")
        for grup, maske in (("5-9 mac gecmisi", az), ("10+ mac gecmisi", ~az)):
            for alt, ust in ((0, .45), (.45, .55), (.55, .65), (.65, 1.01)):
                m = maske & (en >= alt) & (en < ust)
                if m.sum() < 100:
                    continue
                soz, gercek = 100 * en[m].mean(), 100 * tuttu[m].mean()
                pay = 196 * np.sqrt(tuttu[m].mean() * (1 - tuttu[m].mean()) / m.sum())
                durust = abs(soz - gercek) <= max(pay, 3)
                print(f"    {grup:15s} %{soz:.0f} -> %{gercek:.0f} ({m.sum()} mac) "
                      f"{'guvenilir' if durust else 'SAPIYOR'}")


SUT_SQL = """
select count(*) as kayit,
  count(*) filter (where e.alinma < m.tarih) as once,
  count(*) filter (where e.alinma < m.tarih and m.skor_ev is not null) as sonuclu
from mac_ek e join matches m on m.id = e.mac_id
where jsonb_typeof(e.veri #> '{istatistik,ev}') = 'object'
  and jsonb_typeof(e.veri #> '{istatistik,dep}') = 'object'
"""

SUT_ESIGI = 3000


def sut_hazirligi():
    """Mac ONCESI alinmis sut istatistigi ne kadar birikmis? Sonradan alinan veri sinavda kullanilamaz."""
    if len(sys.argv) > 1:
        return
    import psycopg
    try:
        with psycopg.connect(os.environ["DATABASE_URL"]) as c:
            c.read_only = True
            kayit, once, sonuclu = c.execute(SUT_SQL).fetchone()
        print(f"\nSUT ISTATISTIGI: kayitli {kayit} | mac oncesi alinan {once} | "
              f"sinavda kullanilabilir {sonuclu} / {SUT_ESIGI}")
    except psycopg.Error as e:
        print("\nSUT ISTATISTIGI sayilamadi:", str(e)[:200])


ASAMA2_ESIGI = 5000


def ikinci_asama(maclar):
    """1. asama: arsiv kapanislariyla piyasayi ogren. 2. asama: acilista karar verirken neyi duzeltmeli?
    Duzeltme temel modelin yerine gecmez; daha yeni maclarda temeli gecemezse kullanilmaz."""
    canli = se.acilis_kapanis_maclari(maclar)
    print(f"\nIKINCI ASAMA: acilis+kapanis+sonuc {len(canli)} mac (takim gecmisi aranmaz)")
    if len(canli) < ASAMA2_ESIGI:
        print(f"  veri birikiyor: {len(canli)} / {ASAMA2_ESIGI}")
        return
    ilk = canli[0]["tarih"]
    arsiv = []
    for r in maclar:
        k = se.olasilik(r, "k")
        if r["tarih"] < ilk and k is not None:
            sev, sdep = int(r["skor_ev"]), int(r["skor_dep"])
            arsiv.append((np.log(k), 0 if sev > sdep else 1 if sev == sdep else 2))
    temel = LogisticRegression(max_iter=2000).fit([x for x, _ in arsiv], [y for _, y in arsiv])
    kes = int(len(canli) * 0.7)
    egitim, sinav = canli[:kes], canli[kes:]

    def temel_tahmin(liste):
        return temel.predict_proba([np.log(o["a"]) for o in liste])

    # guclu duzenlilestirme: az veriyle temelden uzaklasmasin
    duzeltme = LogisticRegression(C=0.05, max_iter=2000).fit(
        np.log(temel_tahmin(egitim)), [o["y"] for o in egitim])
    y = np.array([o["y"] for o in sinav])
    hata = lambda p: ((p - np.eye(3)[y]) ** 2).sum(1)
    once = temel_tahmin(sinav)
    fark = hata(once) - hata(duzeltme.predict_proba(np.log(once)))
    sinir = 1.96 * fark.std(ddof=1) / np.sqrt(len(fark))
    print(f"  {len(sinav)} yeni macta kazanc {fark.mean():+.5f} (+/- {sinir:.5f}) "
          f"{'GECTI - golge denemeye aday' if fark.mean() > sinir else 'KALDI - temel model kalir'}")


def calistir(ornekler, maclar):
    ikinci_asama(maclar)
    sinyal_sinavi(ornekler)
    guven_karnesi(ornekler)
    sut_hazirligi()

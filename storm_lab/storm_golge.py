"""KG Var golge tahmini: onumuzdeki 30 saatin maclarini tahmin eder, tahminler tablosuna motor='golge' yazar.
Sitede gosterilmez; karnesi storm-lab ciktisinda 'golge' satiri olarak gorunur."""
import os, sys

import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

import storm_egitim as se

SURUM = "golge-kg-1"

GELECEK_SQL = """
select m.id, m.tarih, m.lig_kodu, m.ev_ad, m.dep_ad, m.ev_id, m.dep_id, m.skor_ev, m.skor_dep,
  null as a1, null as ax, null as a2, null as k1, null as kx, null as k2,
  coalesce(k.kg_var, a.kg_var) as kg_e, coalesce(k.kg_yok, a.kg_yok) as kg_h
from matches m
left join odds_snapshots a on a.mac_id = m.id and a.asama = 'acilis'
left join odds_snapshots k on k.mac_id = m.id and k.asama = 'kapanis'
where m.skor_ev is null and m.tarih > now() and m.tarih < now() + interval '30 hours'
order by m.tarih, m.id
"""


def tahmin_et(gecmis, gelecek):
    """[(mac_id, secim, secim_no, oran, yuzde)]"""
    maclar = gecmis + gelecek
    se.takim_anahtari(maclar)
    egitim, sirada = [], []
    for o in se.hazirla(maclar):
        q = se.ikili(o["ham"], "kg_e", "kg_h")
        if q is None:
            continue
        q = min(max(q, 0.01), 0.99)
        x = [np.log(q / (1 - q))] + o["gol"] + o["form"] + o["elo"]
        if o["y"] is None:
            sirada.append((o["ham"], x))
        else:
            egitim.append((x, int(o["sev"] > 0 and o["sdep"] > 0)))
    if len(egitim) < 1000 or not sirada:
        print(f"Tahmin yok: egitim {len(egitim)}, siradaki mac {len(sirada)}")
        return []
    model = make_pipeline(StandardScaler(), LogisticRegression(max_iter=2000))
    model.fit([x for x, _ in egitim], [y for _, y in egitim])
    sonuc = []
    for (r, _), p in zip(sirada, model.predict_proba([x for _, x in sirada])[:, 1]):
        no = 0 if p >= 0.5 else 1  # 0=Var 1=Yok
        sonuc.append((r["id"], ("Var", "Yok")[no], no, float(r[("kg_e", "kg_h")[no]]),
                      round(100 * float(p if no == 0 else 1 - p), 1)))
    return sonuc


def main():
    import psycopg
    from psycopg.rows import dict_row
    sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "backend", "app"))
    import tahmin
    url = os.environ["DATABASE_URL"]
    with psycopg.connect(url, row_factory=dict_row) as c:
        c.read_only = True
        gecmis, gelecek = c.execute(se.SQL).fetchall(), c.execute(GELECEK_SQL).fetchall()
    satirlar = tahmin_et(gecmis, gelecek)  # egitim sirasinda veritabani baglantisi acik kalmaz
    if not satirlar:
        return
    with psycopg.connect(url, row_factory=dict_row) as c:
        for mac_id, secim, no, oran, yuzde in satirlar:
            tahmin.ekle(c, mac_id, "golge", "kg", "Karşılıklı Gol", secim, no, oran, yuzde, SURUM)
    print(f"{len(satirlar)} golge tahmin gonderildi (daha once yazilanlar degismez)")


if __name__ == "__main__":
    main()

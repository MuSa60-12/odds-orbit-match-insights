"""Gecmis testi: Storm'u biten maclarda yalniz mac oncesi veriyle sinar ve
agirlik secenekleri karsilastirir.

Olcu: Brier puani (dusuk olan iyi). Agirliklar eski %70'lik dilimde secilir,
yeni %30'luk dilimde sinanir; boylece secilen agirlik kendi verisiyle olculmez.
"""
from app import storm2
from app.tahmin import tuttu

SINYALLER = ("piyasa", "benzer", "form", "h2h")
EGITIM_ORANI = 0.7
MIN_IYILESME = 0.002   # bundan kucuk fark onerilmez


def ornekler(tahmin, skor_ev, skor_dep, iy_ev=None, iy_dep=None):
    """Bir macin pazar tahminleri + gercek sonuc. Sinyalin etkisi, orneklem
    buyuklugune gore kirpilmis agirligin tam agirliga oranidir."""
    sonuc = []
    for t in tahmin:
        n = len(t["secenekler"])
        gercek = next((i for i in range(n)
                       if tuttu(t["kod"], i, skor_ev, skor_dep, iy_ev, iy_dep)), None)
        if gercek is None:
            continue
        sonuc.append({
            "kod": t["kod"], "pazar": t["pazar"], "gercek": gercek,
            "bil": {k: (a / storm2.AGIRLIK[k], p) for k, (a, p) in t["bilesenler"].items()},
        })
    return sonuc


def birlestir(bil, agirlik):
    paylar = [(agirlik[k] * etki, p) for k, (etki, p) in bil.items() if agirlik[k] * etki > 0]
    if not paylar:
        paylar = [(1.0, bil["piyasa"][1])]
    toplam = sum(a for a, _ in paylar)
    p = [sum(a * x[i] for a, x in paylar) / toplam for i in range(len(paylar[0][1]))]
    s = sum(p)
    return [x / s for x in p]


def olc(liste, agirlik):
    if not liste:
        return {"n": 0, "brier": None, "isabet": None}
    brier = isabet = 0
    for o in liste:
        p = birlestir(o["bil"], agirlik)
        brier += sum((x - (i == o["gercek"])) ** 2 for i, x in enumerate(p))
        isabet += max(range(len(p)), key=lambda i: p[i]) == o["gercek"]
    return {"n": len(liste), "brier": round(brier / len(liste), 4),
            "isabet": round(100 * isabet / len(liste), 1)}


def aday_agirliklar():
    for b in range(5):
        for f in range(5):
            for h in range(5):
                if b + f + h <= 7:
                    yield {"piyasa": (10 - b - f - h) / 10, "benzer": b / 10,
                           "form": f / 10, "h2h": h / 10}


def degerlendir(maclar):
    """maclar: eskiden yeniye, her biri ornekler() listesi."""
    kes = int(len(maclar) * EGITIM_ORANI)
    egitim = [o for m in maclar[:kes] for o in m]
    sinama = [o for m in maclar[kes:] for o in m]
    if not egitim or not sinama:
        return {"mac": len(maclar), "yetersiz": True}
    mevcut = dict(storm2.AGIRLIK)
    piyasa = {k: float(k == "piyasa") for k in SINYALLER}
    en_iyi = min(aday_agirliklar(), key=lambda w: olc(egitim, w)["brier"])
    sonuc = {
        "mac": len(maclar), "yetersiz": False,
        "sinama_mac": len(maclar) - kes,
        "secenekler": [
            {"ad": ad, "agirlik": w, **olc(sinama, w)}
            for ad, w in (("Şu anki", mevcut), ("Ölçümle seçilen", en_iyi), ("Yalnız piyasa", piyasa))
        ],
    }
    simdiki, secilen = sonuc["secenekler"][0], sonuc["secenekler"][1]
    sonuc["oneri"] = simdiki["brier"] - secilen["brier"] >= MIN_IYILESME
    tum = egitim + sinama
    sonuc["pazarlar"] = [
        dict(olc([o for o in tum if o["pazar"] == ad], mevcut), pazar=ad)
        for ad in dict.fromkeys(o["pazar"] for o in tum)
    ]
    return sonuc

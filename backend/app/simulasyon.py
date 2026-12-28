"""Mac simulasyonu icin beklenen goller: piyasa oranlari + son N mac formu.

Sahne ve denemeler arayuzde uretilir; burada yalnizca iki takimin beklenen
gol sayisi hesaplanir.
"""
from app import storm2

PENCERELER = (5, 10, 15, 20)
IZGARA = [x / 20 for x in range(3, 71)]   # 0.15 .. 3.50


def _yuzdeler(oranlar):
    try:
        ters = [1 / float(o) for o in oranlar if float(o) > 1]
    except (TypeError, ValueError):
        return None
    if len(ters) != len(oranlar):
        return None
    return [100 * t / sum(ters) for t in ters]


def piyasa_golleri(oran):
    """MS (ve varsa 2,5 A/U) oranlarina en iyi uyan (ev, deplasman) beklenen golu."""
    ms = _yuzdeler([(oran or {}).get(k) for k in ("ms1", "msx", "ms2")])
    if not ms:
        return None
    au = _yuzdeler([oran.get("au25_ust"), oran.get("au25_alt")])
    pmf = {l: storm2._pmf(l) for l in IZGARA}
    en_iyi, en_hata = None, None
    for le in IZGARA:
        for ld in IZGARA:
            ev = ber = dep = ust = toplam = 0.0
            for i, a in enumerate(pmf[le]):
                for j, b in enumerate(pmf[ld]):
                    p = a * b
                    toplam += p
                    if i > j:
                        ev += p
                    elif i == j:
                        ber += p
                    else:
                        dep += p
                    if i + j > 2:
                        ust += p
            hata = sum((100 * x / toplam - y) ** 2 for x, y in zip((ev, ber, dep), ms))
            if au:
                hata += (100 * ust / toplam - au[0]) ** 2
            if en_hata is None or hata < en_hata:
                en_iyi, en_hata = (le, ld), hata
    return en_iyi


def karisim(piyasa, form):
    """Storm agirliklariyla (piyasa : form) beklenen golleri birlestirir."""
    if piyasa and form:
        a, b = storm2.AGIRLIK["piyasa"], storm2.AGIRLIK["form"]
        return tuple((a * p + b * f) / (a + b) for p, f in zip(piyasa, form))
    return piyasa or form


def pencereler(oran, satirlar, ev, dep):
    """satirlar: takim anahtarlarina cevrilmis gecmis (yeniden eskiye)."""
    ev_m, dep_m = storm2.takim_maclari(satirlar, ev), storm2.takim_maclari(satirlar, dep)
    piyasa = piyasa_golleri(oran)
    sonuc = []
    for n in PENCERELER:
        fe = storm2.takim_ozeti(ev_m[:n], ev)
        fd = storm2.takim_ozeti(dep_m[:n], dep)
        form = storm2.beklenen_goller(fe, fd, en_az=PENCERELER[0])
        lam = karisim(piyasa, form)
        if lam:
            sonuc.append({
                "n": n, "ev": round(lam[0], 3), "dep": round(lam[1], 3), "form": bool(form),
                "ev_mac": fe["mac_sayisi"] if fe else 0, "dep_mac": fd["mac_sayisi"] if fd else 0,
            })
    return sonuc

"""Storm v2: piyasa, benzer maclar, son 15 mac formu ve H2H sinyallerini
pazar bazinda birlestiren kural tabanli olasilik motoru.

Saf fonksiyonlar: veritabani, ag ve dis servis yok; ayni girdi = ayni cikti.
Girdiler yalnizca analiz edilen macin tarihinden ONCEKI maclardir (sorgu main.py'de
bu siniri uygular); bu modul macin kendi sonucunu veya sonrasini asla gormez.
"""
import math

FORM_ADET = 15
H2H_ADET = 10
MIN_FORM = 6   # Poisson icin her takimda en az bu kadar mac
MIN_H2H = 3
MIN_BENZER = 30
MIN_IY = 5     # iy skoru bilinen en az mac (empirik iy alt/ust icin)

# Sabit agirliklar (kalibre edilmis degil, kural tabanli karisim). Eksik sinyal
# varsa kalan agirliklar yeniden normalize edilir; piyasa her zaman vardir.
AGIRLIK = {"piyasa": 0.50, "benzer": 0.20, "form": 0.20, "h2h": 0.10}


def _skorlu(r):
    return r.get("skor_ev") is not None and r.get("skor_dep") is not None


def _yuzde(x, n):
    return round(100.0 * x / n, 1) if n else None


def takim_ozeti(satirlar, takim_id):
    """Bir takimin son maclarindan (en yeniden eskiye) form ozeti. Takim hangi
    taraftaysa (ev/deplasman) kendi atilan/yenilen golu hesaplanir."""
    g = b = m = atilan = yenilen = ust25 = kg = n = 0
    iy_n = iy_ust15 = 0
    dizi = []
    for r in satirlar or []:
        if not _skorlu(r):
            continue
        if r.get("ev_id") == takim_id:
            gf, ga = r["skor_ev"], r["skor_dep"]
        elif r.get("dep_id") == takim_id:
            gf, ga = r["skor_dep"], r["skor_ev"]
        else:
            continue
        n += 1
        atilan += gf
        yenilen += ga
        if gf > ga:
            g += 1
            dizi.append("G")
        elif gf == ga:
            b += 1
            dizi.append("B")
        else:
            m += 1
            dizi.append("M")
        ust25 += 1 if gf + ga >= 3 else 0
        kg += 1 if gf > 0 and ga > 0 else 0
        if r.get("iy_ev") is not None and r.get("iy_dep") is not None:
            iy_n += 1
            iy_ust15 += 1 if r["iy_ev"] + r["iy_dep"] >= 2 else 0
    if not n:
        return None
    return {
        "mac_sayisi": n,
        "galibiyet": g,
        "beraberlik": b,
        "maglubiyet": m,
        "atilan_gol": atilan,
        "yenilen_gol": yenilen,
        "atilan_ort": round(atilan / n, 2),
        "yenilen_ort": round(yenilen / n, 2),
        "ust25_yuzde": _yuzde(ust25, n),
        "kg_var_yuzde": _yuzde(kg, n),
        "iy_mac_sayisi": iy_n,
        "iy_ust15_yuzde": _yuzde(iy_ust15, iy_n) if iy_n >= MIN_IY else None,
        "son5": "".join(dizi[:5]),
    }


def h2h_ozeti(satirlar, ev_id):
    """Iki takimin onceki karsilasmalari; yuzdeler analiz edilen macin EV takimi
    (ev_id) acisindan verilir (ev_yuzde = o takimin galibiyet orani)."""
    ev_g = ber = dep_g = ust25 = kg = n = 0
    toplam = 0
    iy_n = iy_ust15 = 0
    for r in satirlar or []:
        if not _skorlu(r):
            continue
        if r.get("ev_id") == ev_id:
            gf, ga = r["skor_ev"], r["skor_dep"]
        elif r.get("dep_id") == ev_id:
            gf, ga = r["skor_dep"], r["skor_ev"]
        else:
            continue
        n += 1
        toplam += gf + ga
        if gf > ga:
            ev_g += 1
        elif gf == ga:
            ber += 1
        else:
            dep_g += 1
        ust25 += 1 if gf + ga >= 3 else 0
        kg += 1 if gf > 0 and ga > 0 else 0
        if r.get("iy_ev") is not None and r.get("iy_dep") is not None:
            iy_n += 1
            iy_ust15 += 1 if r["iy_ev"] + r["iy_dep"] >= 2 else 0
    if not n:
        return None
    return {
        "mac_sayisi": n,
        "ev_galibiyet": ev_g,
        "beraberlik": ber,
        "dep_galibiyet": dep_g,
        "ev_yuzde": _yuzde(ev_g, n),
        "beraberlik_yuzde": _yuzde(ber, n),
        "deplasman_yuzde": _yuzde(dep_g, n),
        "gol_ortalamasi": round(toplam / n, 2),
        "ust25_yuzde": _yuzde(ust25, n),
        "kg_var_yuzde": _yuzde(kg, n),
        "iy_mac_sayisi": iy_n,
        "iy_ust15_yuzde": _yuzde(iy_ust15, iy_n) if iy_n >= MIN_IY else None,
    }


def takim_eslestir(satirlar, kimlikler):
    """Iki tarafi ortak takim anahtarina cevirir. kimlikler: {takim_id: anahtar}.
    Kimligi bos kayitlarda (bulten / bot maclari) SQL'den gelen kucuk harfli ad
    (ev_k / dep_k) anahtar olur; tanimadigimiz kimlikler oldugu gibi kalir."""
    sonuc = []
    for r in satirlar or []:
        x = dict(r)
        for taraf in ("ev", "dep"):
            kim = r.get(taraf + "_id")
            x[taraf + "_id"] = r.get(taraf + "_k") if kim is None else kimlikler.get(kim, kim)
        sonuc.append(x)
    return sonuc


def takim_maclari(satirlar, takim):
    """Takimin oynadigi maclar (sira korunur: en yeniden eskiye)."""
    return [r for r in satirlar if takim in (r.get("ev_id"), r.get("dep_id"))]


def _pmf(lam, k_max=10):
    p = [math.exp(-lam)]
    for k in range(1, k_max + 1):
        p.append(p[-1] * lam / k)
    return p


def beklenen_goller(form_ev, form_dep, en_az=MIN_FORM):
    """Iki takimin form ortalamalarindan (atilan + rakibin yedigi)/2 beklenen gol."""
    if not form_ev or not form_dep:
        return None
    if min(form_ev["mac_sayisi"], form_dep["mac_sayisi"]) < en_az:
        return None

    def sinirla(x):
        return min(4.0, max(0.2, x))

    return (
        sinirla((form_ev["atilan_ort"] + form_dep["yenilen_ort"]) / 2),
        sinirla((form_dep["atilan_ort"] + form_ev["yenilen_ort"]) / 2),
    )


def poisson_pazarlari(lam_ev, lam_dep):
    """Bagimsiz Poisson golleriyle MS, alt/ust ve KG olasiliklari (yuzde)."""
    pe, pd = _pmf(lam_ev), _pmf(lam_dep)
    toplam = ev = ber = dep = kg = 0.0
    ust = {1.5: 0.0, 2.5: 0.0, 3.5: 0.0}
    for i, a in enumerate(pe):
        for j, b in enumerate(pd):
            p = a * b
            toplam += p
            if i > j:
                ev += p
            elif i == j:
                ber += p
            else:
                dep += p
            if i > 0 and j > 0:
                kg += p
            for cizgi in ust:
                if i + j > cizgi:
                    ust[cizgi] += p
    f = 100.0 / toplam
    return {
        "ms": [ev * f, ber * f, dep * f],
        "ust": {c: v * f for c, v in ust.items()},
        "kg": kg * f,
    }


def ikili_yuzde(a, b):
    """Iki sonuclu pazarda marji temizlenmis ilk sonucun yuzdesi."""
    try:
        x, y = 1 / float(a), 1 / float(b)
    except (TypeError, ValueError, ZeroDivisionError):
        return None
    return 100.0 * x / (x + y)


def _etiket_uyum(en, bilesenler):
    oylar = [max(range(len(p)), key=lambda i: p[i]) for _, p in bilesenler.values()]
    n = len(oylar)
    uyan = sum(1 for o in oylar if o == en)
    if n == 1:
        return "tek sinyal"
    if uyan == n:
        return "yüksek"
    if uyan * 2 > n:
        return "orta"
    return "düşük"


def _pazar(kod, ad, secenekler, bilesenler):
    """bilesenler: {sinyal: (agirlik, [yuzde, ...])}, secenekler ile ayni sirada.
    Piyasa sinyali yoksa pazar acik degildir ve atlanir."""
    mevcut = {
        k: v for k, v in bilesenler.items()
        if v and v[0] > 0 and v[1] and len(v[1]) == len(secenekler)
        and all(x is not None for x in v[1])
    }
    if "piyasa" not in mevcut:
        return None
    wsum = sum(a for a, _ in mevcut.values())
    nihai = [sum(a * p[i] for a, p in mevcut.values()) / wsum for i in range(len(secenekler))]
    s = sum(nihai)
    nihai = [100.0 * x / s for x in nihai]
    en = max(range(len(nihai)), key=lambda i: nihai[i])
    piyasa = mevcut["piyasa"][1]
    return {
        "kod": kod,
        "pazar": ad,
        "secenekler": [{"ad": secenekler[i], "olasilik": round(nihai[i], 1)} for i in range(len(secenekler))],
        "en_muhtemel": secenekler[en],
        "olasilik": round(nihai[en], 1),
        "sinyaller": {k: round(p[en], 1) for k, (_, p) in mevcut.items()},
        "piyasadan_fark_puan": round(nihai[en] - piyasa[en], 1),
        "uyum": _etiket_uyum(en, mevcut),
        "sinyal_sayisi": len(mevcut),
        # gecmis testi icin her sinyalin agirligi ve tum yuzdeleri
        "bilesenler": {k: (a, list(p)) for k, (a, p) in mevcut.items()},
    }


def pazar_tahmini(b):
    """Baglamdaki (yalnizca mac oncesi) verilerden pazar bazli en muhtemel sonuclar.

    Kullanilan baglam anahtarlari: mac, guncel_oranlar, ima_edilen_olasilik_yuzde,
    benzer_maclar_arsiv, form_ev_arsiv, form_dep_arsiv, h2h_arsiv."""
    mac = b["mac"]
    guncel = b.get("guncel_oranlar") or {}
    ima = b["ima_edilen_olasilik_yuzde"]
    benzer = b.get("benzer_maclar_arsiv")
    form_ev, form_dep = b.get("form_ev_arsiv"), b.get("form_dep_arsiv")
    h2h = b.get("h2h_arsiv")

    w_benzer = AGIRLIK["benzer"] if benzer and benzer.get("mac_sayisi", 0) >= MIN_BENZER else 0.0
    lam = beklenen_goller(form_ev, form_dep)
    w_form = 0.0
    if lam:
        w_form = AGIRLIK["form"] * min(1.0, min(form_ev["mac_sayisi"], form_dep["mac_sayisi"]) / FORM_ADET)
    pois = poisson_pazarlari(*lam) if lam else None
    w_h2h = 0.0
    if h2h and h2h.get("mac_sayisi", 0) >= MIN_H2H:
        w_h2h = AGIRLIK["h2h"] * min(1.0, h2h["mac_sayisi"] / 8.0)
    w_p = AGIRLIK["piyasa"]

    def iki(p):
        return [p, 100.0 - p] if p is not None else None

    sonuc = []

    # --- Mac sonucu
    ms_sec = [f"{mac['ev']} (1)", "Beraberlik (X)", f"{mac['deplasman']} (2)"]
    bil = {"piyasa": (w_p, [ima["ev"], ima["beraberlik"], ima["deplasman"]])}
    if w_benzer:
        bil["benzer"] = (w_benzer, [benzer["ev_yuzde"], benzer["beraberlik_yuzde"], benzer["deplasman_yuzde"]])
    if pois:
        bil["form"] = (w_form, pois["ms"])
    if w_h2h:
        bil["h2h"] = (w_h2h, [h2h["ev_yuzde"], h2h["beraberlik_yuzde"], h2h["deplasman_yuzde"]])
    p = _pazar("ms", "Maç Sonucu", ms_sec, bil)
    if p:
        sonuc.append(p)

    # --- Alt/Ust cizgileri (yalnizca piyasada acik olanlar)
    for cizgi, ust_k, alt_k, ad in (
        (1.5, "au15_ust", "au15_alt", "1,5 Alt/Üst"),
        (2.5, "au25_ust", "au25_alt", "2,5 Alt/Üst"),
        (3.5, "au35_ust", "au35_alt", "3,5 Alt/Üst"),
    ):
        pm = ikili_yuzde(guncel.get(ust_k), guncel.get(alt_k))
        if pm is None:
            continue
        bil = {"piyasa": (w_p, iki(pm))}
        if cizgi == 2.5 and w_benzer and benzer.get("ust25_yuzde") is not None:
            bil["benzer"] = (w_benzer, iki(benzer["ust25_yuzde"]))
        if pois:
            bil["form"] = (w_form, iki(pois["ust"][cizgi]))
        if cizgi == 2.5 and w_h2h and h2h.get("ust25_yuzde") is not None:
            bil["h2h"] = (w_h2h, iki(h2h["ust25_yuzde"]))
        p = _pazar(f"au{int(cizgi * 10)}", ad, ["Üst", "Alt"], bil)
        if p:
            sonuc.append(p)

    # --- Karsilikli gol
    pm = ikili_yuzde(guncel.get("kg_var"), guncel.get("kg_yok"))
    if pm is not None:
        bil = {"piyasa": (w_p, iki(pm))}
        if w_benzer and benzer.get("kg_var_yuzde") is not None:
            bil["benzer"] = (w_benzer, iki(benzer["kg_var_yuzde"]))
        if pois:
            bil["form"] = (w_form, iki(pois["kg"]))
        if w_h2h and h2h.get("kg_var_yuzde") is not None:
            bil["h2h"] = (w_h2h, iki(h2h["kg_var_yuzde"]))
        p = _pazar("kg", "Karşılıklı Gol", ["Var", "Yok"], bil)
        if p:
            sonuc.append(p)

    # --- Ilk yari 1,5 alt/ust (empirik form + H2H)
    pm = ikili_yuzde(guncel.get("iyau15_ust"), guncel.get("iyau15_alt"))
    if pm is not None:
        bil = {"piyasa": (w_p, iki(pm))}
        if (form_ev and form_dep and form_ev.get("iy_ust15_yuzde") is not None
                and form_dep.get("iy_ust15_yuzde") is not None):
            n_iy = min(form_ev["iy_mac_sayisi"], form_dep["iy_mac_sayisi"])
            bil["form"] = (
                AGIRLIK["form"] * min(1.0, n_iy / FORM_ADET),
                iki((form_ev["iy_ust15_yuzde"] + form_dep["iy_ust15_yuzde"]) / 2),
            )
        if h2h and h2h.get("iy_ust15_yuzde") is not None and h2h.get("iy_mac_sayisi", 0) >= MIN_H2H:
            bil["h2h"] = (AGIRLIK["h2h"] * min(1.0, h2h["iy_mac_sayisi"] / 8.0), iki(h2h["iy_ust15_yuzde"]))
        p = _pazar("iyau15", "İlk Yarı 1,5 Alt/Üst", ["Üst", "Alt"], bil)
        if p:
            sonuc.append(p)

    return sonuc


# --- Macta acilmis tum pazarlar ----------------------------------------------
# (kod, ad, [(oran kolonu, secenek adi)], toplam olasilik)
ANA_PAZARLAR = (
    ("ms", "Maç Sonucu", (("ms1", "1"), ("msx", "X"), ("ms2", "2")), 1),
    ("cs", "Çifte Şans", (("cs1x", "1-X"), ("cs12", "1-2"), ("csx2", "X-2")), 2),
    ("au15", "1,5 Alt/Üst", (("au15_alt", "Alt"), ("au15_ust", "Üst")), 1),
    ("au25", "2,5 Alt/Üst", (("au25_alt", "Alt"), ("au25_ust", "Üst")), 1),
    ("au35", "3,5 Alt/Üst", (("au35_alt", "Alt"), ("au35_ust", "Üst")), 1),
    ("kg", "Karşılıklı Gol", (("kg_var", "Var"), ("kg_yok", "Yok")), 1),
    ("tga", "Toplam Gol Aralığı", (("tga_01", "0-1"), ("tga_23", "2-3"), ("tga_45", "4-5"), ("tga_6p", "6+")), 1),
    ("iy", "İlk Yarı Sonucu", (("iy1", "1"), ("iyx", "X"), ("iy2", "2")), 1),
    ("iyau15", "İlk Yarı 1,5 Alt/Üst", (("iyau15_alt", "Alt"), ("iyau15_ust", "Üst")), 1),
    ("iyms", "İlk Yarı / Maç Sonucu", tuple(
        (f"iyms_{a}{b}".lower(), f"{a.upper()}/{b.upper()}") for a in "1x2" for b in "1x2"), 1),
)


def _oran(x):
    try:
        v = float(x)
    except (TypeError, ValueError):
        return None
    return v if v > 1.0 else None


def piyasa_yuzdeleri(oranlar, hedef=1):
    """Marji temizlenmis yuzdeler. Ters oranlar toplami hedefin altindaysa pazarda
    eksik secenek vardir; yuzdeler sisirilmesin diye ham (1/oran) birakilir."""
    ters = [1 / o for o in oranlar]
    toplam = sum(ters)
    carpan = hedef / toplam if toplam > hedef else 1.0
    return [100.0 * t * carpan for t in ters]


def _storm_olasiliklari(tahmin, form_ev, form_dep):
    """Storm'un birden fazla sinyalle hesaplayabildigi pazarlar: {kod: {secenek: yuzde}}."""
    sonuc = {}
    for t in tahmin or []:
        if t["sinyal_sayisi"] < 2:
            continue
        p = [s["olasilik"] for s in t["secenekler"]]
        if t["kod"] == "ms":
            sonuc["ms"] = {"1": p[0], "X": p[1], "2": p[2]}
            sonuc["cs"] = {"1-X": p[0] + p[1], "1-2": p[0] + p[2], "X-2": p[1] + p[2]}
        elif t["kod"] == "kg":
            sonuc["kg"] = {"Var": p[0], "Yok": p[1]}
        else:
            sonuc[t["kod"]] = {"Üst": p[0], "Alt": p[1]}
    return sonuc


def _tga_form(form_ev, form_dep):
    lam = beklenen_goller(form_ev, form_dep)
    if not lam:
        return None
    pois = poisson_pazarlari(*lam)["ust"]
    # iki Poisson'un toplami da Poisson'dur
    p = _pmf(lam[0] + lam[1], 20)
    iki_ve_ustu = pois[1.5]
    return {"0-1": 100 - iki_ve_ustu, "2-3": 100 * (p[2] + p[3]),
            "4-5": 100 * (p[4] + p[5]), "6+": 100 * sum(p[6:])}


def _kayit(ad, cizgi, secenekler, hedef, storm):
    """secenekler: [(ad, oran)]. En az iki oran yoksa pazar acik sayilmaz."""
    if len(secenekler) < 2:
        return None
    piyasa = piyasa_yuzdeleri([o for _, o in secenekler], hedef)
    liste = [
        {"ad": a, "oran": o, "piyasa": round(piyasa[i], 1),
         "storm": round(storm[a], 1) if storm and a in storm else None}
        for i, (a, o) in enumerate(secenekler)
    ]
    en = max(liste, key=lambda x: x["storm"] if x["storm"] is not None else x["piyasa"])
    return {"ad": ad, "cizgi": cizgi, "secim": en["ad"], "oran": en["oran"],
            "piyasa": en["piyasa"], "storm": en["storm"], "secenekler": liste}


def tum_pazarlar(oran, detaylar, tahmin, form_ev, form_dep):
    """Ana oranlar + mac detayindaki diger pazarlar. Storm yuzdesi yalnizca ana
    gol/sonuc pazarlarinda verilir; digerlerinde sadece piyasa olasiligi vardir."""
    storm = _storm_olasiliklari(tahmin, form_ev, form_dep)
    tga = _tga_form(form_ev, form_dep)
    sonuc = []
    for kod, ad, alanlar, hedef in ANA_PAZARLAR:
        secenekler = [(a, _oran(oran.get(k))) for k, a in alanlar]
        if any(o is None for _, o in secenekler):
            continue
        model = storm.get(kod)
        if kod == "tga" and tga:
            piyasa = piyasa_yuzdeleri([o for _, o in secenekler])
            a, b = AGIRLIK["piyasa"], AGIRLIK["form"]
            model = {s: (a * piyasa[i] + b * tga[s]) / (a + b) for i, (s, _) in enumerate(secenekler)}
        sonuc.append(_kayit(ad, None, secenekler, hedef, model))
    for p in detaylar or []:
        hedef = 2 if "ifte" in p["ad"] else 1
        for satir in p["satirlar"]:
            secenekler = [
                (str(x["ad"] or x["no"]), _oran(x["oran"])) for x in satir["sonuclar"] if _oran(x["oran"])
            ]
            cizgi = None if satir["sov"] in ("0", "0.0", None) else str(satir["sov"])
            sonuc.append(_kayit(p["ad"], cizgi, secenekler, hedef, None))
    return [x for x in sonuc if x]

"""Tahmin kaydi: motorlarin mac oncesi secimleri (karne icin).

Kayit bir kez yazilir, sonradan degistirilmez. Baslamis maca kayit yazilmaz.
Motorlar: secim (Storm secimleri listesi), storm, gemini, evren, favori (kiyas:
piyasada en dusuk oranli secenek).
secim_no: ms 0=1 1=X 2=2; alt/ust 0=Ust 1=Alt; kg 0=Var 1=Yok.
"""
from datetime import datetime, timedelta, timezone

MIN_ORNEK = 10          # bundan az sonucta yuzde yazilmaz
BITIS_DK = 150          # baslama saatinden bu kadar sonra skor kesin sayilir
SKORSUZ_GUN = 3         # bu kadar gun skor gelmezse tahmin degerlendirme disi
MOTORLAR = ("secim", "storm", "gemini", "evren", "favori")

TABLO_SQL = """
create table if not exists tahminler (
  mac_id bigint not null,
  motor text not null,
  kod text not null,
  pazar text not null,
  secim text not null,
  secim_no smallint not null,
  oran numeric,
  olasilik numeric not null,
  surum text not null,
  olusturma timestamptz not null default now(),
  primary key (mac_id, motor, kod)
)
"""

# mac baslamissa select bos doner, kayit olusmaz
EKLE_SQL = """
insert into tahminler (mac_id, motor, kod, pazar, secim, secim_no, oran, olasilik, surum)
select m.id, %s, %s, %s, %s, %s, %s, %s, %s from matches m
where m.id = %s and m.tarih > now()
on conflict (mac_id, motor, kod) do nothing
"""

BUGUN = "(t.olusturma at time zone 'Europe/Istanbul')::date = (now() at time zone 'Europe/Istanbul')::date"


def hazirla(c):
    c.execute(TABLO_SQL)


def ekle(c, mac_id, motor, kod, pazar, secim, secim_no, oran, olasilik, surum):
    c.execute(EKLE_SQL, [motor, kod, pazar, secim, secim_no, oran, olasilik, surum, mac_id])


def karar_satirlari(tahmin, kararlar):
    """EVREN ciktisindan yazilacak satirlar: (motor, kod, pazar, secim, secim_no, olasilik).
    Gemini yanit vermediyse yalnizca storm yazilir (evren o durumda Storm'un aynisidir)."""
    adlar = {t["kod"]: [s["ad"] for s in t["secenekler"]] for t in tahmin}
    satirlar = []
    for k in kararlar:
        motorlar = [("storm", k["storm"])]
        if k["gemini"]:
            motorlar += [("gemini", k["gemini"]), ("evren", k)]
        for motor, s in motorlar:
            satirlar.append((motor, k["kod"], k["pazar"], s["secim"],
                             adlar[k["kod"]].index(s["secim"]), s["olasilik"]))
    return satirlar


def bugunku_secim_sayisi(c):
    return c.execute(
        "select count(distinct t.mac_id) as n from tahminler t where t.motor = 'secim' and " + BUGUN
    ).fetchone()["n"]


def bekleyen_maclar(c, limit):
    """Listede secilmis, henuz baslamamis, EVREN tahmini yazilmamis maclar."""
    return [r["mac_id"] for r in c.execute(
        "select s.mac_id from tahminler s join matches m on m.id = s.mac_id "
        "where s.motor = 'secim' and m.tarih > now() and not exists "
        "(select 1 from tahminler e where e.mac_id = s.mac_id and e.motor = 'evren') "
        "order by m.tarih limit %s", [limit]).fetchall()]


def ozet(c):
    sayilar = c.execute(
        "select t.motor, count(*) as toplam, count(*) filter (where " + BUGUN + ") as bugun "
        "from tahminler t group by t.motor"
    ).fetchall()
    son = c.execute(
        "select m.ev_ad as ev, m.dep_ad as dep, t.pazar, t.secim, t.oran::float as oran "
        "from tahminler t join matches m on m.id = t.mac_id where t.motor = 'secim' "
        "order by t.olusturma desc limit 10"
    ).fetchall()
    return {"sayilar": {r["motor"]: {"toplam": r["toplam"], "bugun": r["bugun"]} for r in sayilar},
            "son": son}


def favori(oranlar_listesi):
    """Secenek oranlarindan (secim_no sirasiyla) piyasa favorisi: (secim_no, yuzde)."""
    try:
        ters = [1 / float(o) for o in oranlar_listesi if float(o) > 1]
    except (TypeError, ValueError):
        return None
    if len(ters) != len(oranlar_listesi) or not ters:
        return None
    no = max(range(len(ters)), key=lambda i: ters[i])
    return no, round(100 * ters[no] / sum(ters), 1)


def tuttu(kod, secim_no, skor_ev, skor_dep, iy_ev=None, iy_dep=None):
    """True/False; skor eksikse ya da pazar bilinmiyorsa None."""
    if kod == "iyau15":
        a, b = iy_ev, iy_dep
    else:
        a, b = skor_ev, skor_dep
    if a is None or b is None:
        return None
    if kod == "ms":
        return secim_no == (0 if a > b else 1 if a == b else 2)
    if kod == "kg":
        return secim_no == (0 if a > 0 and b > 0 else 1)
    cizgi = {"au15": 1.5, "au25": 2.5, "au35": 3.5, "iyau15": 1.5}.get(kod)
    if cizgi is None:
        return None
    return secim_no == (0 if a + b > cizgi else 1)


def durum(r, simdi):
    """kazandi | kaybetti | bekliyor | gecersiz (skoru hic gelmeyen mac)."""
    tarih = r["tarih"] if r["tarih"].tzinfo else r["tarih"].replace(tzinfo=timezone.utc)
    if tarih <= simdi - timedelta(minutes=BITIS_DK):
        t = tuttu(r["kod"], r["secim_no"], r["skor_ev"], r["skor_dep"], r["iy_ev"], r["iy_dep"])
        if t is not None:
            return "kazandi" if t else "kaybetti"
        if tarih <= simdi - timedelta(days=SKORSUZ_GUN):
            return "gecersiz"
    return "bekliyor"


def _sayac():
    return {"kazandi": 0, "kaybetti": 0, "bekleyen": 0, "bahis": 0, "kar": 0.0}


def _isle(s, d, oran):
    if d == "bekliyor":
        s["bekleyen"] += 1
        return
    s[d] += 1
    if oran:  # her tahmine 1 birim
        s["bahis"] += 1
        s["kar"] += (float(oran) - 1) if d == "kazandi" else -1.0


def _bitir(s):
    n = s["kazandi"] + s["kaybetti"]
    return dict(s, kar=round(s["kar"], 2),
                yuzde=round(100 * s["kazandi"] / n, 1) if n >= MIN_ORNEK else None)


TR = timezone(timedelta(hours=3))
GUCLU, ORTA = 70, 60     # guven seviyesi esikleri (olasilik yuzdesi)


def seviye(olasilik):
    p = float(olasilik or 0)
    return "Güçlü" if p >= GUCLU else "Orta" if p >= ORTA else None


def karne(satirlar, simdi=None):
    """satirlar: mac tarihine gore eskiden yeniye tahmin + skor satirlari."""
    simdi = simdi or datetime.now(timezone.utc)
    toplam = {m: _sayac() for m in MOTORLAR}
    pazar = {m: {} for m in MOTORLAR}
    liste = {m: [] for m in MOTORLAR}
    seviyeler = {m: {"Güçlü": _sayac(), "Orta": _sayac()} for m in MOTORLAR}
    dun = {m: _sayac() for m in MOTORLAR}
    dunku = (simdi.astimezone(TR) - timedelta(days=1)).date()
    for r in satirlar:
        m = r["motor"]
        if m not in toplam:
            continue
        d = durum(r, simdi)
        if d == "gecersiz":
            continue
        _isle(toplam[m], d, r["oran"])
        _isle(pazar[m].setdefault(r["pazar"], _sayac()), d, r["oran"])
        sv = seviye(r.get("olasilik"))
        if sv:
            _isle(seviyeler[m][sv], d, r["oran"])
        tarih = r["tarih"] if r["tarih"].tzinfo else r["tarih"].replace(tzinfo=timezone.utc)
        if tarih.astimezone(TR).date() == dunku:
            _isle(dun[m], d, r["oran"])
        liste[m].append({
            "tarih": r["tarih"].isoformat(), "ev": r["ev_ad"], "dep": r["dep_ad"],
            "pazar": r["pazar"], "secim": r["secim"],
            "oran": float(r["oran"]) if r["oran"] else None, "durum": d,
            "skor": None if d == "bekliyor" else [r["skor_ev"], r["skor_dep"]],
        })
    return {
        m: dict(
            _bitir(toplam[m]),
            son=[x["durum"] == "kazandi" for x in liste[m] if x["durum"] != "bekliyor"][-20:],
            pazarlar=[dict(_bitir(s), pazar=ad) for ad, s in sorted(pazar[m].items())],
            liste=liste[m][-20:][::-1],
            seviyeler=[dict(_bitir(s), ad=ad) for ad, s in seviyeler[m].items()],
            dun=_bitir(dun[m]),
        )
        for m in MOTORLAR
    }


def karne_satirlari(c, gun=0):
    kosul = " where m.tarih > now() - make_interval(days => %s)" if gun else ""
    return c.execute(
        "select t.motor, t.kod, t.pazar, t.secim, t.secim_no, t.oran, t.olasilik, m.tarih, m.ev_ad, m.dep_ad, "
        "m.skor_ev, m.skor_dep, m.iy_ev, m.iy_dep from tahminler t "
        "join matches m on m.id = t.mac_id" + kosul + " order by m.tarih, t.mac_id, t.kod",
        [gun] if gun else [],
    ).fetchall()

"""mac-takip API v0.5.5: Neon'daki mac ve oranlari sunar, Storm (ucretsiz) ve Gemini analiz motorlari, bulten cekme tetigi."""
import http.cookiejar
import json
import threading
import re
import os
import secrets
import time
import urllib.error
import urllib.parse
import urllib.request
from collections import OrderedDict
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal, InvalidOperation
from typing import List, Optional
from zoneinfo import ZoneInfo

import psycopg
from fastapi.responses import Response
from fastapi import BackgroundTasks, Depends, FastAPI, Header, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from psycopg.rows import dict_row

from app import gecmis_testi, mackolik_ek, sayfa_testi, simulasyon, storm2, tahmin as tahmin_kaydi
from app.evren import EVREN_SURUM, evren_analiz

TR = ZoneInfo("Europe/Istanbul")
BITIS = timedelta(minutes=120)  # baslangictan 120 dk sonra mac bitmis sayilir
ODDS = [
    "ms1", "msx", "ms2", "cs1x", "cs12", "csx2",
    "au25_alt", "au25_ust", "tga_01", "tga_23", "tga_45", "tga_6p",
    "iy1", "iyx", "iy2", "kg_var", "kg_yok",
    "iyau15_alt", "iyau15_ust", "au15_alt", "au15_ust",
    "au35_alt", "au35_ust",
    "iyms_11", "iyms_1x", "iyms_12", "iyms_x1", "iyms_xx", "iyms_x2",
    "iyms_21", "iyms_2x", "iyms_22",
]


def kolon(asama, alan):
    """Oran filtresi icin SQL ifadesi. Arsiv oranlari kapanis sayilir:
    arsiv varsa o, yoksa botun kapanis kaydi kullanilir."""
    if asama == "acilis":
        return f"a.{alan}"
    return f"(case when r.mac_id is not null then r.{alan} else k.{alan} end)"


app = FastAPI(title="mac-takip api", version="0.5.5")
origins = [o.strip() for o in os.environ.get("CORS_ORIGINS", "*").split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_methods=["GET", "POST"],
    allow_headers=["X-Api-Key"],
)


def yetki(x_api_key: str = Header(default="")):
    beklenen = os.environ.get("APP_TOKEN", "")
    if not beklenen:
        raise HTTPException(503, "APP_TOKEN tanimli degil")
    if not secrets.compare_digest(x_api_key.encode(), beklenen.encode()):
        raise HTTPException(401, "gecersiz anahtar")


def db():
    return psycopg.connect(
        os.environ["DATABASE_URL"],
        row_factory=dict_row,
        connect_timeout=30,
        prepare_threshold=None,
    )


def tr(dt):
    return dt.astimezone(TR).isoformat() if dt else None


def fark(a, k):
    if not a or not k:
        return None
    out = {}
    for alan in ODDS:
        x, y = a.get(alan), k.get(alan)
        if x is not None and y is not None:
            out[alan] = round(y - x, 2)
    return out


SECIM = """
select m.id, m.tarih, m.lig_id, m.ev_ad, m.dep_ad, m.lig_kodu,
       m.skor_ev, m.skor_dep,
       to_jsonb(a) - 'mac_id' - 'asama' - 'extra' as acilis,
       (case when r.mac_id is not null then to_jsonb(r) else to_jsonb(k) end)
         - 'mac_id' - 'asama' - 'extra' as kapanis
from matches m
left join odds_snapshots a on a.mac_id = m.id and a.asama = 'acilis'
left join odds_snapshots k on k.mac_id = m.id and k.asama = 'kapanis'
left join odds_snapshots r on r.mac_id = m.id and r.asama = 'arsiv'
"""


def ozet(r):
    skor = None
    t = r["tarih"]
    if t is not None and t.tzinfo is None:
        t = t.replace(tzinfo=timezone.utc)
    bitti = t is not None and t <= datetime.now(timezone.utc) - BITIS
    if bitti and r["skor_ev"] is not None and r["skor_dep"] is not None:
        skor = [r["skor_ev"], r["skor_dep"]]
    return {
        "id": r["id"],
        "tarih": tr(r["tarih"]),
        "lig_id": r["lig_id"],
        "lig_kodu": r["lig_kodu"],
        "ev": r["ev_ad"],
        "dep": r["dep_ad"],
        "skor": skor,
        "bitti": bitti,
        "acilis": r["acilis"],
        "kapanis": r["kapanis"],
    }


def sayi_oku(s):
    if s == "":
        return None
    try:
        return Decimal(s)
    except InvalidOperation:
        raise HTTPException(400, "oran min/max sayi olmali")


@app.get("/saglik")
def saglik():
    return {"durum": "ok"}


@app.get("/durum", dependencies=[Depends(yetki)])
def durum():
    sql = """
    select
      (select count(*) from matches) as maclar,
      (select count(*) from odds_snapshots where asama = 'acilis') as acilis,
      (select count(*) from odds_snapshots where asama = 'kapanis') as kapanis,
      (select count(*) from odds_snapshots where asama = 'arsiv') as arsiv,
      (select max(alinma) from odds_snapshots where asama = 'acilis') as son_acilis,
      (select max(alinma) from odds_snapshots where asama = 'kapanis') as son_kapanis,
      (select max(guncelleme) from matches) as son_guncelleme
    """
    with db() as c:
        r = c.execute(sql).fetchone()
    for k in ("son_acilis", "son_kapanis", "son_guncelleme"):
        r[k] = tr(r[k])
    return r


@app.get("/ligler", dependencies=[Depends(yetki)])
def ligler():
    with db() as c:
        rows = c.execute(
            "select lig_kodu, count(*) as mac from matches group by 1 order by 2 desc, 1"
        ).fetchall()
    return rows


@app.get("/lig-listesi", dependencies=[Depends(yetki)])
def lig_listesi():
    """Lig kodu bazinda liste: en sik gecen ad ve ulke ile birlikte."""
    sql = """
    select m.lig_kodu,
           mode() within group (order by l.ad) as ad,
           mode() within group (order by l.ulke) as ulke,
           count(*) as mac
    from matches m
    left join leagues l on l.id = m.lig_id
    group by m.lig_kodu
    order by mac desc, m.lig_kodu
    """
    with db() as c:
        rows = c.execute(sql).fetchall()
    return rows


@app.get("/maclar", dependencies=[Depends(yetki)])
def maclar(
    bas: Optional[date] = None,
    bit: Optional[date] = None,
    lig: List[str] = Query(default=[]),
    lig_id: List[int] = Query(default=[]),
    oran: List[str] = Query(default=[]),
    oran_alan: Optional[str] = None,
    oran_asama: str = Query("acilis", pattern="^(acilis|kapanis|arsiv)$"),
    oran_min: Optional[float] = None,
    oran_max: Optional[float] = None,
    sira: str = Query("eski", pattern="^(eski|yeni)$"),
    limit: int = Query(200, ge=1, le=1000),
):
    bas = bas or datetime.now(TR).date()
    bit = bit or bas
    if bit < bas:
        raise HTTPException(400, "bit, bas'tan once olamaz")
    kosul = [
        "m.tarih >= ((%s::date)::timestamp at time zone 'Europe/Istanbul')",
        "m.tarih < ((%s::date + 1)::timestamp at time zone 'Europe/Istanbul')",
    ]
    par = [bas, bit]
    if lig:
        kosul.append("m.lig_kodu = any(%s)")
        par.append(lig)
    if lig_id:
        kosul.append("m.lig_id = any(%s)")
        par.append(lig_id)
    if oran_alan:
        if oran_alan not in ODDS:
            raise HTTPException(400, "bilinmeyen oran alani")
        if oran_min is not None:
            kosul.append(f"{kolon(oran_asama, oran_alan)} >= %s")
            par.append(oran_min)
        if oran_max is not None:
            kosul.append(f"{kolon(oran_asama, oran_alan)} <= %s")
            par.append(oran_max)
    # Coklu oran filtresi: oran=alan:min:max (min veya max bos birakilabilir)
    for f in oran:
        parca = f.split(":")
        if len(parca) != 3 or parca[0] not in ODDS:
            raise HTTPException(400, "oran bicimi: alan:min:max")
        alan = parca[0]
        lo, hi = sayi_oku(parca[1]), sayi_oku(parca[2])
        if lo is not None:
            kosul.append(f"{kolon(oran_asama, alan)} >= %s")
            par.append(lo)
        if hi is not None:
            kosul.append(f"{kolon(oran_asama, alan)} <= %s")
            par.append(hi)
    # sira=eski: eskiden yeniye (varsayilan), sira=yeni: yeniden eskiye (limit en yeni maclari tutar)
    yon = "desc" if sira == "yeni" else "asc"
    sql = (SECIM + " where " + " and ".join(kosul)
           + f" order by m.tarih {yon}, m.id {yon} limit %s")
    par.append(limit)
    with db() as c:
        rows = c.execute(sql, par).fetchall()
    return {"adet": len(rows), "maclar": [ozet(r) for r in rows]}


EK = """
select m.ev_id, m.dep_id, m.iy_ev, m.iy_dep, m.sezon, l.ad as lig_ad, l.ulke as lig_ulke
from matches m
left join leagues l on l.id = m.lig_id
where m.id = %s
"""


def sov_sira(s):
    try:
        return float(s)
    except (TypeError, ValueError):
        return 0.0


def pazar_listesi(c, detay):
    """match_detail JSON'unu pazar adlari ve sonuc adlariyla acik liste yapar.
    detay: {"tip": {"cizgi": [oran1, oran2, ...]}} (oran sirasi = sonuc no - 1)."""
    if isinstance(detay, str):
        detay = json.loads(detay)
    if not detay:
        return []
    tipler = sorted({int(t) for t in detay if str(t).lstrip("-").isdigit()})
    if not tipler:
        return []
    adlar = {
        r["type_id"]: r["ad"]
        for r in c.execute(
            "select type_id, ad from market_types where type_id = any(%s)", [tipler]
        )
    }
    sonuc_ad = {
        (r["type_id"], r["outcome_no"]): r["outcome"]
        for r in c.execute(
            "select type_id, outcome_no, outcome from market_outcomes "
            "where type_id = any(%s)", [tipler]
        )
    }
    out = []
    for t in tipler:
        ham = detay.get(str(t)) or {}
        satirlar = []
        for sov, oranlar in sorted(ham.items(), key=lambda x: sov_sira(x[0])):
            sonuclar = [
                {"no": i, "ad": sonuc_ad.get((t, i)), "oran": o}
                for i, o in enumerate(oranlar, 1)
                if o is not None
            ]
            if sonuclar:
                satirlar.append({"sov": sov, "sonuclar": sonuclar})
        if satirlar:
            out.append({"tip": t, "ad": adlar.get(t) or f"Pazar {t}", "satirlar": satirlar})
    return out


def kimlik_bul(c, ad):
    x = c.execute(
        "select id from (select ev_id as id, ev_ad as ad, tarih from matches where ev_id is not null"
        " union all select dep_id, dep_ad, tarih from matches where dep_id is not null) t"
        " where lower(ad) = lower(%s) order by tarih desc limit 1",
        [ad],
    ).fetchone()
    return x["id"] if x else None


@app.get("/mac/{mac_id}", dependencies=[Depends(yetki)])
def mac(mac_id: int):
    with db() as c:
        r = c.execute(SECIM + " where m.id = %s", [mac_id]).fetchone()
        if not r:
            raise HTTPException(404, "mac bulunamadi")
        try:
            if morebets_tazele(c, r):
                c.commit()
                r = c.execute(SECIM + " where m.id = %s", [mac_id]).fetchone()
        except Exception as e:
            c.rollback()
            print("morebets tazeleme hatasi:", type(e).__name__, str(e)[:200])
        ek = c.execute(EK, [mac_id]).fetchone() or {}
        d = c.execute("select detay from match_detail where mac_id = %s", [mac_id]).fetchone()
        pazarlar = pazar_listesi(c, d["detay"] if d else None)
        # bulten kayitlarinda takim kimligi bos: arsivdeki ayni adli takimdan bulunur
        for k, a in (("ev_id", "ev_ad"), ("dep_id", "dep_ad")):
            if ek and ek.get(k) is None:
                ek[k] = kimlik_bul(c, ozet(r)["ev" if k == "ev_id" else "dep"])
    o = ozet(r)
    o["fark"] = fark(r["acilis"], r["kapanis"])
    o["lig_ad"] = ek.get("lig_ad")
    o["lig_ulke"] = ek.get("lig_ulke")
    o["sezon"] = ek.get("sezon")
    o["ev_id"], o["dep_id"] = ek.get("ev_id"), ek.get("dep_id")
    iy_ev, iy_dep = ek.get("iy_ev"), ek.get("iy_dep")
    # yari sonu skoru yalnizca mac bittiyse gosterilir (ana skorla ayni kural)
    o["iy"] = [iy_ev, iy_dep] if o["skor"] and iy_ev is not None and iy_dep is not None else None
    o["pazarlar"] = pazarlar
    return o


# ---------------------------------------------------------------- yapay zeka analizi
def _int_env(ad, varsayilan):
    try:
        return int(os.environ.get(ad, "") or varsayilan)
    except ValueError:
        return varsayilan


ANALIZ_MODEL = os.environ.get("ANALIZ_MODEL", "") or "gemini-3.5-flash-lite"
ANALIZ_LIMIT = _int_env("ANALIZ_GUNLUK_LIMIT", 60)  # gunde en fazla bu kadar yeni analiz
ANALIZ_ONBELLEK = OrderedDict()
ANALIZ_SAYAC = {"gun": None, "adet": 0}
ANA_PAZAR = [
    "ms1", "msx", "ms2", "cs1x", "cs12", "csx2",
    "au15_alt", "au15_ust", "au25_alt", "au25_ust", "au35_alt", "au35_ust",
    "kg_var", "kg_yok", "iy1", "iyx", "iy2",
]
STORM_SURUM = "Storm v1"
ANALIZ_SISTEM = (
    "Sen futbol oranlarını istatistiksel olarak yorumlayan bir analistsin. "
    "Yalnızca sana verilen sayılara dayan, sayı uydurma, verilmeyen bilgiyi (sakatlık, form, hava) bilmiyormuş gibi davran. "
    "Kesin sonuç tahmini verme, olasılık ve belirsizlik dili kullan, bahis tavsiyesi verme. "
    "Türkçe yaz, toplam en fazla 180 kelime, şu başlıklarla (kalın yazarak): "
    "**Özet**, **Oran hareketi**, **Geçmiş benzer maçlar**, **Dikkat**. "
    "guncel_oran_asamasi 'acilis' ise kapanış oranı henüz yoktur: oran hareketi bölümünde 'henüz kapanış oranı yok' de, hareket yorumlama. "
    "Benzer maç sayısı 30'un altındaysa güvenin düşük olduğunu söyle. "
    "Piyasanın ima ettiği olasılıkları ve benzer maçların gerçekleşme yüzdelerini karşılaştır, fark varsa belirt."
)
SONUC_SAYIM = """
count(*) as n,
count(*) filter (where m.skor_ev > m.skor_dep) as ev,
count(*) filter (where m.skor_ev = m.skor_dep) as ber,
count(*) filter (where m.skor_ev < m.skor_dep) as dep,
count(*) filter (where m.skor_ev + m.skor_dep >= 3) as ust25,
count(*) filter (where m.skor_ev > 0 and m.skor_dep > 0) as kg_var,
round(avg(m.skor_ev + m.skor_dep)::numeric, 2) as gol_ort
"""


def olasilik(ms1, msx, ms2):
    """Oranlardan marji temizlenmis (normalize) ima edilen olasiliklar."""
    ters = [1 / float(ms1), 1 / float(msx), 1 / float(ms2)]
    toplam = sum(ters)
    return {
        "ev": round(100 * ters[0] / toplam, 1),
        "beraberlik": round(100 * ters[1] / toplam, 1),
        "deplasman": round(100 * ters[2] / toplam, 1),
        "marj_yuzde": round(100 * (toplam - 1), 1),
    }


def yuzdeler(r):
    n = r["n"] if r else 0
    if not n:
        return None

    def p(x):
        return round(100 * (x or 0) / n, 1)

    return {
        "mac_sayisi": n,
        "ev_yuzde": p(r["ev"]),
        "beraberlik_yuzde": p(r["ber"]),
        "deplasman_yuzde": p(r["dep"]),
        "ust25_yuzde": p(r["ust25"]),
        "kg_var_yuzde": p(r["kg_var"]),
        "gol_ortalamasi": float(r["gol_ort"]) if r["gol_ort"] is not None else None,
    }


def benzer_istatistik(c, mac_id, oran, once=None):
    """Arsivde kapanis MS oranlari benzer maclarin sonuc dagilimi (once %5, az ise %10 bant)."""
    try:
        ms1, msx, ms2 = float(oran["ms1"]), float(oran["msx"]), float(oran["ms2"])
    except (KeyError, TypeError, ValueError):
        return None

    def aralik(x, bant):
        d = max(0.06, x * bant)
        return [x - d, x + d]

    # gecmis testinde yalnizca o mactan onceki arsiv kullanilir
    tarih_kosulu, tarih_par = ("and m.tarih < %s ", [once]) if once else ("", [])
    sonuc = None
    for bant in (0.05, 0.10):
        par = [mac_id] + aralik(ms1, bant) + aralik(msx, bant) + aralik(ms2, bant)
        r = c.execute(
            "select " + SONUC_SAYIM + " from odds_snapshots r "
            "join matches m on m.id = r.mac_id "
            "where r.asama = 'arsiv' and m.id <> %s "
            "and m.skor_ev is not null and m.skor_dep is not null "
            "and r.ms1 between %s and %s and r.msx between %s and %s "
            "and r.ms2 between %s and %s " + tarih_kosulu,
            par + tarih_par,
        ).fetchone()
        sonuc = yuzdeler(r)
        if sonuc:
            sonuc["oran_bandi_yuzde"] = int(round(bant * 100))
        if r and r["n"] >= 30:
            break
    return sonuc


def lig_tabani(c, lig_kodu, mac_id, once=None):
    if lig_kodu is None:
        return None
    r = c.execute(
        "select " + SONUC_SAYIM + " from matches m "
        "where m.lig_kodu = %s and m.id <> %s "
        "and m.skor_ev is not null and m.skor_dep is not null"
        + (" and m.tarih < %s" if once else ""),  # sizinti olmasin
        [lig_kodu, mac_id] + ([once] if once else []),
    ).fetchone()
    return yuzdeler(r)


KIMLIK_SQL = """
with ist as (select x as ad, lower(x) as k from unnest(%s::text[]) as x),
kim as (
  select distinct on (lower(t.ad)) lower(t.ad) as k, t.id from (
    select ev_id as id, ev_ad as ad, tarih from matches
      where ev_id is not null and lower(ev_ad) in (select k from ist)
    union all
    select dep_id, dep_ad, tarih from matches
      where dep_id is not null and lower(dep_ad) in (select k from ist)
  ) t order by lower(t.ad), t.tarih desc
)
select ist.ad, ist.k, kim.id from ist left join kim on kim.k = ist.k
"""

GECMIS_SQL = """
select id, tarih, ev_id, dep_id, ev_ad, dep_ad, lower(ev_ad) as ev_k, lower(dep_ad) as dep_k,
       skor_ev, skor_dep, iy_ev, iy_dep
from matches
where (ev_id = any(%s) or dep_id = any(%s)
       or (ev_id is null and lower(ev_ad) = any(%s::text[]))
       or (dep_id is null and lower(dep_ad) = any(%s::text[])))
  and skor_ev is not null and skor_dep is not null
  and tarih < least(%s::timestamptz, now() - interval '150 minutes')
  and tarih > now() - make_interval(years => %s)
order by tarih desc
"""


def takim_gecmisi(c, maclar_, once=None, yil=5):
    """maclar_: [(ev_ad, ev_id, dep_ad, dep_id), ...]. Bulten maclarinda kimlik bos
    oldugu icin takimlar adla eslestirilir. Yalnizca `once` tarihinden onceki
    bitmis maclar doner. Donus: (satirlar, {takim_adi: anahtar})."""
    adlar = sorted({a for m in maclar_ for a in (m[0], m[2]) if a})
    if not adlar:
        return [], {}
    bulunan = c.execute(KIMLIK_SQL, [adlar]).fetchall()
    anahtar = {x["ad"]: x["k"] for x in bulunan}
    kimlikler = {x["id"]: x["k"] for x in bulunan if x["id"] is not None}
    for ev_ad, ev_id, dep_ad, dep_id in maclar_:
        for ad, kim in ((ev_ad, ev_id), (dep_ad, dep_id)):
            if kim is not None and ad in anahtar:
                kimlikler[kim] = anahtar[ad]
    ids, adk = list(kimlikler), list(set(anahtar.values()))
    rows = c.execute(GECMIS_SQL, [ids, ids, adk, adk, once, yil]).fetchall()
    return storm2.takim_eslestir(rows, kimlikler), anahtar


def form_baglami(satirlar, ev, dep):
    """Iki takimin son mac formu ve aralarindaki maclar (ev/dep: takim anahtari)."""
    ev_m, dep_m = storm2.takim_maclari(satirlar, ev), storm2.takim_maclari(satirlar, dep)
    ikili = storm2.takim_maclari(ev_m, dep)[:storm2.H2H_ADET] if ev != dep else []
    return {
        "form_ev_arsiv": storm2.takim_ozeti(ev_m[:storm2.FORM_ADET], ev),
        "form_dep_arsiv": storm2.takim_ozeti(dep_m[:storm2.FORM_ADET], dep),
        "h2h_arsiv": storm2.h2h_ozeti(ikili, ev),
    }, ikili


def form_metni(ad, f):
    if not f:
        return f"{ad}: arşivde bitmiş maç bulunamadı."
    return (
        f"{ad} (son {f['mac_sayisi']} maç): {f['galibiyet']}G {f['beraberlik']}B {f['maglubiyet']}M, "
        f"gol ort. {tr_sayi(f['atilan_ort'], 2)} atılan / {tr_sayi(f['yenilen_ort'], 2)} yenilen, "
        f"2,5 üst %{tr_sayi(f['ust25_yuzde'])}, KG var %{tr_sayi(f['kg_var_yuzde'])}; "
        f"son 5 (yeniden eskiye): {f['son5']}."
    )


def hata_mesaji(e):
    """HTTPError govdesinden kisa hata metni (anahtar/sir icermez)."""
    try:
        v = json.loads(e.read().decode("utf-8"))
        m = (v.get("error") or {}).get("message") or v.get("message") or ""
    except Exception:
        m = ""
    return str(m)[:150]


def gemini_metin(baglam):
    anahtar = os.environ.get("GEMINI_API_KEY", "")
    if not anahtar:
        raise HTTPException(503, "GEMINI_API_KEY tanimli degil (Render ortam degiskeni)")
    model_adi = ANALIZ_MODEL.removeprefix("models/")
    govde = json.dumps({
        "system_instruction": {
            "parts": [{"text": ANALIZ_SISTEM}],
        },
        "contents": [{
            "role": "user",
            "parts": [{
                "text": "Mac verisi (JSON):\n" + json.dumps(baglam, ensure_ascii=False)
                        + "\n\nBu veriye dayanarak analizi yaz.",
            }],
        }],
        "generationConfig": {
            "maxOutputTokens": 900,
        },
    }).encode("utf-8")
    url = (
        f"https://generativelanguage.googleapis.com/v1beta/models/"
        f"{urllib.parse.quote(model_adi, safe='')}:generateContent"
    )
    istek = urllib.request.Request(
        url,
        data=govde,
        headers={
            "x-goog-api-key": anahtar,
            "content-type": "application/json",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(istek, timeout=60) as yanit:
            veri = json.loads(yanit.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        raise HTTPException(502, f"yapay zeka hatasi {e.code}: {hata_mesaji(e)}")
    except (urllib.error.URLError, TimeoutError, OSError):
        raise HTTPException(504, "yapay zeka servisine ulasilamadi")
    adaylar = veri.get("candidates") or []
    parcalar = (((adaylar[0] if adaylar else {}).get("content") or {}).get("parts")) or []
    metin = "".join(p.get("text", "") for p in parcalar if isinstance(p.get("text"), str)).strip()
    if not metin:
        raise HTTPException(502, "yapay zeka bos yanit verdi")
    return metin


def tr_sayi(v, n=1):
    """Turkce ondalik virgul."""
    return f"{v:.{n}f}".replace(".", ",")


def ikili_yuzde(a, b):
    """Iki sonuclu pazarda (alt/ust, var/yok) marji temizlenmis ilk sonucun yuzdesi."""
    try:
        x, y = 1 / float(a), 1 / float(b)
    except (TypeError, ValueError, ZeroDivisionError):
        return None
    return round(100 * x / (x + y), 1)


def guven_etiketi(n):
    return "düşük" if n < 30 else "orta" if n < 100 else "yüksek"


def sik_seyrek(fark):
    return "sık" if fark > 0 else "seyrek"


def storm_metin(b):
    """Baglamdaki sayilardan Turkce analiz metni uretir (sabit kurallar, ayni girdi = ayni cikti)."""
    mac, ima = b["mac"], b["ima_edilen_olasilik_yuzde"]
    guncel, acilis = b["guncel_oranlar"], b.get("acilis_oranlari")
    benzer, taban = b.get("benzer_maclar_arsiv"), b.get("lig_tabani_arsiv")
    ev, dep = mac["ev"], mac["deplasman"]
    adlar = {"ev": ev, "beraberlik": "Beraberlik", "deplasman": dep}
    bol = []

    # --- Özet
    en_iyi = max(("ev", "beraberlik", "deplasman"), key=lambda k: ima[k])
    f = ima[en_iyi]
    if en_iyi == "beraberlik" or f < 40:
        durum = "dengeli bir maç görünüyor"
    elif f >= 55:
        durum = f"{adlar[en_iyi]} belirgin favori"
    else:
        durum = f"{adlar[en_iyi]} hafif favori"
    ozet = [
        f"Piyasa (marj temizlenmiş): {ev} %{tr_sayi(ima['ev'])}, beraberlik %{tr_sayi(ima['beraberlik'])}, "
        f"{dep} %{tr_sayi(ima['deplasman'])} (marj %{tr_sayi(ima['marj_yuzde'])}); {durum}."
    ]
    ust_ima = ikili_yuzde(guncel.get("au25_ust"), guncel.get("au25_alt"))
    kg_ima = ikili_yuzde(guncel.get("kg_var"), guncel.get("kg_yok"))
    ek = []
    if ust_ima is not None:
        ek.append(f"2,5 üst %{tr_sayi(ust_ima)}")
    if kg_ima is not None:
        ek.append(f"KG var %{tr_sayi(kg_ima)}")
    if ek:
        ozet.append("Piyasanın ima ettiği: " + ", ".join(ek) + ".")
    if benzer and benzer["mac_sayisi"] >= 30:
        farklar = {
            "ev": benzer["ev_yuzde"] - ima["ev"],
            "beraberlik": benzer["beraberlik_yuzde"] - ima["beraberlik"],
            "deplasman": benzer["deplasman_yuzde"] - ima["deplasman"],
        }
        en_fark = max(farklar, key=lambda k: abs(farklar[k]))
        buyuk = abs(farklar[en_fark])
        uyum = "uyumlu" if buyuk <= 3 else "hafif ayrışıyor" if buyuk <= 6 else "belirgin ayrışıyor"
        ayrinti = "" if uyum == "uyumlu" else (
            f" ({adlar[en_fark]} geçmişte ima edilenden {tr_sayi(buyuk)} puan daha {sik_seyrek(farklar[en_fark])} gerçekleşmiş)"
        )
        ozet.append(f"Storm görüşü: piyasa ve geçmiş {uyum}{ayrinti}.")
    bol.append("**Özet**\n" + " ".join(ozet))

    # --- Oran hareketi
    hareket = []
    if b.get("guncel_oran_asamasi") != "kapanis":
        hareket.append("Henüz kapanış oranı yok, yalnızca açılış oranı var; hareket hesaplanamaz.")
    elif not acilis:
        hareket.append("Açılış oranı kayıtlı değil, hareket hesaplanamaz.")
    else:
        degisim = {}
        for z, ad in (("ms1", ev), ("msx", "Beraberlik"), ("ms2", dep)):
            x, y = acilis.get(z), guncel.get(z)
            if x and y:
                degisim[z] = (ad, x, y, 100 * (y - x) / x)
        if degisim:
            for ad, x, y, d in degisim.values():
                ok = "▼" if d < -0.4 else "▲" if d > 0.4 else "="
                hareket.append(f"{ad}: {tr_sayi(x, 2)} → {tr_sayi(y, 2)} ({ok} %{tr_sayi(abs(d))})")
            z = min(degisim, key=lambda k: degisim[k][3])
            ad, _, _, d = degisim[z]
            if d <= -3:
                hareket.append(f"En belirgin hareket: {ad} oranı düştü, piyasa bu yöne kaydı.")
            elif max(v[3] for v in degisim.values()) < 3:
                hareket.append("Belirgin bir hareket yok.")
        else:
            hareket.append("Açılış ve kapanış MS oranları karşılaştırılamadı.")
    bol.append("**Oran hareketi**\n" + "\n".join(hareket))

    # --- Geçmiş benzer maçlar
    gecmis = []
    if benzer:
        gecmis.append(
            f"Arşivde MS oranları benzer (±%{benzer['oran_bandi_yuzde']}) {benzer['mac_sayisi']} maç: "
            f"{ev} %{tr_sayi(benzer['ev_yuzde'])}, beraberlik %{tr_sayi(benzer['beraberlik_yuzde'])}, "
            f"{dep} %{tr_sayi(benzer['deplasman_yuzde'])}; 2,5 üst %{tr_sayi(benzer['ust25_yuzde'])}, "
            f"KG var %{tr_sayi(benzer['kg_var_yuzde'])}"
            + (f", gol ort. {tr_sayi(benzer['gol_ortalamasi'], 2)}." if benzer.get("gol_ortalamasi") is not None else ".")
        )
        if ust_ima is not None:
            d = benzer["ust25_yuzde"] - ust_ima
            if abs(d) >= 5:
                gecmis.append(f"2,5 üst piyasanın ima ettiğinden {tr_sayi(abs(d))} puan daha {sik_seyrek(d)}.")
        if kg_ima is not None:
            d = benzer["kg_var_yuzde"] - kg_ima
            if abs(d) >= 5:
                gecmis.append(f"KG var piyasanın ima ettiğinden {tr_sayi(abs(d))} puan daha {sik_seyrek(d)}.")
    else:
        gecmis.append("Arşivde benzer oranlı maç bulunamadı.")
    if taban:
        gecmis.append(
            f"Lig tabanı ({mac['lig']}, {taban['mac_sayisi']} maç): ev %{tr_sayi(taban['ev_yuzde'])}, "
            f"beraberlik %{tr_sayi(taban['beraberlik_yuzde'])}, deplasman %{tr_sayi(taban['deplasman_yuzde'])}; "
            f"2,5 üst %{tr_sayi(taban['ust25_yuzde'])}, KG var %{tr_sayi(taban['kg_var_yuzde'])}."
        )
    bol.append("**Geçmiş benzer maçlar**\n" + "\n".join(gecmis))

    # --- Takım formu ve aralarındaki maçlar
    fe, fd, h2h = b.get("form_ev_arsiv"), b.get("form_dep_arsiv"), b.get("h2h_arsiv")
    bol.append("**Takım formu**\n" + form_metni(ev, fe) + "\n" + form_metni(dep, fd))
    if h2h:
        bol.append(
            "**Aralarındaki maçlar**\n"
            f"Son {h2h['mac_sayisi']} maç: {ev} {h2h['ev_galibiyet']} galibiyet, "
            f"{h2h['beraberlik']} beraberlik, {dep} {h2h['dep_galibiyet']} galibiyet; "
            f"gol ort. {tr_sayi(h2h['gol_ortalamasi'], 2)}, 2,5 üst %{tr_sayi(h2h['ust25_yuzde'])}, "
            f"KG var %{tr_sayi(h2h['kg_var_yuzde'])}."
        )
    else:
        bol.append("**Aralarındaki maçlar**\nArşivde karşılaşma bulunamadı.")

    if b.get("pazar_tahmini"):
        bol.append("**Storm olası sonuçlar**\n" + "\n".join(
            f"{p['pazar']}: {p['en_muhtemel']} %{tr_sayi(p['olasilik'])}" for p in b["pazar_tahmini"]
        ))

    # --- Dikkat
    n = benzer["mac_sayisi"] if benzer else 0
    dikkat = [f"Örneklem {n} maç, güven {guven_etiketi(n)}." if benzer else "Örneklem yok, güven düşük."]
    if not fe or not fd:
        dikkat.append("Form verisi eksik.")
    dikkat.append("Storm kadro ve sakatlık bilgisini hesaba katmaz; bu istatistiksel bir özettir, kesin tahmin değildir.")
    bol.append("**Dikkat**\n" + " ".join(dikkat))
    return "\n\n".join(bol)


def oran_ozeti(d):
    return {z: d[z] for z in ANA_PAZAR if d and d.get(z) is not None}


@app.get("/mac/{mac_id}/analiz", dependencies=[Depends(yetki)])
def analiz(
    mac_id: int,
    yenile: bool = False,
    motor: str = Query("gemini", pattern="^(gemini|storm|evren)$"),
):
    """Maci arsiv istatistikleriyle yorumlar. motor=storm: ucretsiz kendi motorumuz,
    motor=gemini: Gemini yapay zeka yorumu (kota sinirli)."""
    model_adi = {"storm": STORM_SURUM, "evren": EVREN_SURUM}.get(motor, ANALIZ_MODEL)
    with db() as c:
        r = c.execute(SECIM + " where m.id = %s", [mac_id]).fetchone()
        if not r:
            raise HTTPException(404, "mac bulunamadi")
        # tum pazarlar icin detay eksikse once Mackolik'ten tamamlanir (hata analizi bozmaz)
        try:
            if morebets_tazele(c, r):
                c.commit()
                r = c.execute(SECIM + " where m.id = %s", [mac_id]).fetchone()
        except Exception as e:
            c.rollback()
            print("morebets tazeleme hatasi:", type(e).__name__, str(e)[:200])
        guncel = r["kapanis"] or r["acilis"]
        if not guncel or any(guncel.get(z) is None for z in ("ms1", "msx", "ms2")):
            raise HTTPException(422, "bu mac icin MS oranlari yok, analiz yapilamaz")
        anahtar = (
            mac_id,
            motor,
            str((r["acilis"] or {}).get("alinma")),
            str((r["kapanis"] or {}).get("alinma")),
            model_adi,
        )
        if not yenile and anahtar in ANALIZ_ONBELLEK:
            ANALIZ_ONBELLEK.move_to_end(anahtar)
            return dict(ANALIZ_ONBELLEK[anahtar], onbellek=True)
        ek = c.execute(EK, [mac_id]).fetchone() or {}
        d = c.execute("select detay from match_detail where mac_id = %s", [mac_id]).fetchone()
        detaylar = pazar_listesi(c, d["detay"] if d else None)
        benzer = benzer_istatistik(c, mac_id, guncel, once=r["tarih"])
        taban = lig_tabani(c, r["lig_kodu"], mac_id, once=r["tarih"])
        gecmis, takim = takim_gecmisi(
            c, [(r["ev_ad"], ek.get("ev_id"), r["dep_ad"], ek.get("dep_id"))], once=r["tarih"]
        )
        form, ikili = form_baglami(
            [g for g in gecmis if g["id"] != mac_id], takim.get(r["ev_ad"]), takim.get(r["dep_ad"])
        )

    kapanis_var = bool(r["kapanis"])
    hareket = {
        z: v for z, v in (fark(r["acilis"], r["kapanis"]) or {}).items()
        if z in ANA_PAZAR and v
    }
    baglam = {
        "mac": {
            "lig": ek.get("lig_ad") or r["lig_kodu"],
            "ulke": ek.get("lig_ulke"),
            "tarih": tr(r["tarih"]),
            "ev": r["ev_ad"],
            "deplasman": r["dep_ad"],
        },
        "acilis_oranlari": (oran_ozeti(r["acilis"]) or None) if kapanis_var else None,
        "guncel_oranlar": oran_ozeti(guncel),
        "guncel_oran_asamasi": "kapanis" if kapanis_var else "acilis",
        "oran_hareketi_kapanis_eksi_acilis": hareket or None,
        "ima_edilen_olasilik_yuzde": olasilik(guncel["ms1"], guncel["msx"], guncel["ms2"]),
        "benzer_maclar_arsiv": benzer,
        "lig_tabani_arsiv": taban,
        **form,
    }
    # tahmin icin tum cekirdek oranlar kullanilir
    tahmin = storm2.pazar_tahmini(dict(baglam, guncel_oranlar=guncel))
    baglam["pazar_tahmini"] = tahmin
    # eksik oyuncular yalniz EVREN'in yorumuna bilgi olarak gider; Storm hesabina girmez
    if motor == "evren":
        ek_veri = eksik_oku(mac_id)
        ist = ek_veri.get("istatistik") or {}
        if ist.get("ev") and ist.get("dep"):
            baglam["takim_sezon_ortalamalari"] = {
                t: {k: ist[t][k] for k in ("mac", "gol", "sut", "isabetli_sut", "korner")}
                for t in ("ev", "dep")
            }
        if ek_veri.get("bulundu"):
            baglam["eksik_oyuncular"] = {
                taraf: [{"ad": o["ad"], "mevki": o["mevki"], "sezon_golu": o["gol"],
                         "neden": o["neden"]} for o in ek_veri[taraf]]
                for taraf in ("ev", "dep")
            }
    pazarlar = storm2.tum_pazarlar(
        guncel, detaylar, tahmin, form["form_ev_arsiv"], form["form_dep_arsiv"]
    )
    if not kapanis_var:
        baglam["not"] = "Kapanış oranı henüz yok; eldeki oranlar açılış oranlarıdır, oran hareketi hesaplanamaz."

    grafik = {
        "benzer": benzer,
        "lig": taban,
        "form": {
            "ev_ad": r["ev_ad"], "dep_ad": r["dep_ad"],
            "ev": form["form_ev_arsiv"], "dep": form["form_dep_arsiv"],
            "h2h": form["h2h_arsiv"],
            "h2h_maclar": [
                {"tarih": tr(g["tarih"]), "ev": g["ev_ad"], "dep": g["dep_ad"],
                 "skor": [g["skor_ev"], g["skor_dep"]]}
                for g in ikili[:5]
            ],
        },
        "pazarlar": pazarlar,
        "tahmin": [
            {"pazar": p["pazar"], "secim": p["en_muhtemel"], "olasilik": p["olasilik"]}
            for p in tahmin
        ],
    }

    bugun = datetime.now(TR).date().isoformat()
    if ANALIZ_SAYAC["gun"] != bugun:
        ANALIZ_SAYAC["gun"], ANALIZ_SAYAC["adet"] = bugun, 0
    sinir_doldu = ANALIZ_SAYAC["adet"] >= ANALIZ_LIMIT

    if motor == "evren":
        # Sinir dolsa da analiz verilir: yalnizca Storm ile devam edilir
        yanit = evren_analiz(baglam, storm_metin, saglayicilar={} if sinir_doldu else None)
        grafik["evren"] = {"kararlar": yanit["kararlar"], "gemini": not yanit["fallback"]}
        tahmin_yaz(mac_id, tahmin, yanit["kararlar"], guncel)
        neden = (yanit["katilimcilar"].get("gemini") or {}).get("hata") or ""
        neden = re.sub(r"AIza[0-9A-Za-z_-]+", "***", neden)[:120]
        if yanit["fallback"]:  # yedek yanit onbellege ve sayaca yazilmaz
            return {"metin": yanit["storm_metni"], "model": yanit["model"], "motor": motor,
                    "onbellek": False, "grafik": grafik, "yorum": "",
                    "not": ("Günlük Gemini sınırı doldu; analiz yalnızca Storm ile yapıldı."
                            if sinir_doldu else "Gemini'ye ulaşılamadı; analiz yalnızca Storm ile yapıldı."
                            + (f" (Neden: {neden})" if neden else ""))}
        ANALIZ_SAYAC["adet"] += 1
        sonuc = {"metin": yanit["storm_metni"], "model": yanit["model"], "motor": motor,
                 "onbellek": False, "grafik": grafik, "yorum": yanit["yorum"], "not": ""}
    else:
        if motor == "storm":
            metin = storm_metin(baglam)
        else:
            if sinir_doldu:
                raise HTTPException(429, f"günlük Gemini analiz sınırı doldu ({ANALIZ_LIMIT}); Storm'u dene")
            metin = gemini_metin(baglam)
            ANALIZ_SAYAC["adet"] += 1
        sonuc = {"metin": metin, "model": model_adi, "motor": motor, "onbellek": False,
                 "grafik": grafik}
    ANALIZ_ONBELLEK[anahtar] = sonuc
    while len(ANALIZ_ONBELLEK) > 300:
        ANALIZ_ONBELLEK.popitem(last=False)
    return sonuc


# ---------------------------------------------------------------- bulten cekme paneli
GH_REPO = os.environ.get("GH_REPO", "") or "MuSa60-12/odds-orbit-match-insights"
GH_WORKFLOW = os.environ.get("GH_WORKFLOW", "") or "cekim.yml"
CEKIM_MODLARI = ("acilis", "kapanis", "sonuc")
SON_TETIK = {}


def gh_istek(yol, yontem="GET", govde=None):
    basliklar = {
        "Accept": "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "mac-takip-api",
    }
    token = os.environ.get("GH_TOKEN", "")
    if token:
        basliklar["Authorization"] = "Bearer " + token
    veri = None
    if govde is not None:
        veri = json.dumps(govde).encode("utf-8")
        basliklar["Content-Type"] = "application/json"
    istek = urllib.request.Request(
        "https://api.github.com" + yol, data=veri, headers=basliklar, method=yontem
    )
    with urllib.request.urlopen(istek, timeout=20) as yanit:
        ham = yanit.read()
        return yanit.status, (json.loads(ham.decode("utf-8")) if ham else None)


@app.get("/cekim/durum", dependencies=[Depends(yetki)])
def cekim_durum():
    out = {
        "depo": GH_REPO,
        "workflow": None,
        "calismalar": [],
        "tetikleme_hazir": bool(os.environ.get("GH_TOKEN")),
        "hata": None,
    }
    yol = f"/repos/{GH_REPO}/actions/workflows/{GH_WORKFLOW}"
    try:
        _, wf = gh_istek(yol)
        out["workflow"] = (wf or {}).get("state")
        _, rn = gh_istek(yol + "/runs?per_page=8")
        out["calismalar"] = [
            {
                "id": x.get("id"),
                "olay": x.get("event"),
                "durum": x.get("status"),
                "sonuc": x.get("conclusion"),
                "baslangic": x.get("run_started_at") or x.get("created_at"),
                "link": x.get("html_url"),
            }
            for x in (rn or {}).get("workflow_runs", [])
        ]
    except urllib.error.HTTPError as e:
        out["hata"] = f"GitHub {e.code}: {hata_mesaji(e)}"
    except (urllib.error.URLError, TimeoutError, OSError):
        out["hata"] = "GitHub'a ulasilamadi"
    return out


@app.post("/cekim/{mod}", dependencies=[Depends(yetki)])
def cekim_baslat(mod: str):
    """GitHub'daki cekim iş akışını elle tetikler (acilis, kapanis veya sonuc)."""
    if mod not in CEKIM_MODLARI:
        raise HTTPException(400, "mod: acilis, kapanis veya sonuc")
    if not os.environ.get("GH_TOKEN"):
        raise HTTPException(503, "GH_TOKEN tanimli degil (Render ortam degiskeni)")
    simdi = time.time()
    if simdi - SON_TETIK.get(mod, 0) < 60:
        raise HTTPException(429, "bu mod az once tetiklendi, 1 dakika bekle")
    try:
        gh_istek(
            f"/repos/{GH_REPO}/actions/workflows/{GH_WORKFLOW}/dispatches",
            "POST",
            {"ref": "main", "inputs": {"mod": mod}},
        )
    except urllib.error.HTTPError as e:
        raise HTTPException(502, f"GitHub {e.code}: {hata_mesaji(e)}")
    except (urllib.error.URLError, TimeoutError, OSError):
        raise HTTPException(504, "GitHub'a ulasilamadi")
    SON_TETIK[mod] = simdi
    return {"durum": "tetiklendi", "mod": mod}


# ---------------------------------------------------------------- morebets erisim testi (gecici tani)
MB_BASE = "https://arsiv.mackolik.com"
MB_UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
         "(KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36")
SON_TANI = [0.0]

# --- mac detayi acilirken eksik Iy/Ms + detay pazarlari Mackolik morebets ucundan alma ---
# fetch.py / export_neon.py ile ayni kurallar: pazar_cikar'daki 26 pazar atlanir, GENIS'tekiler genis
# sutunlara (burada yalniz Iy/Ms), kalani match_detail.detay'a gider.
PAZAR_CIKAR = {44, 142, 143, 144, 145, 147, 148, 149, 150, 151, 152, 157, 203, 216, 218, 220,
               222, 224, 225, 226, 231, 299, 301, 331, 338, 340}
GENIS = {
    1: (None, {1: "ms1", 2: "msx", 3: "ms2"}),
    3: (None, {1: "cs1x", 2: "cs12", 3: "csx2"}),
    5: (None, {
        1: "iyms_11", 2: "iyms_1x", 3: "iyms_12",
        4: "iyms_x1", 5: "iyms_xx", 6: "iyms_x2",
        7: "iyms_21", 8: "iyms_2x", 9: "iyms_22",
    }),
    7: (None, {1: "iy1", 2: "iyx", 3: "iy2"}),
    11: (1.5, {1: "au15_alt", 2: "au15_ust"}),
    12: (2.5, {1: "au25_alt", 2: "au25_ust"}),
    13: (3.5, {1: "au35_alt", 2: "au35_ust"}),
    14: (1.5, {1: "iyau15_alt", 2: "iyau15_ust"}),
    38: (None, {1: "kg_var", 2: "kg_yok"}),
    43: (None, {1: "tga_01", 2: "tga_23", 3: "tga_45", 4: "tga_6p"}),
}
IYMS = ["iyms_11", "iyms_1x", "iyms_12", "iyms_x1", "iyms_xx", "iyms_x2",
        "iyms_21", "iyms_2x", "iyms_22"]
MB_BASLIK = {
    "User-Agent": MB_UA, "Accept": "*/*", "Accept-Language": "tr,en-US;q=0.9,en;q=0.8",
    "Referer": MB_BASE + "/Canli-Sonuclar", "X-Requested-With": "XMLHttpRequest",
}
SON_MB = {}        # mac id -> son deneme zamani (ayni maci 10 dk icinde tekrar cekme)
MB_ENGEL = [0.0]   # 403/429 gelirse bu zamana kadar Mackolik'e istek atma
MB_ARALIK = 2.0     # istekler arasi saniye (toplu doldurma)
try:
    MB_ARALIK = float(os.environ.get("MOREBETS_ARALIK", "2.0"))
except ValueError:
    pass
MB_ARDISIK = [0]   # ust uste 403/429 sayisi (3'e ulasinca 15 dk dur)
MB_SON_KOD = [None]  # Mackolik'ten gelen son HTTP hata kodu
SON_YOK = {}       # mac id -> Iy/Ms bulunamayan son deneme zamani (3 saat tekrar deneme)
SON_SONUC = {}     # mac id -> son denemede bulunan Iy/Ms sutun sayisi


def js_literal(raw):
    """JSON ise dogrudan okur; degilse JS nesne yazimini (tirnaksiz anahtar, tek tirnak) JSON'a cevirir."""
    raw = raw.strip()
    try:
        return json.loads(raw)
    except ValueError:
        pass
    out, i, n = [], 0, len(raw)
    while i < n:
        ch = raw[i]
        if ch in "\"'":
            q, j, buf = ch, i + 1, []
            while j < n and raw[j] != q:
                if raw[j] == "\\" and j + 1 < n:
                    buf.append(raw[j:j + 2])
                    j += 2
                else:
                    buf.append(raw[j])
                    j += 1
            t = "".join(buf)
            if q == "'":
                t = t.replace('"', '\\"').replace("\\'", "'")
            out.append('"' + t + '"')
            i = j + 1
        elif ch.isalpha() or ch in "_$":
            j = i
            while j < n and (raw[j].isalnum() or raw[j] in "_$"):
                j += 1
            k = j
            while k < n and raw[k] in " \t\r\n":
                k += 1
            out.append('"' + raw[i:j] + '"' if k < n and raw[k] == ":" else raw[i:j])
            i = j
        else:
            out.append(ch)
            i += 1
    donusen = "".join(out)
    try:
        return json.loads(donusen)
    except ValueError as e:
        p = getattr(e, "pos", 0) or 0
        raise ValueError(f"{getattr(e, 'msg', e)} @{p}: {donusen[max(0, p - 50):p + 50]!r}")


def mb_odd(x):
    """Sitenin kurali: Odd 1 veya altindaysa '-' (oran yok)."""
    try:
        v = float(x)
    except (TypeError, ValueError):
        return None
    return v if v > 1.0 else None


def tam_sayi(x):
    try:
        return int(x)
    except (TypeError, ValueError):
        return None


def morebets_ayir(metin):
    """-> (iyms {sutun: oran}, detay {tip: {sov: [oranlar]}}, pazar_sayisi). export_neon.py ile ayni biçim."""
    try:
        veri = js_literal(metin)
        pazarlar = (veri.get("Event") or {}).get("Markets") or []
    except Exception as e:
        raise ValueError(f"ayrisamadi ({type(e).__name__}): {str(e)[:200]}")
    iyms, detay = {}, {}
    for m in pazarlar:
        tip = tam_sayi((m.get("MarketType") or {}).get("Id"))
        if tip is None or tip in PAZAR_CIKAR:
            continue
        try:
            sov = float(m.get("SOV")) if m.get("SOV") is not None else 0.0
        except (TypeError, ValueError):
            sov = 0.0
        for o in m.get("Outcomes") or []:
            no, odd = tam_sayi(o.get("OutcomeNo")), mb_odd(o.get("Odd"))
            if no is None or no < 1 or odd is None:
                continue
            g = GENIS.get(tip)
            if g is not None:
                bek, harita = g
                if no in harita and (bek is None or abs(sov - bek) < 1e-9):
                    if tip == 5:
                        iyms[harita[no]] = odd
                    continue
            lst = detay.setdefault(str(tip), {}).setdefault(f"{sov:g}", [])
            while len(lst) < no:
                lst.append(None)
            lst[no - 1] = round(odd, 2)
    return iyms, detay, len(pazarlar)


def morebets_getir(mac_no):
    url = f"{MB_BASE}/AjaxHandlers/IddaaHandler.aspx?command=morebets&mac={int(mac_no)}&type=1"
    with urllib.request.urlopen(urllib.request.Request(url, headers=MB_BASLIK), timeout=15) as y:
        return y.read().decode("utf-8", "replace")


def _sql_iyms(asama):
    # acilis: ilk gorulen deger korunur; kapanis: yeni deger yazilir (bos gelirse eskisi kalir)
    kalip = "{c} = coalesce({c}, %({c})s::numeric)" if asama == "acilis" else "{c} = coalesce(%({c})s::numeric, {c})"
    return ("update odds_snapshots set " + ", ".join(kalip.format(c=c) for c in IYMS)
            + " where mac_id = %(id)s and asama = %(asama)s")


SQL_IYMS = {"acilis": _sql_iyms("acilis"), "kapanis": _sql_iyms("kapanis")}
SQL_DETAY = ("insert into match_detail (mac_id, detay) values (%s, %s::jsonb) "
             "on conflict (mac_id) do update set detay = excluded.detay")
SQL_DETAY_ISARET = ("insert into match_detail (mac_id, detay) values (%s, '{}'::jsonb) "
                    "on conflict (mac_id) do nothing")


def morebets_tazele(c, r, iyms_ara=True):
    """Arsiv kaydi olmayan (bot) macta Iy/Ms veya detay eksikse Mackolik'ten ceker, Neon'a yazar.
    iyms_ara: hicbir asamada Iy/Ms yoksa detay olsa bile yeniden dener (pazar mac yaklasinca acilabilir).
    Degisiklik yapildiysa True doner. Hata olursa cagiran yakalar."""
    if os.environ.get("MOREBETS_API") == "0":
        return False
    mac_id = r["id"]
    simdi = time.time()
    if simdi < MB_ENGEL[0] or simdi - SON_MB.get(mac_id, 0) < 600:
        return False
    var = {x["asama"]: x["iyms"] for x in c.execute(
        "select asama, iyms_11 is not null as iyms from odds_snapshots where mac_id = %s", [mac_id]).fetchall()}
    if not var or "arsiv" in var:
        return False
    d = c.execute("select detay from match_detail where mac_id = %s", [mac_id]).fetchone()
    kapanis_eksik = "kapanis" in var and not var["kapanis"]
    iyms_yok = iyms_ara and not any(var.values())
    if d is not None and not kapanis_eksik and not iyms_yok:
        return False
    if d is not None and not kapanis_eksik and simdi - SON_YOK.get(mac_id, 0) < 10800:
        return False   # bu macta Iy/Ms daha once bulunamadi, 3 saat sonra yeniden dene
    SON_MB[mac_id] = simdi
    try:
        metin = morebets_getir(mac_id)
    except urllib.error.HTTPError as e:
        MB_SON_KOD[0] = e.code
        if e.code in (403, 429):
            MB_ARDISIK[0] += 1
            if MB_ARDISIK[0] >= 3:
                MB_ENGEL[0] = simdi + 900
        return False
    except (urllib.error.URLError, TimeoutError, OSError):
        return False
    MB_ARDISIK[0] = 0
    iyms, detay = ({}, {}) if not metin.strip() else morebets_ayir(metin)[:2]
    SON_SONUC[mac_id] = len(iyms)
    if not iyms:
        SON_YOK[mac_id] = simdi
    if ozet(r)["bitti"]:
        hedef = ["kapanis"] if "kapanis" in var else ["acilis"]
    else:
        hedef = [a for a in ("acilis", "kapanis") if a in var]
    if iyms:
        for a in hedef:
            p = {col: iyms.get(col) for col in IYMS}
            p.update(id=mac_id, asama=a)
            c.execute(SQL_IYMS[a], p)
    if detay:
        c.execute(SQL_DETAY, [mac_id, json.dumps(detay, separators=(",", ":"), ensure_ascii=False)])
    elif d is None:
        c.execute(SQL_DETAY_ISARET, [mac_id])
    return bool(iyms or detay or d is None)


def mb_dene(ad, mac_no, url, opener, basliklar):
    istek = urllib.request.Request(url, headers=basliklar)
    try:
        with opener.open(istek, timeout=20) as y:
            ham, kod = y.read(), y.status
    except urllib.error.HTTPError as e:
        ham, kod = (e.read() or b""), e.code
    except (urllib.error.URLError, TimeoutError, OSError) as e:
        return {"deneme": ad, "mac": mac_no, "kod": None, "hata": type(e).__name__}
    metin = ham.decode("utf-8", "replace")
    out = {"deneme": ad, "mac": mac_no, "kod": kod, "bayt": len(ham),
           "ornek": " ".join(metin.split())[:80]}
    if kod == 200 and "IddaaHandler" in url:
        try:
            iyms, detay, npaz = morebets_ayir(metin)
            out["ornek"] = f"AYRISTI: {npaz} pazar, {len(iyms)} iyms, {len(detay)} detay tipi"
        except ValueError as e:
            out["ornek"] = "AYRISMA HATASI: " + str(e)[:220]
    return out


@app.get("/tani/morebets", dependencies=[Depends(yetki)])
def tani_morebets():
    """Render sunucusundan Mackolik morebets ucune erisilip erisilemedigini dener (yalnizca tani, veri yazmaz)."""
    simdi = time.time()
    if simdi - SON_TANI[0] < 30:
        raise HTTPException(429, "30 saniye bekle")
    SON_TANI[0] = simdi
    with db() as c:
        r = c.execute(
            "select m.id from matches m join odds_snapshots a on a.mac_id = m.id and a.asama = 'acilis' "
            "where m.tarih > now() order by m.tarih limit 1"
        ).fetchone()
    maclar = ([r["id"]] if r else []) + [3272603]
    basliklar = {
        "User-Agent": MB_UA, "Accept": "*/*", "Accept-Language": "tr,en-US;q=0.9,en;q=0.8",
        "Referer": MB_BASE + "/Canli-Sonuclar", "X-Requested-With": "XMLHttpRequest",
    }
    sonuc = []
    for mac_no in maclar:
        url = f"{MB_BASE}/AjaxHandlers/IddaaHandler.aspx?command=morebets&mac={int(mac_no)}&type=1"
        sonuc.append(mb_dene("duz", mac_no, url, urllib.request.build_opener(), basliklar))
        jar = http.cookiejar.CookieJar()
        op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))
        sonuc.append(mb_dene("sayfa", mac_no, MB_BASE + "/Genis-Iddaa-Programi", op, {"User-Agent": MB_UA}))
        sonuc.append(mb_dene("oturumlu", mac_no, url, op, basliklar))
    return {"sonuc": sonuc}


# ---------------------------------------------------------------- toplu Iy/Ms + detay doldurma
# Arka planda calisir; panel dugmesi (POST /morebets/doldur) veya cron-job.org tetikler.
SQL_ADAY = (
    "select m.id from matches m "
    "where m.tarih between now() - make_interval(hours => %s::int) and now() + make_interval(hours => %s::int) "
    "and exists (select 1 from odds_snapshots s where s.mac_id = m.id and s.asama in ('acilis', 'kapanis')) "
    "and not exists (select 1 from odds_snapshots s where s.mac_id = m.id and s.asama = 'arsiv') "
    "and (not exists (select 1 from odds_snapshots s where s.mac_id = m.id and s.iyms_11 is not null) "
    "     or not exists (select 1 from match_detail d where d.mac_id = m.id)) "
    "order by (m.tarih < now()), abs(extract(epoch from (m.tarih - now())))"
)
TOPLU = {"calisiyor": False, "baslangic": None, "bitis": None, "aday": 0, "islenen": 0,
         "iyms_yazilan": 0, "iyms_yok": 0, "hata": 0, "http_hata": 0, "engel": False, "son_hata": None}


def morebets_toplu(limit, ileri_saat, geri_saat):
    if TOPLU["calisiyor"]:
        return
    TOPLU.update(calisiyor=True, baslangic=time.time(), bitis=None, aday=0, islenen=0,
                 iyms_yazilan=0, iyms_yok=0, hata=0, http_hata=0, engel=False, son_hata=None)
    try:
        with db() as c:
            ids = [x["id"] for x in c.execute(SQL_ADAY, [geri_saat, ileri_saat]).fetchall()]
        simdi = time.time()
        ids = [i for i in ids if simdi - SON_YOK.get(i, 0) > 10800]   # Iy/Ms bulunamayani 3 saat atla
        TOPLU["aday"] = len(ids)
        for n, mid in enumerate(ids[:limit]):
            if time.time() < MB_ENGEL[0]:
                TOPLU["engel"] = True
                break
            if n:
                time.sleep(MB_ARALIK)
            TOPLU["islenen"] += 1
            try:
                with db() as c:
                    r = c.execute(SECIM + " where m.id = %s", [mid]).fetchone()
                    if not r:
                        continue
                    SON_SONUC.pop(mid, None)
                    once = MB_ARDISIK[0]
                    morebets_tazele(c, r)
                    c.commit()
                    if MB_ARDISIK[0] > once:   # Mackolik 403/429 verdi: say, biraz bekle, devam et
                        TOPLU["http_hata"] += 1
                        time.sleep(5)
                    if SON_SONUC.get(mid):
                        TOPLU["iyms_yazilan"] += 1
                    elif mid in SON_SONUC:
                        TOPLU["iyms_yok"] += 1
            except Exception as e:
                TOPLU["hata"] += 1
                TOPLU["son_hata"] = f"{type(e).__name__}: {str(e)[:150]}"
        if time.time() < MB_ENGEL[0]:
            TOPLU["engel"] = True
    except Exception as e:
        TOPLU["hata"] += 1
        TOPLU["son_hata"] = f"{type(e).__name__}: {str(e)[:150]}"
    finally:
        TOPLU.update(calisiyor=False, bitis=time.time())


@app.post("/morebets/doldur", dependencies=[Depends(yetki)])
def morebets_doldur(arka: BackgroundTasks, limit: int = Query(40, ge=1, le=120),
                    ileri_saat: int = Query(48, ge=1, le=240), geri_saat: int = Query(72, ge=0, le=240)):
    """Iy/Ms veya detayi eksik bot maclarini arka planda Mackolik'ten tamamlar (en yakin maclar once)."""
    if TOPLU["calisiyor"]:
        return {"durum": "zaten calisiyor"}
    if os.environ.get("MOREBETS_API") == "0":
        raise HTTPException(503, "morebets kapali")
    arka.add_task(morebets_toplu, limit, ileri_saat, geri_saat)
    return {"durum": "basladi"}


@app.get("/morebets/durum", dependencies=[Depends(yetki)])
def morebets_durum():
    d = dict(TOPLU)
    d["sure_sn"] = round((d["bitis"] or time.time()) - d["baslangic"]) if d["baslangic"] else None
    d["engel_bitis_dk"] = max(0, round((MB_ENGEL[0] - time.time()) / 60))
    d["son_kod"] = MB_SON_KOD[0]
    return d


# --- Storm secimleri (OranRadar > Model Tahminleri) ---------------------------
SECIM_SAAT = 36          # onumuzdeki kac saatin maclari taranir
SECIM_TARA = 150         # en fazla taranacak mac
SECIM_ADET = 15          # listede en fazla kac secim
SECIM_ESIK = 60.0        # Storm olasiligi en az
SECIM_ONBELLEK = {"zaman": 0.0, "veri": None}
SECIM_ORAN = {
    "au15": ("au15_ust", "au15_alt"), "au25": ("au25_ust", "au25_alt"),
    "au35": ("au35_ust", "au35_alt"), "iyau15": ("iyau15_ust", "iyau15_alt"),
    "kg": ("kg_var", "kg_yok"), "ms": ("ms1", "msx", "ms2"),
}


def secim_orani(pazar, oranlar):
    """Secilen sonucun iddaa orani (yoksa None)."""
    adlar = [s["ad"] for s in pazar["secenekler"]]
    alan = SECIM_ORAN[pazar["kod"]][adlar.index(pazar["en_muhtemel"])]
    try:
        return float(oranlar.get(alan))
    except (TypeError, ValueError):
        return None


@app.get("/storm/secimler", dependencies=[Depends(yetki)])
def storm_secimler():
    """Yaklasan maclardan Storm v2 olasiligi yuksek secimler (20 dk onbellekli)."""
    if SECIM_ONBELLEK["veri"] and time.time() - SECIM_ONBELLEK["zaman"] < 1200:
        return SECIM_ONBELLEK["veri"]
    adaylar = []
    with db() as c:
        maclar_ = c.execute(
            SECIM + " where m.tarih > now() and m.tarih < now() + make_interval(hours => %s)"
            " order by m.tarih limit %s",
            [SECIM_SAAT, SECIM_TARA],
        ).fetchall()
        kimlik = {
            x["id"]: x for x in c.execute(
                "select id, ev_id, dep_id from matches where id = any(%s)",
                [[r["id"] for r in maclar_]],
            ).fetchall()
        }
        def takimlar_(r):
            x = kimlik.get(r["id"]) or {}
            return (r["ev_ad"], x.get("ev_id"), r["dep_ad"], x.get("dep_id"))

        # Yalnizca bitmis maclar: tum adaylarin form ve H2H verisi tek seferde
        gecmis, takim = takim_gecmisi(c, [takimlar_(r) for r in maclar_], yil=3)

        for r in maclar_:
            oran = r["kapanis"] or r["acilis"]
            if not oran or any(oran.get(z) is None or oran[z] <= 1 for z in ("ms1", "msx", "ms2")):
                continue
            form, _ = form_baglami(gecmis, takim.get(r["ev_ad"]), takim.get(r["dep_ad"]))
            baglam = {
                "mac": {"ev": r["ev_ad"], "deplasman": r["dep_ad"]},
                "guncel_oranlar": oran,
                "ima_edilen_olasilik_yuzde": olasilik(oran["ms1"], oran["msx"], oran["ms2"]),
                "benzer_maclar_arsiv": benzer_istatistik(c, r["id"], oran, once=r["tarih"]),
                **form,
            }
            uygun = []
            tahminler = storm2.pazar_tahmini(baglam)
            for p in tahminler:
                o = secim_orani(p, oran)
                if (p["olasilik"] >= SECIM_ESIK and p["sinyal_sayisi"] >= 2
                        and p["uyum"] in ("yüksek", "orta")
                        and o is not None and o > 1):
                    uygun.append((p, o))
            if uygun:
                p, o = max(uygun, key=lambda u: u[0]["olasilik"])
                benzer = baglam["benzer_maclar_arsiv"]
                adaylar.append({
                    "id": r["id"], "tarih": tr(r["tarih"]), "ev": r["ev_ad"], "dep": r["dep_ad"],
                    "lig": r["lig_kodu"], "pazar": p["pazar"], "secim": p["en_muhtemel"],
                    "kod": p["kod"],
                    "secim_no": [x["ad"] for x in p["secenekler"]].index(p["en_muhtemel"]),
                    "oran": o, "olasilik": p["olasilik"], "uyum": p["uyum"],
                    "sinyal_sayisi": p["sinyal_sayisi"],
                    "benzer_mac": benzer["mac_sayisi"] if benzer else 0,
                    "pazarlar": [
                        {"pazar": t["pazar"], "secim": t["en_muhtemel"], "olasilik": t["olasilik"],
                         "oran": secim_orani(t, oran)}
                        for t in tahminler[:6]
                    ],
                })

        adaylar.sort(key=lambda a: -a["olasilik"])
        secimler = adaylar[:SECIM_ADET]
        for a in secimler:
            ek = c.execute(EK, [a["id"]]).fetchone() or {}
            a["lig"] = ek.get("lig_ad") or a["lig"]

    veri = {"olusturma": tr(datetime.now(timezone.utc)), "taranan": len(maclar_), "secimler": secimler}
    SECIM_ONBELLEK.update(zaman=time.time(), veri=veri)
    return veri


# --- Benzer oranli gecmis maclar (OranRadar analiz araclari) ------------------
BENZER_TOLERANS = (0.05, 0.1, 0.15, 0.2, 0.3, 0.4)
BENZER_AZ = 30
BENZER_LIMIT = 5000      # tarayiciya en fazla bu kadar (en yeni) mac gider
BENZER_KOLON = {"ms1": "s.ms1", "msx": "s.msx", "ms2": "s.ms2", "au25": "s.au25_ust", "kg": "s.kg_var"}


@app.get("/benzer", dependencies=[Depends(yetki)])
def benzer(
    asama: str = Query("kapanis", pattern="^(acilis|kapanis)$"),
    ms1: Optional[float] = None,
    msx: Optional[float] = None,
    ms2: Optional[float] = None,
    au25: Optional[float] = None,
    kg: Optional[float] = None,
):
    """Girilen oranlara yakin, sonucu belli maclar. En az 30 mac cikana kadar tolerans genisler.
    Satir: [ms1, msx, ms2, au25_ust, kg_var, ev, dep, iy_ev, iy_dep]"""
    istek = {k: v for k, v in {"ms1": ms1, "msx": msx, "ms2": ms2, "au25": au25, "kg": kg}.items() if v is not None}
    if not istek:
        raise HTTPException(400, "en az bir oran gerekli")
    if asama == "acilis":
        kaynak = "s.asama = 'acilis'"
    else:  # arsiv orani kapanis sayilir; yoksa botun kapanisi
        kaynak = ("(s.asama = 'arsiv' or (s.asama = 'kapanis' and not exists "
                  "(select 1 from odds_snapshots x where x.mac_id = s.mac_id and x.asama = 'arsiv')))")
    govde = ("from odds_snapshots s join matches m on m.id = s.mac_id where " + kaynak +
             " and m.skor_ev is not null and m.skor_dep is not null"
             " and m.tarih < now() - interval '150 minutes'")
    with db() as c:
        for tol in BENZER_TOLERANS:
            kosul, par = "", []
            for k, v in istek.items():
                kosul += f" and {BENZER_KOLON[k]} between %s and %s"
                par += [Decimal(str(round(v - tol, 2))), Decimal(str(round(v + tol, 2)))]
            rows = c.execute(
                "select s.ms1, s.msx, s.ms2, s.au25_ust, s.kg_var, m.skor_ev, m.skor_dep, m.iy_ev, m.iy_dep "
                + govde + kosul + " order by m.tarih desc limit %s",
                par + [BENZER_LIMIT],
            ).fetchall()
            if len(rows) >= BENZER_AZ:
                break

    def sayi(v):
        return float(v) if isinstance(v, Decimal) else v

    return {"tolerans": tol, "maclar": [[sayi(v) for v in r.values()] for r in rows]}


# --- Ana sayfa ozeti: sayi kartlari + orani en cok degisen maclar -------------
OZET_ONBELLEK = {"zaman": 0.0, "veri": None}
OZET_PAZAR = (("ms1", "MS 1"), ("msx", "MS X"), ("ms2", "MS 2"),
              ("au25_alt", "2,5 Alt"), ("au25_ust", "2,5 Üst"), ("kg_var", "KG Var"))


@app.get("/ozet", dependencies=[Depends(yetki)])
def ana_sayfa_ozeti():
    """Veritabani sayilari ve son 24 saat + onumuzdeki 36 saatte acilistan
    en cok degisen oranlar (mac basina tek pazar). 10 dk onbellekli."""
    if OZET_ONBELLEK["veri"] and time.time() - OZET_ONBELLEK["zaman"] < 600:
        return OZET_ONBELLEK["veri"]
    with db() as c:
        sayi = c.execute(
            "select count(*) as mac, count(distinct lig_kodu) as lig, min(tarih) as ilk from matches"
        ).fetchone()
        acilis = c.execute("select count(*) as n from odds_snapshots where asama = 'acilis'").fetchone()["n"]
        rows = c.execute(
            SECIM + " where m.tarih > now() - interval '24 hours' and m.tarih < now() + interval '36 hours'"
            " and a.mac_id is not null and (k.mac_id is not null or r.mac_id is not null)"
        ).fetchall()
        hareketler = []
        for m in rows:
            degisim = []
            for alan, ad in OZET_PAZAR:
                ilk, son = m["acilis"].get(alan), m["kapanis"].get(alan)
                if ilk and son and ilk > 1 and son > 1 and ilk != son:
                    degisim.append((abs(son - ilk) / ilk, ad, float(ilk), float(son)))
            if degisim:
                d, ad, ilk, son = max(degisim)
                hareketler.append({"id": m["id"], "ev": m["ev_ad"], "dep": m["dep_ad"], "lig": None,
                                   "tarih": tr(m["tarih"]), "pazar": ad, "ilk": ilk, "son": son, "_d": d})
        hareketler.sort(key=lambda h: -h["_d"])
        hareketler = hareketler[:7]
        for h in hareketler:
            del h["_d"]
            ek = c.execute(EK, [h["id"]]).fetchone() or {}
            h["lig"] = ek.get("lig_ad")
    veri = {
        "mac": sayi["mac"], "acilis": acilis, "lig": sayi["lig"],
        "ilk_yil": sayi["ilk"].astimezone(TR).year if sayi["ilk"] else None,
        "hareketler": hareketler,
    }
    OZET_ONBELLEK.update(zaman=time.time(), veri=veri)
    return veri


# --- Oran hareketleri: radar, dusen oranlar, acilis-kapanis -------------------
HAREKET_PAZAR = {"ms1": "ms1", "msx": "msx", "ms2": "ms2", "au25": "au25_ust", "kg": "kg_var"}


@app.get("/hareketler", dependencies=[Depends(yetki)])
def hareketler_listesi():
    """Dun, bugun ve yarinin iki orani da kayitli maclari (pazar basina ilk ve son oran)."""
    bugun = datetime.now(TR).date()
    bas = datetime.combine(bugun - timedelta(days=1), datetime.min.time(), TR)
    sonuc = []
    with db() as c:
        rows = c.execute(
            SECIM + " where m.tarih >= %s and m.tarih < %s and a.mac_id is not null"
            " and (k.mac_id is not null or r.mac_id is not null) order by m.tarih",
            [bas, bas + timedelta(days=3)],
        ).fetchall()
        ligler = {
            x["lig_kodu"]: (x["ulke"], x["ad"])
            for x in c.execute(
                "select m.lig_kodu, mode() within group (order by l.ad) as ad,"
                " mode() within group (order by l.ulke) as ulke"
                " from matches m left join leagues l on l.id = m.lig_id"
                " where m.lig_kodu = any(%s) group by m.lig_kodu",
                [list({m["lig_kodu"] for m in rows if m["lig_kodu"] is not None})],
            ).fetchall()
        }
        for m in rows:
            pazarlar = {}
            for ad, alan in HAREKET_PAZAR.items():
                ilk, son = m["acilis"].get(alan), m["kapanis"].get(alan)
                if ilk and son and ilk > 1 and son > 1:
                    pazarlar[ad] = [float(ilk), float(son)]
            if not pazarlar:
                continue
            ulke, lig = ligler.get(m["lig_kodu"], (None, None))
            yerel = m["tarih"].astimezone(TR)
            sonuc.append({
                "id": m["id"], "gun": ("dun", "bugun", "yarin")[(yerel.date() - bugun).days + 1],
                "saat": yerel.strftime("%H:%M"), "ulke": ulke or "Diğer", "lig": lig or "Diğer",
                "ev": m["ev_ad"], "dep": m["dep_ad"], "pazarlar": pazarlar,
            })
    return {"maclar": sonuc}


# --- Lig istatistikleri (son 12 ay) ------------------------------------------
LIG_ONBELLEK = {"zaman": 0.0, "veri": None}
BITEN = "m.skor_ev is not null and m.skor_dep is not null and m.tarih < now() - interval '150 minutes'"
LIG_KOD = "coalesce(m.lig_kodu::text, 'id' || m.lig_id::text, '?')"


def _olcum():
    def oran(kosul):
        return f"coalesce(round(100 * avg(({kosul})::int) filter (where {BITEN}), 1), 0)"

    def ort(ifade):
        return f"coalesce(round(avg({ifade}) filter (where {BITEN}), 2), 0)"

    return (f'count(*) filter (where {BITEN}) as matches, '
            f'{ort("m.skor_ev + m.skor_dep")} as "goalsAvg", {ort("m.skor_ev")} as "homeGoalsAvg", '
            f'{ort("m.skor_dep")} as "awayGoalsAvg", {oran("m.skor_ev + m.skor_dep > 2")} as "overPct", '
            f'{oran("m.skor_ev > 0 and m.skor_dep > 0")} as "bttsPct", {oran("m.skor_ev > m.skor_dep")} as "homePct", '
            f'{oran("m.skor_ev = m.skor_dep")} as "drawPct", {oran("m.skor_ev < m.skor_dep")} as "awayPct"')


def _sayilar(r):
    return {k: float(v) if isinstance(v, Decimal) else v for k, v in r.items()}


@app.get("/lig-istatistik", dependencies=[Depends(yetki)])
def lig_istatistik():
    """Arsivde veya bultende maci olan TUM ligler; sayilar biten maclardan."""
    if LIG_ONBELLEK["veri"] and time.time() - LIG_ONBELLEK["zaman"] < 3600:
        return LIG_ONBELLEK["veri"]
    with db() as c:
        genel = c.execute("select " + _olcum() + " from matches m").fetchone()
        rows = c.execute(
            "select " + LIG_KOD + " as kod, mode() within group (order by l.ad) as ad,"
            " mode() within group (order by l.ulke) as ulke, " + _olcum() +
            " from matches m left join leagues l on l.id = m.lig_id group by 1"
        ).fetchall()
    ligler, adlar = [], set()
    for r in rows:
        r = _sayilar(r)
        kod, ad, ulke = r.pop("kod"), r.pop("ad"), r.pop("ulke")
        ad = ad or ("Bilinmeyen lig" if kod == "?" else f"Lig {kod}")
        if ad in adlar:
            ad = f"{ad} ({ulke or kod})"
        if ad in adlar:
            ad = f"{ad} #{kod}"
        adlar.add(ad)
        ligler.append({"kod": kod, "league": ad, "country": ulke or "", **r})
    ligler.sort(key=lambda x: (x["country"], x["league"]))
    veri = {"genel": _sayilar(genel) if genel["matches"] else None, "ligler": ligler}
    LIG_ONBELLEK.update(zaman=time.time(), veri=veri)
    return veri


@app.get("/puan", dependencies=[Depends(yetki)])
def puan_durumu(kod: str = Query(..., max_length=20)):
    """Ligin son sezonundaki biten maclardan puan tablosu."""
    lig = " where " + LIG_KOD + " = %s and " + BITEN
    with db() as c:
        son = c.execute("select m.sezon from matches m" + lig + " and m.sezon is not null"
                        " order by m.tarih desc limit 1", [kod]).fetchone()
        if son:
            sezon = son["sezon"]
            bas = c.execute("select min(m.tarih) as t from matches m" + lig + " and m.sezon = %s",
                            [kod, sezon]).fetchone()["t"]
            kosul, par = " and (m.sezon = %s or (m.sezon is null and m.tarih >= %s))", [kod, sezon, bas]
        else:  # sezon bilgisi yok: son 12 ay
            sezon, kosul, par = None, " and m.tarih > now() - interval '365 days'", [kod]
        maclar_ = c.execute(
            "select m.ev_id, m.ev_ad, m.dep_id, m.dep_ad, m.skor_ev, m.skor_dep from matches m"
            + lig + kosul + " order by m.tarih", par).fetchall()
    tablo = {}
    for m in maclar_:
        for kim, ad, atti, yedi in ((m["ev_id"], m["ev_ad"], m["skor_ev"], m["skor_dep"]),
                                    (m["dep_id"], m["dep_ad"], m["skor_dep"], m["skor_ev"])):
            t = tablo.setdefault(kim if kim is not None else ad,
                                 {"o": 0, "g": 0, "b": 0, "m": 0, "a": 0, "y": 0, "p": 0})
            t["takim"] = ad
            t["o"] += 1
            t["a"] += atti
            t["y"] += yedi
            t["g" if atti > yedi else "b" if atti == yedi else "m"] += 1
            t["p"] += 3 if atti > yedi else 1 if atti == yedi else 0
    return {"sezon": sezon, "tablo": sorted(
        tablo.values(), key=lambda t: (-t["p"], t["y"] - t["a"], -t["a"], t["takim"]))}


@app.get("/lig-detay", dependencies=[Depends(yetki)])
def lig_detay(kod: str = Query(..., max_length=20)):
    """Bir ligin gol cizgileri, en sik skorlari ve favori basarisi."""
    kosul = " from matches m where " + LIG_KOD + " = %s and " + BITEN
    with db() as c:
        cizgi = c.execute(
            "select count(*) as n,"
            " count(*) filter (where m.skor_ev + m.skor_dep > 0) as u05,"
            " count(*) filter (where m.skor_ev + m.skor_dep > 1) as u15,"
            " count(*) filter (where m.skor_ev + m.skor_dep > 2) as u25,"
            " count(*) filter (where m.skor_ev + m.skor_dep > 3) as u35,"
            " count(*) filter (where m.skor_ev + m.skor_dep > 4) as u45,"
            " count(*) filter (where m.iy_ev is not null and m.iy_dep is not null) as iy_n,"
            " count(*) filter (where m.iy_ev + m.iy_dep > 0) as iy05" + kosul, [kod]).fetchone()
        skorlar = c.execute(
            "select m.skor_ev || '-' || m.skor_dep as skor, count(*) as adet" + kosul +
            " group by 1 order by 2 desc, 1 limit 6", [kod]).fetchall()
        fav = c.execute(
            "select count(*) as n, count(*) filter (where"
            " (o.ms1 < o.ms2 and m.skor_ev > m.skor_dep) or (o.ms2 < o.ms1 and m.skor_dep > m.skor_ev)) as k"
            " from matches m join lateral (select ms1, ms2 from odds_snapshots s where s.mac_id = m.id"
            " and s.asama in ('arsiv', 'acilis') and s.ms1 > 1 and s.ms2 > 1 limit 1) o on o.ms1 <> o.ms2"
            " where " + LIG_KOD + " = %s and " + BITEN, [kod]).fetchone()

    def yuzde(a, b):
        return round(100 * a / b, 1) if b else 0

    n = cizgi["n"]
    cizgiler = [{"ad": f"{i},5 Üst", "yuzde": yuzde(cizgi[f"u{i}5"], n)} for i in range(5)]
    cizgiler.append({"ad": "İY 0,5 Üst", "yuzde": yuzde(cizgi["iy05"], cizgi["iy_n"])})
    return {
        "cizgiler": cizgiler,
        "skorlar": [{"skor": s["skor"], "adet": s["adet"], "yuzde": yuzde(s["adet"], n)} for s in skorlar],
        "favori": {"mac": fav["n"], "yuzde": yuzde(fav["k"], fav["n"])},
    }


# --- Takim istatistikleri -----------------------------------------------------
@app.get("/takimlar", dependencies=[Depends(yetki)])
def takim_listesi(kod: Optional[str] = Query(None, max_length=20), q: Optional[str] = Query(None, max_length=40)):
    """Bir ligin (kod) ya da adi aranan (q) takimlar. Bultendeki maclar da sayilir."""
    if not kod and not (q and len(q.strip()) >= 2):
        raise HTTPException(400, "lig ya da en az 2 harf gerekli")
    taraf = []
    for k, a in (("ev_id", "ev_ad"), ("dep_id", "dep_ad")):
        kosul = LIG_KOD + " = %s" if kod else f"m.{a} ilike %s"
        taraf.append(f"select m.{k} as id, m.{a} as ad, m.tarih, {BITEN} as bitti from matches m"
                     f" where m.{k} is not null and {kosul}")
    deger = kod if kod else f"%{q.strip()}%"
    # BITEN icindeki '%' yok; parametreler iki taraf icin ayni
    with db() as c:
        rows = c.execute(
            "select id, (array_agg(ad order by tarih desc))[1] as ad, count(*) filter (where bitti) as mac"
            " from (" + " union all ".join(taraf) + ") t group by id order by ad limit 200",
            [deger, deger],
        ).fetchall()
    return rows


@app.get("/takim", dependencies=[Depends(yetki)])
def takim_detay(id: str = Query(..., max_length=20)):
    """Takimin biten tum maclari (yeniden eskiye)."""
    with db() as c:
        rows = c.execute(
            "with ad as (select lower(ev_ad) as a from matches where ev_id::text = %s"
            " union select lower(dep_ad) from matches where dep_id::text = %s) "
            "select m.id, m.tarih, (m.ev_id::text = %s or (m.ev_id is null and lower(m.ev_ad) in (select a from ad))) is true as evde, m.ev_ad, m.dep_ad, m.skor_ev, m.skor_dep,"
            " m.iy_ev, m.iy_dep, l.ad as lig from matches m left join leagues l on l.id = m.lig_id"
            " where (m.ev_id::text = %s or m.dep_id::text = %s"
            " or (m.ev_id is null and lower(m.ev_ad) in (select a from ad))"
            " or (m.dep_id is null and lower(m.dep_ad) in (select a from ad))) and " + BITEN + " order by m.tarih desc",
            [id, id, id, id, id],
        ).fetchall()
    return [{**r, "tarih": tr(r["tarih"])} for r in rows]


DIZIN_ONBELLEK = {"zaman": 0.0, "veri": None}


@app.get("/takim-dizini", dependencies=[Depends(yetki)])
def takim_dizini():
    """Arsivde ve bultende maci olan tum takimlar; lig = en cok oynadigi lig."""
    if DIZIN_ONBELLEK["veri"] and time.time() - DIZIN_ONBELLEK["zaman"] < 3600:
        return DIZIN_ONBELLEK["veri"]
    taraf = " union all ".join(
        f"select m.{k} as id, m.{a} as ad, m.tarih, {LIG_KOD} as kod, {BITEN} as bitti"
        f" from matches m where m.{k} is not null"
        for k, a in (("ev_id", "ev_ad"), ("dep_id", "dep_ad"))
    )
    with db() as c:
        rows = c.execute(
            "select id, (array_agg(ad order by tarih desc))[1] as ad,"
            " count(*) filter (where bitti) as mac, mode() within group (order by kod) as kod"
            " from (" + taraf + ") t group by id"
        ).fetchall()
    veri = [[r["id"], r["ad"], r["mac"], r["kod"]] for r in rows if r["ad"]]
    DIZIN_ONBELLEK.update(zaman=time.time(), veri=veri)
    return veri


@app.get("/tani/canli", dependencies=[Depends(yetki)])
def tani_canli():
    """Canli skor ucunun yanit bicimini gormek icin gecici tani (veri yazmaz)."""
    gun = urllib.parse.quote(datetime.now(TR).strftime("%d/%m/%Y"), safe="")
    url = f"https://vd.mackolik.com/livedata?date={gun}"
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers=MB_BASLIK), timeout=15) as y:
            metin = y.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        return {"kod": e.code}
    except (urllib.error.URLError, TimeoutError, OSError) as e:
        return {"hata": type(e).__name__}
    return {"kod": 200, "uzunluk": len(metin), "ornek": metin[:2500]}


# --- Tahmin kaydi (performans karnesi) ----------------------------------------
# cron-job.org saatte bir POST /tahmin/uret cagirir; is arka planda calisir.
TAHMIN_GUNLUK = 20    # gunde en fazla bu kadar mac otomatik kaydedilir
TAHMIN_TUR = 5        # bir calismada en fazla bu kadar mac icin analiz
TAHMIN_ISI = {"calisiyor": False, "son_calisma": None, "yeni": 0, "analiz": 0, "hata": ""}


def tahmin_yaz(mac_id, tahmin, kararlar, oranlar):
    """Analizdeki secimleri kaydeder; kayit hatasi analizi bozmaz."""
    try:
        sira = {t["kod"]: t for t in tahmin}
        with db() as c:
            tahmin_kaydi.hazirla(c)
            for motor, kod, pazar, secim, no, olas in tahmin_kaydi.karar_satirlari(tahmin, kararlar):
                oran = secim_orani(dict(sira[kod], en_muhtemel=secim), oranlar)
                tahmin_kaydi.ekle(c, mac_id, motor, kod, pazar, secim, no, oran, olas,
                                  EVREN_SURUM if motor == "evren" else
                                  STORM_SURUM if motor == "storm" else ANALIZ_MODEL)
                if motor != "storm":
                    continue
                # ayni mac ve pazar icin piyasa favorisi (karnede kiyas)
                secenekler = [oranlar.get(k) for k in SECIM_ORAN[kod]]
                fav = tahmin_kaydi.favori(secenekler)
                if fav:
                    ad = sira[kod]["secenekler"][fav[0]]["ad"]
                    tahmin_kaydi.ekle(c, mac_id, "favori", kod, pazar, ad, fav[0],
                                      float(secenekler[fav[0]]), fav[1], "piyasa")
    except Exception as e:
        print("tahmin kaydi hatasi:", type(e).__name__, str(e)[:200])


def tahmin_uret_isi():
    """1) Storm secimleri listesini kaydeder. 2) O maclar icin Gemini/EVREN tahmini alir."""
    try:
        secimler = storm_secimler()["secimler"]
        with db() as c:
            tahmin_kaydi.hazirla(c)
            kalan = TAHMIN_GUNLUK - tahmin_kaydi.bugunku_secim_sayisi(c)
            kayitli = {r["mac_id"] for r in c.execute(
                "select mac_id from tahminler where motor = 'secim' and mac_id = any(%s)",
                [[x["id"] for x in secimler]]).fetchall()}
            for x in [x for x in secimler if x["id"] not in kayitli][:max(0, kalan)]:
                tahmin_kaydi.ekle(c, x["id"], "secim", x["kod"], x["pazar"], x["secim"],
                                  x["secim_no"], x["oran"], x["olasilik"], STORM_SURUM)
                TAHMIN_ISI["yeni"] += 1
            bekleyen = tahmin_kaydi.bekleyen_maclar(c, TAHMIN_TUR)
        for mac_id in bekleyen:
            try:
                yanit = analiz(mac_id, yenile=False, motor="evren")
                TAHMIN_ISI["analiz"] += 1
                if yanit.get("not"):  # Gemini yok/sinir doldu: sonraki calismada tekrar denenir
                    TAHMIN_ISI["hata"] = yanit["not"]
                    break
            except Exception as e:
                TAHMIN_ISI["hata"] = f"{type(e).__name__}: {e}"[:200]
    except Exception as e:
        TAHMIN_ISI["hata"] = f"{type(e).__name__}: {e}"[:200]
    finally:
        TAHMIN_ISI.update(calisiyor=False, son_calisma=tr(datetime.now(timezone.utc)))


@app.post("/tahmin/uret", dependencies=[Depends(yetki)])
def tahmin_uret(arka: BackgroundTasks):
    if TAHMIN_ISI["calisiyor"]:
        return {"durum": "zaten calisiyor"}
    TAHMIN_ISI.update(calisiyor=True, yeni=0, analiz=0, hata="")
    arka.add_task(tahmin_uret_isi)
    return {"durum": "basladi"}


@app.get("/tahmin/durum", dependencies=[Depends(yetki)])
def tahmin_durum():
    with db() as c:
        tahmin_kaydi.hazirla(c)
        return dict(tahmin_kaydi.ozet(c), is_durumu=TAHMIN_ISI)


@app.get("/tahmin/karne", dependencies=[Depends(yetki)])
def tahmin_karne(gun: int = Query(0, ge=0, le=365)):
    """Kayitli tahminlerin gercek sonuclari (gun=0: tumu)."""
    with db() as c:
        tahmin_kaydi.hazirla(c)
        satirlar = tahmin_kaydi.karne_satirlari(c, gun)
    return {"motorlar": tahmin_kaydi.karne(satirlar), "min_ornek": tahmin_kaydi.MIN_ORNEK}


# --- Gecmis testi -------------------------------------------------------------
TEST_ISI = {"calisiyor": False, "islenen": 0, "toplam": 0, "hata": ""}
TEST_TABLO = ("create table if not exists gecmis_testi (id bigserial primary key, "
              "olusturma timestamptz not null default now(), sonuc jsonb not null)")


def gecmis_testi_isi(adet):
    try:
        with db() as c:
            # son 120 gunun biten maclarindan rastgele (ama tekrarlanabilir) orneklem
            maclar_ = c.execute(
                SECIM + " where m.tarih between now() - interval '120 days' and now() - interval '3 days' "
                "and m.skor_ev is not null and m.skor_dep is not null "
                "and coalesce(r.ms1, k.ms1, a.ms1) > 1 order by md5(m.id::text) limit %s", [adet]
            ).fetchall()
            maclar_.sort(key=lambda r: r["tarih"])
            TEST_ISI["toplam"] = len(maclar_)
            ek = {x["id"]: x for x in c.execute(
                "select id, ev_id, dep_id, iy_ev, iy_dep from matches where id = any(%s)",
                [[r["id"] for r in maclar_]]).fetchall()}
            gecmis, takim = takim_gecmisi(
                c, [(r["ev_ad"], ek[r["id"]]["ev_id"], r["dep_ad"], ek[r["id"]]["dep_id"]) for r in maclar_],
                yil=3)
            dizin = {}
            for g in gecmis:
                for k in {g["ev_id"], g["dep_id"]}:
                    dizin.setdefault(k, []).append(g)
            sonuclar = []
            for r in maclar_:
                TEST_ISI["islenen"] += 1
                oran = r["kapanis"] or r["acilis"]
                if not oran or any(oran.get(z) is None or oran[z] <= 1 for z in ("ms1", "msx", "ms2")):
                    continue
                ev, dep = takim.get(r["ev_ad"]), takim.get(r["dep_ad"])
                # sizinti olmasin: yalnizca bu mactan onceki maclar
                once = {g["id"]: g for g in dizin.get(ev, []) + dizin.get(dep, [])
                        if g["tarih"] < r["tarih"] - timedelta(hours=3)}
                form, _ = form_baglami(sorted(once.values(), key=lambda g: g["tarih"], reverse=True), ev, dep)
                baglam = {
                    "mac": {"ev": r["ev_ad"], "deplasman": r["dep_ad"]},
                    "guncel_oranlar": oran,
                    "ima_edilen_olasilik_yuzde": olasilik(oran["ms1"], oran["msx"], oran["ms2"]),
                    "benzer_maclar_arsiv": benzer_istatistik(c, r["id"], oran, once=r["tarih"]),
                    **form,
                }
                x = ek[r["id"]]
                sonuclar.append(gecmis_testi.ornekler(
                    storm2.pazar_tahmini(baglam), r["skor_ev"], r["skor_dep"], x["iy_ev"], x["iy_dep"]))
            sonuc = gecmis_testi.degerlendir(sonuclar)
            c.execute(TEST_TABLO)
            c.execute("insert into gecmis_testi (sonuc) values (%s::jsonb)", [json.dumps(sonuc)])
    except Exception as e:
        TEST_ISI["hata"] = f"{type(e).__name__}: {e}"[:200]
    finally:
        TEST_ISI["calisiyor"] = False


@app.post("/test/calistir", dependencies=[Depends(yetki)])
def test_calistir(arka: BackgroundTasks, adet: int = Query(400, ge=50, le=800)):
    if TEST_ISI["calisiyor"]:
        return {"durum": "zaten calisiyor"}
    TEST_ISI.update(calisiyor=True, islenen=0, toplam=0, hata="")
    arka.add_task(gecmis_testi_isi, adet)
    return {"durum": "basladi"}


@app.get("/test/sonuc", dependencies=[Depends(yetki)])
def test_sonuc():
    with db() as c:
        c.execute(TEST_TABLO)
        r = c.execute("select olusturma, sonuc from gecmis_testi order by id desc limit 1").fetchone()
    return {"is_durumu": TEST_ISI, "tarih": tr(r["olusturma"]) if r else None,
            "sonuc": r["sonuc"] if r else None}


# --- Mac simulasyonu ----------------------------------------------------------
@app.get("/mac/{mac_id}/simulasyon", dependencies=[Depends(yetki)])
def mac_simulasyonu(mac_id: int):
    with db() as c:
        r = c.execute(SECIM + " where m.id = %s", [mac_id]).fetchone()
        if not r:
            raise HTTPException(404, "mac bulunamadi")
        ek = c.execute("select ev_id, dep_id from matches where id = %s", [mac_id]).fetchone() or {}
        gecmis, takim = takim_gecmisi(
            c, [(r["ev_ad"], ek.get("ev_id"), r["dep_ad"], ek.get("dep_id"))], once=r["tarih"]
        )
    liste = simulasyon.pencereler(
        r["kapanis"] or r["acilis"], [g for g in gecmis if g["id"] != mac_id],
        takim.get(r["ev_ad"]), takim.get(r["dep_ad"]),
    )
    if not liste:
        raise HTTPException(422, "simulasyon icin oran ya da form verisi yok")
    form, ikili = form_baglami(
        [g for g in gecmis if g["id"] != mac_id], takim.get(r["ev_ad"]), takim.get(r["dep_ad"])
    )
    return {"ev": r["ev_ad"], "dep": r["dep_ad"], "tarih": tr(r["tarih"]), "pencereler": liste,
            "form": {
                "ev_ad": r["ev_ad"], "dep_ad": r["dep_ad"], "ev": form["form_ev_arsiv"],
                "dep": form["form_dep_arsiv"], "h2h": form["h2h_arsiv"],
                "h2h_maclar": [
                    {"tarih": tr(g["tarih"]), "ev": g["ev_ad"], "dep": g["dep_ad"],
                     "skor": [g["skor_ev"], g["skor_dep"]]}
                    for g in ikili[:5]
                ],
            }}


# --- Teshis: Mackolik sayfasi indirme ----------------------------------------
@app.get("/tani/sayfa", dependencies=[Depends(yetki)])
def tani_sayfa(url: str = Query(..., max_length=500)):
    if not sayfa_testi.izinli_mi(url):
        raise HTTPException(422, "yalnizca mackolik.com adresleri")
    return Response(sayfa_testi.indir(url), media_type="text/plain; charset=utf-8")


# --- Mac ek verisi: sakat/cezali, hakem, takim degeri -------------------------
EK_TABLO = ("create table if not exists mac_ek (mac_id bigint primary key, "
            "veri jsonb not null, alinma timestamptz not null default now())")


EK_KILIT = threading.Lock()   # ayni mac icin cift istek Mackolik'e gitmesin


def eksik_oku(mac_id):
    with EK_KILIT:
        return _eksik_oku(mac_id)


def _eksik_oku(mac_id):
    """Onbellekten okur; bayatsa Mackolik'ten yeniler. Hata analizi bozmaz."""
    try:
        with db() as c:
            c.execute(EK_TABLO)
            r = c.execute(
                "select e.veri, e.alinma, m.tarih, "
                "extract(epoch from now() - e.alinma)::int as yas, m.tarih > now() as baslamadi "
                "from matches m left join mac_ek e on e.mac_id = m.id where m.id = %s", [mac_id]
            ).fetchone()
            if not r:
                return {"bulundu": False, "hata": "mac bulunamadi"}
            veri = r["veri"]
            # hata 30 dk, mac oncesi veri 3 saat gecerli; baslamis macta yenilenmez
            omur = 1800 if veri and veri.get("hata") else 10800
            if veri is not None and veri.get("surum") != mackolik_ek.SURUM and r["baslamadi"]:
                veri = None
            if veri is not None and (not r["baslamadi"] or r["yas"] < omur):
                return dict(veri, alinma=tr(r["alinma"]))
            if not r["baslamadi"]:
                return {"bulundu": False}
        veri = mackolik_ek.getir(mac_id, lambda url: (lambda x: (x[0], x[3]))(sayfa_testi.cek(url)))
        with db() as c:
            c.execute(
                "insert into mac_ek (mac_id, veri) values (%s, %s::jsonb) on conflict (mac_id) "
                "do update set veri = excluded.veri, alinma = now()", [mac_id, json.dumps(veri)])
        return dict(veri, alinma=tr(datetime.now(timezone.utc)))
    except Exception as e:
        print("eksik oyuncu hatasi:", type(e).__name__, str(e)[:200])
        return {"bulundu": False, "hata": "veri alinamadi"}


@app.get("/mac/{mac_id}/eksikler", dependencies=[Depends(yetki)])
def mac_eksikleri(mac_id: int):
    return eksik_oku(mac_id)


@app.get("/tani/paket", dependencies=[Depends(yetki)])
def tani_paket():
    return Response(sayfa_testi.paket(), media_type="text/plain; charset=utf-8")

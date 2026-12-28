"""Tahmin kaydi: motorlarin mac oncesi secimleri (karne icin).

Kayit bir kez yazilir, sonradan degistirilmez. Baslamis maca kayit yazilmaz.
Motorlar: secim (Storm secimleri listesi), storm, gemini, evren.
secim_no: ms 0=1 1=X 2=2; alt/ust 0=Ust 1=Alt; kg 0=Var 1=Yok.
"""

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

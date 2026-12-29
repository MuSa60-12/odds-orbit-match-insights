from pathlib import Path
import sys
import json
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.mackolik_ek import arsiv_coz, getir, istatistik_coz, kadro_coz, slug, yeni_coz

# Gercek sayfalarin kisaltilmis kesitleri
ARSIV = """<title>Tottenham - Brighton &amp; Hove Albion (29.12.2026) Maç Detayı</title>
<a class="left-block-team-name" href="//arsiv.mackolik.com/Takim/37/Tottenham">Tottenham</a>
<div class="last-games-text">Takım Değeri : </div>
<span style="color: green">957.550.000 €</span>
<div class="last-games-text">Takım Değeri : </div>
<span style="color: green">499.150.000 €</span>
<a href="//www.mackolik.com/forum/5lz9rztmdq37vjj4017qc2n84">Forum</a>"""


def oyuncu(ad, neden, no="15", gol="1"):
    return f"""<li class="widget-sidelined-players__item">
<abbr class="widget-sidelined-players__position" title="Forvet"> F </abbr>
<a class="widget-sidelined-players__name" href="#" title="{ad}"> {ad} </a>
<div class="widget-sidelined-players__number"> {no} </div>
<div class="widget-sidelined-players__number"> {gol} </div>
<span class="widget-sidelined-players__value"> {neden} </span></li>"""


def liste(takim, *oyuncular):
    return (f'<img class="widget-sidelined-players__header-crest" '
            f'src="https://file.mackolikfeeds.com/teams/{takim}"/><ul>' + "".join(oyuncular) + "</ul>")


YENI = (
    liste("22doj4sgsocqpxw45h607udje", oyuncu("O. Marmoush", "Şüpheli"),
          oyuncu("O. Marmoush", "Diz Sakatlığı"), oyuncu("Savio", "Baldır Gerilmesi", "5", "0"))
    + liste("e5p0ehyguld7egzhiedpdnc3w", oyuncu("L. Dunk", "Kasık Sakatlığı", "10", "1"))
    + """<li class="p0c-match-officials__official-list-item"> <div> <span> J. Gillett </span>
<span> Orta Hakem </span> </div> </li>"""
)


ISTATISTIK = """<table id="tblOptaStats"><tr><td>Ma\u00e7</td><td>Gol/M</td><td>Kor./M</td></tr>
<tr><td>17</td><td>1,1</td><td>10,3</td><td>4,6</td><td>61,30</td><td>88,2</td><td>499</td>
<td>50,2</td><td>53,9</td><td>7,0</td></tr></table>
<div>1 / 15</div><div>% 17</div><div>3 gol</div><div>76 / 90</div><div>% 33</div><div>6 gol</div>"""
# Kadro JSON'u: 0 forma, 1 kimlik, 2 ad, 3 ulke, 4 yas, 5 mac, 6 asist, 7 ilk11, 8 sure, 9 gol
KADRO = json.dumps({"s": [{"p": "F", "s": [
    [14, 1, "Jean-Philippe Mateta", 5, 29, 13, 1, 10, 772, 7, 0, 1, 33000000, 0],
    [0, 2, "Oynamayan", 5, 20, 0, 0, 0, 0, 0, 0, 0, 0, 0]]}], "a": [], "n": 0, "c": []})


class VeriTest(unittest.TestCase):
    def test_istatistik(self):
        x = istatistik_coz(ISTATISTIK)
        self.assertEqual((x["mac"], x["gol"], x["sut"], x["korner"]), (17, 1.1, 10.3, 7.0))
        self.assertEqual(x["gol_dakikalari"], [3, 0, 0, 0, 0, 6])
        self.assertIsNone(istatistik_coz("<p>yok</p>"))

    def test_kadro(self):
        self.assertEqual(kadro_coz("\ufeff" + KADRO), [
            {"ad": "Jean-Philippe Mateta", "mevki": "F", "mac": 13, "asist": 1, "dk": 772, "gol": 7}])
        self.assertEqual(kadro_coz("<html>"), [])


class MackolikEkTest(unittest.TestCase):
    def test_arsiv(self):
        a = arsiv_coz(ARSIV)
        self.assertEqual(a["yeni_id"], "5lz9rztmdq37vjj4017qc2n84")
        self.assertEqual((a["ev"], a["dep"]), ("Tottenham", "Brighton & Hove Albion"))
        self.assertEqual((a["ev_deger"], a["dep_deger"]), ("957.550.000 €", "499.150.000 €"))
        self.assertEqual(slug(a["dep"]), "brighton-hove-albion")

    def test_eksikler(self):
        y = yeni_coz(YENI, "Tottenham")
        self.assertTrue(y["bulundu"])
        self.assertEqual((len(y["ev"]), len(y["dep"])), (2, 1))  # ayni oyuncu birlestirilir
        self.assertEqual(y["ev"][0], {"ad": "O. Marmoush", "mevki": "F", "no": 15, "gol": 1,
                                      "neden": "Şüpheli, Diz Sakatlığı"})
        self.assertEqual(y["hakem"], "J. Gillett")

    def test_akis_ve_hata(self):
        v = getir(1, lambda url: (200, ARSIV if "arsiv" in url else YENI))
        self.assertEqual(len(v["dep"]), 1)
        self.assertIn("hata", getir(1, lambda url: (403, "")))
        self.assertFalse(yeni_coz("")["bulundu"])


if __name__ == "__main__":
    unittest.main()

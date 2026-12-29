from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.mackolik_ek import arsiv_coz, getir, slug, yeni_coz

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

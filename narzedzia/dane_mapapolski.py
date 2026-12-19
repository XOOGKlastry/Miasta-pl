"""Wybrane wskaźniki gmin z mapapolski.com do gry: zapisuje mapa-dane.json.

Uruchom z katalogu repo:
  python narzedzia/dane_mapapolski.py                      (pobiera opublikowane pliki mapy)
  python narzedzia/dane_mapapolski.py --katalog ../plots/docs/data   (czyta pliki z dysku)
Python 3.11+, bez zależności. Braki zostają brakami (null), nigdy nie zamieniamy ich na zero.
Zapis jest atomowy i następuje tylko wtedy, gdy każdy wskaźnik przejdzie kontrolę pokrycia.
"""
from __future__ import annotations
import argparse, datetime, json, math, pathlib, urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[1]
ADRES = "https://xoogklastry.github.io/plots/data/"
PLIKI = ("wskazniki-inne.json", "gus-energia.json")

# k: klucz na mapie; n: nazwa w grze; p: pytanie „Która gmina ma…”; j: jednostka; m: miejsca po przecinku;
# d: dział; gra: czy wskaźnik nadaje się do „Więcej czy mniej?” (reszta tylko w encyklopedii)
WSKAZNIKI = [
    # ludzie
    dict(k="ludnosc_zmiana_1995", n="Zmiana liczby mieszkańców od 1995 r.", p="Gdzie liczba mieszkańców od 1995 r. zmieniła się korzystniej?", j="%", m=1, d="ludzie", gra=True),
    dict(k="mediana_wieku", n="Mediana wieku mieszkańców", p="Gdzie mieszkańcy są starsi?", j="lat", m=1, d="ludzie", gra=True),
    dict(k="mlodzi_zostali", n="Młodzi, którzy zostali", p="Skąd młodzi rzadziej wyjeżdżają?", j="%", m=0, d="ludzie", gra=True),
    dict(k="nsp_cudzoziemcy", n="Cudzoziemcy wśród mieszkańców", p="Gdzie większą część mieszkańców stanowią cudzoziemcy?", j="%", m=2, d="ludzie", gra=False),
    dict(k="cke_e8_1", n="Egzamin ósmoklasisty z matematyki", p="Gdzie ósmoklasiści lepiej zdali matematykę?", j="%", m=0, d="ludzie", gra=True),
    dict(k="wojt_lata", n="Ten sam wójt, burmistrz lub prezydent", p="Gdzie ta sama osoba rządzi dłużej?", j="lat", m=0, d="ludzie", gra=True),
    # pieniądze
    dict(k="dochod_na_mieszk", n="Dochody gminy na mieszkańca", p="Która gmina ma wyższe dochody na mieszkańca?", j="zł", m=0, d="pieniadze", gra=True),
    dict(k="mf_dlug_os", n="Zadłużenie gminy na mieszkańca", p="Która gmina jest bardziej zadłużona na mieszkańca?", j="zł", m=0, d="pieniadze", gra=True),
    dict(k="dochody_wlasne_udzial", n="Dochody własne w budżecie gminy", p="Która gmina w większej części utrzymuje się sama?", j="%", m=0, d="pieniadze", gra=True),
    dict(k="mieszkanie_srednie_m2", n="Przeciętna powierzchnia mieszkania", p="Gdzie mieszkania są większe?", j="m²", m=0, d="pieniadze", gra=True),
    # pogoda i przyroda
    dict(k="imgw_temp", n="Średnia temperatura w roku", p="Gdzie jest cieplej?", j="°C", m=1, d="przyroda", gra=True),
    dict(k="imgw_opad", n="Opady w roku", p="Gdzie spada więcej deszczu i śniegu?", j="mm", m=0, d="przyroda", gra=True),
    dict(k="imgw_upal", n="Dni upalne w roku", p="Gdzie jest więcej dni z upałem od 30 °C?", j="dni", m=0, d="przyroda", gra=True),
    dict(k="pow_pm25", n="Pył PM2,5 w powietrzu", p="Gdzie powietrze jest bardziej zanieczyszczone pyłem PM2,5?", j="µg/m³", m=1, d="przyroda", gra=True),
    dict(k="wiatr_100m", n="Wiatr na wysokości 100 m", p="Gdzie mocniej wieje?", j="m/s", m=1, d="przyroda", gra=True),
    dict(k="pt_las_proc", n="Lasy w powierzchni gminy", p="Gdzie lasy zajmują większą część gminy?", j="%", m=0, d="przyroda", gra=True),
    dict(k="pt_woda_proc", n="Wody w powierzchni gminy", p="Gdzie wody zajmują większą część gminy?", j="%", m=1, d="przyroda", gra=True),
    # na miejscu
    dict(k="kolej_sr_km", n="Średnia odległość do stacji kolejowej", p="Gdzie jest dalej do stacji kolejowej?", j="km", m=1, d="miejsce", gra=True),
    dict(k="usl_inpost", n="Paczkomaty InPost", p="Gdzie jest więcej Paczkomatów?", j="szt.", m=0, d="miejsce", gra=True),
    dict(k="usl_zabka", n="Sklepy Żabka", p="Gdzie jest więcej Żabek?", j="szt.", m=0, d="miejsce", gra=True),
    dict(k="bud_koscioly", n="Kościoły i kaplice", p="Gdzie jest więcej kościołów i kaplic?", j="szt.", m=0, d="miejsce", gra=True),
    dict(k="noclegi_miejsca_1000", n="Miejsca noclegowe na 1000 mieszkańców", p="Gdzie jest więcej miejsc dla turystów na 1000 mieszkańców?", j="szt.", m=0, d="miejsce", gra=True),
    dict(k="zamki_liczba", n="Zamki i ruiny zamków", p="Gdzie jest więcej zamków?", j="szt.", m=0, d="miejsce", gra=False),
    dict(k="turbiny_dzialajace", n="Działające turbiny wiatrowe", p="Gdzie stoi więcej turbin wiatrowych?", j="szt.", m=0, d="miejsce", gra=False),
]
DZIALY = {"ludzie": "Ludzie", "pieniadze": "Pieniądze", "przyroda": "Pogoda i przyroda", "miejsce": "Na miejscu"}
POKRYCIE = 0.9   # co najmniej tyle gmin musi mieć wartość


def wczytaj(nazwa: str, katalog: str | None) -> dict:
    """Plik mapy z dysku albo z opublikowanej strony."""
    if katalog:
        return json.loads((pathlib.Path(katalog) / nazwa).read_text(encoding="utf-8"))
    zadanie = urllib.request.Request(ADRES + nazwa, headers={"User-Agent": "PolskoZnawca/1.0 (dane gry)"})
    with urllib.request.urlopen(zadanie, timeout=120) as odp:
        return json.load(odp)


def najnowsze(zmienna: dict, jednostki: list[str]) -> dict[str, tuple[float, int]]:
    """Dla każdej gminy najnowsza znana wartość i jej rok (lata w plikach mapy idą od najnowszego)."""
    wynik: dict[str, tuple[float, int]] = {}
    for rok, wiersz in zip(zmienna["years"], zmienna["values"]):
        for kod, v in zip(jednostki, wiersz):
            if kod not in wynik and isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v):
                wynik[kod] = (v, rok)
    return wynik


def zbuduj(pliki: list[dict], kody: list[str]) -> dict:
    """Złóż plik gry; rzuca ValueError, gdy wskaźnika brakuje albo ma za małe pokrycie."""
    mapa = {}
    for plik in pliki:
        if plik.get("version") != 1:
            raise ValueError("Nieobsługiwana wersja pliku mapy")
        for zmienna in plik["variables"]:
            mapa.setdefault(zmienna["key"], (zmienna, plik["units"], plik.get("source", "")))
    opisy = []
    for w in WSKAZNIKI:
        if w["k"] not in mapa:
            raise ValueError(f"Mapa nie ma już wskaźnika {w['k']}")
        zmienna, jednostki, zrodlo = mapa[w["k"]]
        dane = najnowsze(zmienna, jednostki)
        wartosci = [round(dane[k][0], w["m"]) if k in dane else None for k in kody]
        wartosci = [int(v) if v is not None and w["m"] == 0 else v for v in wartosci]
        ile = sum(v is not None for v in wartosci)
        if ile < POKRYCIE * len(kody):
            raise ValueError(f"Za małe pokrycie {w['k']}: {ile} z {len(kody)}")
        if len(set(wartosci) - {None}) < 3:
            raise ValueError(f"Wskaźnik {w['k']} prawie się nie zmienia")
        rok = max(dane[k][1] for k in kody if k in dane)
        opisy.append({**w, "rok": rok, "zrodlo": zmienna.get("source") or zrodlo or "GUS BDL", "v": wartosci})
    return {"wersja": 1, "zbudowano": datetime.date.today().isoformat(), "skad": "mapapolski.com",
            "dzialy": DZIALY, "gminy": kody, "wskazniki": opisy}


def main() -> None:
    """Pobierz pliki mapy, sprawdź je i zapisz mapa-dane.json."""
    parser = argparse.ArgumentParser()
    parser.add_argument("--katalog", help="katalog docs/data mapy; bez niego pliki są pobierane ze strony")
    args = parser.parse_args()
    baza = json.loads((ROOT / "baza.json").read_text(encoding="utf-8"))
    kody = sorted(g["k"] for g in baza["gminy"] if g["k"][-1] in "123")
    wynik = zbuduj([wczytaj(n, args.katalog) for n in PLIKI], kody)
    cel = ROOT / "mapa-dane.json"
    # ten sam zestaw danych nie tworzy pustego zapisu tylko z powodu daty
    if cel.exists():
        stary = json.loads(cel.read_text(encoding="utf-8"))
        if {**stary, "zbudowano": ""} == {**wynik, "zbudowano": ""}:
            print("Bez zmian w danych.")
            return
    tymczasowy = cel.with_suffix(".tmp")
    tymczasowy.write_text(json.dumps(wynik, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    tymczasowy.replace(cel)
    for w in wynik["wskazniki"]:
        print(w["k"], w["rok"], sum(v is not None for v in w["v"]), "|", w["zrodlo"])
    print("Zapisano", cel.name, cel.stat().st_size, "B,", len(kody), "gmin")


if __name__ == "__main__":
    main()

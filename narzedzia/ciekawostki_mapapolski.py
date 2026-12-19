"""Ciekawostki na karty gmin z danych mapapolski.com.

Z pliku gmina-fakty.json wybiera do 3 ciekawostek na gminę i zapisuje:
  fakty-karty.json    nagłówek najlepszej ciekawostki każdej gminy (wczytywany razem z kartami)
  fakty/<woj>.json    pełne teksty i źródła, po jednym pliku na województwo (wczytywane po stuknięciu)
Ręczne wpisy z panelu admina (ciekawostki.json) są osobno i gra pokazuje je jako pierwsze.

Użycie: python narzedzia/ciekawostki_mapapolski.py [--katalog ../plots/docs/data]
"""
from __future__ import annotations

import argparse
import json
import pathlib
import re

from dane_mapapolski import wczytaj

ROOT = pathlib.Path(__file__).resolve().parent.parent
NA_GMINE = 3
WOJ = ["02", "04", "06", "08", "10", "12", "14", "16", "18", "20", "22", "24", "26", "28", "30", "32"]
KIBICE = re.compile(r"kibic|kibol|ultras|fanklub", re.I)
# nagłówki, które same nic nie mówią: ustępują miejsca konkretnym
OGOLNE = re.compile(
    r"^(najstarszy ślad|skąd ta nazwa|pierwsze takie miejsce|kara za powstanie|powstanie|pałac|ratusz|gmina od|prawa miejskie|wzmianka z|"
    r"parafia|parafialny|lokacja|cmentarz|kościół|kapliczka|gmina zasłużona|zaraza|bitwa|wielki pożar)\b", re.I)
CIEKAWE = re.compile(r"jedyn|najwięk|najstar|najwyż|najdłuż|najmniej|pierwsz|rekord|legend|diab|smok|skarb|duch|nazwa|film|unesco|król|podziem|meteoryt|czarowni", re.I)


def ocena(f: dict) -> float:
    """Im więcej, tym lepsza ciekawostka na kartę."""
    tekst = f["t"] + " " + f["o"]
    w = 0.0
    if f.get("auto"):
        w -= 4 * f["auto"]                       # znalezione automatycznie ustępują sprawdzonym
    if OGOLNE.search(f["t"]):
        w -= 2
    if re.search(r"\(\d{4}\)$", f["t"]):
        w -= 1.5
    if CIEKAWE.search(tekst):
        w += 2
    if 60 <= len(f["o"]) <= 230:
        w += 1
    if len(f["t"]) > 34:
        w -= 1
    if f.get("kat") == "sport":
        w -= 1
    return w


def zrodlo(adres: str) -> str:
    """Krótka nazwa źródła do przycisku."""
    host = re.sub(r"^https?://(www\.)?", "", adres).split("/")[0]
    return "Wikipedia" if host.endswith("wikipedia.org") else host


def skroc(t: str, n: int = 300) -> str:
    """Przytnij długi opis na granicy zdania albo słowa."""
    t = re.sub(r"\s+", " ", t).strip()
    if len(t) <= n:
        return t
    kropka = t.rfind(". ", 80, n)
    return t[:kropka + 1] if kropka > 0 else t[:t.rfind(" ", 0, n)].rstrip(",;:") + "…"


def zbuduj(fakty: dict, kody: list[str]) -> tuple[dict, dict]:
    """Nagłówki wszystkich gmin i pełne ciekawostki według województw."""
    naglowki, pelne = {}, {w: {} for w in WOJ}
    for k in kody:
        dobre = [f for f in fakty.get(k, []) if f.get("t") and f.get("o") and str(f.get("src", "")).startswith("http")
                 and not KIBICE.search(f["t"] + f["o"])]
        wlasne = [f for f in dobre if f.get("auto") != 2] or dobre     # opisy skrytek tylko, gdy nie ma nic innego
        wybrane = sorted(wlasne, key=ocena, reverse=True)[:NA_GMINE]   # sortowanie stabilne: przy remisie kolejność z mapy
        if not wybrane:
            continue
        naglowki[k] = wybrane[0]["t"].strip()
        pelne[k[:2]][k] = [{"n": f["t"].strip(), "t": skroc(f["o"]), "link": f["src"], "etykieta": zrodlo(f["src"])} for f in wybrane]
    return naglowki, pelne


def zapisz(cel: pathlib.Path, dane: dict) -> None:
    """Zapis przez plik tymczasowy, żeby przerwany proces nie zostawił uszkodzonego pliku."""
    tymczasowy = cel.with_suffix(".tmp")
    tymczasowy.write_text(json.dumps(dane, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    tymczasowy.replace(cel)


def main() -> None:
    """Pobierz ciekawostki z mapy, sprawdź pokrycie i zapisz pliki gry."""
    parser = argparse.ArgumentParser()
    parser.add_argument("--katalog", help="katalog docs/data mapy; bez niego plik jest pobierany ze strony")
    args = parser.parse_args()
    baza = json.loads((ROOT / "baza.json").read_text(encoding="utf-8"))
    kody = sorted(g["k"] for g in baza["gminy"] if g["k"][-1] in "123")
    naglowki, pelne = zbuduj(wczytaj("gmina-fakty.json", args.katalog)["gminy"], kody)
    if len(naglowki) < 0.95 * len(kody):
        raise ValueError(f"Za mało gmin z ciekawostką: {len(naglowki)} z {len(kody)}")
    zapisz(ROOT / "fakty-karty.json", naglowki)
    (ROOT / "fakty").mkdir(exist_ok=True)
    for woj, dane in pelne.items():
        zapisz(ROOT / "fakty" / f"{woj}.json", dane)
    print(len(naglowki), "gmin,", sum(len(x) for d in pelne.values() for x in d.values()), "ciekawostek")


if __name__ == "__main__":
    main()

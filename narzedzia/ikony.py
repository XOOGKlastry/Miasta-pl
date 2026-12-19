"""Ikony gry z jednego rysunku maskotki: icon.svg, icon-192.png, icon-512.png, icon-maskable-512.png, kulka.svg.

Uruchom z katalogu repo: python narzedzia/ikony.py   (wymaga Pillow)
Maskotka zawsze ma oczy ze źrenicami. Proporcje są względem promienia kuli, więc każdy rozmiar wygląda tak samo.
"""
from __future__ import annotations
import math, pathlib
from PIL import Image, ImageDraw

ROOT = pathlib.Path(__file__).resolve().parents[1]
BIEL, CZERWIEN, OBRYS, ZRENICA, TLO = "#FFFDF6", "#E23B3B", "#2B1D0E", "#1D140A", "#7DB36B"
KAT = -9                                   # lekki przechył kuli, oczy zostają pionowo
OKO = dict(dx=.33, dy=-.2, rx=.2, ry=.27, zrx=.115, zry=.155, zdx=.035, zdy=.05)   # w promieniach kuli


def kula_svg(cx: float, cy: float, r: float, ident: str) -> str:
    """Kula z oczami jako fragment SVG."""
    g = lambda v: f"{v:.2f}".rstrip("0").rstrip(".")
    gr = r * .075
    s = (f'<defs><clipPath id="{ident}"><circle cx="{g(cx)}" cy="{g(cy)}" r="{g(r)}"/></clipPath></defs>'
         f'<g clip-path="url(#{ident})"><rect x="{g(cx - 2 * r)}" y="{g(cy - 2 * r)}" width="{g(4 * r)}" height="{g(4 * r)}" fill="{BIEL}"/>'
         f'<rect x="{g(cx - 2 * r)}" y="{g(cy)}" width="{g(4 * r)}" height="{g(2 * r)}" fill="{CZERWIEN}" transform="rotate({KAT} {g(cx)} {g(cy)})"/></g>'
         f'<circle cx="{g(cx)}" cy="{g(cy)}" r="{g(r)}" fill="none" stroke="{OBRYS}" stroke-width="{g(gr)}"/>')
    for znak in (-1, 1):
        x, y = cx + znak * OKO["dx"] * r, cy + (OKO["dy"] - znak * .045) * r
        zx, zy = x + OKO["zdx"] * r, y + OKO["zdy"] * r
        s += (f'<ellipse cx="{g(x)}" cy="{g(y)}" rx="{g(OKO["rx"] * r)}" ry="{g(OKO["ry"] * r)}" fill="#fff" stroke="{OBRYS}" stroke-width="{g(gr * .85)}"/>'
              f'<ellipse cx="{g(zx)}" cy="{g(zy)}" rx="{g(OKO["zrx"] * r)}" ry="{g(OKO["zry"] * r)}" fill="{ZRENICA}"/>'
              f'<circle cx="{g(zx - .035 * r)}" cy="{g(zy - .06 * r)}" r="{g(.042 * r)}" fill="#fff"/>')
    return s


def kula_png(obraz: Image.Image, cx: float, cy: float, r: float, skala: int = 8) -> None:
    """Ta sama kula narysowana na obrazie RGBA (z wygładzaniem)."""
    bok = math.ceil((r * 1.15) * 2)
    k = Image.new("RGBA", (bok * skala, bok * skala), (0, 0, 0, 0))
    d, R, c = ImageDraw.Draw(k), r * skala, bok * skala / 2
    elipsa = lambda x, y, rx, ry, **o: d.ellipse((x - rx, y - ry, x + rx, y + ry), **o)
    gr = R * .075
    elipsa(c, c, R + gr / 2, R + gr / 2, fill=OBRYS)
    w = R - gr / 2
    elipsa(c, c, w, w, fill=BIEL)
    d.pieslice((c - w, c - w, c + w, c + w), KAT, 180 + KAT, fill=CZERWIEN)
    for znak in (-1, 1):
        x, y = c + znak * OKO["dx"] * R, c + (OKO["dy"] - znak * .045) * R
        o = gr * .425
        elipsa(x, y, OKO["rx"] * R + o, OKO["ry"] * R + o, fill=OBRYS)
        elipsa(x, y, OKO["rx"] * R - o, OKO["ry"] * R - o, fill="#fff")
        zx, zy = x + OKO["zdx"] * R, y + OKO["zdy"] * R
        elipsa(zx, zy, OKO["zrx"] * R, OKO["zry"] * R, fill=ZRENICA)
        elipsa(zx - .035 * R, zy - .06 * R, .042 * R, .042 * R, fill="#fff")
    k = k.resize((bok, bok), Image.LANCZOS)
    obraz.alpha_composite(k, (round(cx - bok / 2), round(cy - bok / 2)))


def ikona(bok: int, maskowana: bool) -> Image.Image:
    """Kwadratowa ikona; maskowana ma tło do krawędzi i mniejszą kulę (bezpieczna strefa systemu)."""
    s = 4
    tlo = Image.new("RGBA", (bok * s, bok * s), (0, 0, 0, 0))
    d = ImageDraw.Draw(tlo)
    d.rounded_rectangle((0, 0, bok * s - 1, bok * s - 1), 0 if maskowana else bok * s * .21, fill=TLO)
    r = bok * (.3 if maskowana else .37)
    cien = (bok * s / 2, bok * s * (.5 + (.33 if maskowana else .4)))
    d.ellipse((cien[0] - r * s * .7, cien[1] - r * s * .09, cien[0] + r * s * .7, cien[1] + r * s * .09), fill="#5F8F50")
    obraz = tlo.resize((bok, bok), Image.LANCZOS)
    kula_png(obraz, bok / 2, bok * .485, r)
    return obraz


def main() -> None:
    """Zapisz wszystkie ikony w katalogu gry."""
    ikona(192, False).save(ROOT / "icon-192.png", optimize=True)
    ikona(512, False).save(ROOT / "icon-512.png", optimize=True)
    ikona(512, True).convert("RGB").save(ROOT / "icon-maskable-512.png", optimize=True)
    (ROOT / "icon.svg").write_text(
        '<svg xmlns="http://www.w3.org/2000/svg" width="192" height="192" viewBox="0 0 192 192">'
        f'<rect width="192" height="192" rx="40" fill="{TLO}"/><ellipse cx="96" cy="173" rx="50" ry="6.4" fill="#5F8F50"/>'
        + kula_svg(96, 93, 71, "kula") + "</svg>\n", encoding="utf-8")
    (ROOT / "kulka.svg").write_text(
        '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100">' + kula_svg(50, 50, 47, "k") + "</svg>\n", encoding="utf-8")


if __name__ == "__main__":
    main()

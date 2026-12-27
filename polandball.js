/* PolandBall: maskotka gry. Bez zależności, działa na każdej stronie.
   PB.gracz(mina, stroj?)    – postać gracza z jego lokalnie zapisanym strojem (opcjonalny podgląd)
   PB.svg(mina)              – neutralna maskotka / NPC, bez stroju: "zwykla", "radosc", "smutek", "zdziwienie", "mrugniecie"
   PB.dymek(el, tekst, opcje) – kulka z dymkiem w podanym miejscu (opcje.mina, opcje.strona "lewa"/"prawa")
   PB.reakcja(ok)            – krótka reakcja podsumowania rundy
   PB.odpowiedz(ok, seria)  – żywa mina w pasku gry; PB.zegar(box, ms, calosc) / PB.zegarStop(box)
   Kulka ma kanoniczny wygląd: biała góra, czerwony dół, sympatyczne oczy ze źrenicami. Oczy widać zawsze, w każdej minie i w każdym rozmiarze
   (ikony z tym samym rysunkiem robi narzedzia/ikony.py). */
window.PB=(function(){
  let nr=0;
  // oczy: białka z czarnymi źrenicami i błyskiem; miny zmieniają kształt
  const MINY = {
  "angry": "<path d=\"M57.5 37.6 L75.5 45.6 Q75.5 58.6 66.5 58.6 Q57.5 58.6 57.5 37.6Z\" fill=\"#fff\" stroke=\"#2B1D0E\" stroke-width=\"2.6\" stroke-linejoin=\"round\"/><ellipse cx=\"66.5\" cy=\"50.2\" rx=\"4.9\" ry=\"4.3\" fill=\"#1D140A\"/><circle cx=\"65.2\" cy=\"48.5\" r=\"1.25\" fill=\"#fff\"/><path class=\"pb-brwi\" d=\"M58.5 32.6 Q66.5 35.1 74.5 37.6\" fill=\"none\" stroke=\"#2B1D0E\" stroke-width=\"2.2\" stroke-linecap=\"round\"/><path d=\"M86 41.7 L104 33.7 Q104 54.7 95 54.7 Q86 54.7 86 41.7Z\" fill=\"#fff\" stroke=\"#2B1D0E\" stroke-width=\"2.6\" stroke-linejoin=\"round\"/><ellipse cx=\"95\" cy=\"46.300000000000004\" rx=\"4.9\" ry=\"4.3\" fill=\"#1D140A\"/><circle cx=\"93.7\" cy=\"44.6\" r=\"1.25\" fill=\"#fff\"/><path class=\"pb-brwi\" d=\"M87 33.7 Q95 31.200000000000003 103 28.700000000000003\" fill=\"none\" stroke=\"#2B1D0E\" stroke-width=\"2.2\" stroke-linecap=\"round\"/>",
  "blink": "<path d=\"M58.5 46.6 Q66.5 49.6 74.5 46.6\" stroke=\"#2B1D0E\" stroke-width=\"3.2\" stroke-linecap=\"round\" fill=\"none\"/><path d=\"M87 42.7 Q95 45.7 103 42.7\" stroke=\"#2B1D0E\" stroke-width=\"3.2\" stroke-linecap=\"round\" fill=\"none\"/>",
  "curious": "<ellipse cx=\"66.5\" cy=\"46.6\" rx=\"9.0\" ry=\"12.0\" fill=\"#fff\" stroke=\"#2B1D0E\" stroke-width=\"2.9\"/><ellipse cx=\"69.5\" cy=\"47.7\" rx=\"5.1\" ry=\"7.0\" fill=\"#1D140A\"/><circle cx=\"67.9\" cy=\"44.900000000000006\" r=\"1.8\" fill=\"#fff\"/><ellipse cx=\"95\" cy=\"42.7\" rx=\"9.0\" ry=\"12.0\" fill=\"#fff\" stroke=\"#2B1D0E\" stroke-width=\"2.9\"/><ellipse cx=\"98.0\" cy=\"43.800000000000004\" rx=\"5.1\" ry=\"7.0\" fill=\"#1D140A\"/><circle cx=\"96.4\" cy=\"41.00000000000001\" r=\"1.8\" fill=\"#fff\"/>",
  "delight": "<ellipse cx=\"66.5\" cy=\"46.6\" rx=\"9.4\" ry=\"12.6\" fill=\"#fff\" stroke=\"#2B1D0E\" stroke-width=\"2.9\"/><ellipse cx=\"67.4\" cy=\"48.1\" rx=\"5.3\" ry=\"7.2\" fill=\"#1D140A\"/><circle cx=\"65.7\" cy=\"45.0\" r=\"1.55\" fill=\"#fff\"/><ellipse cx=\"95\" cy=\"42.7\" rx=\"9.4\" ry=\"12.6\" fill=\"#fff\" stroke=\"#2B1D0E\" stroke-width=\"2.9\"/><ellipse cx=\"95.9\" cy=\"44.2\" rx=\"5.3\" ry=\"7.2\" fill=\"#1D140A\"/><circle cx=\"94.2\" cy=\"41.1\" r=\"1.55\" fill=\"#fff\"/>",
  "embarrassed": "<ellipse cx=\"66.5\" cy=\"46.6\" rx=\"8.5\" ry=\"11\" fill=\"#fff\" stroke=\"#2B1D0E\" stroke-width=\"2.9\"/><ellipse cx=\"68.2\" cy=\"50.300000000000004\" rx=\"4.5\" ry=\"6.0\" fill=\"#1D140A\"/><circle cx=\"66.60000000000001\" cy=\"47.50000000000001\" r=\"1.8\" fill=\"#fff\"/><path class=\"pb-brwi\" d=\"M58.5 32.6 Q66.5 33.1 74.5 33.6\" fill=\"none\" stroke=\"#2B1D0E\" stroke-width=\"2.2\" stroke-linecap=\"round\"/><g stroke=\"#C92C38\" stroke-width=\"1.3\" opacity=\".8\" stroke-linecap=\"round\"><path d=\"M60.5 62.6l-1 4M65.5 62.6l-1 4M70.5 61.6l-1 4\"/></g><ellipse cx=\"95\" cy=\"42.7\" rx=\"8.5\" ry=\"11\" fill=\"#fff\" stroke=\"#2B1D0E\" stroke-width=\"2.9\"/><ellipse cx=\"93.3\" cy=\"46.400000000000006\" rx=\"4.5\" ry=\"6.0\" fill=\"#1D140A\"/><circle cx=\"91.7\" cy=\"43.60000000000001\" r=\"1.8\" fill=\"#fff\"/><path class=\"pb-brwi\" d=\"M87 28.700000000000003 Q95 29.200000000000003 103 29.700000000000003\" fill=\"none\" stroke=\"#2B1D0E\" stroke-width=\"2.2\" stroke-linecap=\"round\"/><g stroke=\"#C92C38\" stroke-width=\"1.3\" opacity=\".8\" stroke-linecap=\"round\"><path d=\"M89 58.7l-1 4M94 58.7l-1 4M99 57.7l-1 4\"/></g>",
  "fear": "<ellipse cx=\"66.5\" cy=\"46.6\" rx=\"11.0\" ry=\"15.2\" fill=\"#fff\" stroke=\"#2B1D0E\" stroke-width=\"2.9\"/><ellipse cx=\"66.8\" cy=\"46.800000000000004\" rx=\"3.3\" ry=\"4.6\" fill=\"#1D140A\"/><circle cx=\"65.2\" cy=\"44.00000000000001\" r=\"1.8\" fill=\"#fff\"/><path class=\"pb-brwi\" d=\"M58.5 30.6 Q66.5 28.1 74.5 27.6\" fill=\"none\" stroke=\"#2B1D0E\" stroke-width=\"2.2\" stroke-linecap=\"round\"/><ellipse cx=\"95\" cy=\"42.7\" rx=\"11.0\" ry=\"15.2\" fill=\"#fff\" stroke=\"#2B1D0E\" stroke-width=\"2.9\"/><ellipse cx=\"95.3\" cy=\"42.900000000000006\" rx=\"3.3\" ry=\"4.6\" fill=\"#1D140A\"/><circle cx=\"93.7\" cy=\"40.10000000000001\" r=\"1.8\" fill=\"#fff\"/><path class=\"pb-brwi\" d=\"M87 23.700000000000003 Q95 24.200000000000003 103 26.700000000000003\" fill=\"none\" stroke=\"#2B1D0E\" stroke-width=\"2.2\" stroke-linecap=\"round\"/>",
  "focus": "<ellipse cx=\"66.5\" cy=\"46.6\" rx=\"9.0\" ry=\"9.2\" fill=\"#fff\" stroke=\"#2B1D0E\" stroke-width=\"2.9\"/><ellipse cx=\"69.0\" cy=\"48.300000000000004\" rx=\"5.1\" ry=\"7.0\" fill=\"#1D140A\"/><circle cx=\"67.4\" cy=\"45.50000000000001\" r=\"1.8\" fill=\"#fff\"/><path class=\"pb-brwi\" d=\"M58.5 33.6 L74.5 35.6\" stroke=\"#2B1D0E\" stroke-width=\"2.2\" stroke-linecap=\"round\"/><ellipse cx=\"95\" cy=\"42.7\" rx=\"9.0\" ry=\"9.2\" fill=\"#fff\" stroke=\"#2B1D0E\" stroke-width=\"2.9\"/><ellipse cx=\"97.5\" cy=\"44.400000000000006\" rx=\"5.1\" ry=\"7.0\" fill=\"#1D140A\"/><circle cx=\"95.9\" cy=\"41.60000000000001\" r=\"1.8\" fill=\"#fff\"/><path class=\"pb-brwi\" d=\"M87 31.700000000000003 L103 29.700000000000003\" stroke=\"#2B1D0E\" stroke-width=\"2.2\" stroke-linecap=\"round\"/>",
  "happy": "<path d=\"M58.5 49.6 Q66.5 35.6 74.5 49.6\" stroke=\"#2B1D0E\" stroke-width=\"3.5\" stroke-linecap=\"round\" fill=\"none\"/><path d=\"M87 45.7 Q95 31.700000000000003 103 45.7\" stroke=\"#2B1D0E\" stroke-width=\"3.5\" stroke-linecap=\"round\" fill=\"none\"/>",
  "impatient": "<ellipse cx=\"66.5\" cy=\"46.6\" rx=\"9.2\" ry=\"11\" fill=\"#fff\" stroke=\"#2B1D0E\" stroke-width=\"2.9\"/><ellipse cx=\"68.4\" cy=\"42.300000000000004\" rx=\"4.8\" ry=\"5.6\" fill=\"#1D140A\"/><circle cx=\"66.80000000000001\" cy=\"39.50000000000001\" r=\"1.8\" fill=\"#fff\"/><path class=\"pb-brwi\" d=\"M58.5 32.6 Q66.5 32.6 74.5 32.6\" fill=\"none\" stroke=\"#2B1D0E\" stroke-width=\"2.2\" stroke-linecap=\"round\"/><path d=\"M57.5 50.6 Q66.5 53.6 75.5 50.6\" fill=\"none\" stroke=\"#2B1D0E\" stroke-width=\"1.8\" stroke-linecap=\"round\"/><ellipse cx=\"95\" cy=\"42.7\" rx=\"9.2\" ry=\"11\" fill=\"#fff\" stroke=\"#2B1D0E\" stroke-width=\"2.9\"/><ellipse cx=\"96.9\" cy=\"38.400000000000006\" rx=\"4.8\" ry=\"5.6\" fill=\"#1D140A\"/><circle cx=\"95.30000000000001\" cy=\"35.60000000000001\" r=\"1.8\" fill=\"#fff\"/><path class=\"pb-brwi\" d=\"M87 28.700000000000003 Q95 28.700000000000003 103 28.700000000000003\" fill=\"none\" stroke=\"#2B1D0E\" stroke-width=\"2.2\" stroke-linecap=\"round\"/><path d=\"M86 46.7 Q95 49.7 104 46.7\" fill=\"none\" stroke=\"#2B1D0E\" stroke-width=\"1.8\" stroke-linecap=\"round\"/>",
  "laugh": "<path d=\"M58.5 49.6 Q66.5 34.6 74.5 49.6\" stroke=\"#2B1D0E\" stroke-width=\"3.3\" stroke-linecap=\"round\" fill=\"none\"/><path d=\"M60.5 53.6 Q66.5 49.6 72.5 53.6\" fill=\"none\" stroke=\"#2B1D0E\" stroke-width=\"1.35\" stroke-linecap=\"round\"/><path d=\"M87 45.7 Q95 30.700000000000003 103 45.7\" stroke=\"#2B1D0E\" stroke-width=\"3.3\" stroke-linecap=\"round\" fill=\"none\"/><path d=\"M89 49.7 Q95 45.7 101 49.7\" fill=\"none\" stroke=\"#2B1D0E\" stroke-width=\"1.35\" stroke-linecap=\"round\"/><path d=\"M104 47.45 Q100.75 52.0 101.725 53.95 Q104 56.550000000000004 106.275 53.95 Q107.25 52.0 104 47.45Z\" fill=\"#83C5DE\" stroke=\"#487C89\" stroke-width=\".8\"/><circle cx=\"103.22\" cy=\"51.675000000000004\" r=\"0.6174999999999999\" fill=\"#fff\"/>",
  "look-down": "<ellipse cx=\"66.5\" cy=\"46.6\" rx=\"9.3\" ry=\"12.6\" fill=\"#fff\" stroke=\"#2B1D0E\" stroke-width=\"2.9\"/><ellipse cx=\"66.9\" cy=\"50.300000000000004\" rx=\"4.7\" ry=\"6.9\" fill=\"#1D140A\"/><circle cx=\"65.30000000000001\" cy=\"47.50000000000001\" r=\"1.8\" fill=\"#fff\"/><ellipse cx=\"95\" cy=\"42.7\" rx=\"9.3\" ry=\"12.6\" fill=\"#fff\" stroke=\"#2B1D0E\" stroke-width=\"2.9\"/><ellipse cx=\"95.4\" cy=\"46.400000000000006\" rx=\"4.7\" ry=\"6.9\" fill=\"#1D140A\"/><circle cx=\"93.80000000000001\" cy=\"43.60000000000001\" r=\"1.8\" fill=\"#fff\"/>",
  "look-left": "<ellipse cx=\"66.5\" cy=\"46.6\" rx=\"9.3\" ry=\"12.6\" fill=\"#fff\" stroke=\"#2B1D0E\" stroke-width=\"2.9\"/><ellipse cx=\"63.4\" cy=\"47.9\" rx=\"4.7\" ry=\"6.9\" fill=\"#1D140A\"/><circle cx=\"61.8\" cy=\"45.1\" r=\"1.8\" fill=\"#fff\"/><ellipse cx=\"95\" cy=\"42.7\" rx=\"9.3\" ry=\"12.6\" fill=\"#fff\" stroke=\"#2B1D0E\" stroke-width=\"2.9\"/><ellipse cx=\"91.9\" cy=\"44.0\" rx=\"4.7\" ry=\"6.9\" fill=\"#1D140A\"/><circle cx=\"90.30000000000001\" cy=\"41.2\" r=\"1.8\" fill=\"#fff\"/>",
  "look-right": "<ellipse cx=\"66.5\" cy=\"46.6\" rx=\"9.3\" ry=\"12.6\" fill=\"#fff\" stroke=\"#2B1D0E\" stroke-width=\"2.9\"/><ellipse cx=\"69.6\" cy=\"47.9\" rx=\"4.7\" ry=\"6.9\" fill=\"#1D140A\"/><circle cx=\"68.0\" cy=\"45.1\" r=\"1.8\" fill=\"#fff\"/><ellipse cx=\"95\" cy=\"42.7\" rx=\"9.3\" ry=\"12.6\" fill=\"#fff\" stroke=\"#2B1D0E\" stroke-width=\"2.9\"/><ellipse cx=\"98.1\" cy=\"44.0\" rx=\"4.7\" ry=\"6.9\" fill=\"#1D140A\"/><circle cx=\"96.5\" cy=\"41.2\" r=\"1.8\" fill=\"#fff\"/>",
  "look-up": "<ellipse cx=\"66.5\" cy=\"46.6\" rx=\"9.3\" ry=\"12.6\" fill=\"#fff\" stroke=\"#2B1D0E\" stroke-width=\"2.9\"/><ellipse cx=\"67.1\" cy=\"43.0\" rx=\"4.7\" ry=\"6.9\" fill=\"#1D140A\"/><circle cx=\"65.5\" cy=\"40.2\" r=\"1.8\" fill=\"#fff\"/><ellipse cx=\"95\" cy=\"42.7\" rx=\"9.3\" ry=\"12.6\" fill=\"#fff\" stroke=\"#2B1D0E\" stroke-width=\"2.9\"/><ellipse cx=\"95.6\" cy=\"39.1\" rx=\"4.7\" ry=\"6.9\" fill=\"#1D140A\"/><circle cx=\"94.0\" cy=\"36.300000000000004\" r=\"1.8\" fill=\"#fff\"/>",
  "neutral": "<ellipse cx=\"66.5\" cy=\"46.6\" rx=\"9.0\" ry=\"12.0\" fill=\"#fff\" stroke=\"#2B1D0E\" stroke-width=\"2.9\"/><g class=\"pb-zr\"><ellipse cx=\"67.8\" cy=\"48.5\" rx=\"5.1\" ry=\"7.0\" fill=\"#1D140A\"/><circle cx=\"66.2\" cy=\"45.7\" r=\"1.8\" fill=\"#fff\"/></g><ellipse cx=\"95\" cy=\"42.7\" rx=\"9.0\" ry=\"12.0\" fill=\"#fff\" stroke=\"#2B1D0E\" stroke-width=\"2.9\"/><g class=\"pb-zr\"><ellipse cx=\"96.3\" cy=\"44.6\" rx=\"5.1\" ry=\"7.0\" fill=\"#1D140A\"/><circle cx=\"94.7\" cy=\"41.800000000000004\" r=\"1.8\" fill=\"#fff\"/></g>",
  "proud": "<path d=\"M57.5 39.6 L75.5 41.6 Q75.5 58.6 66.5 58.6 Q57.5 58.6 57.5 39.6Z\" fill=\"#fff\" stroke=\"#2B1D0E\" stroke-width=\"2.6\" stroke-linejoin=\"round\"/><ellipse cx=\"67.5\" cy=\"45.800000000000004\" rx=\"5\" ry=\"4.3\" fill=\"#1D140A\"/><circle cx=\"66.2\" cy=\"44.1\" r=\"1.25\" fill=\"#fff\"/><path class=\"pb-brwi\" d=\"M58.5 31.6 Q66.5 30.1 74.5 30.6\" fill=\"none\" stroke=\"#2B1D0E\" stroke-width=\"2.2\" stroke-linecap=\"round\"/><path d=\"M86 37.7 L104 35.7 Q104 54.7 95 54.7 Q86 54.7 86 37.7Z\" fill=\"#fff\" stroke=\"#2B1D0E\" stroke-width=\"2.6\" stroke-linejoin=\"round\"/><ellipse cx=\"96.0\" cy=\"41.900000000000006\" rx=\"5\" ry=\"4.3\" fill=\"#1D140A\"/><circle cx=\"94.7\" cy=\"40.2\" r=\"1.25\" fill=\"#fff\"/><path class=\"pb-brwi\" d=\"M87 27.700000000000003 Q95 26.200000000000003 103 26.700000000000003\" fill=\"none\" stroke=\"#2B1D0E\" stroke-width=\"2.2\" stroke-linecap=\"round\"/>",
  "relieved": "<path d=\"M58.5 45.6 Q66.5 53.6 74.5 45.6\" stroke=\"#2B1D0E\" stroke-width=\"3.0\" fill=\"none\" stroke-linecap=\"round\"/><path class=\"pb-brwi\" d=\"M58.5 36.6 Q66.5 35.6 74.5 36.6\" fill=\"none\" stroke=\"#2B1D0E\" stroke-width=\"2.2\" stroke-linecap=\"round\"/><path d=\"M87 41.7 Q95 49.7 103 41.7\" stroke=\"#2B1D0E\" stroke-width=\"3.0\" fill=\"none\" stroke-linecap=\"round\"/><path class=\"pb-brwi\" d=\"M87 32.7 Q95 31.700000000000003 103 32.7\" fill=\"none\" stroke=\"#2B1D0E\" stroke-width=\"2.2\" stroke-linecap=\"round\"/>",
  "sad": "<ellipse cx=\"66.5\" cy=\"46.6\" rx=\"9.0\" ry=\"10.7\" fill=\"#fff\" stroke=\"#2B1D0E\" stroke-width=\"2.9\"/><ellipse cx=\"65.7\" cy=\"49.5\" rx=\"5.1\" ry=\"7.0\" fill=\"#1D140A\"/><circle cx=\"64.10000000000001\" cy=\"46.7\" r=\"1.8\" fill=\"#fff\"/><path class=\"pb-brwi\" d=\"M59.5 35.6 L73.5 32.6\" stroke=\"#2B1D0E\" stroke-width=\"2.2\" stroke-linecap=\"round\"/><ellipse cx=\"95\" cy=\"42.7\" rx=\"9.0\" ry=\"10.7\" fill=\"#fff\" stroke=\"#2B1D0E\" stroke-width=\"2.9\"/><ellipse cx=\"94.2\" cy=\"45.6\" rx=\"5.1\" ry=\"7.0\" fill=\"#1D140A\"/><circle cx=\"92.60000000000001\" cy=\"42.800000000000004\" r=\"1.8\" fill=\"#fff\"/><path class=\"pb-brwi\" d=\"M88 28.700000000000003 L102 31.700000000000003\" stroke=\"#2B1D0E\" stroke-width=\"2.2\" stroke-linecap=\"round\"/>",
  "skeptical": "<ellipse cx=\"66.5\" cy=\"46.6\" rx=\"10\" ry=\"13\" fill=\"#fff\" stroke=\"#2B1D0E\" stroke-width=\"2.9\"/><ellipse cx=\"65.5\" cy=\"48.6\" rx=\"4.8\" ry=\"7\" fill=\"#1D140A\"/><circle cx=\"63.9\" cy=\"45.800000000000004\" r=\"1.8\" fill=\"#fff\"/><path class=\"pb-brwi\" d=\"M58.5 28.6 Q66.5 26.1 74.5 29.6\" fill=\"none\" stroke=\"#2B1D0E\" stroke-width=\"2.2\" stroke-linecap=\"round\"/><path d=\"M86 41.7 L104 41.7 Q104 54.7 95 54.7 Q86 54.7 86 41.7Z\" fill=\"#fff\" stroke=\"#2B1D0E\" stroke-width=\"2.6\" stroke-linejoin=\"round\"/><ellipse cx=\"96\" cy=\"46.900000000000006\" rx=\"4.8\" ry=\"4.3\" fill=\"#1D140A\"/><circle cx=\"94.7\" cy=\"45.2\" r=\"1.25\" fill=\"#fff\"/><path class=\"pb-brwi\" d=\"M87 29.700000000000003 Q95 31.200000000000003 103 32.7\" fill=\"none\" stroke=\"#2B1D0E\" stroke-width=\"2.2\" stroke-linecap=\"round\"/>",
  "sleepy": "<path d=\"M57.5 48.6 L75.5 48.6 Q75.5 58.6 66.5 58.6 Q57.5 58.6 57.5 48.6Z\" fill=\"#fff\" stroke=\"#2B1D0E\" stroke-width=\"2.6\" stroke-linejoin=\"round\"/><ellipse cx=\"65.5\" cy=\"53.1\" rx=\"4.1\" ry=\"4.3\" fill=\"#1D140A\"/><circle cx=\"64.2\" cy=\"51.4\" r=\"1.25\" fill=\"#fff\"/><path d=\"M57.5 48.6 Q66.5 45.6 75.5 48.6\" stroke=\"#2B1D0E\" stroke-width=\"2\" fill=\"none\"/><path d=\"M86 44.7 L104 44.7 Q104 54.7 95 54.7 Q86 54.7 86 44.7Z\" fill=\"#fff\" stroke=\"#2B1D0E\" stroke-width=\"2.6\" stroke-linejoin=\"round\"/><ellipse cx=\"94\" cy=\"49.2\" rx=\"4.1\" ry=\"4.3\" fill=\"#1D140A\"/><circle cx=\"92.7\" cy=\"47.5\" r=\"1.25\" fill=\"#fff\"/><path d=\"M86 44.7 Q95 41.7 104 44.7\" stroke=\"#2B1D0E\" stroke-width=\"2\" fill=\"none\"/>",
  "thinking": "<ellipse cx=\"66.5\" cy=\"46.6\" rx=\"9.0\" ry=\"12.5\" fill=\"#fff\" stroke=\"#2B1D0E\" stroke-width=\"2.9\"/><ellipse cx=\"64.6\" cy=\"44.0\" rx=\"5.1\" ry=\"7.0\" fill=\"#1D140A\"/><circle cx=\"62.99999999999999\" cy=\"41.2\" r=\"1.8\" fill=\"#fff\"/><path class=\"pb-brwi\" d=\"M59.5 32.6 Q66.5 28.6 73.5 31.6\" stroke=\"#2B1D0E\" stroke-width=\"2.2\" fill=\"none\" stroke-linecap=\"round\"/><ellipse cx=\"95\" cy=\"42.7\" rx=\"9.0\" ry=\"10.2\" fill=\"#fff\" stroke=\"#2B1D0E\" stroke-width=\"2.9\"/><ellipse cx=\"93.1\" cy=\"40.1\" rx=\"5.1\" ry=\"7.0\" fill=\"#1D140A\"/><circle cx=\"91.5\" cy=\"37.300000000000004\" r=\"1.8\" fill=\"#fff\"/><path class=\"pb-brwi\" d=\"M88 24.700000000000003 Q95 20.700000000000003 102 23.700000000000003\" stroke=\"#2B1D0E\" stroke-width=\"2.2\" fill=\"none\" stroke-linecap=\"round\"/>",
  "touched": "<ellipse cx=\"66.5\" cy=\"46.6\" rx=\"9.8\" ry=\"13.2\" fill=\"#fff\" stroke=\"#2B1D0E\" stroke-width=\"2.9\"/><ellipse cx=\"66.5\" cy=\"48.7\" rx=\"6\" ry=\"8.2\" fill=\"#1D140A\"/><circle cx=\"64.3\" cy=\"45.5\" r=\"2.4\" fill=\"white\"/><circle cx=\"69.2\" cy=\"51.9\" r=\"1.4\" fill=\"white\"/><path d=\"M61.5 57.6 Q66.5 55.6 71.5 57.6\" fill=\"none\" stroke=\"#83C5DE\" stroke-width=\"2\" stroke-linecap=\"round\"/><path class=\"pb-brwi\" d=\"M58.5 34.6 Q66.5 32.6 74.5 30.6\" fill=\"none\" stroke=\"#2B1D0E\" stroke-width=\"2.2\" stroke-linecap=\"round\"/><ellipse cx=\"95\" cy=\"42.7\" rx=\"9.8\" ry=\"13.2\" fill=\"#fff\" stroke=\"#2B1D0E\" stroke-width=\"2.9\"/><ellipse cx=\"95\" cy=\"44.800000000000004\" rx=\"6\" ry=\"8.2\" fill=\"#1D140A\"/><circle cx=\"92.8\" cy=\"41.6\" r=\"2.4\" fill=\"white\"/><circle cx=\"97.7\" cy=\"48.0\" r=\"1.4\" fill=\"white\"/><path d=\"M90 53.7 Q95 51.7 100 53.7\" fill=\"none\" stroke=\"#83C5DE\" stroke-width=\"2\" stroke-linecap=\"round\"/><path d=\"M103 52.7 Q100.0 56.900000000000006 100.9 58.7 Q103 61.1 105.1 58.7 Q106.0 56.900000000000006 103 52.7Z\" fill=\"#83C5DE\" stroke=\"#487C89\" stroke-width=\".8\"/><circle cx=\"102.28\" cy=\"56.6\" r=\"0.57\" fill=\"#fff\"/><path class=\"pb-brwi\" d=\"M87 26.700000000000003 Q95 28.700000000000003 103 30.700000000000003\" fill=\"none\" stroke=\"#2B1D0E\" stroke-width=\"2.2\" stroke-linecap=\"round\"/>",
  "wink": "<ellipse cx=\"66.5\" cy=\"46.6\" rx=\"9.5\" ry=\"12\" fill=\"#fff\" stroke=\"#2B1D0E\" stroke-width=\"2.9\"/><ellipse cx=\"68.2\" cy=\"47.9\" rx=\"5\" ry=\"7\" fill=\"#1D140A\"/><circle cx=\"66.60000000000001\" cy=\"45.1\" r=\"1.8\" fill=\"#fff\"/><path d=\"M87 45.7 Q95 35.7 103 45.7\" stroke=\"#2B1D0E\" stroke-width=\"3.3\" stroke-linecap=\"round\" fill=\"none\"/><path d=\"M87 30.700000000000003 Q95 28.200000000000003 103 29.700000000000003\" fill=\"none\" stroke=\"#2B1D0E\" stroke-width=\"2.25\" stroke-linecap=\"round\"/>",
  "wow": "<ellipse cx=\"66.5\" cy=\"46.6\" rx=\"10.4\" ry=\"14.6\" fill=\"#fff\" stroke=\"#2B1D0E\" stroke-width=\"2.9\"/><ellipse cx=\"67.2\" cy=\"48.0\" rx=\"4.2\" ry=\"5.5\" fill=\"#1D140A\"/><circle cx=\"65.60000000000001\" cy=\"45.2\" r=\"1.8\" fill=\"#fff\"/><path class=\"pb-brwi\" d=\"M59.5 29.6 Q66.5 25.6 73.5 29.6\" stroke=\"#2B1D0E\" stroke-width=\"2.2\" stroke-linecap=\"round\" fill=\"none\"/><ellipse cx=\"95\" cy=\"42.7\" rx=\"10.4\" ry=\"14.6\" fill=\"#fff\" stroke=\"#2B1D0E\" stroke-width=\"2.9\"/><ellipse cx=\"95.7\" cy=\"44.1\" rx=\"4.2\" ry=\"5.5\" fill=\"#1D140A\"/><circle cx=\"94.10000000000001\" cy=\"41.300000000000004\" r=\"1.8\" fill=\"#fff\"/><path class=\"pb-brwi\" d=\"M88 25.700000000000003 Q95 21.700000000000003 102 25.700000000000003\" stroke=\"#2B1D0E\" stroke-width=\"2.2\" stroke-linecap=\"round\" fill=\"none\"/>"
};
  // Wszystkie stare wywołania używają tej samej geometrii oka.
  // W spoczynku brwi nie występują; przy emocjach są jednakową, chwilową kreską.
  const ALIAS={zwykla:"neutral",radosc:"delight",smutek:"sad",zdziwienie:"wow",mrugniecie:"wink"};
  function oczy(mina){
    const nazwa=Object.prototype.hasOwnProperty.call(ALIAS,mina)?ALIAS[mina]:mina;
    const stan=Object.prototype.hasOwnProperty.call(MINY,nazwa)?nazwa:"neutral";
    return '<g class="pb-oczy" transform="translate(41 40) scale(.67) translate(-81 -44.65)"><g class="pb-eye-motion'+(stan==="neutral"?' pb-eye-idle':'')+'">'+MINY[stan]+'</g></g>';
  }
  // Prawdziwe koło, bez rozciągania w jajko podczas animacji.
  function rysujSvg(mina,ubior="",aktualny=false){
    const i=++nr;
    return '<svg class="pb-kula" viewBox="0 0 82 88" aria-hidden="true"'+(aktualny?' data-pb-gracz="1"':'')+'>'
      +'<defs><clipPath id="pbk'+i+'"><circle cx="41" cy="42" r="33"/></clipPath>'
      +'<radialGradient id="pbb'+i+'" cx=".28" cy=".2" r=".9"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#fffdf6"/><stop offset="1" stop-color="#d5c9b3"/></radialGradient>'
      +'<radialGradient id="pbc'+i+'" cx=".32" cy=".15" r=".88"><stop offset="0" stop-color="#ff7566"/><stop offset=".46" stop-color="#e44b43"/><stop offset="1" stop-color="#aa2428"/></radialGradient></defs>'
      +'<ellipse class="pb-cien" cx="41" cy="82" rx="24" ry="4" fill="#2B1D0E" opacity=".18"/>'
      +'<g class="pb-cialo"><g clip-path="url(#pbk'+i+')"><rect width="82" height="84" fill="url(#pbb'+i+')"/>'
      +'<rect y="42" width="82" height="42" fill="url(#pbc'+i+')"/>'
      +'<ellipse cx="27" cy="23" rx="9" ry="4.5" transform="rotate(-31 27 23)" fill="#fff" opacity=".64"/><path d="M19 58Q41 76 63 58" fill="none" stroke="#79171b" stroke-width="2.6" stroke-linecap="round" opacity=".13"/></g>'
      +'<circle class="pb-obrys" cx="41" cy="42" r="33" fill="none" stroke="#2B1D0E" stroke-width="2.4"/>'
      +'<g transform="translate(0 -5)">'+oczy(mina||"zwykla")+'</g>'+(aktualny||ubior?'<g class="pb-stroj" aria-hidden="true" pointer-events="none">'+ubior+'</g>':'')+'</g></svg>';
  }
  // Zależność od garderoby wyłącznie w jawnie oznaczonych postaciach gracza.
  // NPC, logo i demonstracje pozostają kanoniczne i nie ujawniają preferencji gracza.
  function svg(mina){return rysujSvg(mina);}
  function wyborStroju(){try{return window.Wardrobe?.selection?.()||{};}catch(e){return {};}}
  function stroj(wybor){try{return window.Wardrobe?.svg?.(wybor===undefined?wyborStroju():wybor)||"";}catch(e){return "";}}
  function gracz(mina,wybor){return rysujSvg(mina,stroj(wybor),wybor===undefined);}
  let imgStroj="",imgSrc="kulka.svg";
  function zegarSrc(){
    const wybor=wyborStroju(),ubior=stroj(wybor);
    if(!ubior||!Object.values(wybor).some(Boolean)){imgStroj="";imgSrc="kulka.svg";return imgSrc;}
    if(ubior===imgStroj)return imgSrc;
    imgStroj=ubior;
    // Koło ma środek dokładnie 41,42. Kwadrat obejmuje czapkę, a obrót jest wokół środka kuli,
    // nie całego wydłużonego w pionie rysunku. Zegar zachowuje dotychczasowe 28 px i położenie.
    const rys=rysujSvg("zwykla",ubior).replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" ')
       .replace('viewBox="0 0 82 88"','viewBox="-3 -2 88 88"').replace(/<ellipse class="pb-cien"[^>]+\/>/,"");
    imgSrc="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(rys);return imgSrc;
  }
  function odswiezStroj(){
    const ubior=stroj();
    document.querySelectorAll('.pb-kula[data-pb-gracz] .pb-stroj').forEach(e=>{if(e.innerHTML!==ubior)e.innerHTML=ubior;});
    document.querySelectorAll('img[data-pb-gracz-img]').forEach(e=>{const src=zegarSrc();if(e.getAttribute('src')!==src)e.src=src;});
  }
  // Wymiana tylko oczu: nie restartuje animacji ciała, cienia ani identyfikatorów gradientów.
  function ustawMine(svg,mina){
    const el=svg?.querySelector(".pb-oczy");
    if(!el)return false;
    el.outerHTML=oczy(mina);
    return true;
  }
  function styl(){
    if(document.getElementById("pb-styl"))return;
    const s=document.createElement("style");s.id="pb-styl";
    s.textContent=`
.pb{display:flex;align-items:flex-end;gap:12px}
.pb.prawa{flex-direction:row-reverse}
.pb-kula{width:62px;height:66px;flex:none;overflow:visible}
/* ruch: miękkie podskoki z lekkim kołysaniem, co kilka sekund radosny wyskok; oczy mrugają i się rozglądają */
.pb-kula .pb-cialo{transform-origin:41px 78px;animation:pbOdbicie 5.6s cubic-bezier(.45,0,.55,1) infinite}
.pb-kula .pb-cien{transform-origin:41px 83px;animation:pbCien 5.6s cubic-bezier(.45,0,.55,1) infinite}
.pb-kula .pb-eye-idle{transform-origin:81px 44.65px;animation:pbMrug 5.2s ease-in-out infinite}
.pb-kula .pb-zr{animation:pbRozglad 7s ease-in-out infinite}
@keyframes pbOdbicie{0%,100%{transform:translateY(0) rotate(0)}12%{transform:translateY(-5px) rotate(-3deg)}25%{transform:translateY(0) rotate(0)}37%{transform:translateY(-5px) rotate(3deg)}50%{transform:translateY(0) rotate(0)}
 62%{transform:translateY(1px) scale(1.04,.96)}70%{transform:translateY(-16px) rotate(-6deg)}78%{transform:translateY(-16px) rotate(6deg)}86%{transform:translateY(0) scale(1.05,.95)}92%{transform:translateY(-3px)}}
@keyframes pbCien{0%,25%,50%,100%{transform:scale(1);opacity:.18}12%,37%{transform:scale(.85);opacity:.13}70%,78%{transform:scale(.55);opacity:.08}}
@keyframes pbMrug{0%,46%,50%,100%{transform:scaleY(1)}48%{transform:scaleY(.35)}}
@keyframes pbRozglad{0%,20%,100%{transform:translateX(0)}28%,40%{transform:translateX(-2.2px)}50%,62%{transform:translateX(2.2px)}70%{transform:translate(0,-1px)}}
/* dymek: miękkie zaokrąglenia, delikatny gradient i cień, ogonek z czystym obrysem, tekst pisany na oczach */
.pb-dymek{position:relative;max-width:260px;background:linear-gradient(180deg,#FFFDF6,#FFF1D3);color:#3A2A14;border:2.5px solid #3A2A14;border-radius:18px;box-shadow:0 3px 0 #3A2A14,0 10px 18px rgba(58,42,20,.16);padding:9px 14px;font:800 14px/1.35 Rubik,RubikZ,system-ui,sans-serif;margin-bottom:24px;animation:pbDymek .45s cubic-bezier(.3,1.6,.5,1) both}
.pb-dymek::before,.pb-dymek::after{content:"";position:absolute;bottom:12px;width:0;height:0;border-style:solid}
.pb-dymek::before{left:-14px;border-width:8px 14px 8px 0;border-color:transparent #3A2A14 transparent transparent}
.pb-dymek::after{left:-9.5px;border-width:5.5px 10px 5.5px 0;border-color:transparent #FFF6E3 transparent transparent}
.pb.prawa .pb-dymek::before{left:auto;right:-14px;border-width:8px 0 8px 14px;border-color:transparent transparent transparent #3A2A14}
.pb.prawa .pb-dymek::after{left:auto;right:-9.5px;border-width:5.5px 0 5.5px 10px;border-color:transparent transparent transparent #FFF6E3}
.pb-dymek a{color:#B5121F;font-weight:900}
@keyframes pbDymek{from{transform:scale(.5) translateY(8px);opacity:0}}
.pb-reakcja{position:fixed;left:10px;bottom:calc(env(safe-area-inset-bottom,0px) + 86px);z-index:3500;pointer-events:none;transform:translateX(-140%);transition:transform .35s cubic-bezier(.3,1.4,.5,1)}
.pb-reakcja.widac{transform:none}
.pb-reakcja .pb-kula{width:54px;height:58px}
.pb-reakcja .pb-dymek{font-size:13px;margin-bottom:18px;padding:7px 11px}
/* żywy przewodnik w istniejącym pasku rundy — bez zabierania miejsca mapie i odpowiedziom */
.pb-przewodnik{flex:0 0 40px;width:40px;height:40px;display:inline-grid;place-items:center;align-self:center;line-height:0;pointer-events:none;vertical-align:middle}
.pb-przewodnik .pb-kula{width:40px;height:42px;display:block;overflow:visible}
.pb-przewodnik .pb-cialo,.pb-przewodnik .pb-cien,.pb-przewodnik .pb-zr,.pb-przewodnik .pb-eye-motion{animation:none!important}
.pb-przewodnik[data-mina="zwykla"] .pb-eye-idle{transform-origin:81px 44.65px;animation:pbMrug 5.2s ease-in-out infinite!important}
.pb-przewodnik[data-reakcja="ok"] .pb-cialo{animation:pbNagroda .7s cubic-bezier(.2,.8,.3,1) both!important}
.pb-przewodnik[data-reakcja="ok"] .pb-cien{animation:pbCienNagrody .7s ease-out both!important}
.pb-przewodnik[data-reakcja="blad"] .pb-cialo{animation:pbSpokoj .48s ease-out both!important}
@keyframes pbNagroda{0%,100%{transform:none}15%{transform:scale(1.05,.94)}40%{transform:translateY(-7px) rotate(-8deg) scale(.98,1.03)}65%{transform:translateY(-2px) rotate(4deg)}82%{transform:scale(1.05,.95)}}
@keyframes pbCienNagrody{0%,100%{transform:none;opacity:.18}40%{transform:scale(.62);opacity:.09}}
@keyframes pbSpokoj{0%,100%{transform:none}25%{transform:rotate(-6deg) scale(1.02,.96)}65%{transform:rotate(3deg)}}

@media(min-width:700px){.pb-przewodnik,.pb-przewodnik .pb-kula{width:43px;height:44px}.pb-przewodnik{flex-basis:43px}}
@media(max-width:390px){.pb-przewodnik,.pb-przewodnik .pb-kula{width:35px;height:37px}.pb-przewodnik{flex-basis:35px}#stats:has(.pb-przewodnik){gap:6px;flex-wrap:wrap}}
@media (prefers-reduced-motion:reduce){.pb-kula *,.pb-przewodnik *,.pb-przewodnik[data-mina] .pb-eye-motion,.pb-przewodnik[data-mina] .pb-cialo,.pb-przewodnik[data-reakcja] .pb-cialo,.pb-przewodnik[data-reakcja] .pb-cien,.pb-dymek{animation:none!important;transition:none!important}.pb-reakcja{transition:none!important}}
`;
    document.head.appendChild(s);
  }
  function dymek(el,tekst,o){
    styl();o=o||{};
    clearInterval(el._pbPisanie);
    el.innerHTML='<div class="pb'+(o.strona==="prawa"?" prawa":"")+'">'+(o.gracz?gracz(o.mina):svg(o.mina))+(tekst?'<div class="pb-dymek">'+tekst+'</div>':'')+'</div>';
    const d=el.querySelector(".pb-dymek");
    if(d&&!/</.test(tekst)&&tekst.length<140&&!(window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches)){
      const pelny=tekst,reszta=document.createElement("span");reszta.style.opacity="0";d.textContent="";const ile=document.createTextNode("");d.append(ile,reszta);let i=0;reszta.textContent=pelny;
      const t=el._pbPisanie=setInterval(()=>{if(!el.isConnected||!d.isConnected){clearInterval(t);return;}i+=2;ile.data=pelny.slice(0,i);reszta.textContent=pelny.slice(i);if(i>=pelny.length)clearInterval(t);},28);
    }
    return el;
  }
  // reakcja po odpowiedzi: krótko, nie zasłania gry
  const DOBRZE=["Brawo!","Świetnie!","Tak jest!","Znasz Polskę!","Super!","Dokładnie!"],ZLE=["Ojej…","Następnym razem!","Prawie!","Nie szkodzi!"];
  let el=null,t=0,ostatnio=0;
  function reakcja(ok,tekst,ms,mina){
    if(Date.now()-ostatnio<700)return;ostatnio=Date.now();
    styl();
    if(!el){el=document.createElement("div");el.className="pb-reakcja";document.body.appendChild(el);}
    const l=ok?DOBRZE:ZLE;
    dymek(el,tekst||l[Math.floor(Math.random()*l.length)],{mina:mina||(ok?"radosc":"smutek"),gracz:true});
    requestAnimationFrame(()=>el.classList.add("widac"));
    clearTimeout(t);t=setTimeout(()=>el.classList.remove("widac"),ms||1800);
  }
  /* Żywa maskotka. Używa wyłącznie położenia opcji i wyniku udzielonej odpowiedzi,
     nigdy klucza odpowiedzi, kolorów right/wrong przed odpowiedzią ani treści opcji. */
  const OPCJE="#answers button,#karty2 button,.answers button,#wpis input,#answerbar input,.inputrow input";
  const PASKI=["gora","stats","scoreboard","pow-top"];
  const OBSERWOWANE=new Set([...PASKI,"answers","karty2","wpis","answerbar","okBtn","feedback","tbar","stage","frame","summary","done","wynik","koniec","pow-play","pow-answers","pow-feedback","pow-summary"]);
  const WIDAC = e => !!e && !e.closest("[hidden],.hidden") && e.getClientRects().length>0;
  let przewodnik=null,pasek=null,obserwator=null,spojrzenie="",ostatniaMina="",zegarBox=null,zegarMina="",wynikMina="",wynikOk=null,wynikT=0,spojrzenieT=0;
  let odpowiedzi=null,feedbackWidoczny=false,obserwacja=false,porazki=0;
  function minaWyniku(ok,seria=0,porazki=1){
    if(!ok)return porazki>1?"thinking":"smutek";
    if(seria>0&&seria%5===0)return "delight";
    if(seria===2)return "happy";
    if(seria>=3)return ["proud","wow","wink","laugh"][(seria-3)%4];
    return "radosc";
  }
  function minaZegara(ms,calosc){
    if(!Number.isFinite(ms)||!Number.isFinite(calosc)||calosc<=0||ms<=0)return "";
    if(ms<=Math.min(1800,calosc*.15))return "fear";
    if(ms<=Math.min(5000,calosc*.28))return "focus";
    return "";
  }
  function kierunek(dx,dy){
    if(!Number.isFinite(dx)||!Number.isFinite(dy)||Math.abs(dx)<9&&Math.abs(dy)<9)return "curious";
    return Math.abs(dx)>=Math.abs(dy) ? (dx<0?"look-left":"look-right") : (dy<0?"look-up":"look-down");
  }
  function poleOdpowiedzi(){
    return ["answers","karty2","wpis","answerbar","okBtn","pow-answers"].map(id=>document.getElementById(id)).find(WIDAC)||null;
  }
  function aktywnyPasek(){
    // Same menu i statystyki nie dostają drugiej kulki.
    if(["summary","done","wynik","koniec","pow-summary"].some(id=>{const e=document.getElementById(id);return e?.tagName==="SECTION"&&WIDAC(e);}))return null;
    if(!poleOdpowiedzi()&&!WIDAC(zegarBox)&&!WIDAC(document.getElementById("stage"))&&!WIDAC(document.getElementById("frame")))return null;
    return PASKI.map(id=>document.getElementById(id)).find(WIDAC)||null;
  }
  function rysujMine(){
    if(!przewodnik)return;
    const m=wynikMina||zegarMina||spojrzenie||"zwykla",reakcja=wynikOk===true?"ok":wynikOk===false?"blad":"";
    przewodnik.dataset.reakcja=reakcja;
    if(m===ostatniaMina && przewodnik.firstChild)return;
    przewodnik.dataset.mina=m;
    // Zachowaj kulę i gradient podczas zmiany spojrzenia, animuj tylko oczy.
    const kula=przewodnik.querySelector?.(".pb-kula");
    if(!kula||!ustawMine(kula,m))przewodnik.innerHTML=gracz(m);
    ostatniaMina=m;
  }
  function pokazPrzewodnika(){
    const a=aktywnyPasek();
    if(!a){przewodnik?.remove();przewodnik=null;pasek=null;return;}
    if(!przewodnik||!przewodnik.isConnected||a!==pasek){
      przewodnik?.remove();styl();
      przewodnik=document.createElement("span");przewodnik.className="pb-przewodnik";przewodnik.setAttribute("aria-hidden","true");pasek=a;
      // Quiz: mała kulka między kategorią/stanem meczu i licznikiem punktów.
      const koniec=["gora","pow-top"].includes(a.id)?a.lastElementChild:null;
      if(koniec)a.insertBefore(przewodnik,koniec);else a.appendChild(przewodnik);
      ostatniaMina="";
    }
    rysujMine();
  }
  function wyczyscMineWyniku(){clearTimeout(wynikT);wynikMina="";wynikOk=null;rysujMine();}
  function zerujSpojrzenie(){clearTimeout(spojrzenieT);spojrzenie="";rysujMine();}
  function patrz(e){
    const t=e.target?.closest?.(OPCJE);
    if(!t||t.disabled||t.getAttribute("aria-disabled")==="true"||!WIDAC(t))return;
    if(e.type==="pointerover"&&e.relatedTarget?.nodeType&&t.contains(e.relatedTarget))return;
    pokazPrzewodnika();if(!przewodnik)return;
    const b=przewodnik.getBoundingClientRect(),r=t.getBoundingClientRect();
    // Opcje w dwóch kolumnach: spojrzenie w stronę wskazanej kolumny. Przy jednej
    // kolumnie/polu tekstowym kierunek od kulki do elementu. Nie czytamy tekstu opcji.
    const obszar=t.closest("#answers,#karty2,.answers"),a=obszar?.getBoundingClientRect();
    const dxKol=a ? r.left+r.width/2-a.left-a.width/2 : 0;
    spojrzenie=a&&Math.abs(dxKol)>Math.max(14,a.width*.12)
      ? kierunek(dxKol,0)
      : kierunek(r.left+r.width/2-b.left-b.width/2,r.top+r.height/2-b.top-b.height/2);
    clearTimeout(spojrzenieT);
    if(e.type==="pointerdown")spojrzenieT=setTimeout(zerujSpojrzenie,650);
    rysujMine();
  }
  function odPatrzenia(e){
    const t=e.target?.closest?.(OPCJE);
    if(t&&(!e.relatedTarget?.nodeType||!t.contains(e.relatedTarget)))zerujSpojrzenie();
  }
  function odpowiedz(ok,seria){
    pokazPrzewodnika();if(!przewodnik)return;
    clearTimeout(wynikT);clearTimeout(spojrzenieT);spojrzenie="";
    porazki=ok?0:porazki+1;wynikOk=!!ok;wynikMina=minaWyniku(!!ok,seria,porazki);rysujMine();
    wynikT=setTimeout(wyczyscMineWyniku,1800);
  }
  function zegar(box,ms,calosc){
    if(!box||!Number.isFinite(ms)||ms<0)return;
    if(zegarBox!==box){zegarBox=box;zegarMina="";}
    const nowa=minaZegara(ms,calosc);
    if(nowa!==zegarMina||!przewodnik?.isConnected){zegarMina=nowa;pokazPrzewodnika();}
  }
  function zegarStop(box){
    if(box!==zegarBox)return;
    zegarBox=null;zegarMina="";rysujMine();
  }
  function odswiezPrzewodnika(m){
    // Własny SVG nie jest sygnałem nowego pytania; obserwacja nie wywołuje pętli.
    const zewnetrzne=m.filter(x=>OBSERWOWANE.has(x.target.id)&&!x.target.closest?.(".pb-przewodnik"));
    if(!zewnetrzne.length)return;
    const nowa=poleOdpowiedzi(),fb=WIDAC(document.getElementById("feedback"));
    const noweOpcje=zewnetrzne.some(x=>x.type==="childList"&&x.target===nowa&&[...x.addedNodes].some(n=>n.matches?.("button,input,.k")));
    // Pojawienie się feedbacku po odpowiedzi nie może od razu zgasić jej miny.
    // Zniknięcie feedbacku albo wyrenderowanie kolejnych opcji kończy starą reakcję.
    const nowaRunda=(feedbackWidoczny&&!fb)||noweOpcje||(!wynikMina&&nowa!==odpowiedzi);
    odpowiedzi=nowa;feedbackWidoczny=fb;
    if(nowaRunda){zerujSpojrzenie();wyczyscMineWyniku();}
    if(!pokazPrzewodnikaKolejka){pokazPrzewodnikaKolejka=requestAnimationFrame(()=>{pokazPrzewodnikaKolejka=0;pokazPrzewodnika();});}
  }
  let pokazPrzewodnikaKolejka=0;
  function startPrzewodnika(){
    if(obserwacja||!PASKI.some(id=>document.getElementById(id)))return;
    obserwacja=true;odpowiedzi=poleOdpowiedzi();feedbackWidoczny=WIDAC(document.getElementById("feedback"));pokazPrzewodnika();
    obserwator=new MutationObserver(odswiezPrzewodnika);
    obserwator.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:["class","hidden","disabled"]});
    ["pointerover","focusin","pointerdown"].forEach(n=>document.addEventListener(n,patrz,true));
    ["pointerout","focusout"].forEach(n=>document.addEventListener(n,odPatrzenia,true));
    window.addEventListener("pagehide",sprzatajPrzewodnika);
    window.addEventListener("pageshow",startPrzewodnika);
  }
  function sprzatajPrzewodnika(){
    if(!obserwacja)return;
    obserwacja=false;obserwator?.disconnect();obserwator=null;cancelAnimationFrame(pokazPrzewodnikaKolejka);pokazPrzewodnikaKolejka=0;
    clearTimeout(wynikT);clearTimeout(spojrzenieT);wynikMina=spojrzenie=zegarMina="";wynikOk=null;zegarBox=null;odpowiedzi=null;feedbackWidoczny=false;porazki=0;
    ["pointerover","focusin","pointerdown"].forEach(n=>document.removeEventListener(n,patrz,true));
    ["pointerout","focusout"].forEach(n=>document.removeEventListener(n,odPatrzenia,true));
    window.removeEventListener("pagehide",sprzatajPrzewodnika);
    window.removeEventListener("pageshow",startPrzewodnika);
    przewodnik?.remove();przewodnik=pasek=null;
    // BFCache: po powrocie wznów obserwację, ale nie stary zegar ani stare miny.
    window.addEventListener("pageshow",startPrzewodnika,{once:true});
  }
  // elementy z atrybutem data-pb="tekst" dostają kulkę z dymkiem automatycznie
  function auto(){document.querySelectorAll("[data-pb]").forEach(e=>{if(!e.dataset.pbZrob){e.dataset.pbZrob=1;dymek(e,e.dataset.pb,{mina:e.dataset.pbMina,strona:e.dataset.pbStrona,gracz:e.dataset.pbGracz!==undefined});}});}
  const inicjuj=()=>{auto();startPrzewodnika();odswiezStroj();};
  window.addEventListener?.("storage",e=>{if(e.key===null||e.key==="atlas-gablota-v1"||e.key==="profil-v1")odswiezStroj();});
  window.addEventListener?.("wardrobechange",odswiezStroj);
  window.addEventListener?.("pageshow",odswiezStroj);
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",inicjuj);else setTimeout(inicjuj,0);
  // zmiana tekstu maskotki już po narysowaniu (np. gdy strona policzy stan dnia)
  function powiedz(el,tekst,mina){if(!el)return;el.dataset.pbZrob=1;dymek(el,tekst,{mina:mina||el.dataset.pbMina,strona:el.dataset.pbStrona,gracz:el.dataset.pbGracz!==undefined});}
  return {svg,gracz,zegarSrc,odswiezStroj,ustawMine,dymek,reakcja,styl,auto,powiedz,odpowiedz,zegar,zegarStop,minaWyniku,minaZegara,kierunek};
})();

/* Katalog: szybkie znajdowanie gier, ulubione i ostatnie otwarcia w tej przeglądarce.
   Żadnych zmian w nauce, kontach ani nagrodach. Kafelki są prawdziwymi linkami. */
(function(glob){
 "use strict";
 const GRY={
  "wyzwanie.html?tryb=turniej":["Ułóż własny zestaw pytań","turniej quiz własna gra"],
  "gdzie.html":["Wskaż miasto na mapie","położenie mapa geografia"],
  "zdjecie.html":["Rozpoznaj miasto ze zdjęcia lotniczego","ortofoto satelita zdjęcia"],
  "miasto.html":["Rozpoznaj miasto po widoku","fotografia miasto"],
  "miasta.html":["Wpisuj miasta na czas","wymień lista stoper"],
  "tablice.html":["Rozpoznaj tablice rejestracyjne","rejestracje samochody kody"],
  "kluby.html":["Dopasuj klub i miasto","sport piłka nożna"],
  "herb.html":["Rozpoznaj herb gminy","herby godła karty"],
  "konturowka.html":["Zaznacz lub nazwij obiekty","parki narodowe jeziora góry krainy rzeki województwa mapa"],
  "rzeki.html":["Dopasuj rzekę do miasta","wisła odra hydrografia"],
  "wiecej.html":["Porównuj gminy: ludność, budżety, usługi","ludność demografia większe mniejsze pogoda"],
  "ksztalt.html?rodzaj=p":["Rozpoznaj kontur powiatu","granice kształt powiaty"],
  "ksztalt.html?rodzaj=g":["Rozpoznaj kontur gminy","granice kształt gminy karty"],
  "slepa.html":["Wskaż powiat na mapie","powiaty granice mapa"],
  "slepa.html?tryb=g":["Wskaż gminę na mapie","gminy granice mapa karty"],
  "sasiedzi.html":["Sprawdź, które obszary sąsiadują","granice powiaty województwa"],
  "powiaty.html":["Wymień powiaty województwa","wpisz wszystkie lista mapy"],
  "wyzwanie.html?tryb=mini&gra=o":["Dopasuj osobę do miejscowości","postacie ludzie osobistości"],
  "wyzwanie.html?tryb=mini&gra=y":["Odszukaj zabytki","historia budynki miejsca"],
  "wyzwanie.html?tryb=mini&gra=a":["Rozpoznaj miejsca i wydarzenia","historia zabytki bitwy"],
  "wyzwanie-znajomego.html":["Te same 5 pytań o gminy przez link","znajomy wyzwanie link wspólna zabawa mapy gminy"],
  "podboj.html":["Rywalizuj o powiaty","strategia terytorium twierdze kraj pionek"],
  "karta-w-ciemno.html":["Pojedynek kartami gmin","ovr znajomi karty kolekcja"],
  "cieplo.html":["Odgaduj gminy po odległości","gmina dnia trening zimno gorąco"],
  "strzal.html":["Szybkie pytania i odpowiedzi","quiz czas"],
  "lancuch.html":["Buduj łańcuch gmin","łańcuch miasta nazwy"],
  "trasa.html?trening=1":["Połącz dwa powiaty przez sąsiadów","trasa droga trening mapa"],
  "podroz.html":["Ułóż miejscowości na prawdziwej trasie","podróż autostrada kolej kolejność szlak droga pociąg"],
  "memory.html":["Odkrywaj pasujące karty","pamięć pary"]
 };
 // Miniatury to wektorowe, lekkie demonstracje mechaniki (nie fałszywe zrzuty ekranu).
 // Uproszczone do rozdzielczości 100×70 granice z woj-lekkie.json, powiaty-lekkie.json,
 // gminy.topojson i Wisła z konturowka.json. Zdjęcia oraz herby są zasobami tej gry.
const MAPA_WOJ=["M52.4,44.8L50.8,44.7L49.6,43L49,43.6L47.2,42.4L45.6,42.9L44.5,46.9L45.2,48.1L43.8,48.8L43.9,51.1L41.7,52.3L42,53.7L45,54.7L45.3,56.6L46.5,57L47.6,59.9L48.7,59.9L50.7,57.2L48.5,53.6L51,49.5L53.7,48.8Z","M42.4,41.7L40.6,42.4L40.4,41.5L38.5,41.9L36.5,47.4L34.4,49.1L37.2,50.8L39.6,50.5L39.8,51.6L38.8,52.1L40.5,54L41.8,51.9L43.9,51.1L43.8,48.8L45.2,48.1L44.5,46.9L45.6,42.9Z","M34.3,16.1L32.7,17.9L31.5,17.9L33,19.7L30.7,22.5L28.4,22.5L28.3,25.5L27.2,26.6L28,28.6L27.6,32L33.9,37.5L38,37L38.6,39.3L39.8,39.2L40.2,42.2L41,42.3L42.4,41.7L42,39.7L43.8,38.5L44.4,34.7L45.7,35L45.9,32.5L47.2,32.4L48.3,30.4L47.3,29.1L46.1,29.7L44.7,28L42.8,28.2L39,25.9L38,26.2L38.2,23.7L36.9,22.9L37.8,20.1L36.6,19.1L37.5,17.8L35.1,17.5Z","M33.1,6.7L29.3,9.8L17.3,13.5L18.8,20.2L16.8,24.6L20.6,26.7L21.8,24L22.8,24.6L24.4,23.9L24.1,23.3L27.2,22.9L27.7,21.7L29.2,22.7L30.7,22.5L33,19.7L31.5,17.9L33.2,17.5L34.9,13.8L33.8,12.7L33.3,10.3L34.2,9.9L34.1,8.7Z","M52.4,44.8L52.3,46.2L53.5,47.1L53,48L55.8,49L56.7,51.8L61.5,50.3L64.2,48.4L65.9,45.5L65.5,42.7L63.3,43.3L61.4,42.6L60.9,41.4L58.6,41.7L56.8,40L56.4,41L54.2,41.4L54.2,43.8L53.2,43.1Z","M48.5,16.8L41.8,14.8L39.3,17L37.9,16.7L36.6,19.1L37.8,20.1L36.9,22.9L38.2,23.7L38,26.2L39,25.9L42.8,28.2L44.7,28L46.1,29.7L49.5,29.1L50.9,25.8L50.5,23.5L52,23.2L51.8,21.8L52.5,21.3L52.1,19.4L49.3,18.8Z","M64.3,17.9L64.8,21.5L67,24.4L68.5,24.1L68.7,25.5L69.6,25.1L70.3,29L74.2,30.3L76,27.5L79,25.8L78.8,21.1L76.6,15L76.2,11L73,8.6L72,8.4L69.8,10.5L71.7,13.5L71.2,15L66.9,17.8Z","M31.3,35.4L30.4,36.4L28.6,35.2L26.5,38.6L24.8,38L24.4,39.1L22.4,39.4L21.2,44.6L22.3,44.8L22.1,43.6L23.4,43.2L24.8,45.8L27.5,46L28.9,47.5L30.8,46.9L31.5,47.7L30,49.1L33.1,52.7L35.1,50.9L34.1,49.5L36.5,47.4L38.5,41.9L40.1,41.5L39.8,39.2L38.6,39.3L38,37L34.6,37.8Z","M70.8,50.1L69.6,49.9L70.1,47.9L67.8,46.9L67.8,45.5L65.9,45.5L64.2,48.4L61.7,50.1L61.3,54L62.5,55.5L61.9,56L63.1,59.8L65.7,60L66.9,61.7L72.1,64L70.8,58.6L76.6,51.1L75.3,49.6L73.2,50.8Z","M61.7,50.1L56.7,51.8L55.3,48.6L50.8,49.7L48.5,54.4L50.4,56.1L51.7,59.8L52.7,59.8L52.5,61.9L54.5,62.2L56.1,59.9L58.8,59.8L60,60.9L60.7,59.7L62.9,59.6L61.9,56L62.5,55.5L61.3,54Z","M51.8,7.9L48.8,9L45.9,8.7L44,4.5L46.6,6.2L43.4,4L37.3,4.9L33.1,6.7L34.1,8.7L33.3,10.8L34.9,13.8L34.1,15.2L34.7,17.2L37.5,17.8L37.9,16.7L39.3,17L41.8,14.8L48.5,16.8L51.3,13.4L49.3,12.2L49.3,9.8Z","M71.8,8.9L63.2,9.3L51.8,7.9L49.3,9.8L49.3,12.2L51.3,13.4L48.5,16.8L49.3,18.8L52.1,19.4L53,21.4L53.5,20.7L55.9,21.4L63.1,18.1L65.8,18.2L71.2,15L71.7,13.5L69.8,10.5Z","M52.4,44.8L53.2,43.1L54.2,43.8L54.2,41.4L56.4,41L57.4,38.6L56.6,36.5L58.2,36L57.7,34.3L55.9,33.8L55.6,32L54.3,30.5L51.7,30.5L49.5,29.1L48,29.7L48.3,31L47.3,31.1L47.2,32.4L45.9,32.5L45.7,35L44.4,34.7L43.8,38.5L41.9,40.1L42.5,41.8L45.6,42.9L47.2,42.4L49,43.6L49.6,43L50.8,44.7Z","M73.9,30.2L70.3,29L69.6,25.1L68.7,25.5L68.5,24.1L67,24.4L64.8,21.5L64.3,17.9L57,20.3L55.9,21.4L53.5,20.7L51.8,21.8L52,23.2L50.5,23.5L50.9,25.8L49.5,29.1L51.7,30.5L53.6,30.1L55.6,32L55.9,33.8L57.7,34.3L58.2,36.5L56.6,36.5L57.5,41.1L59.2,42L60.9,41.4L61.4,42.6L63.3,43.3L65.5,42.7L65.9,38.6L64.4,36.7L66,36.5L66,33.5L70.9,32.8L71,32L72.5,32.5Z","M73.9,30.2L72.5,32.5L71,32L70.9,32.8L66,33.5L66,36.5L64.4,36.7L65.9,38.6L65.9,45.5L67.8,45.5L67.8,46.9L70.1,47.9L69.6,49.9L73.2,50.8L75.3,49.6L76.6,51.1L79.6,49.2L80,46.9L79.2,45.4L80.2,44.8L77.1,40.1L76.4,35.8L77.2,32.4Z","M22.2,39.7L23.5,38.7L24.4,39.1L24.8,38L26.5,38.6L28.6,35.2L30.4,36.4L31.3,35.4L27.6,32L28,28.6L27.2,26.6L28.3,25.5L28.5,21.7L22.8,24.6L21.8,24L20.6,26.7L19.6,26.7L19.4,29.1L20.7,32.3L19.7,34.8L20.6,38Z"];
const PUNKT_TYCHY=[47.7, 52.71];
const KSZTALT_P="M16.7,14.9L18.6,16.4L19.9,13.5L24.8,12.5L30.6,13.2L32.7,12.6L33.4,17.5L37.2,17.4L37.6,20.1L40.3,20.9L39.9,22.5L44.5,23.9L48.1,21.6L49.6,21.6L49.5,22.5L52.4,21.6L52.4,20.6L54.5,20.7L55.7,15.9L59.2,16.3L59.5,15.1L57.2,14.7L57.3,9.3L61.2,9.4L65.1,16.2L68.4,16.8L69.1,15.6L71.9,15.9L72.1,17.7L72.8,17.5L74.5,20.5L74.6,25.2L73.9,24.1L72.2,24.9L67.9,23.7L72.1,29.2L73.3,33.2L71.5,36L72.1,37L69.1,35.5L69.3,37.7L68.1,38.1L66.7,36.6L64.7,38.8L63.6,38.1L64.5,40.2L62.5,40.5L63.8,42.2L59.5,40.2L58.5,40.7L59.7,41.5L59.8,42.9L53.5,44L52.7,45.7L51.4,45.4L50.4,48.6L51.4,49.8L51,51.4L46.8,49.4L41.3,49.6L43.1,51.2L42.1,52.2L47.4,54.3L46.4,56L31.8,53.4L31.1,54L31.6,55.3L20.4,57L20.7,55.2L19.5,53.7L19.3,51.5L17.3,53.4L13,54.2L10.3,46.5L11.4,46.2L11.3,43.2L14.1,39.4L12.3,36.7L12.1,33.7L14.5,32.2L12.2,28.9L13.6,27.2L13.2,24.2L11.7,21.6L9,21.5L10.5,16.7Z";
const KSZTALT_G="M17.5,55.6L24.3,40.6L23.5,40.2L24.5,39.4L24.1,38.3L23,37.6L24.9,35.6L23.7,34.5L20.4,35.7L19.2,34.6L17.1,35.4L17.5,33.2L15,30.3L15.1,29.5L16.5,29.4L17.8,26.6L16.7,25.6L17.3,23.6L15.5,23L16.9,20.1L18.1,19.7L17.1,18.9L17.8,16.7L18.7,18.2L19.8,17.3L22.1,18.5L23.3,17.2L22.6,16L25.3,16.5L28.1,14.5L28.9,15.3L33.1,12.3L35.1,12.1L37.1,13.3L37.7,12.6L36.6,12.1L36.2,10.7L46.4,8L47.1,11.4L48.9,11L52.1,15L51,18.4L51.6,23.6L52.3,24.4L53.9,23.9L55.2,26.5L58.9,25.8L62.6,31.1L66.3,30.8L64.4,32.3L65.9,32.5L63.9,34.3L63.8,36.4L66.2,38.9L67.7,39.1L67.5,40.6L68.3,41.3L64.3,40.1L63.5,41.4L63.8,42.2L67.9,43.1L69,45.6L66.8,46.7L59.4,45.1L56.8,43.3L58.9,47.5L58.1,51.7L55.4,50.8L55.2,52L56.4,53L55.9,55.4L53,54.8L51,58L50.7,55.7L48.6,56.8L44.1,56.9L39.7,54.7L37.2,54.6L37.1,55.8L31.1,56.8L26.9,56.6L26.9,55.1L24.9,54.5L18.1,54.8Z";
const OKOLICA_P=["M34.3,23.8L36.3,22.6L39.3,23.6L42.4,22.7L43.9,30.4L47.2,29L47.7,31.8L51.3,31.3L50.7,33.5L51.5,33.6L51.9,35.7L50.8,36.8L52.3,38.6L51.6,40.8L50.5,39.9L46.5,41.1L42.7,44.9L40.8,43.7L37.8,44.3L37.9,41.5L35.1,39.4L34.3,37.7L31.9,37.9L31.1,36.4L33,33.8L33.1,32.6L31.7,32.4L32.5,27.2L34.8,25.8Z","M45.8,10.1L46.9,10.9L47.5,9.4L54.1,9L54.5,11.5L56.4,11.5L56.7,12.8L58.1,13.2L57.8,14.1L60.2,14.8L62.1,13.6L62.8,14.1L65.4,13.1L66,10.7L67.8,10.9L66.8,10L66.8,7.3L68.8,7.3L70.8,10.8L74.3,10.7L75.7,13L75.7,15.4L72.3,14.7L74.5,17.5L75.1,19.6L74.5,21.5L72.9,20.8L73,21.9L71.6,21.3L70,22.1L70.5,23.1L69.5,23.3L70.2,24.2L68,23.2L68.1,24.5L63.8,25.8L63.5,28.9L61.4,27.9L58.5,28L59.5,28.8L59,29.3L61.7,30.4L61.2,31.3L53.7,30L53.6,30.9L47.7,31.8L47.2,29L43.9,30.4L42.6,26.4L44.5,22.7L43.5,19.8L44.7,19L43.6,17.3L44,14.9L43.3,13.6L41.9,13.6L42.7,11.1Z","M51.3,34.6L53.3,34.2L53.4,35.5L56.2,36.1L56.5,35.5L57.5,37.3L58.7,37.7L57.4,39.3L58.6,40.1L59.7,38.7L60.4,39.2L61,41.3L63,41.6L62.8,43L65.1,43.4L65.7,44.7L64.6,45.5L66.4,45.8L68,47.7L67.8,50.3L65.5,51.2L64.6,54.3L62.3,54.7L63.3,57L61.2,58.7L62.8,59.1L63.5,61.1L61.3,60.2L59.6,61.7L55.7,61.7L54.6,60.7L53.3,63.8L50.5,60.6L52.8,56.5L49.8,52.6L50.1,50.1L49,47.6L49.6,46.1L47,41.1L50.5,39.9L51.9,40.4L52,37.6L50.8,36.8L51.9,35.7Z","M47,41.1L49.6,46.1L49,47.6L50.1,50.1L49.8,52.6L52.8,56.5L50.1,62.2L48.6,61.3L49.1,60.2L48.1,60.2L47.9,58.9L46.1,58.3L43,58L40.9,59L39.9,58.2L37,60.6L34.9,58.2L33.7,58.5L33.6,59.5L33.2,58.6L30.5,58.7L28.6,56.4L26.3,57.6L24,57.6L22.7,56.7L23.3,54.5L26.1,54.5L29.1,51.2L29.2,50L30.3,50.2L29.1,48L31.4,47.8L32,45.5L34.3,44.7L35,43.1L36.3,43.9L37.9,43.3L38.2,44.5L40.8,43.7L42.7,44.9Z","M19.9,39.4L20.5,38L25.5,37.5L25.9,36.5L27.2,37.3L31.2,36.7L31.9,37.9L34.3,37.7L35.1,39.4L37.9,41.5L37.9,43.3L36.3,43.9L35,43.1L34.3,44.7L32,45.5L31.4,47.8L29.5,47.5L29,48.7L30.4,50L29.2,50L29.1,51.2L27.1,52.9L25.5,49.7L24.6,49.5L25.2,46.1L23,45L23.5,42.7L27.7,45.6L27.4,43.6L23.6,41.7L22.5,42.3L21.1,40.6L21.9,39.9Z","M29.5,21.7L33.4,22.1L34.9,25.1L34.7,26.3L32.5,27.2L31.7,32.4L33.3,32.9L31.2,36.7L27.2,37.3L25.9,36.5L25.5,37.5L20.5,38L19.9,39.4L17.4,39.9L15.6,39.4L14.1,36.3L12.6,37.8L12.8,35L12,34.6L12.8,33.4L10.4,33.1L8.8,34.9L8.8,32.8L7.5,33L7.1,34.1L4.8,32.9L5.2,29.8L4,29.5L7.5,28L8.6,28.3L8.9,27.6L7.2,27.5L7.6,26.2L9.4,25.7L9.4,26.5L11.2,26.4L10.7,27.9L9.9,27.8L10.3,29.2L13.2,28.6L13.6,29.2L15.1,28.7L14.8,27.2L16.6,27.2L16,26.1L18.6,25.4L20,27.2L25,24.3L25.5,26.4L26.6,26.3L27.4,24L29.5,24.4Z","M42.9,25.1L42.4,22.7L39.3,23.6L36.3,22.6L34.3,23.8L33.4,22.1L29.5,21.7L25.3,19.4L26.5,18.1L27,13.9L29.8,12.9L33.1,13L35.1,6.8L37.1,7L37.5,8.5L38.9,8.8L39.3,7.9L41.3,8.9L41.2,7.5L42.7,7.7L45.4,6.2L44.7,9.1L46.2,9.4L42.7,11.1L41.9,13.6L43.3,13.6L44,14.9L43.6,17.3L44.7,19L43.5,19.8L44.5,22.7Z","M61.3,27.9L63.5,28.9L63.8,25.8L68.1,24.5L68,23.2L70.2,24.2L69.5,23.3L70.5,23.1L70,22.1L71.6,21.3L73,21.9L72.9,20.8L74.3,21.7L74.2,20.8L75.6,20.4L76.8,23.4L78.9,23.8L79.3,24.7L78.5,25.1L75.2,26L76.2,26.3L76,27.1L78.3,27.6L77.5,28.9L78.8,29.1L78.7,31.3L80.5,32.3L81.5,31.8L81.3,32.8L82.9,33.9L82.2,34.3L82.6,35.6L85.2,33.4L85.2,35.1L86.3,35.1L84.2,39.7L86,40.9L86.5,44.2L88,45.5L82.5,49.9L83.5,51.2L83.5,53.8L80.5,53.4L79.6,55L77.5,55.1L71.9,50.7L71.5,52.6L70.6,52.7L70.6,51.6L69.3,51.3L68.6,49.7L67.8,50.3L67.9,47.4L67.1,47.5L66.4,45.8L64.6,45.5L65.7,44.7L65.1,43.4L62.8,43L63,41.6L61,41.3L59.7,38.7L58.6,40.1L57.4,39.3L58.7,37.7L57.5,37.3L56.5,35.5L56.2,36.1L53.4,35.5L53.3,34.2L51.3,34.6L50.7,32.8L51.4,32.7L51.3,31.3L53.6,30.9L53.7,30L61.2,31.3L61.7,30.4L59,29.3L59.5,28.8L58.5,28Z"];
const OKOLICA_S=["M42.8,24.4L44.1,21.5L44,20.3L42.9,20.5L42.3,19.4L42.9,16.8L48.5,15.1L49.6,18.3L52.3,19.5L51.9,21.8L52.7,22.7L50.6,22.2L50.8,23.6L49.4,24.9Z","M52.3,19.5L52.2,18.4L53.9,17.7L53.8,16.2L55.4,17.4L56.6,16.6L57.9,17.2L58.9,15.7L62.5,16.5L63.3,18.7L60.6,25L61.8,25.9L57.9,26.6L56.3,28.6L50.3,30.8L50.2,28.6L49.1,28L49.9,26.5L49.3,25.4L50.8,23.6L50.6,22.2L52.7,22.7L51.9,21.8Z","M31.4,27.1L29.6,26.4L29.4,24.5L31.3,21.9L30.5,21.5L29.9,17.2L31.2,16.7L29.2,12.7L31,12.1L32.8,13.4L34,12.3L34.6,7.9L36.7,9.3L37.1,10.7L37.7,9.9L38.7,11.9L41.6,10.5L43.8,16L42.7,16.7L42.3,19.4L42.9,20.5L44,20.3L42.8,24.4L39.1,22.6L38,22.9L37.3,24.9L38.4,25.8L38,26.6L34.6,27.1L34.3,26Z","M42.9,16.8L43.8,16L43,13.2L40.2,9.4L43.9,9.4L45,4L46.6,5.5L47.5,4.6L47.2,3.1L50.3,5.2L51.5,3L51.9,4.7L53.3,4.5L55,6.1L53.6,8L52.9,11.7L51.8,12.4L53.1,12.3L54.1,16.6L53.5,18.3L52.8,17.9L51.8,19.6L50.1,18.7L48.5,15.1Z","M54.1,16.6L53.1,12.3L51.8,12.4L52.9,11.7L53.6,8L54.9,6.1L57.5,11.1L62.5,16.5L58.9,15.7L57.9,17.2Z","M42.8,24.4L49.4,24.5L49.9,26.5L49.1,28L50.2,28.6L50.3,30.8L56.3,28.6L54.2,32.8L54.7,36.4L49.5,37L44.1,40.6L42.4,39.7L41.7,40.9L40.1,40.3L38.8,42.2L37.8,41.9L37.7,40.5L34.8,40.4L33.1,41.4L31.2,38.9L30.6,39.9L28.9,38.7L29.3,42.7L25.4,44.5L24.4,43.7L22.7,41.8L23.6,40.4L26,41.1L27.1,37.1L24.2,36.3L25.2,35.5L25.9,31.6L27.5,32.4L28.6,31.1L29.8,31.5L29.4,32.9L32.4,32.7L32.6,30.5L31.1,30L31.4,27.1L34.3,26L34.6,27.1L38,26.6L38.4,25.8L37.3,24.9L38,22.9L39.1,22.6Z","M53,36.8L52.6,37.6L55.2,38.7L58.9,37.5L59.6,43.7L57.1,45.9L58,47.1L60.2,45.3L65.8,47.4L65.4,50.8L67.3,54.6L64.4,54.8L63,53.2L61.1,53.5L58.9,49.5L58,49.7L56.1,50.9L56.5,52.2L55.2,54.5L56.5,56.1L54.1,58.2L55,59.1L54.6,61.6L50.3,62L46.4,66.9L44.5,65.6L44.2,64.4L46.9,60.8L46.2,58.9L47.2,56.3L51.1,56L52,54.7L55.1,53.2L53.5,52.3L55.4,50.4L54.3,44.9L53.2,45.6L50.2,43.7L49.7,45.6L47.8,45.9L47.9,47.7L45.4,48.4L44,50.9L45.6,53.3L43.6,56.8L44.2,57.9L38,53.1L36.5,51.1L37.8,49.8L36.6,49L36.9,46.8L36,46.3L38.3,43.5L39.5,43.8L40.1,40.3L41.7,40.9L42.4,39.7L43.5,40.5L45.5,40.2L49.5,37Z"];
const OKOLICA_G=["M6.9,39.5L12,28.3L11.4,28L11.8,26.6L11,26.1L12.4,24.6L11.5,23.8L6.6,24.4L6.9,22.8L5.1,20.6L7.1,17.9L6.3,17.1L6.8,15.7L5.4,15.2L7.4,12.7L6.6,12.2L7.2,10.5L7.8,11.6L8.6,10.9L10.3,11.9L11.2,10.9L10.8,10L12.7,10.3L14.8,8.8L15.4,9.5L18.5,7.2L21.6,8L20.9,6L28.5,4L29,6.6L30.4,6.2L32.7,9.3L31.9,11.8L32.3,15.7L34.1,15.9L35,17.8L37.8,17.3L40.6,21.2L43.3,21L41.9,22.1L43,22.2L41.5,23.6L41.5,25.2L44.4,27.2L44.8,28.9L41.8,27.9L41.2,28.9L44.5,30.2L45.3,32L43.7,32.9L38.2,31.7L36.2,30.3L37.8,33.4L37.2,36.6L35.2,35.9L36,37.5L35.5,39.3L33.4,38.9L31.9,41.3L31.7,39.6L26.8,40.5L23.5,38.8L17,40.4L13.9,40.2L13.9,39.1L12.5,38.6Z","M62.7,48.8L53.1,48.7L40.2,43.2L39.3,38.9L36.5,37.2L37.8,33.4L36.2,30.3L38.2,31.7L44.5,32.9L45.3,32L45,30.7L41.5,29.5L41.8,27.9L46.7,29.9L50.5,30L50.9,30.8L54.3,32.1L55.6,34.4L56.7,33.9L56.5,34.7L58.9,35.7L59.7,32.6L60.6,32.9L60.1,33.9L61.3,34.2L62.5,37.6L64.8,37L65.2,37.9L66.9,37L69.8,40.2L70.1,42L71.3,40.9L73.5,41.8L74.6,39.8L74,41.1L74.6,42.2L78.4,43.3L79.7,45.6L77.2,45L76.1,48.2L75.3,47.8L75.1,45.9L73.4,47.1L70.5,45.8L66.5,48.6L64.1,47.6Z","M81.7,9.5L84.9,18.4L82.6,23.4L81.6,22.9L80.5,25.6L76.3,24L76.7,22.3L75,22.7L71.9,20.4L70.3,22.3L64.2,22.8L63.7,24.3L65.4,25.7L60.8,23.9L59,25.1L58.8,22.9L60.3,21.8L61,18.6L60.8,15L58.2,10.4L62.1,9.8L64.1,12.1L66.8,9.9L67.9,10L68.1,6.4L72,7.1L71.8,7.8L77.1,10.3L80.6,10.5Z","M31.9,41.3L33.4,38.9L35.5,39.3L35.6,36L37.2,36.6L36.5,37.2L37.9,38.7L38.6,38L40.2,43.2L41.3,43.1L42.4,44.4L53.1,48.7L62.7,48.8L63.3,49.6L61.9,49.9L61.9,51.3L60.5,50.3L60.2,51.6L59.4,50.9L58.4,53.3L60.6,52.6L59.6,53.1L60.3,54.5L59,54L59,55.5L53,57.3L49.2,57.3L47.8,58.2L48.1,59.7L46.3,60.9L35.3,64L35.5,61.1L36.8,59.4L35.9,58.7L37.3,57.5L35,58.3L34.3,57L35,56.7L34.8,55.3L32.8,55.3L33.2,54.5L31.3,54.6L30.6,53.6L32.1,52.9L34,47.4L31.4,43.5L31.2,41.4Z","M64,25.5L65.4,25.7L63.7,24.3L64.2,22.8L70.3,22.3L71.9,20.4L75,22.7L76.7,22.3L76.3,24L80.5,25.6L81.6,22.9L82.6,23.4L81.4,28.2L79.5,29.8L77.3,34.2L77.4,36.9L74.5,41.8L74.6,39.8L73.5,41.8L71.3,40.9L70.1,42L69.8,40.2L66.9,37L65.2,37.9L64.8,37L62.1,37.2L61.3,34.2L60.1,33.9L60.6,32.9L62.5,33.2L64.6,31L64.9,29.1L62.5,27.9Z"];
const WISLA="M34.4,66L33,62.3L35.9,61.5L36.3,60.2L40.4,61.3L42.5,60.3L44.7,60.4L55.9,54.2L57.8,51.4L57.4,45.4L59,43.3L57.7,40.6L54.8,39.2L53,36.1L52.7,33.5L50.3,29.9L47.6,29.2L43.4,29.9L40.4,27.8L35.3,26.1L32.3,21.6L28.1,20.4L29.9,17.3L32.9,15.5L34.1,10.1L33.4,7.5L34.6,4";
const WISLA_MAP="M47.2,57.7L46.1,54.8L48.5,54.1L48.8,53.1L52,54L55.4,53.3L64.2,48.4L65.7,46.2L65.4,41.4L66.6,39.8L65.6,37.7L63.4,36.6L59.8,29.3L54.3,29.2L48,26.3L45.6,22.8L42.3,21.8L43.7,19.3L46,17.9L47.4,8.9";
 const KRESKA='#49341d',PAPIER='#fff8e7',ZIELEN='#287e4b',ZLOT='#f4bf46',NIEB='#306078';
 const rect=(x,y,w,h,fill=PAPIER,r=5,attrs='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${KRESKA}" stroke-width="1.6" ${attrs}/>`;
 const t=(x,y,n,roz=10,fill=KRESKA,attrs='')=>`<text x="${x}" y="${y}" font-size="${roz}" fill="${fill}" font-weight="800" ${attrs}>${n}</text>`;
 const path=(d,fill='#dce8c8',attrs='')=>`<path d="${d}" fill="${fill}" stroke="${KRESKA}" stroke-width=".9" stroke-linejoin="round" fill-rule="evenodd" ${attrs}/>`;
 const grupa=(s,cls='',attrs='')=>`<g class="${cls}" ${attrs}>${s}</g>`;
 const obszary=(p,highlight=-1,fill='#d5e4bd')=>p.map((d,i)=>path(d,i===highlight?ZLOT:fill,i===highlight?'class="mk-zaznacz"':'')).join('');
 const img=(x,y,w,h,src,attrs='')=>`<image href="${src}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet" ${attrs}/>`;
 const ok=(x,y)=>grupa(`<circle cx="${x}" cy="${y}" r="8" fill="${ZIELEN}" stroke="${KRESKA}" stroke-width="1.4"/><path d="M${x-4} ${y}l2.8 3.2 5-6" fill="none" stroke="white" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>`,'mk-potwierdz');
 const pin=(x,y)=>grupa(`<circle cx="${x}" cy="${y}" r="7" fill="none" stroke="${ZIELEN}" stroke-width="2" class="mk-puls"/><path d="M${x} ${y}c-2-3-7-7-7-11a7 7 0 0 1 14 0c0 4-5 8-7 11Z" fill="#d84a3e" stroke="${KRESKA}" stroke-width="1.5"/><circle cx="${x}" cy="${y-11}" r="2.4" fill="white"/>`,'mk-stuk');
 const bar=(txt,active=false)=>rect(8,51,84,13,active?'#e1efd5':'#fff8e7',4)+t(14,60,txt,8)+ (active?ok(83,57):'');
 const maska=(x,y,w=24)=>img(x,y,w,w,'kulka.svg');
 const pole=(x,y,w,txt,cls='')=>grupa(rect(x,y,w,13,PAPIER,3)+t(x+w/2,y+9,txt,8,KRESKA,'text-anchor="middle"'),cls);
 const miniMapa=(p,hi=-1)=>grupa(obszary(p,hi),'','transform="translate(1 1) scale(.8)"');
 const foto=(src,etykieta,lot=false)=>{
  // Prawdziwy kadr istniejącego zrzutu pytania, bez dodatkowych plików obrazu.
  const y=lot?-41:-49;
  return `<svg x="3" y="3" width="94" height="46" viewBox="0 0 94 46" overflow="hidden"><image href="podglad/${src}.webp" x="-1" y="${y}" width="96" height="177.2" preserveAspectRatio="none"/></svg>`+rect(3,3,94,46,'none',5)+bar(etykieta,true);
 };
 const euStars=Array.from({length:12},(_,i)=>{const a=i*Math.PI/6,x=18+3.45*Math.sin(a),y=20-3.45*Math.cos(a);return '<path d="M0 -.85 .25 -.25 .9 -.25 .4 .15 .55 .8 0 .4 -.55 .8 -.4 .15 -.9 -.25 -.25 -.25Z" fill="#ffda40" transform="translate('+x.toFixed(2)+' '+y.toFixed(2)+')"/>';}).join("");
 const tablica=(txt)=>rect(9,11,82,28,'#fffdfb',4)+`<path d="M13 13h12v24H13q-2 0-2-2V15q0-2 2-2" fill="#003399"/>`+euStars+t(18,32,'PL',6,'white','text-anchor="middle"')+t(57,30,txt,19,'#171717','text-anchor="middle"');
 const karta=(x,y,n,val)=>grupa(rect(x,y,30,43,'#f5e2a8',4)+t(x+15,y+12,val,11,ZIELEN,'text-anchor="middle"')+rect(x+5,y+18,20,12,'#d7e8d0',2)+t(x+15,y+38,n,6,KRESKA,'text-anchor="middle"'));
 const trasa=()=>`<path d="M15 22v35" stroke="#9db38b" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M15 22v35" stroke="${NIEB}" stroke-width="3" stroke-linecap="round" stroke-dasharray="140" fill="none" class="mk-rysuj"/>${[[22,'Gdańsk'],[39,'Toruń'],[56,'Łódź']].map(([y,n])=>`<circle cx="15" cy="${y}" r="4.5" fill="${ZLOT}" stroke="${KRESKA}" stroke-width="1.5"/>${t(26,y+3,n,8)}`).join('')}`;
 const miniatury={
  'wyzwanie.html?tryb=turniej':()=>rect(12,6,76,15,'#dbe8c7')+t(19,17,'5 pytań',10)+pole(8,28,40,'Herby','mk-wybor')+pole(52,28,40,'Mapy','mk-wybor mk-pozniej')+pole(8,44,40,'Rzeki')+pole(52,44,40,'Start','mk-wybor'),
  'gdzie.html':()=>miniMapa(MAPA_WOJ)+pin(PUNKT_TYCHY[0]*.8+1,PUNKT_TYCHY[1]*.8+1)+ok(88,16)+bar('Tychy',true),
  'zdjecie.html':()=>foto('zdjecie','Nazwa miasta…',true),
  'miasto.html':()=>foto('miasto','Nazwa miasta…'),
  'miasta.html':()=>rect(7,7,86,9,'#d7e8c2',4)+`<rect x="7" y="7" width="86" height="9" rx="4" fill="${ZLOT}" class="mk-czas"/>`+pole(8,22,82,'Warszawa')+pole(8,37,82,'Kraków')+grupa(pole(8,52,82,'Łódź'),'mk-dopisz')+ok(84,58),
  'tablice.html':()=>grupa(tablica('ST'),'mk-zmiana-a')+grupa(tablica('PO'),'mk-zmiana-b')+pole(6,48,42,'Tychy','mk-wybor mk-pierwszy')+pole(52,48,42,'Poznań','mk-wybor mk-pozniej'),
  'kluby.html':()=>rect(30,5,40,38,'#f8f6e8')+img(35,8,30,32,'kluby/gks-tychy.webp')+pole(6,48,42,'Tychy','mk-wybor')+pole(52,48,42,'Opole')+ok(85,10),
  'herb.html':()=>rect(30,4,40,40,'#f3eddb')+grupa(img(35,8,30,32,'herby/tychy.webp'),'mk-herb-a')+grupa(img(35,8,30,32,'herby/katowice.webp'),'mk-herb-b')+pole(6,48,42,'Tychy','mk-wybor mk-pierwszy')+pole(52,48,42,'Katowice','mk-wybor mk-pozniej'),
  'konturowka.html':()=>rect(4,4,58,43,'#e3edd6')+grupa(obszary(MAPA_WOJ)+`<path d="${WISLA_MAP}" stroke="${NIEB}" stroke-width="3.6" fill="none" class="mk-skresl"/>`,'','transform="translate(4 4) scale(.62)"')+rect(5,50,90,16,'#406648')+t(13,61,'Wisła',8,'#fff')+t(57,61,'Odra',8,'#fff')+`<path d="M12 57h24" stroke="${ZLOT}" stroke-width="2" stroke-linecap="round" class="mk-skresl"/>`+ok(84,21),
  'rzeki.html':()=>`<path d="${WISLA}" stroke="#b2cfda" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="${WISLA}" stroke="${NIEB}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="none" stroke-dasharray="140" class="mk-rysuj"/>`+pole(58,10,37,'Wisła','mk-wybor')+pole(58,25,37,'Odra')+ok(79,50),
  'wiecej.html':()=>rect(8,8,40,40,'#e8ead7')+rect(52,8,40,40,'#e8ead7')+t(28,18,'Tychy',8,KRESKA,'text-anchor="middle"')+t(72,18,'Katowice',8,KRESKA,'text-anchor="middle"')+rect(24,33,8,12,NIEB,2)+rect(68,23,8,22,NIEB,2)+grupa(rect(53,8,38,40,'none',5,'stroke-width="2.5" class="mk-wybor"'))+bar('Większa ludność?',true),
  'ksztalt.html?rodzaj=p':()=>grupa(path(KSZTALT_P,'#9cc085'),'mk-stuk')+ok(86,15)+bar('Powiat?',true),
  'ksztalt.html?rodzaj=g':()=>grupa(path(KSZTALT_G,'#9cc085'),'mk-stuk')+ok(86,15)+bar('Gmina?',true),
  'slepa.html':()=>miniMapa(OKOLICA_P,1)+ok(87,15)+bar('Wskaż powiat',true),
  'slepa.html?tryb=g':()=>miniMapa(OKOLICA_G,1)+ok(87,15)+bar('Wskaż gminę',true),
  'sasiedzi.html':()=>grupa(path(OKOLICA_S[0],ZLOT)+path(OKOLICA_S[1],'#9cc085'),'mk-stuk')+grupa(rect(60,12,32,14,'#dcf0d7')+t(76,22,'Tak',9,KRESKA,'text-anchor="middle"'),'mk-wybor')+pole(60,29,32,'Nie')+ok(86,51),
  'powiaty.html':()=>miniMapa(OKOLICA_P,1)+rect(7,52,86,13,'#fff')+t(12,61,'wołomiński',8)+grupa(`<path d="M57 5v43" stroke="#fff8e7" stroke-width=".8"/>`)+ok(88,56),
  'wyzwanie.html?tryb=mini&gra=o':()=>rect(4,6,92,28,'#fffdf3')+t(50,17,'F. Nowowiejski',9,KRESKA,'text-anchor="middle"')+t(50,28,'Kompozytor',8,NIEB,'text-anchor="middle"')+pole(6,43,42,'Barczewo','mk-wybor')+pole(52,43,42,'Elbląg')+ok(86,62),
  'wyzwanie.html?tryb=mini&gra=y':()=>miniMapa(MAPA_WOJ)+pin(37,36)+bar('Wskaż zabytek',true),
  'wyzwanie.html?tryb=mini&gra=a':()=>rect(4,6,92,26,'#fffdf3')+t(50,17,'Opactwo',9,KRESKA,'text-anchor="middle"')+t(50,27,'w Kołbaczu',9,KRESKA,'text-anchor="middle"')+pole(6,41,43,'gryfiński','mk-wybor')+pole(51,41,43,'policki')+ok(85,60),
  'wyzwanie-znajomego.html':()=>maska(8,18,30)+maska(63,18,30)+rect(38,25,24,17,'#e9c34d')+t(50,36,'5?',10,KRESKA,'text-anchor="middle"')+grupa(`<path d="M32 13h39l-7-5m7 5-7 5M69 56H30l7-5m-7 5 7 5" fill="none" stroke="${NIEB}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`,'mk-przelot'),
  'podboj.html':()=>obszary(OKOLICA_S,3,'#aec78f')+grupa(path(OKOLICA_S[0],ZLOT),'mk-podboj')+grupa(maska(45,28,25),'mk-stuk')+ok(87,15),
  'karta-w-ciemno.html':()=>grupa(karta(12,13,'TYCHY','83'),'mk-przelot')+grupa(karta(58,13,'KATOWICE','92'),'mk-stuk')+t(50,39,'VS',10,KRESKA,'text-anchor="middle"')+ok(87,10),
  'cieplo.html':()=>miniMapa(MAPA_WOJ)+`<circle cx="35" cy="31" r="10" stroke="#e55b42" stroke-width="1.5" fill="#ee785e" opacity=".8" class="mk-puls"/>`+`<circle cx="50" cy="40" r="7" stroke="#b58a25" stroke-width="1.5" fill="${ZLOT}"/>`+bar('Coraz cieplej…'),
  'strzal.html':()=>rect(8,5,84,7,'#ccddc1')+`<rect x="8" y="5" width="84" height="7" rx="3" fill="${ZLOT}" class="mk-czas"/>`+rect(8,18,84,18,PAPIER)+t(50,30,'Prawda?',10,KRESKA,'text-anchor="middle"')+pole(8,43,40,'TAK','mk-wybor')+pole(52,43,40,'NIE')+ok(84,61),
  'lancuch.html':()=>pole(9,6,64,'Warszawa')+`<path d="M19 19v4h15" stroke="${NIEB}" stroke-width="2" fill="none"/>`+pole(25,26,64,'Augustów','mk-wybor')+grupa(t(50,57,'Łańcuch nazw',9,NIEB,'text-anchor="middle"'),'mk-dopisz'),
  'trasa.html?trening=1':()=>obszary(OKOLICA_P,0)+grupa(path(OKOLICA_P[1],'#9cc085')+path(OKOLICA_P[7],'#9cc085'),'mk-podboj')+ok(86,11),
  'memory.html':()=>[ [8,7],[37,7],[66,7],[8,37],[37,37],[66,37] ].map(([x,y],i)=>rect(x,y,25,26,'#d8483d',4)+(i===1||i===4?grupa(rect(x,y,25,26,'#fff8e7')+img(x+4,y+3,17,20,'herby/tychy.webp'),'mk-memory'):maska(x+4,y+4,17))).join('')+ok(85,58),
  'podroz.html':()=>rect(4,4,92,62,'#dbe9ca',6)+trasa()+rect(63,7,28,13,'#fff8e7',4)+t(77,16,'A1',9,KRESKA,'text-anchor="middle"')+ok(84,56)
 };
 function miniatura(key){const z=miniatury[key];return z?`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 70" aria-hidden="true" focusable="false">${rect(1,1,98,68,'#f0ebd8',7)}${z()}</svg>`:'';}
 const KARTY=new Set(["herb.html","ksztalt.html?rodzaj=g","slepa.html?tryb=g","cieplo.html"]);
 const KEY="atlas-gry-katalog-v1",VIEW="atlas-gry-widok-v1",MAX_RECENT=12;
 const norm=v=>String(v||"").toLocaleLowerCase("pl").replace(/ł/g,"l").normalize("NFD").replace(/[\u0300-\u036f]/g,"");
 function items(v){return [...new Set((Array.isArray(v)?v:[]).filter(k=>Object.hasOwn(GRY,k)))];}
 function read(s){let o={};try{o=JSON.parse(s||"{}")||{};}catch(e){}return {favorite:items(o.favorite),recent:items(o.recent).slice(0,MAX_RECENT)};}
 function favorite(s,k){if(!Object.hasOwn(GRY,k))return s;return {...s,favorite:s.favorite.includes(k)?s.favorite.filter(x=>x!==k):[...s.favorite,k]};}
 function recent(s,k){if(!Object.hasOwn(GRY,k))return s;return {...s,recent:[k,...s.recent.filter(x=>x!==k)].slice(0,MAX_RECENT)};}
 function matches(row,q,mode,s){
  if(mode==="favorite"&&!s.favorite.includes(row.key)||mode==="recent"&&!s.recent.includes(row.key))return false;
  const hay=norm([row.name,row.category,...(GRY[row.key]||[])].join(" "));
  return norm(q).trim().split(/\s+/).every(t=>hay.includes(t));
 }
 function readView(s){let o={};try{o=JSON.parse(s||"{}")||{};}catch(e){}return {mode:["all","favorite","recent"].includes(o.mode)?o.mode:"all",query:typeof o.query==="string"?o.query.slice(0,200):"",key:typeof o.key==="string"&&Object.hasOwn(GRY,o.key)?o.key:""};}
 // Prawdziwy rzut wybiera jedną z sześciu kategorii z istniejącego silnika Saga.
 // Dialog po zamknięciu nie zostawia timeoutu ani operacji na odpiętym DOM.
 function setupDice(main,remember){
  const button=main.querySelector("#katalog-rzut"),categories=glob.Saga?.KOSTKA;
  if(!button||categories?.length!==6)return;
  const dialog=document.createElement("dialog");dialog.className="katalog-rzut-dialog";dialog.setAttribute("aria-label","Losuj kategorię gry");
  const rotations=["rotateY(0deg)","rotateY(-90deg)","rotateY(-180deg)","rotateY(90deg)","rotateX(-90deg)","rotateX(90deg)"];
  const faces=["translateZ(56px)","rotateY(90deg) translateZ(56px)","rotateY(180deg) translateZ(56px)","rotateY(-90deg) translateZ(56px)","rotateX(90deg) translateZ(56px)","rotateX(-90deg) translateZ(56px)"];
  const icons=['<path d="M2 5l6-3 8 3 6-3v17l-6 3-8-3-6 3zM8 2v17M16 5v17"/>','<rect x="2" y="4" width="20" height="16" rx="3"/><circle cx="8" cy="9" r="2"/><path d="m3 17 6-6 4 4 4-6 5 8"/>','<path d="M4 3h16v10c0 6-8 9-8 9s-8-3-8-9zM8 11l3 3 5-6"/>','<path d="m3 9 5-6 7 3 6-2 1 11-7 7-5-5-7 2zM8 3l2 14M15 6v16"/>','<path d="M4 20v-6h4v6M10 20V9h4v11M16 20V3h4v17"/>','<path d="M3 4c18 0 6 8 18 8M3 12c18 0 6 8 18 8"/>'];
  dialog.innerHTML='<header><b>Rzuć kostką</b><button type="button" class="rzut-zamknij" aria-label="Zamknij">×</button></header><div class="rzut-scena" aria-hidden="true"><div class="rzut-kostka">'+categories.map((k,i)=>'<div class="rzut-sciana" style="transform:'+faces[i]+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+icons[i]+'</svg><span>'+k.nazwa+'</span></div>').join("")+'</div></div><p class="rzut-wynik" role="status" aria-live="polite"></p><a class="pole rzut-graj" hidden>Graj</a><button type="button" class="pole rzut-ponow" hidden>Rzuć jeszcze raz</button>';
  document.body.append(dialog);
  const cube=dialog.querySelector(".rzut-kostka"),result=dialog.querySelector(".rzut-wynik"),play=dialog.querySelector(".rzut-graj"),again=dialog.querySelector(".rzut-ponow");
  let timer=0;
  function roll(){
   clearTimeout(timer);
   const i=Math.floor(Math.random()*categories.length),k=categories[i],reduce=glob.matchMedia("(prefers-reduced-motion: reduce)").matches;
   play.hidden=again.hidden=true;result.textContent="Rzucam…";
   cube.style.transition="none";cube.style.transform="none";void cube.offsetWidth;cube.style.transition="";
   cube.style.transform=(reduce?"":"rotateX(720deg) rotateY(1080deg) ")+rotations[i];
   const finish=()=>{if(!dialog.open)return;result.textContent=k.nazwa+"!";play.href="wyzwanie.html?tryb=kostka&kat="+encodeURIComponent(k.id);play.textContent="Graj: "+k.nazwa;play.hidden=again.hidden=false;};
   if(reduce)finish();else timer=setTimeout(finish,1450);
  }
  button.hidden=false;button.addEventListener("click",()=>{dialog.showModal();roll();});
  again.addEventListener("click",roll);dialog.querySelector(".rzut-zamknij").addEventListener("click",()=>dialog.close());
  dialog.addEventListener("close",()=>{clearTimeout(timer);button.focus();});
  play.addEventListener("click",remember);
 }
 function init(){
  const main=document.querySelector("#katalog-gier"),panel=main?.querySelector(".katalog-panel");if(!panel)return;
  const recentGrid=main.querySelector(".katalog-ostatnie");
  const input=main.querySelector("#gry-szukaj"),clear=main.querySelector(".katalog-wyczysc"),status=main.querySelector("#gry-wyniki"),empty=main.querySelector(".katalog-pusto");
  let view=null;try{if(new URLSearchParams(location.search).get("powrot")==="1")view=readView(sessionStorage.getItem(VIEW));}catch(e){}
  // Ruch działa wyłącznie w widocznej części katalogu. Brak IO = statyczny podgląd.
  const obserwator=typeof IntersectionObserver!=="undefined"?new IntersectionObserver(es=>es.forEach(e=>e.target.classList.toggle("mk-widoczna",e.isIntersecting)),{root:main,threshold:.10}):null;
  const widocznosc=()=>main.classList.toggle("mk-pauza",document.hidden);
  document.addEventListener("visibilitychange",widocznosc);widocznosc();
  let raw=null;try{raw=localStorage.getItem(KEY);}catch(e){}let state=read(raw),mode="all",rows=[],groups=[],group=null;
  const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(state));}catch(e){}};
  const saveView=key=>{try{sessionStorage.setItem(VIEW,JSON.stringify(readView(JSON.stringify({mode,query:input.value,key}))));}catch(e){}};
  const star='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 2.8 5.7 6.3.9-4.6 4.5 1.1 6.3-5.6-3-5.6 3 1.1-6.3L3 9.6l6.3-.9Z"/></svg>';
  function setStar(row){const f=state.favorite.includes(row.key);row.button.setAttribute("aria-pressed",String(f));row.button.setAttribute("aria-label",(f?"Usuń z ulubionych: ":"Dodaj do ulubionych: ")+row.name);row.button.title=f?"Usuń z ulubionych":"Dodaj do ulubionych";}
  function add(a,category){
   const key=a.getAttribute("href");if(!Object.hasOwn(GRY,key))return null;
   const title=a.querySelector("b"),name=title?.textContent.trim();if(!name)return null;
   // Osobny przycisk poza linkiem: kliknięcie gwiazdki nigdy nie uruchamia gry.
   const mark=document.createComment("kafel "+key),cell=document.createElement("div");cell.className="katalog-kafel";if(key==="podboj.html")cell.classList.add("katalog-glowna");a.before(mark,cell);cell.append(a);
   const mini=miniatura(key),stara=a.querySelector(":scope > .ico,:scope > svg");
   if(mini&&stara){const podglad=document.createElement("span");podglad.className="miniatura-kafla";podglad.setAttribute("aria-hidden","true");podglad.innerHTML=mini;stara.replaceWith(podglad);obserwator?.observe(podglad);}
   const staryTekst=title.parentElement!==a?title.parentElement:null;
   const d=a.querySelector("small")||document.createElement("small");d.className="katalog-opis";d.textContent=GRY[key][0];
   const t=document.createElement("span");t.className="katalog-tekst";
   (staryTekst||title).before(t);t.append(title,d);if(staryTekst)staryTekst.remove();
   if(KARTY.has(key)){const badge=document.createElement("span");badge.className="katalog-karty";badge.textContent="Karty gmin";title.parentNode.append(badge);}
   const play=document.createElement("span");play.className="katalog-graj";play.setAttribute("aria-hidden","true");play.innerHTML='Graj <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10h11m-5-5 5 5-5 5"/></svg>';a.append(play);
   const button=document.createElement("button");button.className="katalog-gwiazda";button.type="button";button.innerHTML=star;cell.append(button);
   const row={key,name,category,cell,button,mark};rows.push(row);setStar(row);
   button.addEventListener("click",()=>{state=favorite(state,key);save();setStar(row);render();if(row.cell.hidden)(rows.find(r=>!r.cell.hidden)?.button||panel.querySelector("[data-tryb=favorite]")).focus();});
   const remember=()=>{state=recent(state,key);save();saveView(key);};
   a.addEventListener("click",remember);a.addEventListener("auxclick",e=>{if(e.button===1)remember();});
   return row;
  }
  for(const el of [...main.children]){
   if(el.classList.contains("naglowek")){group={heading:el,category:el.textContent.trim(),rows:[],blocks:[]};groups.push(group);}
   else if(el.classList.contains("siatka")&&el!==recentGrid){
    const rr=[...el.querySelectorAll("a[href]")].map(a=>add(a,group?.category||"")).filter(Boolean);
    if(group&&rr.length){group.rows.push(...rr);group.blocks.push({el,rows:rr});}
   }else if(el.matches("a.pole")){
    const rr=add(el,el.dataset.kategoria||group?.category||"Własna gra");
    if(rr&&group)group.rows.push(rr);
   }
  }
  const learning=main.querySelector(".trening-skrot");if(learning)learning.addEventListener("click",()=>saveView(""));
  const knowledge=groups.find(g=>g.category==="Wiedza");
  // Linki do wiedzy są celowo poza licznikiem gier i ulubionymi.
  if(knowledge){knowledge.grid=main.querySelector(".katalog-wiedza");knowledge.links=[...main.querySelectorAll('a[href="encyklopedia.html"],a[href^="https://xoogklastry.github.io/plots/"]')];}
  function render(){
   const q=input.value,n=rows.filter(r=>matches(r,q,mode,state));const visible=new Set(n);
   rows.forEach(r=>{if(r.cell.parentNode===recentGrid)r.mark.parentNode.insertBefore(r.cell,r.mark.nextSibling);r.cell.hidden=!visible.has(r);});
   recentGrid.hidden=mode!=="recent"||!n.length;
   if(mode==="recent"){for(const k of state.recent){const r=n.find(x=>x.key===k);if(r)recentGrid.append(r.cell);}}
   const all=mode==="all"&&!q.trim();
   groups.forEach(g=>{g.heading.hidden=g.links?!all:mode==="recent"||!g.rows.some(r=>visible.has(r));g.blocks.forEach(b=>b.el.hidden=mode==="recent"||!b.rows.some(r=>visible.has(r)));g.links?.forEach(a=>a.hidden=!all);if(g.grid)g.grid.hidden=!all;});
   if(learning)learning.hidden=!all;
   clear.hidden=!q;status.textContent=n.length+" z "+rows.length+" gier";
   empty.hidden=n.length>0;
   if(!n.length){empty.querySelector("b").textContent=mode==="favorite"&&!q?"Nie masz jeszcze ulubionych":mode==="recent"&&!q?"Nie otwierano jeszcze gier":"Nie znaleziono pasującej gry";empty.querySelector("small").textContent=mode==="favorite"&&!q?"Dotknij gwiazdki przy wybranej grze.":mode==="recent"&&!q?"Gry otwarte z tego katalogu pojawią się tutaj.":"Spróbuj innego hasła lub wróć do wszystkich gier.";}
  }
  const change=m=>{mode=m;panel.querySelectorAll("[data-tryb]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.tryb===mode)));render();};
  panel.querySelectorAll("[data-tryb]").forEach(b=>b.addEventListener("click",()=>change(b.dataset.tryb)));
  input.addEventListener("input",render);clear.addEventListener("click",()=>{input.value="";input.focus();render();});
  empty.querySelector("button").addEventListener("click",()=>{input.value="";change("all");input.focus();});
  // back/forward cache może przywrócić kartę po otwarciu gry
  glob.addEventListener("pageshow",()=>{try{const v=localStorage.getItem(KEY);if(v!==null)state=read(v);}catch(e){}rows.forEach(setStar);render();});
  setupDice(main,()=>saveView(""));panel.hidden=false;if(view){input.value=view.query;change(view.mode);const row=rows.find(r=>r.key===view.key&&!r.cell.hidden);if(row){
    // start.js odsłania główną część dopiero po DOMContentLoaded; wcześniej focus nie działa.
    const root=document.documentElement,focus=()=>requestAnimationFrame(()=>{
     if(row.cell.hidden||!row.cell.isConnected||!["BODY","HTML"].includes(document.activeElement?.tagName))return;
     row.cell.querySelector("a")?.focus({preventScroll:true});row.cell.scrollIntoView({block:"nearest",behavior:"instant"});
    });
    if(root.classList.contains("zp-start")){const observer=new MutationObserver(()=>{if(!root.classList.contains("zp-start")){observer.disconnect();focus();}});observer.observe(root,{attributes:true,attributeFilter:["class"]});}else focus();
   }}else render();
 }
 const API={GRY,norm,read,favorite,recent,matches,MAX_RECENT,readView,miniatura};
 if(typeof module!=="undefined")module.exports=API;
 else if(glob.document)init();
})(typeof window!=="undefined"?window:globalThis);

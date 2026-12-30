# Polski Atlas: Podbój – Królestwa (eksperyment lokalny)

Wejście: `podboj.html` → Królestwa → `gospodarka.html`. Rozgrywka testowa jednoosobowa: osobny stan `pa-krolestwa-sandbox-v1` w przeglądarce. Nie ładuje logowania ani rankingu, nie wywołuje RPC; nie zmienia powiatów, walut, kart i wyników właściwej gry. Przyciski czasu i symulacji quizu dotyczą wyłącznie demonstracji. Budowa i rekrutacja są natychmiastowe; ceny, ciężar wypraw, produkcja i boty nadal wymagają wyważenia.

* Mapa: oryginalne `powiaty-lekkie.json`, `woj-lekkie.json`, rzutowanie, obrysy i zoom z `wspolne.js` (f3363ce). Pionki korzystają z `PodbojPionki`, `PodbojPlansza`, `PodbojSceny` i rzeczywistej lokalnej garderoby (tylko odczyt). Kosmetyki sklepu istnieją wyłącznie na serwerze i nie są odczytywane.
* Indeksy zasobów: agregaty Atlasu dla 2479 gmin, pełne 380 powiatów; MIDAS PIG (udokumentowane złoża / zarejestrowane obszary górnicze, nie potwierdzona eksploatacja). Źródła, definicje i parametry w `resources.json`.
* Cztery szczegółowe mapy (2408, 2410, 2414, 2477): GUGiK BDOT10k, NMT, granice PRG w EPSG:2180; punkty budynków są hipotetycznymi punktami gry w maskach pokrycia. Dla innych powiatów tylko rzeczywiste kontury i indeksy, bez fikcyjnego podkładu. Manifest: `maps.json`.
* Ikony: [Game-icons.net](https://game-icons.net/), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/); pełna atrybucja i zmiany w `econ-icons-LICENSE.md`. Czcionki: Bungee/Rubik (OFL), teksty licencji w `licenses/`. TopoJSON używa istniejącej biblioteki gry.

Do uruchomienia multiplayer: serwerowe wyceny i walidacja kosztów, czasu, własności, sald, kolejki, limitów, obrony, tarczy, rzadkich zasobów, twierdz/stolic; transakcje, RLS, idempotencja, uwierzytelnienie i migracja po oddzielnej akceptacji. Ten tryb nie wdraża tych zależności.

Testy: `node --test tests/gospodarka-*.test.cjs`. Interaktywny test ręczny: serwuj katalog repo przez HTTP, otwórz Podbój, przejdź do Królestw, sprawdź 380 powiatów, przybliż/oddal, wybierz Tychy i wróć do Pszczyny, w Armii zrekrutuj 3 jednostki; przeładuj i sprawdź postęp. W trybie demonstracyjnym DevTools powinien pokazać wyłącznie żądania statycznych plików i zapis osobnego klucza. Testowane w Chromium 360, 390 i 1280 px, nie na fizycznym Androidzie.

# Malowana plansza i nagrody

Plansza używa 64 ilustracji rastrowych wygenerowanych z AI: cztery przezroczyste atlasy WebP i tekstury łąki oraz morza. Prostokąty kadrowania są w `krainy-grafiki.json`; `krainy.js` zachowuje wektorowy fallback. Dekoracje mają osobne animacje CSS, a tryb ograniczenia ruchu je wyłącza. Polandball ma kołowy obrys i maskę.

## Zasady

- Jedna gra z herbami gmin wszystkich trzech typów. Identyfikator TERYT rozróżnia gminy o tej samej nazwie. Powiaty nie są dodawane drugi raz. Do pytań trafiają rekordy mające dostępny herb i współrzędne (2039 w obecnej bazie).
- Każde 10 różnych poprawnie wymienionych miast w rundzie daje natychmiast 1 żeton.
- Każde z trzech zadań dnia daje jedną losową kartę gminy w paczce, bez pobrania żetonów. Wyzwanie wymaga ukończenia zestawu; miasto zakończenia próby (trafienie lub wykorzystanie sześciu prób); gmina odgadnięcia celu. Trening i poddanie nie dają dziennej paczki.
- `karty-dzienne-v1` zapisuje nagrodę raz na typ zadania i dzień. Ponowne otwarcie wyniku nie nalicza jej ponownie. Zapis poddania Gminy dnia uniemożliwia wpisanie ujawnionego rozwiązania po odświeżeniu.

## Weryfikacja

`node --test tests/*.test.cjs`

Dodatkowo sprawdzono w Chromium: 16 krain przy szerokościach 360, 390 i 430 px, otwieranie poziomu, kołowy kształt pionka, zasłonięcie zablokowanej krainy, brak błędów JavaScript oraz nagrodę za Gminę dnia, brak nagrody za poddanie/trening i brak duplikatu po odświeżeniu.

## Motywy regionalne — dopracowanie ilustracji

Każda plansza jest malowaną kompozycją charakterystycznych krajobrazów i motywów województwa, nie mapą drogową ani odwzorowaniem rzeczywistego sąsiedztwa obiektów. Przejrzano zestaw wszystkich 16 teł. Pomorskie zachowuje portowy Żuraw, zabudowę i motywy kaszubskie; zachodniopomorska plansza wyróżnia się własnymi obiektami zamiast identycznej, fantazyjnej latarni.

**Zachodniopomorskie:** dwa miejscowe motywy zostały namalowane na istniejącej ilustracji: Stawa Młyny w Świnoujściu (biała wieża z czarną podstawą i charakterystycznymi nieruchomymi ażurowymi skrzydłami) i latarnia morska w Niechorzu (jasny ośmiokątny trzon z pionowymi ceglanymi pasami i połączony z nim murowany dom latarników). Są to stylizowane ilustracje, nie fotografie. Zostają oryginalny klif, wydmy, łódź rybacka, molo z mewą, cała ścieżka i współrzędne sześciu pól. Nie zmieniono pozostałych 15 teł. Zmiana dotyczy tylko dwóch lokalnych fragmentów `grafiki/plansza/zachodniopomorskie.webp` (597 × 1129 px); przy ponownym generowaniu teł z pierwotnych plansz trzeba zachować obecną retuszowaną wersję.

Źródła do identyfikacji obiektów:
- [Miasto Świnoujście — Stawa Młyny](https://www.swinoujscie.pl/artykul/swinoujscie-najbardziej-romantycznym-miejscem-na-pomorzu-zachodnim), opis formy znaku i jego położenia.
- [Gmina Rewal — karta gminnej ewidencji zabytków latarni w Niechorzu](https://bip.rewal.pl/pliki/rewal/zalaczniki/8076/niechorze_ul._polna_30_-__latarnia_morska_i_ogrod.pdf), opis architektury oraz fotografia.

**Śląskie (28.12.2026):** do istniejącego krajobrazu wprowadzono małą parkową polanę z tyską „Żyrafą” (Pomnikiem Walki i Pracy z 1975 r.). Nowa malowana ilustracja ma charakterystyczne dwie rozchylone dolne podpory, grupę postaci w patynowanym brązie, smukłe jasne pylony i orła na szczycie. Kształt oparto na [opisie i fotografii Urzędu Miasta Tychy](https://umtychy.pl/101021-tychy-pomnik-walki-i-pracy-zyrafa); zdjęcie jest wyłącznie referencją, nie wykorzystano go jako tekstury. Lokalny retusz wykonano na lewej stronie tła (poza ścieżką i polami), zachowując obecną kompozycję, górniczy szyb, Spodek, familoki i wszystkie współrzędne. Tło ma nadal 483 × 1383 px. Wersja pliku: v=3.

**Śląskie – podróż południe–północ (28.12.2026):** dolna część tła została namalowana na nowo zgodnie z koncepcją Dawida. Od dołu: łagodne górskie grzbiety Beskidów, Bielsko-Biała z neorenesansowym ratuszem i pomnikiem Bolka i Lolka wraz z globusem, neobarokowy zamek w Pszczynie, zameczek myśliwski w Promnicach nad Jeziorem Paprocańskim, dalej dotychczasowe Tychy (Żyrafa), familoki, szyb i Spodek. To ilustracyjna kompozycja trasy, nie odwzorowanie rzeczywistych odległości. Wykorzystano cztery referencje brył/monumentu, bez wklejania fotografii: [ratusz](https://commons.wikimedia.org/wiki/File:Bielsko-Bia%C5%82a_Town_Hall_2018.jpg), [pomnik Bolka i Lolka](https://commons.wikimedia.org/wiki/File:Bielsko-Bia%C5%82a_Bolek_i_Lolek_1.jpg), [zamek w Pszczynie](https://commons.wikimedia.org/wiki/File:Zamek_w_Pszczynie_od_parku_h693d.JPG), [Promnice](https://commons.wikimedia.org/wiki/File:Promnice_-_Zameczek_My%C5%9Bliwski_Hochberg%C3%B3w_01.jpg); opis zameczku według [Muzeum Zamkowego](https://zamek-pszczyna.pl/promnice/o-promnicach/). Pomnik postaci jest motywem rzeczywistej przestrzeni publicznej, nie nową maskotką. Górna część ilustracji pozostaje bez zmian. Trzy dolne pola tej krainy dopasowano do nowej ścieżki, wszystkie pozostałe pola, identyfikatory, zasady i postępy są bez zmian. Wymiary 483 × 1383 px, tło v=4 i współrzędne v=3.

# The Game: oddzielny build Cloudflare Pages

Dotychczasowe GitHub Pages pozostają bez zmian. Docelowo osobny origin `https://gra.polskiatlas.pl/` (nie /gra/ na originie Atlasu). Domeny i preview nie są jeszcze podłączone.

## Build
Cloudflare Pages → Import an existing Git repository → XOOGKlastry/Miasta-pl → main; Framework None, root repo, output `dist/gra`. Ustaw `NODE_VERSION=22` oraz `PA_PUBLIC_ORIGIN` na rzeczywiście przydzielony stały adres preview.

Preview: `node narzedzia/buduj-gre.cjs --adres "$PA_PUBLIC_ORIGIN" --preview`.
Domyślnie portal prowadzi do dotychczasowego Atlasu. Po weryfikacji nowego hosta można dodać `--atlas https://<rzeczywisty-host-portalu>`.
Docelowy build po testach: `node narzedzia/buduj-gre.cjs --adres https://gra.polskiatlas.pl --atlas https://polskiatlas.pl`.

Build nie wymaga sekretów. Kopiuje jawne zasoby runtime, sprawdza zasoby offline i limity, wyklucza narzędzia/SQL/testy, panel admina i jego przekierowanie. Dostosowuje własne adresy, odnośniki do Atlasu i metadane OG, zachowując query/hash. Preview ma noindex i robots.txt blokujący indeksację. Folder wyjściowy musi być nowy lub pusty.

Nie publikuj ogłoszenia o przeprowadzce przed testem logowania i przeniesienia postępów. [Instrukcja bezpieczeństwa przenosin](przenosiny-gry.md) zawiera dokładne redirect URL, ograniczenia profilu gościa i testy. Stary adres nadal musi działać. Instrukcja DNS, R2 i CORS jest w repo Atlasu w HOSTING.md.

// Działa offline, ale zawsze najpierw próbuje sieci, żeby poprawki docierały od razu.
// wersja testowa (/test/) ma własne pamięci podręczne i nie kasuje pamięci gry
const PREFIX = self.registration && self.registration.scope.includes("/test/") ? "test-" : "";
const CACHE = PREFIX + "polskoznawca-v170-miasta-krolestw";
const ASSETS = ["./wardrobe.js?v=2","./podglad/podroz.webp?v=1","./podglad/zdjecie.webp","./podglad/miasto.webp","./kluby/gks-tychy.webp","./gra-ikony.js?v=1","./gra-ikony.css?v=1","./gra-ikony.svg?v=1","./podroz.html","./podroz.js?v=3","./podroz-model.js?v=1","./podroz.css?v=2","./podroz-dane.json?v=1","./paszport.html","./paszport.js?v=1","./paszport.css?v=1","./paszport-herby.json?v=1","./plansza-zywa.js?v=3","./plansza-zywa.css?v=3","./plansza-ikony.svg?v=1","./gablota-model.js?v=5","./gablota.js?v=7","./gablota.css?v=6","./wyzwanie-znajomego.html","./wyzwanie-znajomego-model.js?v=1","./wyzwanie-znajomego.js?v=1","./wyzwanie-znajomego.css?v=1","./kolekcja.js?v=1","./kolekcja.css?v=1","./waluty.svg?v=1","./powtorka.html","./powtorka-model.js?v=1","./powtorka.css?v=1","./powtorka.js?v=1","./gminy.topojson?v=17","./telemetria.js?v=3","./telemetria.js?v=3&lokalne=1","./pierwsze-kroki.js?v=5","./wstep.js?v=19","./wstep-podboj-ekonomia.js?v=1","./wstep-podboj-ekonomia.css?v=1","./wstep-paczka.js?v=1","./wstep-paczka.css?v=1","./herby/tychy.webp","./herby/katowice.webp","./podglad.js?v=1","./karty-dane.json","./karty-v4.css","./login-ui.css?v=2","./konto-ui.css?v=1","./konto-nav.css","./karta-w-ciemno.html","./karta-w-ciemno.js?v=20","./karta-w-ciemno-zasady.js?v=6","./karta-w-ciemno.css","./online-config.js", "./online.js?v=13", "./ranking-nick.js?v=1", "./walka.js?v=8", "./ranking-spolecznosc.js?v=9", "./ranking-spolecznosc.css?v=7", "./logowanie.html", "./przenosiny.js?v=1", "./ranking.html", "./podboj.html", "./trasa.html", "./trasa-logika.js?v=2", "./miasta-etykiety.json?v=1", "./podboj-plansza.js?v=1","./podboj.js?v=15", "./podboj.css?v=6", "./podboj-pytania.js?v=5", "./odkrycia-pytania.js?v=2", "./odkrycia.json", "./podboj-gra.js?v=12","./gospodarka/quiz-ticket.js?v=1", "./podboj-pionki.js?v=4", "./podboj-pionki.css?v=2", "./podboj-pionki.svg?v=1","./podboj-sceny.js?v=2","./podboj-sceny.css?v=2","./podboj-flagi.svg?v=1","./podboj-sklep.js?v=1","./podboj-sklep.css?v=1","./podboj-kontratak.js?v=1","./podboj-kontratak.css?v=1",
  "./", "./index.html", "./miasta.html", "./zdjecie.html", "./herb.html", "./herby-gmin.js?v=1", "./gdzie.html", "./ksztalt.html", "./odpowiedz-ruch.js?v=1", "./odpowiedz-ruch.css?v=1",
  "./wiecej.html", "./sasiedzi.html", "./dzis.html", "./wyzwanie.html", "./wynik-share.js?v=2", "./wynik-share.css?v=2", "./karty-share.js?v=1", "./szostka.html", "./cieplo.html", "./profil.html", "./saga.js?v=24", "./poziom.js?v=3", "./memory.html", "./strzal.html", "./karty.html", "./drogi.json?v=1", "./lancuch.html", "./grafiki/plansza/plansza.json?v=3", "./karty-geo.json", "./polandball.js?v=11", "./krainy.js?v=5", "./krainy-grafiki.json", "./malowana-plansza.css?v=8", "./grafiki/krainy/natura.webp", "./grafiki/krainy/wies.webp", "./grafiki/krainy/zabytki.webp", "./grafiki/krainy/przygoda.webp", "./grafiki/krainy/laka.webp", "./grafiki/krainy/morze.webp", "./ciekawostki.json", "./karty.js?v=52", "./instaluj.js?v=4", "./efekty.js?v=17", "./plansza.css?v=8", "./gry.html","./nawigacja-gier.js?v=4","./gry-katalog.js?v=10","./gry-katalog.css?v=6", "./plansza-formularze.css?v=2", "./naglowek.js?v=10","./naglowek.js?v=10&lokalne=1", "./codzienne.html", "./konto.js", "./pojedynek.html", "./kluby.html", "./encyklopedia.html", "./powiaty.html", "./rzeki.html", "./konturowka.html", "./konturowka.js?v=2", "./konturowka.css?v=2", "./konturowka.json?v=1", "./statystyki.html", "./slepa.html", "./miasto.html", "./turniej.html", "./tablice.html", "./tablice-plansza.css?v=8", "./tablice-app.js?v=4",
  "./tablice-app.js", "./tablice-powiaty.js", "./tablice-poland.js",
  "./wspolne.js?v=56","./wspolne.js?v=56&lokalne=1", "./wspolne.css?v=31", "./topojson-client.min.js?v=17", "./powiaty-lekkie.json?v=1", "./woj-lekkie.json?v=1",
  "./manifest.webmanifest", "./icon.svg?v=15", "./kulka.svg","./logo-gry.svg?v=1","./logo-gry-kompakt.svg?v=1","./stat-icons.svg?v=1","./logo-gry-static.svg?v=1", "./mapapolski.svg?v=1", "./przejscie.js?v=5", "./mapa-dane.js?v=2", "./mapa-dane.json", "./informacje.html", "./postep.js?v=3","./postep.js?v=3&lokalne=1", "./komputer.css?v=3", "./naglowek.css?v=7", "./ruch.css?v=1", "./ruch.js?v=1", "./start.js?v=3", "./fakty-karty.json"
];

self.addEventListener("install", e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => Promise.all(ASSETS.map(u => c.add(new Request(u, { cache: "reload" })).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE && k.startsWith(PREFIX + "polskoznawca-")).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Tylko znane dokumenty nawigacyjne: parametr trybu pozostaje w adresie,
 // a ze skrytki pobieramy ten sam dokument HTML bez parametrów. Żadne JS/dane.
 const QUERY_PAGES=["podroz.html","ksztalt.html","slepa.html","wyzwanie.html","trasa.html","gry.html","powtorka.html","wyzwanie-znajomego.html","paszport.html","profil.html"];
 function offlineNavigation(url){
   const path=QUERY_PAGES.find(p=>url.origin===location.origin&&url.pathname===new URL("./"+p,self.registration.scope).pathname);
   return path?caches.match("./"+path).then(hit=>hit||caches.match("./index.html")):caches.match("./index.html");
 }
 self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  const own = url.origin === location.origin;
  const img = url.hostname === "upload.wikimedia.org" || url.hostname === "commons.wikimedia.org";
  const kroj = url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com";
  if (!own && !img && !kroj) return;
  // plik z numerem wersji (?v=) nigdy się nie zmienia: od razu z pamięci, bez czekania na sieć
  const wersja = own && /\.(js|css)$/.test(url.pathname) && url.searchParams.has("v");
  if (own && !wersja) {
    e.respondWith(
      fetch(e.request, { cache: "no-cache" }).then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
        return res;
      }).catch(() => caches.match(e.request).then(hit => hit || (e.request.mode === "navigate" ? offlineNavigation(url) : Response.error())))
    );
    return;
  }
  e.respondWith(
    caches.match(e.request).then(hit => hit || fetch(e.request).then(res => {
      if (res.ok || (kroj && res.type === "opaque")) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return res;
    }))
  );
});

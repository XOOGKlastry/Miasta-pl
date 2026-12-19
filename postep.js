/* Postęp gracza na koncie: karty, gwiazdki, rekordy i statystyki z tej przeglądarki zapisane w Supabase.
   Bez zalogowania plik nic nie robi i niczego nie wysyła.
   Postep.synchronizuj()  – pobiera nowszy zapis z konta, scala z tym urządzeniem i odsyła wynik
   Postep.wyslij()        – wysyła zmiany z tego urządzenia
   Postep.scal(moje, konto) – scalanie dwóch zapisów (czysta funkcja, testy w tests/postep.test.cjs) */
(function(root){
  // tylko postęp i rekordy; nigdy sekret urządzenia, sesja, klucze admina ani pobrane dane
  const KLUCZE=new Set(["jokery","karty-zetony","karty-paczki","karty-paczki-czekaja","karty-widziane","karty-ogloszone","karty-zasady","karty-rekordy-v1","karty-nagrody-v1","karty-zestawy-v1","karty-dzienne-v1",
    "nauka-v1","monety-pkt","ciemno-ranking","lancuch-rekord","strzal-rekord","trasa-stat","szostka-stat","cieplo-stat","dzis-best","dzis-seria","seria-globalna","saga-v1","saga-s2","saga-sezon","walka-nagrody",
    "profil-v1","nick","ranking-profile","motyw","tabliceApp_v2","tabliceApp_allPlates_v1","tabliceApp_weekly_v1","tabliceApp_nick_v1"]);
  const WZORY=/^(?:[a-z]+-best-.{1,120}|memory-.{1,60}|wydarzenie-\d{4}-W\d{2}|(?:dzis|szostka|cieplo|trasa)-\d{4}-\d{2}-\d{2})$/;
  const dzienny=k=>/^(?:dzis|szostka|cieplo|trasa)-\d{4}-/.test(k);
  const nalezy=k=>KLUCZE.has(k)||WZORY.test(k);
  // wygląd i pseudonim: na nowym urządzeniu wygrywa to, co jest na koncie
  const ZKONTA=new Set(["profil-v1","nick","ranking-profile","motyw","tabliceApp_nick_v1"]);
  const json=s=>{try{return JSON.parse(s);}catch(e){return undefined;}};
  const obiekt=x=>x&&typeof x==="object"&&!Array.isArray(x);
  const data=s=>typeof s==="string"&&/^\d{4}-\d{2}-\d{2}/.test(s);

  function scalWartosc(a,b){
    if(a===undefined||a===null)return b;if(b===undefined||b===null)return a;
    if(typeof a==="number"&&typeof b==="number")return Math.max(a,b);
    if(typeof a==="boolean"&&typeof b==="boolean")return a||b;
    if(Array.isArray(a)&&Array.isArray(b)){const w=new Map();for(const x of [...b,...a])w.set(JSON.stringify(x),x);return [...w.values()];}
    if(obiekt(a)&&obiekt(b)){const w={...b};for(const k of Object.keys(a))w[k]=scalWartosc(a[k],b[k]);return w;}
    if(data(a)&&data(b))return a>b?a:b;
    return a;
  }
  // seria dni to para {dzień, liczba}: liczy się nowszy dzień, a nie największa liczba
  function scalSerie(a,b){const d=x=>String(Object.values(x).find(data)||"");return d(a)===d(b)?scalWartosc(a,b):d(a)>d(b)?a:b;}
  function scalTekst(k,a,b){
    if(a===b)return a;
    if(ZKONTA.has(k))return b;
    const x=json(a),y=json(b);
    if(typeof x==="number"&&typeof y==="number")return String(Math.max(x,y));
    if(dzienny(k)){ // rozgrywka dnia: skończona przed rozpoczętą, potem dłuższa; prób dwóch osób nie mieszamy
      const g=q=>obiekt(q)&&q.done?1:0;if(g(x)!==g(y))return g(x)?a:b;return a.length>=b.length?a:b;
    }
    if(k==="dzis-seria"&&obiekt(x)&&obiekt(y))return JSON.stringify(scalSerie(x,y));
    if(x&&y&&typeof x==="object"&&typeof y==="object")return JSON.stringify(scalWartosc(x,y));
    return a;
  }
  function scal(moje,konto){
    const w={};
    for(const k of new Set([...Object.keys(konto||{}),...Object.keys(moje||{})])){
      if(!nalezy(k))continue;
      const a=moje[k],b=konto[k];
      w[k]=a===undefined?b:b===undefined?a:scalTekst(k,a,b);
    }
    return w;
  }

  const L=root.localStorage;
  function zapisany(){const w={};if(!L)return w;for(let i=0;i<L.length;i++){const k=L.key(i);if(nalezy(k)){const v=L.getItem(k);if(v!==null&&v.length<400000)w[k]=v;}}return w;}
  const odcisk=o=>JSON.stringify(Object.keys(o).sort().map(k=>[k,o[k]]));
  function wpisz(o){let zmiana=false;for(const k of Object.keys(o))if(nalezy(k)&&L.getItem(k)!==o[k]){L.setItem(k,o[k]);zmiana=true;}return zmiana;}
  // po wylogowaniu i przy zmianie konta urządzenie zaczyna od czystej karty (zapis zostaje na koncie)
  function wyczysc(){for(const k of Object.keys(zapisany()))L.removeItem(k);["postep-stan","ranking-ja"].forEach(k=>L.removeItem(k));}

  const stan=()=>json(L.getItem("postep-stan")||"null")||{};
  const ustawStan=s=>L.setItem("postep-stan",JSON.stringify(s));
  const zalogowany=()=>!!L.getItem("online-session");
  const skrypt=(src)=>new Promise((ok,zle)=>{const s=root.document.createElement("script");s.src=src;s.onload=ok;s.onerror=()=>zle(Error("Brak połączenia"));root.document.head.appendChild(s);});
  async function gotowe(){if(!root.ONLINE_CONFIG)await skrypt("online-config.js");if(!root.Online)await skrypt("online.js?v=10");}

  let kolejka=Promise.resolve(),ostatni="";
  const poKolei=f=>(kolejka=kolejka.catch(()=>{}).then(f));
  /* Zwraca true, gdy zapis z konta zmienił coś na tym urządzeniu. */
  function synchronizuj(){return poKolei(async()=>{
    if(!zalogowany())return false;
    await gotowe();const s=await Online.session();if(!s)return false;
    const kto=s.user&&s.user.id||"",st=stan();
    if(st.konto&&kto&&st.konto!==kto)wyczysc();
    let zmiana=false;
    for(let proba=0;proba<4;proba++){
      const z=await Online.postep.pobierz(),moje=zapisany(),cel=z?scal(moje,z.dane):moje;
      // to samo urządzenie po własnym zapisie: jego stan jest najnowszy (np. wydane żetony nie wracają)
      const wynik=z&&st.konto===kto&&st.wersja===z.wersja?moje:cel;
      if(wpisz(wynik))zmiana=true;
      const o=odcisk(wynik);
      if(z&&odcisk(z.dane)===o){ustawStan({konto:kto,wersja:z.wersja,kiedy:Date.now()});ostatni=o;return zmiana;}
      const v=await Online.postep.zapisz(wynik,z?z.wersja:0);
      if(v>0){ustawStan({konto:kto,wersja:v,kiedy:Date.now()});ostatni=o;return zmiana;}
    }
    throw Error("Nie udało się zapisać postępu. Spróbuj za chwilę.");
  });}
  /* Szybki zapis w trakcie gry. Gdy w międzyczasie zapisało inne urządzenie, scalanie czeka na ekran menu. */
  function wyslij(){return poKolei(async()=>{
    if(!zalogowany())return false;
    const st=stan();if(!st.konto)return false;
    const moje=zapisany(),o=odcisk(moje);if(o===ostatni)return true;
    await gotowe();const s=await Online.session();if(!s||(s.user&&s.user.id)!==st.konto)return false;
    const v=await Online.postep.zapisz(moje,st.wersja);
    if(v>0){ustawStan({konto:st.konto,wersja:v,kiedy:Date.now()});ostatni=o;return true;}
    return false;
  });}
  root.Postep={scal,nalezy,zapisany,synchronizuj,wyslij,wyczysc,stan};

  if(!L||!root.document||!zalogowany()||/logowanie\.html/.test(root.location.pathname))return;
  const cicho=p=>p.catch(()=>{});
  ostatni=stan().konto?odcisk(zapisany()):"";
  // ekrany menu pobierają postęp z konta; w trakcie gry niczego nie podmieniamy
  const start=()=>{
    if(root.document.querySelector("nav.dol")&&Date.now()-(stan().kiedy||0)>45000)cicho(synchronizuj().then(z=>{if(z)root.location.reload();}));
    setInterval(()=>cicho(wyslij()),20000);
  };
  if(root.document.readyState==="loading")root.document.addEventListener("DOMContentLoaded",start);else start();
  root.document.addEventListener("visibilitychange",()=>{if(root.document.hidden)cicho(wyslij());});
})(typeof window!=="undefined"?window:globalThis);

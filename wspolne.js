/* Wspólne funkcje dla gier „Znasz Polskę?”: dane miast, województwa, rzutowanie map, wysokość ekranu. */
(function(){
const $=id=>document.getElementById(id);
const norm=s=>s.toLowerCase()
  .replace(/ą/g,"a").replace(/ć/g,"c").replace(/ę/g,"e").replace(/ł/g,"l")
  .replace(/ń/g,"n").replace(/ó/g,"o").replace(/ś/g,"s").replace(/[żź]/g,"z")
  .normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]/g,"");
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
const pick=a=>a[Math.floor(Math.random()*a.length)];
function fetchT(url,opt,ms){
  const ac=new AbortController(),t=setTimeout(()=>ac.abort(),ms);
  return fetch(url,Object.assign({},opt,{signal:ac.signal})).finally(()=>clearTimeout(t));
}
const fmt=n=>Math.round(n).toLocaleString("pl-PL");
function km(a,b){ // odległość po kuli
  const R=6371,r=Math.PI/180,dLat=(b.lat-a.lat)*r,dLon=(b.lon-a.lon)*r;
  const h=Math.sin(dLat/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin(dLon/2)**2;
  return 2*R*Math.asin(Math.sqrt(h));
}

/* ---- województwa ---- */
let WOJ=null;
function inRing(x,y,ring){let c=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const xi=ring[i][0],yi=ring[i][1],xj=ring[j][0],yj=ring[j][1];if(((yi>y)!==(yj>y))&&(x<(xj-xi)*(y-yi)/(yj-yi)+xi))c=!c;}return c;}
function bboxOf(ring){let a=[1e9,1e9,-1e9,-1e9];ring.forEach(([x,y])=>{if(x<a[0])a[0]=x;if(y<a[1])a[1]=y;if(x>a[2])a[2]=x;if(y>a[3])a[3]=y;});return a;}
async function loadWoj(){
  if(WOJ)return WOJ;
  const gj=await (await fetch("woj-lekkie.json?v=1")).json();
  WOJ=gj.features.map(f=>{const g=f.geometry,rings=g.type==="Polygon"?[g.coordinates[0]]:g.coordinates.map(p=>p[0]);return {name:f.properties.nazwa,rings,bb:rings.map(bboxOf),f};});
  return WOJ;
}
function wojOf(lon,lat){
  if(!WOJ)return null;
  for(const w of WOJ)for(let i=0;i<w.rings.length;i++){const b=w.bb[i];if(lon<b[0]||lon>b[2]||lat<b[1]||lat>b[3])continue;if(inRing(lon,lat,w.rings[i]))return w.name;}
  return null;
}

/* ---- miasta: ta sama pamięć co w grze „Miasta na czas” ---- */
const CACHE_KEY="pl-miasta-osm-v2";
const FALLBACK=[["Warszawa",52.23,21.01,1790658],["Kraków",50.06,19.94,804237],["Łódź",51.77,19.46,658444],["Wrocław",51.11,17.03,672929],["Poznań",52.41,16.93,546859],["Gdańsk",54.35,18.65,486492],["Szczecin",53.43,14.55,396168],["Bydgoszcz",53.12,18.00,339053],["Lublin",51.25,22.57,331243],["Białystok",53.13,23.16,294143],["Katowice",50.26,19.02,286960],["Gdynia",54.52,18.53,239866],["Częstochowa",50.81,19.12,214342],["Radom",51.40,21.15,201601],["Rzeszów",50.04,22.00,196374],["Toruń",53.01,18.60,196935],["Sosnowiec",50.28,19.13,190533],["Kielce",50.87,20.63,190411],["Gliwice",50.29,18.67,174071],["Olsztyn",53.78,20.49,169793],["Zabrze",50.32,18.79,169422],["Bielsko-Biała",49.82,19.05,169756],["Bytom",50.35,18.92,158056],["Zielona Góra",51.94,15.51,140403],["Rybnik",50.10,18.55,136318],["Ruda Śląska",50.26,18.86,131902],["Opole",50.67,17.93,127653],["Tychy",50.13,18.99,126162],["Gorzów Wielkopolski",52.73,15.24,119020],["Dąbrowa Górnicza",50.32,19.20,116508],["Elbląg",54.16,19.40,117390],["Płock",52.55,19.71,116962],["Wałbrzych",50.77,16.28,110479],["Włocławek",52.65,19.07,106928],["Tarnów",50.01,20.99,105922],["Chorzów",50.30,18.95,105320],["Koszalin",54.19,16.18,105580],["Kalisz",51.76,18.09,97905],["Legnica",51.21,16.16,96854],["Grudziądz",53.48,18.75,92552],["Jaworzno",50.20,19.27,89545],["Słupsk",54.46,17.03,89026],["Jastrzębie-Zdrój",49.95,18.60,84652],["Nowy Sącz",49.62,20.70,82831],["Jelenia Góra",50.90,15.73,77366],["Siedlce",52.17,22.29,77354],["Mysłowice",50.21,19.13,73015],["Konin",52.22,18.25,71427],["Piła",53.15,16.74,71846],["Piotrków Trybunalski",51.40,19.70,71252],["Inowrocław",52.80,18.26,70000],["Lubin",51.40,16.20,69000],["Ostrów Wielkopolski",51.65,17.81,71000],["Suwałki",54.10,22.93,69000],["Stargard",53.34,15.05,67000],["Gniezno",52.53,17.60,67000],["Ostrowiec Świętokrzyski",50.93,21.39,66000],["Siemianowice Śląskie",50.33,19.03,65000],["Głogów",51.66,16.08,64000],["Pabianice",51.66,19.35,63000],["Leszno",51.84,16.58,62000],["Zamość",50.72,23.25,62000],["Łomża",53.18,22.06,61000],["Żory",50.05,18.70,60000],["Pruszków",52.17,20.81,62000],["Ełk",53.83,22.36,61000],["Tomaszów Mazowiecki",51.53,20.01,60000],["Chełm",51.13,23.47,59000],["Mielec",50.29,21.42,58000],["Kędzierzyn-Koźle",50.35,18.23,58000],["Przemyśl",49.78,22.77,58000],["Stalowa Wola",50.58,22.05,57000],["Tczew",54.09,18.78,58000],["Biała Podlaska",52.03,23.12,56000],["Bełchatów",51.37,19.37,54000],["Świdnica",50.84,16.49,54000],["Będzin",50.33,19.13,54000],["Zgierz",51.86,19.41,54000],["Piekary Śląskie",50.38,18.95,53000],["Racibórz",50.09,18.22,53000],["Legionowo",52.40,20.93,52000],["Ostrołęka",53.09,21.57,51000],["Świnoujście",53.91,14.25,40000],["Starachowice",51.05,21.07,48000],["Wejherowo",54.60,18.24,49000],["Zawiercie",50.49,19.42,48000],["Puławy",51.42,21.97,46000],["Skierniewice",51.96,20.15,47000],["Starogard Gdański",53.97,18.53,47000],["Tarnobrzeg",50.57,21.68,46000],["Krosno",49.69,21.77,45000],["Nysa",50.47,17.33,43000],["Kutno",52.23,19.36,42000],["Sieradz",51.60,18.73,41000],["Ciechanów",52.88,20.62,43000],["Szczecinek",53.71,16.70,40000],["Świętochłowice",50.29,18.92,48000],["Nowa Sól",51.80,15.72,38000],["Żyrardów",52.05,20.44,40000],["Zduńska Wola",51.60,18.94,41000],["Malbork",54.04,19.03,38000],["Kołobrzeg",54.18,15.58,46000],["Piaseczno",52.08,21.02,48000],["Otwock",52.11,21.26,44000],["Oświęcim",50.03,19.22,37000],["Chrzanów",50.14,19.40,36000],["Olkusz",50.28,19.57,35000],["Wodzisław Śląski",50.00,18.47,47000],["Kwidzyn",53.73,18.93,37000],["Knurów",50.22,18.66,38000],["Sanok",49.56,22.21,37000],["Wołomin",52.35,21.24,37000],["Grodzisk Mazowiecki",52.11,20.62,32000],["Mińsk Mazowiecki",52.18,21.57,40000],["Sochaczew",52.23,20.24,37000],["Bolesławiec",51.26,15.57,38000],["Dębica",50.05,21.41,45000],["Jarosław",50.02,22.68,37000],["Jasło",49.75,21.47,34000],["Łuków",51.93,22.38,29000],["Lubartów",51.46,22.61,21000],["Kraśnik",50.92,22.22,33000],["Świdnik",51.22,22.70,39000],["Puck",54.72,18.41,11000],["Rumia",54.57,18.40,50000],["Sopot",54.44,18.56,35000],["Reda",54.61,18.35,26000],["Pruszcz Gdański",54.26,18.64,32000],["Chojnice",53.70,17.56,39000],["Lębork",54.54,17.75,34000],["Bytów",54.17,17.49,17000],["Iława",53.60,19.57,32000],["Ostróda",53.70,19.97,32000],["Giżycko",54.04,21.77,29000],["Kętrzyn",54.07,21.38,27000],["Bartoszyce",54.25,20.81,23000],["Mrągowo",53.87,21.30,21000],["Szczytno",53.56,21.00,23000],["Działdowo",53.24,20.18,21000],["Braniewo",54.38,19.83,17000],["Augustów",53.84,23.00,30000],["Bielsk Podlaski",52.77,23.19,25000],["Hajnówka",52.74,23.58,21000],["Zambrów",52.98,22.24,22000],["Grajewo",53.65,22.45,21000],["Sokółka",53.41,23.50,18000],["Włodawa",51.55,23.55,13000],["Krasnystaw",50.98,23.17,18000],["Hrubieszów",50.81,23.89,17000],["Tomaszów Lubelski",50.45,23.42,19000],["Biłgoraj",50.54,22.72,26000],["Nowy Targ",49.48,20.03,33000],["Zakopane",49.30,19.95,27000],["Wadowice",49.88,19.49,18000],["Andrychów",49.85,19.34,20000],["Żywiec",49.69,19.19,31000],["Cieszyn",49.75,18.63,34000],["Pszczyna",49.98,18.95,25000],["Mikołów",50.17,18.90,40000],["Lubliniec",50.67,18.68,23000],["Tarnowskie Góry",50.44,18.86,60000],["Kluczbork",50.97,18.22,23000],["Brzeg",50.86,17.47,35000],["Strzelce Opolskie",50.51,18.30,18000],["Prudnik",50.32,17.58,21000],["Głubczyce",50.20,17.83,12000],["Namysłów",51.08,17.72,16000],["Oleśnica",51.21,17.38,37000],["Oława",50.94,17.29,32000],["Dzierżoniów",50.73,16.65,33000],["Kłodzko",50.44,16.65,26000],["Ząbkowice Śląskie",50.59,16.81,15000],["Jawor",51.05,16.19,22000],["Złotoryja",51.13,15.92,15000],["Lubań",51.12,15.29,20000],["Zgorzelec",51.15,15.01,30000],["Kamienna Góra",50.79,16.03,18000],["Świebodzice",50.86,16.32,22000],["Wałcz",53.27,16.47,24000],["Chodzież",52.99,16.92,18000],["Wągrowiec",52.81,17.20,24000],["Śrem",52.09,17.02,29000],["Środa Wielkopolska",52.23,17.28,23000],["Września",52.33,17.57,30000],["Jarocin",51.97,17.50,25000],["Krotoszyn",51.70,17.44,28000],["Rawicz",51.61,16.86,20000],["Kościan",52.09,16.65,23000],["Nowy Tomyśl",52.32,16.13,14000],["Grodzisk Wielkopolski",52.22,16.37,14000],["Swarzędz",52.41,17.08,31000],["Luboń",52.34,16.88,32000],["Oborniki",52.65,16.81,18000],["Szamotuły",52.61,16.58,18000],["Turek",52.02,18.50,26000],["Koło",52.20,18.64,21000],["Kępno",51.28,17.99,14000],["Wolsztyn",52.11,16.12,13000],["Międzyrzecz",52.44,15.58,18000],["Świebodzin",52.25,15.53,21000],["Sulechów",52.08,15.62,17000],["Żary",51.64,15.14,36000],["Żagań",51.62,15.32,25000],["Gubin",51.95,14.74,16000],["Krosno Odrzańskie",52.05,15.09,11000],["Kostrzyn nad Odrą",52.59,14.65,17000],["Słubice",52.35,14.57,16000],["Choszczno",53.17,15.42,15000],["Myślibórz",52.92,14.87,11000],["Gryfino",53.25,14.49,21000],["Police",53.55,14.57,32000],["Goleniów",53.56,14.83,22000],["Nowogard",53.67,15.12,16000],["Kamień Pomorski",53.97,14.77,8000],["Gryfice",53.92,15.20,16000],["Białogard",54.01,15.99,23000],["Świdwin",53.78,15.78,15000],["Darłowo",54.42,16.41,13000],["Sławno",54.36,16.68,12000],["Ustka",54.58,16.86,15000],["Człuchów",53.67,17.36,13000],["Kościerzyna",54.12,18.00,23000],["Kartuzy",54.33,18.20,15000],["Chełmno",53.35,18.42,18000],["Świecie",53.41,18.45,24000],["Brodnica",53.26,19.40,27000],["Rypin",53.07,19.41,16000],["Lipno",52.85,19.18,14000],["Ciechocinek",52.88,18.79,10000],["Sierpc",52.86,19.67,18000],["Mława",53.11,20.38,30000],["Płońsk",52.62,20.38,22000],["Pułtusk",52.70,21.08,19000],["Wyszków",52.59,21.46,26000],["Nowy Dwór Mazowiecki",52.44,20.72,28000],["Ostrów Mazowiecka",52.80,21.89,22000],["Sokołów Podlaski",52.41,22.25,18000],["Garwolin",51.90,21.61,17000],["Dęblin",51.56,21.85,15000],["Kozienice",51.58,21.55,17000],["Grójec",51.86,20.87,16000],["Marki",52.32,21.11,37000],["Ząbki",52.29,21.11,38000],["Konstancin-Jeziorna",52.09,21.12,17000],["Rawa Mazowiecka",51.77,20.25,17000],["Łowicz",52.11,19.94,27000],["Radomsko",51.07,19.44,44000],["Opoczno",51.38,20.29,21000],["Końskie",51.19,20.41,19000],["Skarżysko-Kamienna",51.11,20.88,44000],["Sandomierz",50.68,21.75,23000],["Busko-Zdrój",50.47,20.72,16000],["Jędrzejów",50.64,20.30,15000],["Bochnia",49.97,20.43,30000],["Brzesko",49.97,20.61,17000],["Wieliczka",49.98,20.06,23000],["Skawina",49.98,19.83,24000],["Myślenice",49.83,19.94,18000],["Limanowa",49.71,20.42,15000],["Gorlice",49.66,21.16,26000],["Krynica-Zdrój",49.42,20.96,11000],["Łańcut",50.07,22.23,17000]];
async function loadCities(status){
  status=status||(()=>{});
  await loadWoj().catch(()=>{});
  try{
    const o=JSON.parse(localStorage.getItem(CACHE_KEY)||"null");
    if(o&&o.cities&&o.cities.length>400){
      o.cities.forEach(c=>{if(!c.woj)c.woj=wojOf(c.lon,c.lat);});
      status(o.cities.length+" miast (OSM, pobrane "+new Date(o.ts).toLocaleDateString("pl-PL")+")");
      return o.cities;
    }
  }catch(e){}
  status("Pobieram listę miast z OpenStreetMap…");
  const q='[out:json][timeout:90];area["ISO3166-1"="PL"][admin_level=2]->.pl;(node["place"~"^(city|town)$"](area.pl););out body;';
  for(const h of ["https://overpass-api.de/api/interpreter","https://overpass.kumi.systems/api/interpreter"]){
    try{
      const res=await fetchT(h,{method:"POST",body:"data="+encodeURIComponent(q)},45000);
      if(!res.ok)throw 0;
      const j=await res.json(),seen=new Set();
      const all=j.elements.filter(e=>e.tags&&e.tags.name).map(e=>({
        name:e.tags.name.trim(),lat:e.lat,lon:e.lon,
        pop:parseInt((e.tags.population||"0").replace(/\D/g,""),10)||0
      })).filter(c=>{const k=norm(c.name)+"|"+c.lat.toFixed(2);if(seen.has(k))return false;seen.add(k);return true;});
      if(all.length<400)throw 0;
      all.forEach(c=>{c.woj=wojOf(c.lon,c.lat);});
      try{localStorage.setItem(CACHE_KEY,JSON.stringify({ts:Date.now(),cities:all}));}catch(e){}
      status(all.length+" miast (OSM, pobrane dziś)");
      return all;
    }catch(e){}
  }
  status("Brak połączenia z OSM: wbudowana lista "+FALLBACK.length+" miast");
  return FALLBACK.map(([name,lat,lon,pop])=>({name,lat,lon,pop,woj:wojOf(lon,lat)}));
}

/* ---- rzutowanie lon/lat na SVG ---- */
function projection(features,W,pad){
  pad=pad||0;
  let b=[1e9,1e9,-1e9,-1e9];
  const each=(g,fn)=>{const polys=g.type==="Polygon"?[g.coordinates]:g.coordinates;polys.forEach(p=>p.forEach(r=>r.forEach(fn)));};
  features.forEach(f=>each(f.geometry,([x,y])=>{if(x<b[0])b[0]=x;if(y<b[1])b[1]=y;if(x>b[2])b[2]=x;if(y>b[3])b[3]=y;}));
  const k=Math.cos((b[1]+b[3])/2*Math.PI/180);
  const w=(b[2]-b[0])*k,h=b[3]-b[1],s=(W-2*pad)/w,H=h*s+2*pad;
  const P={W,H,
    x:lon=>pad+(lon-b[0])*k*s, y:lat=>pad+(b[3]-lat)*s,
    lon:x=>(x-pad)/(k*s)+b[0], lat:y=>b[3]-(y-pad)/s,
    // pełne granice, ale bez punktów bliższych niż ~pół piksela (niewidoczne, a spowalniają telefon)
    path(g,tol){tol=tol==null?0.6:tol;const polys=g.type==="Polygon"?[g.coordinates]:g.coordinates;let d="";
      polys.forEach(p=>p.forEach(r=>{let out=[],lx=1e9,ly=1e9;
        for(let i=0;i<r.length;i++){const x=P.x(r[i][0]),y=P.y(r[i][1]);if(i===r.length-1||Math.abs(x-lx)+Math.abs(y-ly)>=tol){out.push(x.toFixed(1)+" "+y.toFixed(1));lx=x;ly=y;}}
        if(out.length>2)d+="M"+out.join("L")+"Z";}));return d;}
  };
  return P;
}

/* ---- pasek czasu i odliczanie (wspólne dla gier) ----
   Pasek skraca jedna animacja transform, więc płynie równo także wtedy, gdy przeglądarka rysuje mapę albo zdjęcie.
   Na jednym pasku działa zawsze jeden zegar: nowy zatrzymuje poprzedni. Gdy gracz wyjdzie z gry (telefon, inna karta), czas czeka;
   opcja wTle:true zostawia go w biegu (walka na żywo i Podbój, gdzie czas liczy się też drugiej stronie).
   pasek(box, fill, sekundy, koniec, czyStop, {malo: s, tyk(ms), wTle}) → {stop(), dodaj(ms), zostalo()} ---- */
let pbBlad=false;
function pb(h,...args){try{return window.PB?.[h]?.(...args);}catch(e){if(!pbBlad){pbBlad=true;console.warn("Maskotka: ",e);}}}
// Kula toczy się po końcu tego samego paska, a nie według drugiego zegara.
// Osobna warstwa przesunięcia: skala paska nie spłaszcza maskotki.
function kulkaCzasu(box,akcja,w=1,z=0){
  try{
    if(!box.appendChild||!document.createElement)return;
    let k=box._kulkaCzasu;
    if(!k){
      if(akcja!=="reset")return;
      if(!document.getElementById("zp-kulka-czasu")){
        const css=document.createElement("style");css.id="zp-kulka-czasu";
        css.textContent=`
#tbar.zp-kulka-czasu,#czas.zp-kulka-czasu{position:relative;overflow:visible;height:28px;min-height:28px;min-width:0;margin-inline:14px;border:0;background:transparent;box-shadow:none}
.zp-kulka-czasu::before{content:"";position:absolute;inset:10px 0;background:#3a2a1433;border-radius:6px;pointer-events:none}
#tbar.zp-kulka-czasu>i,#czas.zp-kulka-czasu>i{position:absolute;top:10px;left:0;height:8px;border-radius:6px;background:#F4BF46;transform-origin:0 50%}
#tbar.zp-kulka-czasu.malo>i,#czas.zp-kulka-czasu.malo>i{background:#B43D34}
#tbar.zp-kulka-czasu.stop>i,#czas.zp-kulka-czasu.stop>i{background:#5B4830}
.zp-kulka-tor{position:absolute;left:100%;top:0;width:0;height:28px;pointer-events:none}
.zp-kulka-tor img{position:absolute;display:block;width:28px;height:28px;max-width:none;left:-14px;top:0;object-fit:contain;filter:drop-shadow(0 2px 1px #2b1d0e35);transform-origin:50% 50%}
@media(prefers-reduced-motion:reduce){.zp-kulka-tor img{transform:none!important}}
`;
        document.head.appendChild(css);
      }
      const tor=document.createElement("span"),img=document.createElement("img");
      tor.className="zp-kulka-tor";tor.setAttribute("aria-hidden","true");
      img.src=window.PB?.zegarSrc?.()||"kulka.svg";img.setAttribute("data-pb-gracz-img","1");img.alt="";img.width=28;img.height=28;img.draggable=false;
      tor.appendChild(img);box.appendChild(tor);box.classList.add("zp-kulka-czasu");
      k=box._kulkaCzasu={tor,img,ruch:null,obrot:null};
    }
    if(akcja==="reset"){const src=window.PB?.zegarSrc?.()||"kulka.svg";if(k.img.src!==src&&k.img.getAttribute?.("src")!==src)k.img.src=src;}
    const anuluj=()=>{k.ruch?.cancel();k.obrot?.cancel();k.ruch=k.obrot=null;};
    if(akcja==="pauza"){k.ruch?.pause();k.obrot?.pause();return;}
    if(akcja==="stop"){
      k.ruch?.pause();k.obrot?.cancel();k.obrot=null;k.img.style.transform="none";return;
    }
    anuluj();
    // Trzy pełne obroty w trakcie rundy, tak jak w zwiastunie.
    // Punkt kotwiczenia o zerowej szerokości nie powiększa przewijanego obszaru strony.
    const pozycja=f=>(f*100)+"%",kat=f=>"rotate("+(-1080*(1-f))+"deg)";
    const f=Math.max(0,Math.min(1,w)),bezRuchu=window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    k.tor.style.left=pozycja(f);k.img.style.transform=bezRuchu?"none":kat(f);
    if(akcja==="reset"||akcja==="klatka"||!k.tor.animate)return;
    const opcje={duration:Math.max(1,z.w),delay:Math.max(0,z.ms-z.w),fill:"both",easing:"linear"};
    k.ruch=k.tor.animate([{left:pozycja(f)},{left:pozycja(0)}],opcje);
    if(!bezRuchu)k.obrot=k.img.animate([{transform:kat(f)},{transform:kat(0)}],opcje);
  }catch(e){if(!pbBlad){pbBlad=true;console.warn("Maskotka: ",e);}}
}
function pasekPelny(box,fill){
  if(box._czas)box._czas.stop();if(fill._ruch){fill._ruch.cancel();fill._ruch=null;}
  box.classList.remove("malo","stop");fill.style.transition="background .2s";fill.style.width="100%";fill.style.transformOrigin="0 50%";kulkaCzasu(box,"reset");
}
function pasek(box,fill,sekundy,koniec,czyStop,o){
  o=o||{};pasekPelny(box,fill);
  const calosc=sekundy*1000,malo=1000*(o.malo||sekundy*.25),czeka=()=>!o.wTle&&document.hidden;
  let zuzyte=0,od=Date.now(),stoi=czeka(),id=0,koniecZegara=false;
  const zostalo=()=>Math.max(0,calosc-zuzyte-(stoi?0:Date.now()-od));
  const rysuj=()=>{
    const z=zostalo(),w=Math.min(z,calosc);
    if(!fill.animate){fill.style.width=100*w/calosc+"%";kulkaCzasu(box,"klatka",w/calosc);return;}
    if(fill._ruch)fill._ruch.cancel();
    fill._ruch=fill.animate([{transform:"scaleX("+w/calosc+")"},{transform:"scaleX(0)"}],{duration:Math.max(1,w),delay:z-w,fill:"both"});
    kulkaCzasu(box,"ruch",w/calosc,{w,ms:z});
    if(stoi){fill._ruch.pause();kulkaCzasu(box,"pauza");}
  };
  const widac=()=>{
    if(czeka()){if(!stoi){zuzyte+=Date.now()-od;stoi=true;if(fill._ruch)fill._ruch.pause();kulkaCzasu(box,"pauza");}}
    else if(stoi){od=Date.now();stoi=false;rysuj();}
  };
  const stop=()=>{if(koniecZegara)return;koniecZegara=true;clearInterval(id);document.removeEventListener("visibilitychange",widac);if(fill._ruch)fill._ruch.pause();kulkaCzasu(box,"stop");if(box._czas===z){box._czas=null;pb("zegarStop",box);}};
  const tik=()=>{
    if(koniecZegara)return;
    if(czyStop&&czyStop()){stop();return;}
    if(stoi)return;
    const ms=zostalo();box.classList.toggle("malo",ms<=malo);
    if(!fill.animate)rysuj();
    if(o.tyk)o.tyk(ms);
    pb("zegar",box,ms,calosc);
    if(ms<=0){stop();koniec&&koniec();}
  };
  const z={stop,zostalo,dodaj(ms){if(koniecZegara)return;zuzyte-=ms;rysuj();tik();}};
  box._czas=z;document.addEventListener("visibilitychange",widac);rysuj();pb("zegar",box,zostalo(),calosc);id=setInterval(tik,100);
  return z;
}
/* gry z własnym zegarem: fn(ms) dostaje czas spędzony poza grą, żeby go oddać */
function poPrzerwie(fn){let t=0;document.addEventListener("visibilitychange",()=>{if(document.hidden)t=Date.now();else if(t){const ms=Date.now()-t;t=0;fn(ms);}});}
function odliczanie(el,tytul,podpis,n,gotowe,kolor){
  el.classList.remove("hidden");
  el.innerHTML='<div><b></b><div class="licz"></div><small></small></div>';
  const b=el.querySelector("b");b.textContent=tytul;if(kolor)b.style.color=kolor;
  el.querySelector("small").textContent=podpis||"";
  const licz=el.querySelector(".licz");licz.textContent=n;
  const id=setInterval(()=>{
    n--;
    if(n<=0){clearInterval(id);el.classList.add("hidden");gotowe&&gotowe();}
    else{licz.textContent=n;licz.style.animation="none";void licz.offsetWidth;licz.style.animation="";}
  },800);
  return id;
}

/* ---- fokus tylko na komputerze: na telefonie klawiatura otwiera się dopiero po stuknięciu w pole ---- */
const DOTYK=window.matchMedia&&window.matchMedia("(pointer:coarse)").matches;
function fokus(el){if(el&&!DOTYK)try{el.focus({preventScroll:true});}catch(e){}}

/* ---- pole do wpisywania odpowiedzi (tryb ekspert) z podpowiedziami nad polem ---- */
function poleWpisu(el,nazwy,onOdp,opts){
  opts=opts||{};
  if(opts.poprawne&&!JOKER_RECZNY)JOKER_CEL=opts.poprawne;
  el.classList.add("wpis");
  el.innerHTML='<div class="acbox"><input type="text" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="go"><div class="ac"></div></div>'
    +(opts.pokaz?'<button class="pokaz"></button>':'');
  const inp=el.querySelector("input"),ac=el.querySelector(".ac"),pok=el.querySelector(".pokaz");
  if(pok){pok.innerHTML=opts.pokazEtykieta||'Pokaż<br>podpowiedzi';pok.onclick=()=>{if(!wyl){ac.style.display="none";pok.disabled=true;opts.pokaz();}};}
  inp.placeholder=opts.placeholder||"Wpisz nazwę…";
  let items=[],sel=0,wyl=false;
  const lista=()=>typeof nazwy==="function"?nazwy():nazwy;
  function pokaz(){
    if(wyl){ac.style.display="none";return;}
    const v=norm(inp.value);
    if(v.length<2||opts.bezPodpowiedzi){ac.style.display="none";items=[];return;}
    items=[...new Set(lista().filter(n=>norm(n).startsWith(v)))].sort((a,b)=>a.localeCompare(b,"pl")).slice(0,4);
    if(!items.length){ac.style.display="none";return;}
    sel=0;
    ac.innerHTML=items.map(n=>'<div></div>').join("");
    [...ac.children].forEach((d,i)=>{d.textContent=items[i];d.onclick=()=>{inp.value=items[i];ac.style.display="none";wyslij();};});
    ac.children[0].classList.add("sel");
    ac.style.display="flex";
  }
  function wyslij(){
    if(wyl)return;
    const v=inp.value.trim();
    if(!v){fokus(inp);return;}
    ac.style.display="none";
    onOdp(v);
  }
  inp.addEventListener("input",()=>{
    // poprawna odpowiedź przechodzi od razu, bez zatwierdzania
    if(opts.poprawne&&!wyl&&pasuje(inp.value,opts.poprawne())){ac.style.display="none";onOdp(inp.value.trim());return;}
    pokaz();
  });
  inp.addEventListener("keydown",e=>{
    if(e.key==="Enter"){e.preventDefault();e.stopPropagation();if(wyl)return;if(ac.style.display==="flex"&&items.length)inp.value=items[sel];wyslij();}
    if(ac.style.display==="flex"&&items.length&&(e.key==="ArrowUp"||e.key==="ArrowDown")){
      e.preventDefault();sel=(sel+(e.key==="ArrowUp"?1:items.length-1))%items.length;
      [...ac.children].forEach((d,i)=>d.classList.toggle("sel",i===sel));
    }
  });

  return {
    focus(){fokus(inp);},
    wyczysc(){inp.value="";ac.style.display="none";},
    wylacz(b){wyl=!!b;inp.disabled=!!b;if(pok)pok.disabled=!!b;if(b)ac.style.display="none";},
    input:inp
  };
}
// czy wpisana nazwa pasuje do poprawnej (bez polskich znaków, wielkości liter i słowa „powiat”)
function pasuje(wpis,poprawne){
  if(!wpis)return false;
  const v=norm(String(wpis).replace(/^(powiat|gmina|miasto|m\.)\s+/i,""));
  return [].concat(poprawne).some(p=>norm(String(p).replace(/^(powiat|gmina|miasto|m\.)\s+/i,""))===v);
}

/* ---- łapanie nazw w trakcie pisania bez wpadki na wspólnym początku ----
   klucze: tablica znormalizowanych nazw; zwraca obiekt, który sprawdza tekst:
   „od razu” gdy żadna dłuższa, jeszcze nieodgadnięta nazwa tak się nie zaczyna,
   w przeciwnym razie „czekaj” (zatwierdzenie Enterem albo po krótkiej przerwie) */
function lapacz(klucze,czyZaliczone){
  const lista=[...new Set(klucze)];
  return function(tekst){
    const k=norm(tekst);
    if(k.length<3)return {stan:"nic"};
    const dluzsze=lista.some(x=>x!==k&&x.startsWith(k)&&!czyZaliczone(x));
    if(lista.indexOf(k)<0)return {stan:"nic"};
    return {stan:dluzsze?"czekaj":"od razu",klucz:k};
  };
}

/* ---- kontur z podkładem satelitarnym Esri; obietnica spełnia się po wczytaniu zdjęcia (najwyżej 3 s) ---- */
function ksztaltZPodkladem(svg,feature,bb,W){
  W=W||400;
  const P=projection([feature],W,14);
  svg.setAttribute("viewBox","0 0 "+W+" "+P.H.toFixed(0));
  const d=P.path(feature.geometry);
  const b=bb,x0=P.x(b[0]),x1=P.x(b[2]),y0=P.y(b[3]),y1=P.y(b[1]);
  const w=Math.max(1,x1-x0),h=Math.max(1,y1-y0);
  const bbox=[b[0],b[1],b[2],b[3]].map(v=>v.toFixed(5)).join(",");
  const url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export"
    +"?bbox="+bbox+"&bboxSR=4326&imageSR=4326&size=700,"+Math.round(700*h/w)+"&format=jpg&transparent=false&f=image";
  const id="cp"+Math.random().toString(36).slice(2,7);
  svg.classList.add("laduje");
  svg.innerHTML='<defs><clipPath id="'+id+'"><path d="'+d+'"/></clipPath></defs>'
    +'<path class="cien" d="'+d+'"/>'
    +'<image href="'+url+'" x="'+x0.toFixed(1)+'" y="'+y0.toFixed(1)+'" width="'+w.toFixed(1)+'" height="'+h.toFixed(1)+'" preserveAspectRatio="none" clip-path="url(#'+id+')"/>'
    +'<path class="obrys" d="'+d+'" fill="none"/>';
  return new Promise(ok=>{
    let done=false;const fin=()=>{if(done)return;done=true;svg.classList.remove("laduje");ok();};
    const im=svg.querySelector("image");
    im.addEventListener("load",()=>setTimeout(fin,250));im.addEventListener("error",fin);
    setTimeout(fin,3000);
  });
}

/* ---- poświata po odpowiedzi, fanfary i wiwaty po świetnym wyniku ---- */
let poswiataT=null,poswiataOk=true,sesja={ok:0,wszystkie:0,bledy:new Map(),trafienia:new Map(),seria:0,rekordSerii:0};
function poswiata(ok){
  poswiataOk=poswiataOk&&ok;
  clearTimeout(poswiataT);
  poswiataT=setTimeout(()=>{
    let el=document.getElementById("zp-poswiata");
    if(!el){el=document.createElement("div");el.id="zp-poswiata";document.body.appendChild(el);}
    el.className="";void el.offsetWidth;el.className=poswiataOk?"dobrze":"zle";
    if(navigator.vibrate&&!poswiataOk)try{navigator.vibrate(60);}catch(e){}
    poswiataOk=true;
  },40);
}
let AC=null;
function audio(){try{AC=AC||new (window.AudioContext||window.webkitAudioContext)();if(AC.state==="suspended")AC.resume();return AC;}catch(e){return null;}}
document.addEventListener("pointerdown",()=>audio(),{once:true});
function fanfary(){
  // Konfetti to dekoracja; nie twórz cząstek przy ograniczonym ruchu.
  if(!window.matchMedia||!matchMedia("(prefers-reduced-motion: reduce)").matches){
  const c=document.createElement("canvas");c.id="zp-konfetti";c.style.cssText="position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:3100";(document.querySelector("dialog.pk[open]")||document.body).appendChild(c);
  const dpr=Math.min(2,window.devicePixelRatio||1);c.width=innerWidth*dpr;c.height=innerHeight*dpr;
  const g=c.getContext("2d");g.scale(dpr,dpr);
  const kol=["#F2C14E","#FFD86B","#5DCAA5","#E8F1EE","#DC1E35","#7FD8C6"];
  const cz=[...Array(140)].map(()=>({x:innerWidth/2+(Math.random()-.5)*120,y:innerHeight*.35,vx:(Math.random()-.5)*11,vy:-Math.random()*13-4,
    r:Math.random()*6+4,a:Math.random()*6,va:(Math.random()-.5)*.3,k:kol[Math.floor(Math.random()*kol.length)]}));
  const t0=performance.now();
  (function klatka(t){
    if(!c.isConnected)return;const dt=t-t0;g.clearRect(0,0,innerWidth,innerHeight);
    cz.forEach(p=>{p.vy+=.32;p.vx*=.99;p.x+=p.vx;p.y+=p.vy;p.a+=p.va;
      g.save();g.translate(p.x,p.y);g.rotate(p.a);g.globalAlpha=Math.max(0,1-dt/3200);g.fillStyle=p.k;g.fillRect(-p.r/2,-p.r/4,p.r,p.r/2);g.restore();});
    if(dt<3200)requestAnimationFrame(klatka);else c.remove();
  })(t0);
  }
  // fanfara i wiwaty z syntezatora (bez plików dźwiękowych)
  const a=audio();if(!a)return;
  const t=a.currentTime+.05;
  [[523.25,0,.16],[659.25,.16,.16],[783.99,.32,.16],[1046.5,.5,.55],[783.99,1.08,.14],[1046.5,1.24,.7]].forEach(([f,s,d])=>{
    [1,2.01].forEach((m,i)=>{
      const o=a.createOscillator(),v=a.createGain();o.type=i?"triangle":"sawtooth";o.frequency.value=f*m;
      v.gain.setValueAtTime(0,t+s);v.gain.linearRampToValueAtTime(i?.05:.09,t+s+.02);v.gain.exponentialRampToValueAtTime(.001,t+s+d);
      o.connect(v).connect(a.destination);o.start(t+s);o.stop(t+s+d+.05);
    });
  });
  const len=2.4,buf=a.createBuffer(1,a.sampleRate*len,a.sampleRate),dd=buf.getChannelData(0);
  for(let i=0;i<dd.length;i++){const x=i/a.sampleRate;dd[i]=(Math.random()*2-1)*(.55+.45*Math.sin(x*23+Math.sin(x*7)*3))*Math.min(1,x*3)*Math.max(0,1-(x-1)/1.4);}
  const src=a.createBufferSource(),bp=a.createBiquadFilter(),v=a.createGain();
  src.buffer=buf;bp.type="bandpass";bp.frequency.value=1400;bp.Q.value=.7;v.gain.value=.22;
  src.connect(bp).connect(v).connect(a.destination);src.start(t+.4);
}
// po pokazaniu podsumowania: fanfary, gdy wynik był bardzo dobry (co najmniej 80% trafień)
// przycisk polskiatlas.pl przy otwartej karcie gminy (album, encyklopedia #g…) prowadzi do tej gminy, a nie do ostatnio oglądanej na mapie
document.addEventListener("click",e=>{
  const a=e.target.closest&&e.target.closest('a[data-przejscie][href$="/plots/"]');if(!a)return;
  const widac=el=>{const r=el.getBoundingClientRect();return r.width>40&&r.bottom>0&&r.top<innerHeight&&getComputedStyle(el).visibility!=="hidden";};
  const karty=[...document.querySelectorAll(".kk.kk-pelna[data-k]:not(.zablokowana)")].filter(widac),h=location.hash.match(/^#g(\d{7})$/);
  const k=karty.length===1?karty[0].dataset.k:h?h[1]:null;
  if(k){const u=new URL(a.href);u.searchParams.set("q",k);u.searchParams.set("tab","przeglad");a.href=u.href;}
},true);
const MAPA_POLSKI="https://xoogklastry.github.io/plots/";
function linkMapy(el,kod,nazwa){
  if(!el)return;let a=el.querySelector(".zp-domapy");
  if(!a){a=document.createElement("a");a.className="zp-domapy";a.dataset.przejscie="#306078";el.appendChild(a);}
  a.href=MAPA_POLSKI+(kod?"?q="+encodeURIComponent(kod)+"&tab=przeglad":"");
  a.innerHTML='<img class="ik-mapa" src="mapapolski.svg?v=1" alt="" width="26" height="26"><span></span>';
  a.querySelector("span").textContent=nazwa?nazwa+" na polskiatlas.pl":"Poznaj Polskę na polskiatlas.pl";
}
// powrót do listy gier pod wynikiem; na planszy, w Podboju i tam, gdzie taki odnośnik już jest, nic nie dokłada
function powrotGry(el){
  if(!el||el.querySelector('.zp-wroc,a[href="gry.html"],a[href^="./#poziom"],a[href^="podboj"]'))return;
  const a=document.createElement("a");a.className="zp-wroc";a.href="gry.html";a.textContent="Wróć do wyboru gry";
  const m=el.querySelector(".zp-domapy");if(m)m.before(a);else el.appendChild(a);
}
// Podsumowanie prezentacyjne: tylko zapisane odpowiedzi tej rundy, bez naliczania nagród.
function zapamietajMiejsce(mapa,kind,id){
  if(!((kind==="gmina"&&/^\d{6}[123]$/.test(id))||(kind==="powiat"&&/^\d{4}$/.test(id))))return;
  const k=kind+":"+id,r=mapa.get(k);mapa.set(k,{kind,id:String(id),ile:(r?.ile||0)+1});
}
function zapamietajPomylke(runda,kind,id){zapamietajMiejsce(runda.bledy,kind,id);}
function miejscaRundy(runda){
  const wynik=new Map();
  for(const [k,b] of runda.bledy)wynik.set(k,{...b,pomylki:b.ile,trafienia:0});
  for(const [k,b] of runda.trafienia||[]){
    const r=wynik.get(k);wynik.set(k,{...b,pomylki:r?.pomylki||0,trafienia:b.ile});
  }
  return [...wynik.values()];
}
function powtorkaRundyLink(kind,id){return "powtorka.html?rodzaj="+kind+"&kod="+encodeURIComponent(id);}
let RUND_TOPO=null;
function topoDoRundy(){
  if(window.topojson)return Promise.resolve();
  if(!RUND_TOPO){RUND_TOPO=new Promise((ok,nie)=>{const sc=document.createElement("script");sc.src="topojson-client.min.js?v=17";sc.onload=ok;sc.onerror=()=>{sc.remove();nie(new Error("Brak granic"));};document.head.appendChild(sc);}).catch(e=>{RUND_TOPO=null;throw e;});}
  return RUND_TOPO;
}
async function mapaPomylekRundy(runda){
  const miejsca=miejscaRundy(runda);
  const woj=await loadWoj();await topoDoRundy();
  const p=miejsca.some(b=>b.kind==="powiat")?await loadPowiaty():[],g=miejsca.some(b=>b.kind==="gmina")?await loadGminy():[];
  const jednostki=new Map([...p.map(u=>["powiat:"+u.k,u]),...g.map(u=>["gmina:"+u.k,u])]);
  const trafione=miejsca.map(b=>({...b,u:jednostki.get(b.kind+":"+b.id)})).filter(b=>b.u?.f?.geometry);
  return {woj:woj.map(w=>w.f),trafione,nieznane:miejsca.length-trafione.length};
}
function licznikRundy(el,liczba){
  // Liczba końcowa jest zawsze prawdziwa. Animujemy tylko prezentację cyfr.
  if(!el||!Number.isSafeInteger(liczba)||liczba<1||typeof matchMedia!=="function"||matchMedia("(prefers-reduced-motion: reduce)").matches||!el.animate)return;
  el.animate([{transform:"translateY(4px) scale(.8)",opacity:.4},{transform:"translateY(-3px) scale(1.05)",opacity:1},{transform:"none",opacity:1}],{duration:480,easing:"ease-out"});
}
function pokazPodsumowanieRundy(el,runda){
  if(!el||runda.wszystkie<1)return;
  el.querySelector(".zp-runda")?.remove();
  const panel=document.createElement("section"),proc=Math.round(runda.ok/runda.wszystkie*100),ideal=runda.ok===runda.wszystkie;
  panel.className="zp-runda";panel.setAttribute("aria-label","Podsumowanie zapisanych odpowiedzi");
  const plik="<img src=\"kulka.svg\" alt=\"\" width=\"46\" height=\"46\">";
  const m=window.PB?.gracz?PB.gracz(proc>=70?"delight":proc>=50?"curious":"thinking"):plik;
  panel.dataset.wynik=ideal?"ideal":proc>=70?"dobry":"trening";
  panel.innerHTML='<div class="zr-powitanie"><div class="zr-kulka" aria-hidden="true">'+m+'</div><div class="zr-tekst"><b>'+(ideal?"Komplet trafień!":proc>=70?"Świetna runda!":"Każda runda to krok naprzód")+'</b><small>Zapisane odpowiedzi: '+runda.ok+' poprawnych z '+runda.wszystkie+'</small></div><strong>'+proc+'%</strong></div><div class="zr-pasek" role="meter" aria-label="Udział poprawnych zapisanych odpowiedzi" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+proc+'"><i style="width:'+proc+'%"></i></div><div class="zr-kafelki"><div class="zr-ok"><b>'+runda.ok+'</b><small>Trafienia</small></div><div class="zr-no"><b>'+(runda.wszystkie-runda.ok)+'</b><small>Pomyłki</small></div><div class="zr-seria"><b>'+(runda.rekordSerii??0)+'</b><small>Najlepsza seria</small></div></div>';
  const miejsca=miejscaRundy(runda);
  if(miejsca.length){
    const d=document.createElement("details"),tytul=document.createElement("summary"),obszar=document.createElement("div");
    d.className="zr-bledy";tytul.textContent="Mapa poznanych miejsc · "+miejsca.length;obszar.className="zr-mapa";d.append(tytul,obszar);panel.append(d);
    let laduje=false,gotowe=false;
    d.addEventListener("toggle",async()=>{if(!d.open||laduje||gotowe)return;laduje=true;obszar.textContent="Wczytuję granice PRG…";try{
      const {woj,trafione,nieznane}=await mapaPomylekRundy(runda);if(!panel.isConnected)return;
      if(!trafione.length){obszar.textContent="Brak dopasowania zapisanych kodów do aktualnych granic.";gotowe=true;return;}
      const ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg"),P=projection(woj,360,7);
      svg.setAttribute("viewBox","0 0 360 "+P.H.toFixed(1));svg.setAttribute("role","img");svg.setAttribute("aria-label","Mapa Polski z wyróżnionymi gminami i powiatami, w których zapisano trafienia lub pomyłki");
      for(const f of woj){const path=document.createElementNS(ns,"path");path.setAttribute("class","zr-woj");path.setAttribute("d",P.path(f.geometry,.3));svg.append(path);}
      // Wszystkie pierścienie i rzeczywiste kształty; obrysy powiatów pod gminami.
      trafione.sort((a,b)=>(a.kind==="gmina")-(b.kind==="gmina"));
      for(const b of trafione){const path=document.createElementNS(ns,"path"),title=document.createElementNS(ns,"title");path.setAttribute("class",b.pomylki?(b.trafienia?"zr-mieszana":"zr-pomylka"):"zr-trafienie");path.setAttribute("d",P.path(b.u.f.geometry,0));path.setAttribute("fill-rule","evenodd");title.textContent=(b.u.full||b.u.label||b.u.n)+" · trafienia: "+b.trafienia+", pomyłki: "+b.pomylki;path.append(title);svg.append(path);}
      const opis=document.createElement("small");opis.textContent="Zielone – trafienia · czerwone – pomyłki · złote – oba wyniki · granice PRG"+(nieznane?" · brak dopasowania: "+nieznane:"");
      const lista=document.createElement("ul");for(const b of trafione){const li=document.createElement("li"),a=document.createElement("a");a.href=b.pomylki?powtorkaRundyLink(b.kind,b.id):b.kind==="gmina"?"encyklopedia.html#g"+b.id:powtorkaRundyLink(b.kind,b.id);a.textContent=(b.u.full||b.u.label||b.u.n)+" · "+b.trafienia+" ✓"+(b.pomylki?" · "+b.pomylki+" ✗ · 5 pytań ›":" · Poznaj ›");li.append(a);lista.append(li);}
      obszar.replaceChildren(svg,opis,lista);gotowe=true;
    }catch(e){if(panel.isConnected)obszar.textContent="Mapy nie wczytano. Zamknij i otwórz ponownie lub przejdź do statystyk.";}finally{laduje=false;}});
  }
  if(!ideal){const a=document.createElement("a");a.className="zr-statystyki";a.href="statystyki.html";a.textContent="Wszystkie pomyłki i powtórki ›";panel.append(a);}
  // Najpierw właściwy wynik gry, potem krótki wgląd w naukę, dalej niezmienione akcje i wyniki.
  const ref=el.querySelector(".btnrow,.rows,.zp-wroc,.zp-domapy");if(ref&&ref.parentNode===el)ref.before(panel);else el.append(panel);
  licznikRundy(panel.querySelector(".zr-powitanie strong"),proc);
  return panel;
}
// Gry z własnym wynikiem podają wyłącznie swój już obliczony rezultat; żadnych zapisów ani nagród.
function pokazMigawkeWyniku(el,{ok,wszystkie,etykieta="Poprawne odpowiedzi",tytul="Koniec rundy"}={}){
  if(!el||!Number.isSafeInteger(ok)||ok<0)return;
  const pelny=Number.isSafeInteger(wszystkie)&&wszystkie>=ok&&wszystkie>0;
  const proc=pelny?Math.round(ok/wszystkie*100):null;
  el.querySelector(".zp-migawka")?.remove();const panel=document.createElement("section");panel.className="zp-migawka";panel.setAttribute("aria-label","Wynik rundy");
  const mina=proc!==null?(proc>=80?"delight":proc>=50?"curious":"thinking"):(ok>0?"proud":"thinking");
  panel.innerHTML='<div class="zm-kulka" aria-hidden="true">'+(window.PB?.gracz?PB.gracz(mina):'<img src="kulka.svg" alt="">')+'</div><div class="zm-opis"><b></b><small></small></div><strong class="zm-liczba"></strong>'+(pelny?'<div class="zm-pasek" role="meter" aria-label="Udział trafień" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+proc+'"><i style="width:'+proc+'%"></i></div>':'');
  panel.querySelector(".zm-opis b").textContent=tytul;panel.querySelector(".zm-opis small").textContent=etykieta;panel.querySelector(".zm-liczba").textContent=String(ok)+(pelny?" / "+wszystkie:"");
  const ref=el.querySelector("button,.klocek,.zp-domapy");if(ref?.parentNode===el)ref.before(panel);else el.append(panel);
}
function obserwujKoniec(){
  const sprawdz=el=>{
    const s=sesja;sesja={ok:0,wszystkie:0,bledy:new Map(),trafienia:new Map(),seria:0,rekordSerii:0};
    if(POJ){setTimeout(koniecRundyPoj,500);return;} // pojedynek: kolej drugiego gracza albo wspólny wynik; karty dopiero po „Koniec”
    if(s.wszystkie>=3&&s.ok/s.wszystkie>=0.8)setTimeout(fanfary,250);
    // PolandBall podsumowuje rundę (nie komentuje pojedynczych odpowiedzi)
    if(window.PB&&s.wszystkie>=1){const q=s.ok/s.wszystkie;
      setTimeout(()=>PB.reakcja(q>=.5,q>=.9?"Świetna runda! "+s.ok+"/"+s.wszystkie:q>=.6?"Dobra robota! "+s.ok+"/"+s.wszystkie:q>=.4?"Nieźle! "+s.ok+"/"+s.wszystkie:"Następnym razem będzie lepiej!",3200,q>=.8?"delight":q>=.6?"curious":q>=.4?"thinking":"smutek"),900);}
    const panel=pokazPodsumowanieRundy(el,s);
    // Właściwa punktacja pozostaje w polu gry; nie zastępuj jej % nauki ani nie przeliczaj na nowo.
    const score=el.querySelector(".score");
    if(score&&s.wszystkie>0&&typeof matchMedia==="function"&&!matchMedia("(prefers-reduced-motion: reduce)").matches&&score.animate){
      score.animate([{transform:"translateY(7px) scale(.93)",opacity:.4},{transform:"translateY(-2px) scale(1.02)",opacity:1},{transform:"none",opacity:1}],{duration:560,easing:"ease-out"});
    }
    kartyPoGrze()?.then(wynik=>{
      if(!panel?.isConnected||el.classList.contains("hidden")||!wynik?.karty?.length)return;
      // Tylko nowe, rzeczywiście posiadane i ogłoszone karty z istniejącego mechanizmu.
      const link=document.createElement("a");link.className="zr-nagroda";link.href="karty.html";
      link.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><use href="stat-icons.svg?v=1#cards"/></svg><span></span><b aria-hidden="true">›</b>';
      link.querySelector("span").textContent="Nowe karty w kolekcji: "+wynik.karty.length;panel.append(link);
    });
  };
  ["summary","done","wynik","koniec"].forEach(id=>{
    const el=document.getElementById(id);if(!el)return;
    let byl=el.classList.contains("hidden");
    new MutationObserver(()=>{const teraz=el.classList.contains("hidden");if(byl&&!teraz){if(!el.querySelector(".zp-domapy"))linkMapy(el);powrotGry(el);sprawdz(el);}byl=teraz;}).observe(el,{attributes:true,attributeFilter:["class"]});
  });
}
// przycisk kolekcji kart w prawym górnym rogu każdej gry (z liczbą nowych kart)
function przyciskKolekcji(){
  if(window.PA_OFFLINE_KINGDOM)return;
  if(/karty\.html/.test(location.pathname))return;
  const h=document.querySelector("body header"),a=h&&h.querySelector(".zp-kol"),jk=h&&h.querySelector(".zp-jk");
  if(jk){const odsJk=()=>{jk.querySelector("b").textContent=jokery();};odsJk();ZP_JK_ODS=odsJk;}
  if(!document.querySelector('script[src*="naglowek.js"]')){const sc=document.createElement("script");sc.src="naglowek.js?v=10";document.head.appendChild(sc);}
  if(!a)return;
  // liczba nowych kart dopiero, gdy przeglądarka ma wolną chwilę
  const licz=()=>{const go=()=>Karty.liczbaNowych().then(n=>{if(n>0){const i=document.createElement("i");i.textContent=n>99?"99+":n;a.appendChild(i);}}).catch(()=>{});
    modulKart().then(go).catch(()=>{});};
  setTimeout(()=>{if(window.requestIdleCallback)requestIdleCallback(licz);else licz();},3000);
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",przyciskKolekcji);else setTimeout(przyciskKolekcji,0);
// po każdej grze: nowe karty gmin lecą do kolekcji (moduł ładowany dopiero wtedy, gdy jest potrzebny)
let KARTY_MODUL=null,DZIENNA_W_TOKU=false;
function modulKart(){
  if(window.Karty)return Promise.resolve(window.Karty);
  if(KARTY_MODUL)return KARTY_MODUL;
  KARTY_MODUL=new Promise((resolve,reject)=>{
    let sc=document.querySelector('script[src^="karty.js"]'),nowy=!sc;
    if(nowy){sc=document.createElement("script");sc.src="karty.js?v=52";}
    sc.addEventListener("load",()=>resolve(window.Karty),{once:true});
    sc.addEventListener("error",()=>{KARTY_MODUL=null;sc.remove();reject(Error("Nie wczytano kart"));},{once:true});
    if(nowy)document.head.appendChild(sc);
  });
  return KARTY_MODUL;
}
function kartyPoGrze(){
  if(DZIENNA_W_TOKU)return;
  return modulKart().then(k=>{if(!DZIENNA_W_TOKU)return k.sprawdzPoGrze();}).catch(()=>{});
}
async function nagrodaDnia(typ,dzien,warunki){
  if(!warunki?.ukonczone||warunki.poddane)return null;
  DZIENNA_W_TOKU=true;
  try{
    const k=await modulKart(),g=await k.nagrodaDnia(typ,dzien,warunki);
    if(g)komunikat("Nagroda dnia: paczka trafiła do albumu kart!",3600);
    return g;
  }catch(e){komunikat("Nie udało się odebrać paczki. Odśwież wynik, aby spróbować ponownie.",4000);return null;}
  finally{DZIENNA_W_TOKU=false;}
}

if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",obserwujKoniec);else obserwujKoniec();

/* ---- mapa „Gdzie to jest?”: ciemny podkład Esri bez podpisów, granice województw, przybliżanie ---- */
/* ---- „Gdzie to jest?”: ocena odległości (do 5 km trafione, do 1 km premia) ---- */
const TRAF_KM=5,PREMIA_KM=1,PREMIA_PKT=200;
function ocenaGdzie(km,skala){
  skala=skala||150;
  const pts=km<=TRAF_KM?1000:Math.round(1000*Math.exp(-(km-TRAF_KM)/skala));
  const dziesiatka=km<=PREMIA_KM,trafione=km<=TRAF_KM,premia=dziesiatka?PREMIA_PKT:0;
  const odl=(km<10?km.toFixed(1).replace(".",","):String(Math.round(km)))+" km";
  return {pts,premia,razem:pts+premia,trafione,dziesiatka,odl,
    naglowek:dziesiatka?"W dziesiątkę! "+odl+" · premia +"+PREMIA_PKT:trafione?"Trafione! "+odl:"Błąd "+odl};
}
/* ---- podpisy miast na mapie po odpowiedzi: stolice województw, siedziby powiatów i większe miasta.
   Kolejność ważności, podpis po prawej, lewej, nad albo pod kropką; bez nachodzenia na siebie i na znaczniki gry. ---- */
let ETYK=null;
function etykietyStyl(){
  if(document.getElementById("zp-etyk-styl"))return;
  const s=document.createElement("style");s.id="zp-etyk-styl";
  s.textContent=".zp-etyk-ik{width:0!important;height:0!important;background:none;border:none}"
    +".zp-etyk{position:absolute;left:0;top:0;pointer-events:none;animation:zpEtyk .45s ease-out both}"
    +".zp-etyk i{position:absolute;left:-3.5px;top:-3.5px;width:7px;height:7px;border-radius:50%;background:#3A2A14;border:1.5px solid #FFF6E0;box-sizing:border-box}"
    +".zp-etyk.r3 i{left:-5px;top:-5px;width:10px;height:10px;background:#E84A3C}"
    +".zp-etyk b{position:absolute;white-space:nowrap;font:800 11px/1 Rubik,RubikZ,system-ui,sans-serif;color:#3A2A14;letter-spacing:.1px;"
    +"text-shadow:0 0 2px #FFF6E0,0 0 2px #FFF6E0,1px 1px 0 #FFF6E0,-1px -1px 0 #FFF6E0,1px -1px 0 #FFF6E0,-1px 1px 0 #FFF6E0}"
    +".zp-etyk.r2 b{font-size:12px}.zp-etyk.r3 b{font-size:13.5px;font-weight:900;text-transform:uppercase;letter-spacing:.6px}"
    +".zp-etyk.p b{left:7px;top:0;transform:translateY(-50%)}.zp-etyk.l b{right:7px;top:0;transform:translateY(-50%)}"
    +".zp-etyk.g b{left:0;bottom:7px;transform:translateX(-50%)}.zp-etyk.d b{left:0;top:7px;transform:translateX(-50%)}"
    +"@keyframes zpEtyk{from{opacity:0;transform:scale(.85)}}@media (prefers-reduced-motion:reduce){.zp-etyk{animation:none}}";
  document.head.appendChild(s);
}
function etykietyMiast(map){
  etykietyStyl();
  const warstwa=L.layerGroup().addTo(map);let cele=[],widac=false,nr=0;
  const dane=()=>ETYK||(ETYK=fetch("miasta-etykiety.json?v=1").then(r=>r.ok?r.json():[]).catch(()=>[]));
  const FS={1:11,2:12,3:13.5};
  async function rysuj(){
    const moj=++nr,l=await dane();if(!widac||moj!==nr)return;
    warstwa.clearLayers();
    const roz=map.getSize(),M=6,zaj=[];
    const kolizja=b=>b[0]<M||b[1]<M||b[2]>roz.x-M||b[3]>roz.y-M||zaj.some(z=>b[0]<z[2]+3&&b[2]>z[0]-3&&b[1]<z[3]+3&&b[3]>z[1]-3);
    // znaczniki gry: cel z podpisem nad nim i miejsce kliknięcia
    cele.forEach(c=>{const p=map.latLngToContainerPoint(c.ll),w=c.n?c.n.length*7.5+20:0;zaj.push([p.x-Math.max(14,w/2),p.y-(c.n?40:14),p.x+Math.max(14,w/2),p.y+14]);});
    const pomin=new Set(cele.filter(c=>c.n).map(c=>norm(c.n)));
    const ile=Math.max(5,Math.min(24,Math.round(roz.x*roz.y/13000)));
    const b=map.getBounds(),kand=l.filter(c=>b.contains([c[1],c[2]])&&!pomin.has(norm(c[0])))
      .sort((x,y)=>y[3]*(y[4]===3?100:y[4]===2?2.5:1)-x[3]*(x[4]===3?100:x[4]===2?2.5:1));
    let n=0;
    for(const [nazwa,lat,lon,,r] of kand){
      if(n>=ile)break;
      const p=map.latLngToContainerPoint([lat,lon]),fs=FS[r],w=nazwa.length*fs*(r===3?.72:.6)+4,h=fs+4,kropka=[p.x-5,p.y-5,p.x+5,p.y+5];
      if(kolizja(kropka))continue;
      const opcje=[["p",[p.x+6,p.y-h/2,p.x+7+w,p.y+h/2]],["l",[p.x-7-w,p.y-h/2,p.x-6,p.y+h/2]],["g",[p.x-w/2,p.y-7-h,p.x+w/2,p.y-6]],["d",[p.x-w/2,p.y+6,p.x+w/2,p.y+7+h]]];
      const ok=opcje.find(o=>!kolizja(o[1]));if(!ok)continue;
      zaj.push(kropka,ok[1]);n++;
      L.marker([lat,lon],{interactive:false,keyboard:false,icon:L.divIcon({className:"zp-etyk-ik",iconSize:[0,0],
        html:'<span class="zp-etyk r'+r+' '+ok[0]+'" style="animation-delay:'+(n*25)+'ms"><i></i><b>'+nazwa.replace(/[<>&]/g,"")+'</b></span>'})}).addTo(warstwa);
    }
  }
  let t=null;const pozniej=()=>{clearTimeout(t);t=setTimeout(rysuj,60);};
  map.on("moveend zoomend resize",()=>{if(widac)pozniej();});
  return {
    // cele: [{ll:[lat,lon],n:"nazwa celu"}, {ll:[lat,lon]}]; podpisy pojawiają się po dolocie mapy
    pokaz(c){cele=c||[];widac=true;dane();setTimeout(()=>{if(widac)rysuj();},950);},
    ukryj(){widac=false;nr++;warstwa.clearLayers();}
  };
}

function mapaGdzie(el){
  const PL_B=L.latLngBounds([48.9,13.9],[55.0,24.3]);
  const map=L.map(el,{zoomControl:true,attributionControl:true,minZoom:5,maxZoom:12,maxBounds:PL_B.pad(0.4),zoomSnap:0.25});
  L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}",{maxZoom:16,attribution:"Esri"}).addTo(map);
  map.fitBounds(PL_B);
  loadWoj().then(w=>L.geoJSON({type:"FeatureCollection",features:w.map(x=>x.f)},{style:()=>({color:"#6FA3AA",weight:1.2,opacity:.8,fill:false}),interactive:false}).addTo(map)).catch(()=>{});
  const ov=L.layerGroup().addTo(map),PIN={radius:8,color:"#0A181B",weight:2,fillColor:"#E8F1EE",fillOpacity:1};
  let aktywna=false,cb=null;
  map.on("click",e=>{
    if(!aktywna)return;
    ov.clearLayers();L.circleMarker(e.latlng,PIN).addTo(ov);
    cb&&cb({lat:e.latlng.lat,lon:e.latlng.lng});
  });
  if(window.ResizeObserver)new ResizeObserver(()=>map.invalidateSize({pan:false})).observe(map.getContainer());
  return {map,
    start(){aktywna=true;ov.clearLayers();map.invalidateSize({pan:false});map.flyToBounds(PL_B,{duration:.4});},
    naKlik(f){cb=f;},
    pokaz(c,g){
      aktywna=false;ov.clearLayers();
      L.circle([c.lat,c.lon],{radius:50000,color:"#F2C14E",weight:1,opacity:.6,fill:false,interactive:false}).addTo(ov);
      L.polyline([[g.lat,g.lon],[c.lat,c.lon]],{color:"#F2C14E",weight:2,dashArray:"6 5",interactive:false}).addTo(ov);
      L.circleMarker([g.lat,g.lon],PIN).addTo(ov);
      L.circleMarker([c.lat,c.lon],{radius:9,color:"#0A181B",weight:2,fillColor:"#F2C14E",fillOpacity:1}).addTo(ov)
        .bindTooltip(c.name,{permanent:true,direction:"top",className:"nazwa",offset:[0,-8]});
      map.flyToBounds(L.latLngBounds([[g.lat,g.lon],[c.lat,c.lon]]).pad(0.5),{maxZoom:9,duration:.6});
    }
  };
}

/* ---- pojedynek na jednym telefonie: obaj gracze dostają te same pytania ---- */
let POJ=null;const LOS=Math.random;
function ziarno(s){Math.random=seeded("pojedynek-"+s);}
function planszaPoj(html,przyciski){
  let el=document.getElementById("zp-poj");
  if(!el){el=document.createElement("div");el.id="zp-poj";document.body.appendChild(el);}
  el.innerHTML='<div class="okno">'+html+'<div class="btnrow">'+przyciski.map((b,i)=>'<button class="'+(b.glowny?"big":"ghost")+'" data-i="'+i+'">'+b.t+'</button>').join("")+'</div></div>';
  el.classList.remove("hidden");
  el.querySelectorAll("[data-i]").forEach(x=>x.onclick=()=>{el.classList.add("hidden");przyciski[+x.dataset.i].f();});
}
function znaczek(){
  let z=document.getElementById("zp-gracz");
  if(!POJ){if(z)z.remove();return;}
  if(!z){z=document.createElement("div");z.id="zp-gracz";document.body.appendChild(z);}
  z.textContent="Gracz "+POJ.gracz;z.className="g"+POJ.gracz;
}
function odliczPoj(tytul,gotowe){
  let el=document.getElementById("zp-odl");
  if(!el){el=document.createElement("div");el.id="zp-odl";el.className="odlicz";document.body.appendChild(el);}
  odliczanie(el,tytul,"te same pytania dla obojga",3,gotowe,POJ&&POJ.gracz===2?"#7FD8C6":"#F2C14E");
}
function wynikZPodsumowania(){
  const s=document.querySelector("#summary .score,#done .score");
  if(!s)return 0;
  const m=s.textContent.replace(/\s/g,"").match(/-?\d+/);return m?+m[0]:0;
}
function koniecRundyPoj(){
  const w=wynikZPodsumowania();
  if(POJ.gracz===1){
    POJ.wyniki[0]=w;
    planszaPoj('<b class="kto2">Gracz 2</b><p>Gracz 1 zdobył <strong>'+fmt(w)+'</strong>. Teraz Twoja kolej: te same pytania, w tej samej kolejności.</p>',
      [{t:"Zaczynam",glowny:true,f:()=>{POJ.gracz=2;znaczek();ziarno(POJ.seed);odliczPoj("Gracz 2",()=>{const b=document.getElementById("againBtn");if(b)b.click();});}}]);
  }else{
    POJ.wyniki[1]=w;Math.random=LOS;
    const [a,b]=POJ.wyniki,remis=a===b,wyg=a>b?1:2;
    planszaPoj('<b>'+(remis?"Remis!":"Wygrywa gracz "+wyg+"!")+'</b><div class="tabela"><div class="'+(wyg===1&&!remis?"lider":"")+'"><span>Gracz 1</span><strong>'+fmt(a)+'</strong></div><div class="'+(wyg===2&&!remis?"lider":"")+'"><span>Gracz 2</span><strong>'+fmt(b)+'</strong></div></div>',
      [{t:"Koniec",f:()=>{POJ=null;znaczek();kartyPoGrze();}},{t:"Rewanż",glowny:true,f:()=>{POJ={gracz:1,seed:(LOS()*1e9)|0,wyniki:[]};znaczek();ziarno(POJ.seed);odliczPoj("Gracz 1",()=>{const b=document.getElementById("againBtn");if(b)b.click();});}}]);
    if(!remis)setTimeout(fanfary,300);
  }
}

/* ---- obszar gry: puste = cała Polska, inaczej lista nazw województw ---- */
let OBSZAR=[];
function wObszarze(it){
  if(!OBSZAR.length)return true;
  if(!it)return false;
  if(!it.woj&&it.lat!=null&&it.lon!=null)it.woj=wojOf(it.lon,it.lat);
  return OBSZAR.indexOf(it.woj)>=0;
}

/* ---- kreator ustawień: kolejne ekrany zamiast formularza ---- */
const ILU={
  m:'<svg viewBox="0 0 120 70" class="kr-miasto"><path class="z" d="M0 62 H120"/><path d="M18 62 V44 L30 34 L42 44 V62 Z"/><path class="d" d="M26 62 V52 H34 V62"/><path d="M58 62 V48 L68 40 L78 48 V62 Z"/><circle class="t" cx="96" cy="46" r="9"/><path class="z" d="M96 55 V62"/></svg>',
  s:'<svg viewBox="0 0 120 70" class="kr-miasto"><path class="z" d="M0 62 H120"/><path d="M8 62 V46 L18 38 L28 46 V62 Z"/><path d="M34 62 V30 H58 V62 Z"/><path class="o" d="M39 36 H44 M48 36 H53 M39 44 H44 M48 44 H53 M39 52 H44 M48 52 H53"/><path d="M66 62 V26 L72 14 L78 26 V62 Z"/><path d="M84 62 V40 H110 V62 Z"/><path class="o" d="M89 46 H94 M100 46 H105 M89 54 H94 M100 54 H105"/></svg>',
  d:'<svg viewBox="0 0 120 70" class="kr-miasto"><path class="z" d="M0 62 H120"/><path d="M6 62 V34 H24 V62 Z"/><path d="M28 62 V8 H48 V62 Z"/><path class="o" d="M33 16 H43 M33 24 H43 M33 32 H43 M33 40 H43 M33 48 H43"/><path d="M52 62 V20 L62 4 L72 20 V62 Z"/><path d="M76 62 V26 H96 V62 Z"/><path class="o" d="M81 34 H91 M81 42 H91 M81 50 H91"/><path d="M100 62 V40 H116 V62 Z"/></svg>'
};
// Ilustracje wyboru z tych samych rzeczywistych geometrii co mapa gry.
function ilustracjeObszaru(lista,box){
  if(!lista.length||!box)return;
  const cele=box.querySelectorAll("[data-kr-mapa]");if(!cele.length)return;
  const P=projection(lista.map(w=>w.f),104,4);
  const granice=lista.map(w=>P.path(w.f.geometry,0.65));
  cele.forEach(el=>{
    const podzial=el.dataset.krMapa==="woj";
    el.innerHTML='<svg class="kr-pl'+(podzial?' kr-podzial':'')+'" viewBox="0 0 104 '+P.H.toFixed(1)+'" aria-hidden="true" focusable="false">'+granice.map(d=>'<path d="'+d+'"/>').join("")+'</svg>';
  });
}
function krIkona(id){return '<div class="kr-ikona" aria-hidden="true">'+(window.PAIkony?.svg(id)||"")+'</div>';}
function kreatorGry(cfg){
  const setup=document.getElementById("setup");if(!setup)return;
  const pamiec="kreator-"+cfg.klucz;
  let zap={};try{zap=JSON.parse(localStorage.getItem(pamiec)||"{}");}catch(e){}
  const w={woj:zap.woj||[],wielkosc:zap.wielkosc||"dsm",rundy:zap.rundy||5,wybor:zap.wybor||{}};
  // stary formularz zostaje ukryty, bo gra czyta z niego ustawienia
  const stare=document.createElement("div");stare.className="hidden";stare.id="stareUstawienia";
  [...setup.childNodes].forEach(n=>stare.appendChild(n));
  setup.appendChild(stare);
  const k=document.createElement("div");k.className="kreator";setup.appendChild(k);
  setup.classList.add("z-kreatorem");
  const kroki=cfg.kroki;
  let i=0,podWoj=false,WOJL=[];
  loadWoj().then(l=>{WOJL=l;if(kroki[i]==="obszar"&&podWoj)rysuj();else ilustracjeObszaru(WOJL,k);}).catch(()=>{});
  function zapamietaj(){try{localStorage.setItem(pamiec,JSON.stringify(w));}catch(e){}}
  function kropki(){return '<div class="kr-postep"><span>Krok '+(i+1)+' z '+kroki.length+'</span><div class="kr-kropki" aria-hidden="true">'+kroki.map((_,j)=>'<i class="'+(j<i?"byl":j===i?"teraz":"")+'"></i>').join("")+'</div></div>';}
  function rysuj(kier){
    const krok=kroki[i],ost=i===kroki.length-1;
    let tyt="",pod="",tresc="",dalej=true;
    if(krok==="obszar"&&!podWoj){
      tyt="Gdzie grasz?";pod="Cała Polska albo wybrane województwa.";
      tresc='<div class="kr-karty dwie">'
        +'<button class="kr-karta'+(w.woj.length?"":" wybrana")+'" data-a="pl">'+'<div data-kr-mapa="pl">'+krIkona('map')+'</div><b>Cała Polska</b><small>wszystkie województwa</small></button>'
        +'<button class="kr-karta'+(w.woj.length?" wybrana":"")+'" data-a="woj">'+'<div data-kr-mapa="woj">'+krIkona('map')+'</div><b>Województwa</b><small>'+(w.woj.length?"wybrano "+w.woj.length:"wybierz na mapie")+'</small></button></div>';
      dalej=false;
    }else if(krok==="obszar"){
      tyt="Które województwa?";pod="Zaznacz jedno albo kilka.";
      tresc='<div class="kr-woje">'+(WOJL.length?WOJL.map(x=>{
        const P=projection([x.f],60,3);
        return '<button class="kr-woj'+(w.woj.indexOf(x.name)>=0?" wybrana":"")+'" data-w="'+x.name+'"><svg viewBox="0 0 60 '+P.H.toFixed(0)+'"><path d="'+P.path(x.f.geometry,0.8)+'"/></svg><span>'+x.name+'</span></button>';
      }).join(""):'<div class="datastate">Wczytywanie mapy…</div>')+'</div>';
      dalej=w.woj.length>0;
    }else if(krok==="wielkosc"){
      tyt=cfg.tytulWielkosci?cfg.tytulWielkosci(w):"Jakie miasta?";pod="Można zaznaczyć kilka naraz.";
      tresc='<div class="kr-karty trzy">'+[["m","Małe","do 20 tys."],["s","Średnie","20 do 100 tys."],["d","Duże","ponad 100 tys."]].map(([v,t,o])=>
        '<button class="kr-karta maly'+(w.wielkosc.indexOf(v)>=0?" wybrana":"")+'" data-v="'+v+'">'+ILU[v]+'<b>'+t+'</b><small>'+o+'</small></button>').join("")+'</div>';
      dalej=w.wielkosc.length>0;
    }else if(krok==="pojedynek"){
      tyt="Kto gra?";pod="W pojedynku obie osoby dostają te same pytania, jedna po drugiej.";
      const akt=w.wybor.pojedynek||"1";
      tresc='<div class="kr-karty dwie">'
        +'<button class="kr-karta'+(akt==="1"?" wybrana":"")+'" data-p="1">'+krIkona('compass')+'<b>Sam</b><small>własny rekord</small></button>'
        +'<button class="kr-karta'+(akt==="2"?" wybrana":"")+'" data-p="2">'+krIkona('swords')+'<b>Pojedynek</b><small>dwie osoby, jeden telefon</small></button></div>';
      dalej=false;
    }else if(krok==="rundy"){
      tyt="Ile rund?";pod="Przesuń albo przewiń kółkiem.";
      tresc='<div class="kr-rundy"><div class="kr-liczba">'+w.rundy+'</div>'
        +'<input type="range" min="5" max="'+(cfg.maxRund||25)+'" step="5" value="'+w.rundy+'">'
        +'<div class="kr-skala">'+[...Array(((cfg.maxRund||25)-5)/5+1)].map((_,j)=>'<span>'+(5+j*5)+'</span>').join("")+'</div></div>';
    }else if(typeof krok==="object"){
      tyt=krok.tytul;pod=krok.opis||"";
      const akt=w.wybor[krok.pole]!=null?w.wybor[krok.pole]:krok.domyslny;
      tresc='<div class="kr-karty '+(krok.opcje.length===2?"dwie":"trzy")+'">'+krok.opcje.map(o=>
        '<button class="kr-karta'+(String(o.v)===String(akt)?" wybrana":"")+'" data-o="'+o.v+'">'+(o.ilu||"")+'<b>'+o.t+'</b><small>'+(o.opis||"")+'</small></button>').join("")+'</div>';
      dalej=!krok.auto;
    }
    k.innerHTML=kropki()+'<div class="kr-ekran '+(kier<0?"wstecz":"")+'"><h2>'+tyt+'</h2><p>'+pod+'</p>'+tresc+'</div>'
      +'<div class="kr-dol">'+(i>0||podWoj?'<button class="ghost kr-wstecz">Wstecz</button>':'')
      +(dalej||krok==="obszar"&&podWoj?'<button class="big kr-dalej"'+(krok==="obszar"&&podWoj&&!w.woj.length?" disabled":"")+'>'+(ost?"Zagraj":"Dalej")+'</button>':'')+'</div>'
      +'<div class="datastate kr-stan"></div>';
    ilustracjeObszaru(WOJL,k);
    // Przełączniki wielokrotnego wyboru zachowują czytelną informację również bez koloru.
    k.querySelectorAll("[data-w],[data-v]").forEach(b=>b.setAttribute("aria-pressed",String(b.classList.contains("wybrana"))));
    // obsługa
    k.querySelectorAll("[data-a]").forEach(b=>b.onclick=()=>{
      if(b.dataset.a==="pl"){w.woj=[];dalejKrok();}else{podWoj=true;rysuj(1);}
    });
    k.querySelectorAll("[data-w]").forEach(b=>b.onclick=()=>{
      const n=b.dataset.w,ix=w.woj.indexOf(n);
      if(ix>=0)w.woj.splice(ix,1);else w.woj.push(n);
      b.classList.toggle("wybrana");
      b.setAttribute("aria-pressed",String(b.classList.contains("wybrana")));
      const d=k.querySelector(".kr-dalej");if(d)d.disabled=!w.woj.length;
    });
    k.querySelectorAll("[data-p]").forEach(b=>b.onclick=()=>{
      w.wybor.pojedynek=b.dataset.p;
      k.querySelectorAll("[data-p]").forEach(x=>x.classList.toggle("wybrana",x===b));
      setTimeout(dalejKrok,180);
    });
    k.querySelectorAll("[data-v]").forEach(b=>b.onclick=()=>{
      const v=b.dataset.v;
      w.wielkosc=w.wielkosc.indexOf(v)>=0?w.wielkosc.replace(v,""):w.wielkosc+v;
      b.classList.toggle("wybrana");
      b.setAttribute("aria-pressed",String(b.classList.contains("wybrana")));
      const d=k.querySelector(".kr-dalej");if(d)d.disabled=!w.wielkosc.length;
    });
    k.querySelectorAll("[data-o]").forEach(b=>b.onclick=()=>{
      w.wybor[krok.pole]=b.dataset.o;
      k.querySelectorAll("[data-o]").forEach(x=>x.classList.toggle("wybrana",x===b));
      if(krok.auto!==false)setTimeout(dalejKrok,180);
    });
    const r=k.querySelector('input[type=range]');
    if(r){
      const pisz=()=>{w.rundy=+r.value;const l=k.querySelector(".kr-liczba");l.textContent=r.value;l.classList.remove("skok");void l.offsetWidth;l.classList.add("skok");};
      r.oninput=pisz;
      k.querySelector(".kr-rundy").addEventListener("wheel",e=>{e.preventDefault();r.value=Math.max(+r.min,Math.min(+r.max,+r.value+(e.deltaY<0?5:-5)));pisz();},{passive:false});
    }
    const wst=k.querySelector(".kr-wstecz");
    if(wst)wst.onclick=()=>{if(krok==="obszar"&&podWoj){podWoj=false;rysuj(-1);}else{i=Math.max(0,i-1);podWoj=false;rysuj(-1);}};
    const d=k.querySelector(".kr-dalej");if(d)d.onclick=dalejKrok;
  }
  function dalejKrok(){
    if(i<kroki.length-1){i++;podWoj=false;rysuj(1);return;}
    start();
  }
  function start(){
    zapamietaj();
    OBSZAR=w.woj.slice();
    const sc=document.getElementById("scope");
    if(sc)sc.querySelectorAll("input").forEach(x=>{x.checked=w.wielkosc.indexOf(x.value)>=0;});
    const rs=document.getElementById("rounds");
    if(rs){if(![...rs.options].some(o=>+o.value===w.rundy)){const o=document.createElement("option");o.value=o.textContent=w.rundy;rs.appendChild(o);}rs.value=String(w.rundy);}
    kroki.forEach(kr=>{if(typeof kr==="object"&&kr.pole){
      const el=document.getElementById(kr.pole),v=w.wybor[kr.pole]!=null?w.wybor[kr.pole]:kr.domyslny;
      if(el){el.value=v;el.dispatchEvent(new Event("change"));}
    }});
    // pojedynek: bez trybu nauki (inaczej drugi gracz dostałby inne pytania) i ze wspólnym ziarnem losowania
    if(kroki.indexOf("pojedynek")>=0&&w.wybor.pojedynek==="2"){
      POJ={gracz:1,seed:(LOS()*1e9)|0,wyniki:[]};
      const u=document.getElementById("ucz");if(u)u.value="0";
    }else{POJ=null;Math.random=LOS;}
    znaczek();
    const go0=()=>{
      if(POJ)ziarno(POJ.seed);
      if(cfg.start)return cfg.start(w);
      const b=document.getElementById("startBtn");
      if(b&&!b.disabled){b.click();return true;}
      return false;
    };
    const go=()=>go0();
    if(POJ){
      odliczPoj("Gracz 1",()=>{if(go()===false){const id=setInterval(()=>{if(go()!==false)clearInterval(id);},300);}});
      return;
    }
    if(go()===false){
      const stan=k.querySelector(".kr-stan");
      const id=setInterval(()=>{
        const ds=document.getElementById("datastate");if(stan)stan.textContent="Wczytywanie danych… "+(ds?ds.textContent:"");
        if(go()!==false)clearInterval(id);
      },300);
    }
  }
  // powrót do ustawień po grze: od pierwszego ekranu
  let ukryty=setup.classList.contains("hidden");
  new MutationObserver(()=>{const u=setup.classList.contains("hidden");if(ukryty&&!u){i=0;podWoj=false;rysuj();}ukryty=u;})
    .observe(setup,{attributes:true,attributeFilter:["class"]});
  rysuj();
  return w;
}
function ustawObszar(l){OBSZAR=(l||[]).slice();}
function obszarNazwa(){return OBSZAR.length?(OBSZAR.length===1?"woj. "+OBSZAR[0]:OBSZAR.length+" województw"):"cała Polska";}

/* ---- przybliżanie i przesuwanie map SVG (dwa palce, kółko myszki, przeciąganie, podwójne stuknięcie) ---- */
function zoomSvg(svg,przyciski){
  if(svg._zoom)return svg._zoom;
  const vb=()=>svg.getAttribute("viewBox").split(/[ ,]+/).map(Number);
  const ustaw=v=>svg.setAttribute("viewBox",v.map(x=>x.toFixed(2)).join(" "));
  let baza=null;
  const z={reset(){baza=vb();},domyslny(){if(baza)ustaw(baza);}};
  svg._zoom=z;svg.style.touchAction="none";
  const punkt=(cx,cy)=>{const p=svg.createSVGPoint();p.x=cx;p.y=cy;return p.matrixTransform(svg.getScreenCTM().inverse());};
  function skaluj(s,px,py){
    if(!baza)baza=vb();
    const [x,y,w,h]=vb();
    let nw=Math.min(baza[2],Math.max(baza[2]/10,w/s));const k=nw/w,nh=h*k;
    let nx=px-(px-x)*k,ny=py-(py-y)*k;
    ustaw(ogranicz([nx,ny,nw,nh]));
  }
  function ogranicz(v){
    if(!baza)return v;
    const [bx,by,bw,bh]=baza;
    v[0]=Math.max(bx-bw*.1,Math.min(bx+bw*1.1-v[2],v[0]));
    v[1]=Math.max(by-bh*.1,Math.min(by+bh*1.1-v[3],v[1]));
    return v;
  }
  svg.addEventListener("wheel",e=>{e.preventDefault();const p=punkt(e.clientX,e.clientY);skaluj(e.deltaY<0?1.25:0.8,p.x,p.y);},{passive:false});
  const pal=new Map();let start=null,ruch=false;
  svg.addEventListener("pointerdown",e=>{
    pal.set(e.pointerId,{x:e.clientX,y:e.clientY});
    start={vb:vb(),pal:new Map([...pal].map(([k,v])=>[k,{...v}]))};ruch=false;
  });
  svg.addEventListener("pointermove",e=>{
    if(!pal.has(e.pointerId)||!start)return;
    pal.set(e.pointerId,{x:e.clientX,y:e.clientY});
    const pts=[...pal.values()],p0=[...start.pal.values()];
    if(pts.length===1&&p0.length>=1){
      const dx=pts[0].x-p0[0].x,dy=pts[0].y-p0[0].y;
      if(!ruch&&Math.hypot(dx,dy)<8)return;
      ruch=true;
      const m=svg.getScreenCTM(),sx=m.a,sy=m.d;
      const v=start.vb.slice();v[0]-=dx/sx;v[1]-=dy/sy;ustaw(ogranicz(v));
    }else if(pts.length>=2&&p0.length>=2){
      ruch=true;
      const d0=Math.hypot(p0[0].x-p0[1].x,p0[0].y-p0[1].y),d1=Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y);
      ustaw(start.vb);
      const mx=(pts[0].x+pts[1].x)/2,my=(pts[0].y+pts[1].y)/2,p=punkt(mx,my);
      skaluj(d1/Math.max(1,d0),p.x,p.y);
    }
  });
  const koniec=e=>{
    pal.delete(e.pointerId);
    if(ruch){svg._przeciagnieto=Date.now();}
    start=pal.size?{vb:vb(),pal:new Map([...pal].map(([k,v])=>[k,{...v}]))}:null;
  };
  svg.addEventListener("pointerup",koniec);svg.addEventListener("pointercancel",koniec);
  // po przeciągnięciu nie traktujemy puszczenia palca jak wyboru
  svg.addEventListener("click",e=>{if(svg._przeciagnieto&&Date.now()-svg._przeciagnieto<350){e.stopPropagation();e.preventDefault();}},true);
  let ostatni=0;
  svg.addEventListener("dblclick",e=>{const p=punkt(e.clientX,e.clientY);skaluj(2,p.x,p.y);});
  if(przyciski){
    const box=document.createElement("div");box.className="zoom-przyciski";
    box.innerHTML='<button aria-label="Przybliż">+</button><button aria-label="Oddal">−</button><button aria-label="Cała mapa">⤢</button>';
    const [plus,minus,cala]=box.querySelectorAll("button");
    const srodek=()=>{const [x,y,w,h]=vb();return [x+w/2,y+h/2];};
    plus.onclick=e=>{e.stopPropagation();const c=srodek();skaluj(1.6,c[0],c[1]);};
    minus.onclick=e=>{e.stopPropagation();const c=srodek();skaluj(1/1.6,c[0],c[1]);};
    cala.onclick=e=>{e.stopPropagation();z.domyslny();};
    przyciski.appendChild(box);
  }
  return z;
}

/* ---- poprawki z panelu admina (rzeki, herby) ---- */
let POPRAWKI=null;
function poprawki(){
  if(!POPRAWKI)POPRAWKI=fetch("poprawki.json",{cache:"no-cache"}).then(r=>r.ok?r.json():{}).catch(()=>({})).then(p=>({rzeki:p.rzeki||{},herby:p.herby||{}}));
  return POPRAWKI;
}
function popRzeki(lista,p){
  return lista.filter(c=>p.rzeki[c.n]!=="").map(c=>{const r=p.rzeki[c.n];return r?Object.assign({},c,{rzeka:r,rid:null}):c;});
}
function popHerby(lista,p,nazwa){nazwa=nazwa||(c=>c.name||c.n);return lista.filter(c=>p.herby[nazwa(c)]!==false);}

/* ---- samodzielna encyklopedia w osobnej karcie (gra pozostaje bez zmian) ---- */
function celEncykl(c){
  if(!c)return null;
  if(c.p)return "p"+c.p;if(c.g)return "g"+c.g;if(c.w)return "w"+c.w;
  if(c.miasto)return "m="+encodeURIComponent(c.miasto)+(c.lat!=null?"&lat="+c.lat+"&lon="+c.lon:"");
  return null;
}
function encyklopedia(c){
  const h=celEncykl(c);if(!h)return;
  // Osobna karta zachowuje niedokończoną sesję gry; Encyklopedia ma własną nawigację.
  window.open("encyklopedia.html#"+h,"_blank","noopener");
}
// przycisk „Więcej w encyklopedii” w pasku po odpowiedzi
function dopiszEncykl(fb,c){
  if(!fb||!celEncykl(c))return;
  const txt=fb.querySelector(".txt");if(!txt)return;
  const a=document.createElement("a");a.className="ency-link";a.href="encyklopedia.html#"+celEncykl(c);a.target="_blank";a.rel="noopener";
  a.textContent="ⓘ więcej o "+(c.nazwa||c.miasto||"tym miejscu");a.title="Otwórz encyklopedię w nowej karcie";
  a.onclick=e=>e.stopPropagation();
  txt.appendChild(a);
}

/* ---- środki miast (urząd miasta albo centrum) dla widoków z lotu ptaka ---- */
let CENTRA=null;
function centra(){
  if(!CENTRA)CENTRA=fetch("centra.json",{cache:"no-cache"}).then(r=>r.ok?r.json():{}).catch(()=>({}));
  return CENTRA;
}
function doCentrum(lista,mapa){
  // podmienia lat/lon miast na urząd lub centrum, jeśli leży nie dalej niż 8 km od dotychczasowego punktu
  let n=0;
  lista.forEach(c=>{
    const k=mapa[c.n||c.name];if(!k)return;
    let best=null,bd=1e9;k.forEach(([lat,lon,zr])=>{const d=km(c,{lat,lon});if(d<bd){bd=d;best=[lat,lon,zr];}});
    if(best&&bd<8){c.lat=best[0];c.lon=best[1];c.srodek=best[2];n++;}
  });
  return n;
}

/* ---- własny podkład mapy (bez zewnętrznych kafelków): ląd, powiaty, województwa, rzeki ----
   Esri wycofuje ciemny podkład World_Dark_Gray_Base, więc „Gdzie to jest?” rysuje mapę z własnych danych.
   Działa offline i nie wymaga żadnego klucza. */
async function podkladWektorowy(map,opcje){
  opcje=opcje||{};
  const motyw=document.documentElement.classList.contains("plansza");
  const K=motyw?{tlo:"#A9D3C7",lad:"#F3E6C4",pow:"#C9B38A",woj:"#7A6440",rz:"#4F95C9"}:{tlo:"#0F2226",lad:"#1D3D43",pow:"#2C5158",woj:"#6FA3AA",rz:"#3E7FA8"};
  map.getContainer().style.background=K.tlo;
  const [woj,pw]=await Promise.all([loadWoj(),loadPowiaty().catch(()=>[])]);
  const fc=l=>({type:"FeatureCollection",features:l.map(x=>x.f)});
  L.geoJSON(fc(woj),{style:{stroke:false,fill:true,fillColor:K.lad,fillOpacity:1},interactive:false}).addTo(map);
  if(pw.length)L.geoJSON(fc(pw),{style:{color:K.pow,weight:.7,opacity:.9,fill:false},interactive:false}).addTo(map);
  // drogi zamiast rzek: autostrady i ekspresowe na czerwono, główne na pomarańczowo (OpenStreetMap)
  fetch("drogi.json?v=1").then(r=>r.ok?r.json():{}).then(d=>{
    const ll=l=>l.map(([lo,la])=>[la,lo]);
    if(d.g)L.polyline(d.g.map(ll),{color:"#F08A2C",weight:1.4,opacity:.9,interactive:false}).addTo(map);
    if(d.z){L.polyline(d.z.map(ll),{color:"#fff",weight:3.6,opacity:.8,interactive:false}).addTo(map);
      L.polyline(d.z.map(ll),{color:"#D9332B",weight:2.2,opacity:.95,interactive:false}).addTo(map);}
  }).catch(()=>{});
  L.geoJSON(fc(woj),{style:{color:K.woj,weight:1.8,opacity:.95,fill:false},interactive:false}).addTo(map);
  return woj;
}

/* ---- krótki komunikat na dole ekranu ---- */
function komunikat(tekst,ms){
  let el=document.getElementById("zp-komunikat");
  if(!el){el=document.createElement("div");el.id="zp-komunikat";document.body.appendChild(el);}
  el.textContent=tekst;el.className="widoczny";
  clearTimeout(el._t);el._t=setTimeout(()=>{el.className="";},ms||3800);
}

/* ---- telefon: wysokość widocznego ekranu (klawiatura) ---- */
function fitViewport(){
  // wysokość ustawia start.js; tu tylko powrót strony na górę, gdy klawiatura iPhone'a ją przesunie
  const vv=window.visualViewport;if(!vv)return;
  const gora=()=>{if(vv.offsetTop&&vv.scale<=1.01)scrollTo(0,0);};vv.addEventListener("resize",gora);gora();
}
function registerSW(){if("serviceWorker" in navigator&&location.protocol==="https:")navigator.serviceWorker.register("sw.js",{updateViaCache:"none"}).then(r=>r.update()).catch(()=>{});}

/* ---- powiaty: pełne granice PRG (TopoJSON), sąsiedztwo ze wspólnych odcinków granic ---- */
const WOJ_KOD={"02":"dolnośląskie","04":"kujawsko-pomorskie","06":"lubelskie","08":"lubuskie","10":"łódzkie","12":"małopolskie","14":"mazowieckie","16":"opolskie","18":"podkarpackie","20":"podlaskie","22":"pomorskie","24":"śląskie","26":"świętokrzyskie","28":"warmińsko-mazurskie","30":"wielkopolskie","32":"zachodniopomorskie"};
let POWC=null;
async function loadPowiaty(){
  if(POWC)return POWC;
  const t=await (await fetch("powiaty-lekkie.json?v=1")).json();
  const o=t.objects.powiaty,nbi=topojson.neighbors(o.geometries),fs=topojson.feature(t,o).features;
  POWC=fs.map((f,i)=>{
    const k=f.properties.k,n=f.properties.n,city=+k.slice(2)>=60;
    let b=[1e9,1e9,-1e9,-1e9];
    const polys=f.geometry.type==="Polygon"?[f.geometry.coordinates]:f.geometry.coordinates;
    polys.forEach(p=>p[0].forEach(([x,y])=>{if(x<b[0])b[0]=x;if(y<b[1])b[1]=y;if(x>b[2])b[2]=x;if(y>b[3])b[3]=y;}));
    return {f,k,n,city,woj:WOJ_KOD[k.slice(0,2)],bb:b,lon:(b[0]+b[2])/2,lat:(b[1]+b[3])/2,
      label:city?"m. "+n:n,full:(city?"miasto ":"powiat ")+n,short:n,nbi:nbi[i]};
  });
  POWC.forEach(p=>{p.nb=[...new Set(p.nbi.map(i=>POWC[i].k))].filter(k=>k!==p.k);});
  const ile={};POWC.forEach(p=>{const x=p.label;ile[x]=(ile[x]||0)+1;});
  POWC.forEach(p=>{if(ile[p.label]>1){p.label+=" ("+p.woj+")";p.full+=" ("+p.woj+")";}});
  return POWC;
}

/* ---- zakresy wielkości miast: raz wszystkie, raz tylko małe ---- */
const ZAKRESY=[
  ["d","duże","ponad 100 tys."],
  ["s","średnie","20 do 100 tys."],
  ["m","małe","poniżej 20 tys."]
];
// pole wyboru wielkości: można zaznaczyć kilka naraz, domyślnie wszystkie
function zakresy(el,domyslny){
  const zapis=localStorage.getItem("zakres-"+(el.dataset.klucz||"pl"));
  const stan=domyslny||zapis||"dsm";
  el.classList.add("chk");
  el.innerHTML=ZAKRESY.map(([v,t,p])=>
    '<label><input type="checkbox" value="'+v+'"'+(stan.indexOf(v)>=0?" checked":"")+'><b>'+t+'</b><small>'+p+'</small></label>').join("");
  el.addEventListener("change",()=>{
    if(!zakresStan(el,true))el.querySelectorAll("input").forEach(i=>i.checked=true);
    try{localStorage.setItem("zakres-"+(el.dataset.klucz||"pl"),zakresStan(el));}catch(e){}
  });
}
function zakresStan(el,surowe){
  const v=[...el.querySelectorAll("input")].filter(i=>i.checked).map(i=>i.value).join("");
  return surowe?v:(v||"dsm");
}
function wZakresie(c,stan){
  stan=stan||"dsm";
  const p=c.pop||0;
  if(p>=100000)return stan.indexOf("d")>=0;
  if(p>=20000)return stan.indexOf("s")>=0;
  return stan.indexOf("m")>=0;
}

/* ---- tryb nauki: to, co sprawia kłopot, wraca częściej ---- */
const NAUKA="nauka-v1";
let NAU=null;
function nauka(){
  if(!NAU){try{NAU=JSON.parse(localStorage.getItem(NAUKA)||"{}");}catch(e){NAU={};}}
  return NAU;
}
// gry gminne (herby, gminy, kształt gminy) dają postęp konkretnej karcie; wszystkie inne dają żetony na paczki
const GMINNE=["gmina","herb","kontur"];
function lotNagrody(symbol,n){
  const target=document.querySelector(".zp-kol"),source=document.querySelector("#answers .ok,#stage,#pytanie")||document.body;
  if(!target)return;
  const a=source.getBoundingClientRect(),b=target.getBoundingClientRect(),el=document.createElement("span");
  el.textContent=symbol+" +"+n;el.style.cssText="position:fixed;z-index:9999;pointer-events:none;color:#315841;background:#fff6df;border-radius:20px;padding:8px;font-weight:700;left:"+(a.left+a.width/2)+"px;top:"+(Math.min(innerHeight-60,a.top+a.height/2))+"px";
  document.body.append(el);
  if(matchMedia("(prefers-reduced-motion: reduce)").matches||!el.animate){setTimeout(()=>el.remove(),450);return;}
  const r=el.getBoundingClientRect();const anim=el.animate([{transform:"translate(-50%,0) scale(1)",opacity:1},{transform:"translate("+(b.left-r.left)+"px,"+(b.top-r.top)+"px) scale(.5)",opacity:.2}],{duration:750,easing:"cubic-bezier(.3,.1,.5,1)"});anim.onfinish=()=>el.remove();
}
/* żetony na karty za gry niegminne: każda dobra odpowiedź daje punkty, a 10 punktów to 1 żeton.
   (Monety są tylko w Podboju, na serwerze.)
   Zwykłe pytanie 5 pkt (2 trafienia = żeton); szybkie gry z mnóstwem odpowiedzi mniej:
   Więcej czy mniej 1 pkt (10 trafień = żeton). 25 żetonów = paczka z kartą. */
const MONETY_PKT={ludnosc:1};
function punktyMonet(kind){
  let a=(+localStorage.getItem("monety-pkt")||0)+(MONETY_PKT[kind]??5);
  const n=Math.floor(a/10);if(n){zeton(n);a-=n*10;}
  try{localStorage.setItem("monety-pkt",String(a));}catch(e){}
}
function zeton(n){
  const ile=n||1;
  try{localStorage.setItem("karty-zetony",String((+localStorage.getItem("karty-zetony")||0)+ile));}catch(e){return;}
  if(window.ZPWaluty)ZPWaluty.lot("token",ile,document.querySelector(".zp-kol"),document.querySelector("#answers .ok,#stage,#pytanie"));
  else lotNagrody("Ż",ile);
}
/* ---- podpowiedzi 50/50: +1 za każde 5 dobrych odpowiedzi z rzędu (5, 10, 15…), zbierają się na zapas.
   Użycie podpowiedzi zeruje serię. Gra podaje poprawną odpowiedź przez jokerCel albo opcję „poprawne” pola wpisu. ---- */
let JOKER_CEL=null,JOKER_RECZNY=false;
const IKONA_5050=window.ZPWaluty?.svg("hint")||'<span class="ik5050">50/50</span>';
function jokery(){return +localStorage.getItem("jokery")||0;}
function seria(){return +localStorage.getItem("seria-globalna")||0;}
let ZP_JK_ODS=null;
function dodajJoker(n,powod){
  let przyznano=false;try{localStorage.setItem("jokery",String(jokery()+(n||1)));przyznano=true;}catch(e){}
  if(przyznano&&window.ZPWaluty)ZPWaluty.lot("hint",n||1,document.querySelector(".zp-jk")||document.getElementById("zp-joker"),document.querySelector("#answers .ok,#stage,#pytanie"));
  komunikat("+"+(n||1)+" podpowiedź 50/50"+(powod?" · "+powod:""),2600);odswiezJoker();if(ZP_JK_ODS)ZP_JK_ODS();
}
function seriaOdp(ok){
  let s=seria();
  if(ok){s++;if(s%5===0)setTimeout(()=>dodajJoker(1,"seria "+s+" z rzędu!"),500);}else s=0;
  try{localStorage.setItem("seria-globalna",String(s));}catch(e){}
}
function jokerCel(fn){JOKER_CEL=fn;JOKER_RECZNY=true;}
function jokerBox(){const b=document.getElementById("answers");return b&&!b.classList.contains("hidden")?b:null;}
function odswiezJoker(){
  const box=jokerBox();let j=document.getElementById("zp-joker");
  const aktywne=box?[...box.querySelectorAll("button")].filter(b=>!b.disabled&&!b.classList.contains("fade")):[];
  const widac=box&&JOKER_CEL&&jokery()>0&&aktywne.length>=3&&!box.dataset.joker;
  if(!widac){if(j)j.remove();return;}
  if(!j){
    if(!document.getElementById("zp-joker-styl")){const s=document.createElement("style");s.id="zp-joker-styl";
      s.textContent="#zp-joker .ik5050{width:28px;height:28px;flex:none}#zp-joker .ile{background:#fff;border:2px solid #3A2A14;border-radius:999px;padding:0 8px}#zp-joker{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;margin:0 0 8px;min-height:40px;border-radius:12px;border:3px solid #3A2A14;box-shadow:0 3px 0 #3A2A14;background:#F5B82E;color:#3A2A14;font:900 14px Rubik,RubikZ,sans-serif;cursor:pointer;animation:zpJok .4s cubic-bezier(.3,1.6,.5,1)}"
        +"#zp-joker b{font-family:Bungee,BungeeZ,sans-serif;font-weight:400}#zp-joker:active{transform:translateY(3px);box-shadow:none}@keyframes zpJok{from{transform:scale(.6);opacity:0}}";
      document.head.appendChild(s);}
    j=document.createElement("button");j.id="zp-joker";j.type="button";
    j.onclick=()=>{
      const box=jokerBox();if(!box||!JOKER_CEL)return;
      const cel=[].concat(JOKER_CEL()||[]);
      const zle=[...box.querySelectorAll("button")].filter(b=>!b.disabled&&!b.classList.contains("fade")&&!cel.some(c=>pasuje(b.textContent,[c])));
      if(zle.length<2)return;
      shuffle(zle).slice(0,2).forEach(b=>{b.disabled=true;b.classList.add("fade");b.style.opacity=".25";});
      box.dataset.joker="1";
      try{localStorage.setItem("jokery",String(Math.max(0,jokery()-1)));localStorage.setItem("seria-globalna","0");}catch(e){}
      komunikat("Podpowiedź 50/50 użyta. Punkty bez zmian, seria liczy się od nowa");odswiezJoker();if(ZP_JK_ODS)ZP_JK_ODS();
    };
    box.parentNode.insertBefore(j,box);
  }
  j.innerHTML=IKONA_5050+'<span>Podpowiedź <b>50/50</b></span><span class="ile">× '+jokery()+'</span>';
}
// nowe pytanie (nowe przyciski w #answers) = podpowiedź znów dostępna
let jokerKolejka=0;
function obserwujJoker(){
  new MutationObserver(m=>{
    if(m.some(x=>x.target&&x.target.id==="answers"&&x.type==="childList"&&x.addedNodes.length)){const b=document.getElementById("answers");if(b)delete b.dataset.joker;}
    cancelAnimationFrame(jokerKolejka);jokerKolejka=requestAnimationFrame(odswiezJoker);
  }).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:["class","disabled"]});
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",obserwujJoker);else setTimeout(obserwujJoker,0);
// maskotka PolandBall: ładowana na każdej stronie z grą, reaguje na odpowiedzi
(function(){if(window.PB||document.querySelector('script[src*="polandball.js"]'))return;const s=document.createElement("script");s.src="polandball.js?v=11";document.head.appendChild(s);})();
function zapisz(kind,id,ok,cicho){
  if(!cicho){poswiata(ok);sesja.wszystkie++;if(ok){sesja.ok++;sesja.seria++;sesja.rekordSerii=Math.max(sesja.rekordSerii,sesja.seria);zapamietajMiejsce(sesja.trafienia,kind,id);}else{sesja.seria=0;zapamietajPomylke(sesja,kind,id);}seriaOdp(ok);pb("odpowiedz",ok,seria());}
  if(ok&&kind!=="wymienianie"&&GMINNE.indexOf(kind)<0)punktyMonet(kind);
  const s=nauka(),k=kind+":"+id,r=s[k]||{ok:0,no:0};
  if(ok){r.ok++;if(GMINNE.includes(kind))lotNagrody(kind==="kontur"?"▣":"◈",1);}else r.no++;
  r.t=Date.now();s[k]=r;
  try{localStorage.setItem(NAUKA,JSON.stringify(s));}catch(e){}
}
function waga(kind,id){
  const r=nauka()[kind+":"+id];
  if(!r)return 1.6;                       // nieznane: trochę częściej niż opanowane
  const w=1+1.8*r.no-0.55*r.ok;
  return Math.max(0.35,Math.min(6,w));
}
function opanowane(kind,id){
  const r=nauka()[kind+":"+id];
  return r?(r.ok-r.no>=2?"dobrze":r.no>r.ok?"slabo":"srednio"):"nowe";
}
function statystyki(kind){
  const s=nauka(),out={nowe:0,slabo:0,srednio:0,dobrze:0,ok:0,no:0};
  Object.keys(s).forEach(k=>{
    if(kind&&k.indexOf(kind+":")!==0)return;
    const r=s[k];out.ok+=r.ok;out.no+=r.no;
    out[r.ok-r.no>=2?"dobrze":r.no>r.ok?"slabo":"srednio"]++;
  });
  return out;
}
// losowanie ważone bez powtórzeń: częściej to, co idzie słabo
function losujNauka(items,kind,idOf,n,uczSie){
  const left=items.slice(),out=[];
  while(out.length<n&&left.length){
    let ws=left.map(it=>uczSie===false?1:waga(kind,idOf(it))),sum=ws.reduce((a,b)=>a+b,0),r=Math.random()*sum,i=0;
    while(r>ws[i]&&i<left.length-1){r-=ws[i];i++;}
    out.push(left.splice(i,1)[0]);
  }
  return out;
}

/* ---- sąsiedztwo województw (z sąsiedztwa powiatów) ---- */
async function wojSasiedzi(){
  const pw=await loadPowiaty(),by={};pw.forEach(p=>by[p.k]=p);
  const m={};
  pw.forEach(p=>{
    const a=p.k.slice(0,2);m[a]=m[a]||new Set();
    p.nb.forEach(k=>{const b=k.slice(0,2);if(b!==a)m[a].add(b);});
  });
  const out={};Object.keys(m).forEach(k=>out[k]=[...m[k]]);
  return out;
}

/* ---- gminy: pełne granice PRG ---- */
const TYP_GMINY={"1":"gmina miejska","2":"gmina wiejska","3":"gmina miejsko-wiejska"};
let GMC=null;
async function loadGminy(){
  if(GMC)return GMC;
  const pw=await loadPowiaty();
  const t=await (await fetch("gminy.topojson?v=17")).json();
  const o=t.objects.gminy||Object.values(t.objects).sort((a,b)=>(b.geometries||[]).length-(a.geometries||[]).length)[0];
  const fs=topojson.feature(t,o).features;
  const powNazwa={};pw.forEach(p=>powNazwa[p.k]=p.full);
  const ile={};fs.forEach(f=>{const n=f.properties.n;ile[n]=(ile[n]||0)+1;});
  // Miasta na prawach powiatu są także gminami; wybieramy pełne gminy (TERYT 1/2/3).
  GMC=fs.filter(f=>f.geometry&&/^[0-9]{6}[123]$/.test(String(f.properties.k))).map(f=>{
    const k=String(f.properties.k),n=f.properties.n,typ=k.slice(-1);
    let b=[1e9,1e9,-1e9,-1e9];
    const polys=f.geometry.type==="Polygon"?[f.geometry.coordinates]:f.geometry.coordinates;
    polys.forEach(p=>p[0].forEach(([x,y])=>{if(x<b[0])b[0]=x;if(y<b[1])b[1]=y;if(x>b[2])b[2]=x;if(y>b[3])b[3]=y;}));
    const dopisek=ile[n]>1?(typ==="1"?" (miasto)":typ==="2"?" (wiejska)":""):"";
    return {f,k,n,city:+k.slice(2,4)>=61,woj:WOJ_KOD[k.slice(0,2)],bb:b,lon:(b[0]+b[2])/2,lat:(b[1]+b[3])/2,
      short:n,label:n+dopisek,full:"gmina "+n+dopisek,typ:TYP_GMINY[typ]||"gmina",powiat:powNazwa[k.slice(0,4)]||""};
  });
  return GMC;
}

/* ---- losowanie powtarzalne (to samo dla wszystkich w danym dniu) ---- */
function seeded(str){let h=1779033703^str.length;for(let i=0;i<str.length;i++){h=Math.imul(h^str.charCodeAt(i),3432918353);h=h<<13|h>>>19;}
  let a=h>>>0;return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
function dayKey(d){d=d||new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");}
window.ZP={$,pokazMigawkeWyniku,pasekPelny,poPrzerwie,linkMapy,powrotGry,modulKart,ocenaGdzie,etykietyMiast,nagrodaDnia,IKONA_5050,jokery,dodajJoker,jokerCel,seria,zeton,kartyPoGrze,podkladWektorowy,centra,doCentrum,ustawObszar,encyklopedia,dopiszEncykl,poprawki,popRzeki,popHerby,zoomSvg,komunikat,mapaGdzie,fokus,kreatorGry,wObszarze,obszarNazwa,get OBSZAR(){return OBSZAR;},ksztaltZPodkladem,poswiata,fanfary,WOJ_KOD,loadPowiaty,loadGminy,pasek,odliczanie,poleWpisu,pasuje,lapacz,ZAKRESY,zakresy,zakresStan,wZakresie,zapisz,waga,opanowane,statystyki,losujNauka,wojSasiedzi,nauka,seeded,dayKey,FALLBACK,norm,shuffle,pick,fetchT,fmt,km,loadWoj,wojOf,loadCities,projection,fitViewport,registerSW,inRing};
})();

// Konfiguracja i kontrola kont po załadowaniu strony.
(async()=>{if(window.PA_OFFLINE_KINGDOM)return;try{for(const src of ["online-config.js","online.js?v=13"]){await new Promise((resolve,reject)=>{const s=document.createElement("script");s.src=src;s.onload=resolve;s.onerror=reject;document.head.append(s);});}await Online.gate();}catch(e){console.warn("Nie wczytano kont online",e);}})();

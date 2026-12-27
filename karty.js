/* Reguły edycji kart. Ranking percentylowy z remisami, osobno dla miast i wsi. */
window.KartyModel=(()=>{
 // t: 'r' więcej = lepiej, 'o' mniej = lepiej, albo osobno dla grup {miasto,wies}. miasto/wies: waga w OVR (miasta i gminy miejsko-wiejskie / gminy wiejskie).
 // Ludność i gęstość: w mieście więcej = lepiej, na wsi mniej = lepiej. Odległość do stolicy województwa to tylko informacja (bez OVR i rekordów).
 const STATY=[
  {k:'ludnosc',n:'Ludność',t:{miasto:'r',wies:'o'},miasto:1,wies:1},
  {k:'powierzchnia',n:'Powierzchnia',t:'r',miasto:0,wies:0},
  {k:'gestosc',n:'Gęstość zaludnienia',t:{miasto:'r',wies:'o'},miasto:1,wies:1},
  {k:'saldo_migracji',n:'Migracja',t:'r',miasto:1.5,wies:1.5},
  {k:'przyrost_naturalny',n:'Przyrost naturalny',t:'r',miasto:0,wies:1.5},
  {k:'pit_na_mieszk',n:'Dochód gminy z PIT/os.',t:'r',miasto:2,wies:0},
  {k:'bezrobocie_proc',n:'Bezrobocie',t:'o',miasto:2,wies:1},
  {k:'firmy_na_1000',n:'Firmy na 1000 os.',t:'r',miasto:1.5,wies:0},
  {k:'zadluzenie_na_mieszk',n:'Zadłużenie gminy',t:'o',miasto:1,wies:0},
  {k:'mieszkanie_m2_os',n:'Mieszkanie na osobę',t:'r',miasto:1,wies:0},
  {k:'obciazenie_demograficzne',n:'Obciążenie demograficzne',t:'o',miasto:1,wies:1},
  {k:'lesistosc_proc',n:'Lesistość',t:'r',miasto:0,wies:2},
  {k:'drogi_na_100km2',n:'Drogi twarde',t:'r',miasto:0,wies:1},
  {k:'szkoly_na_1000',n:'Szkoły podstawowe',t:'r',miasto:0,wies:1},
  {k:'odleglosc_stolica',n:'Do stolicy woj.',t:'o',miasto:0,wies:0,bezRekordu:true,info:true},
  {k:'wodociag_proc',n:'Wodociągi',t:'r',miasto:0,wies:0,bezRekordu:true},
  {k:'kanalizacja_proc',n:'Kanalizacja',t:'r',miasto:0,wies:0,bezRekordu:true}
 ];
 // przód karty: 10 wskaźników, inne dla miast i dla wsi; reszta w panelu „Pozostałe dane”
 const TWARZ={
  miasto:['ludnosc','gestosc','pit_na_mieszk','bezrobocie_proc','firmy_na_1000','saldo_migracji','zadluzenie_na_mieszk','mieszkanie_m2_os','obciazenie_demograficzne','przyrost_naturalny'],
  wies:['ludnosc','gestosc','lesistosc_proc','przyrost_naturalny','saldo_migracji','bezrobocie_proc','obciazenie_demograficzne','drogi_na_100km2','szkoly_na_1000','kanalizacja_proc']};

 const grupa=g=>g.typ==='gmina wiejska'?'wies':'miasto';
 const kier=(s,gr)=>s.t&&typeof s.t==='object'?s.t[gr]:s.t;   // 'r' albo 'o' dla grupy
 const valid=v=>typeof v==='number'&&Number.isFinite(v);
 const curve=p=>{const a=[[0,40],[.05,50],[.2,58],[.5,65],[.8,75],[.95,85],[.98,90],[1,94]];p=Math.max(0,Math.min(1,p));for(let i=1;i<a.length;i++)if(p<=a[i][0])return Math.round(a[i-1][1]+(a[i][1]-a[i-1][1])*(p-a[i-1][0])/(a[i][0]-a[i-1][0]));return 94;};
 // O(n log n). Remisy mają średnią pozycję, niezależną od kolejności wejścia.
 function rank(list,value,assign,reverse=false){
  const z=list.filter(g=>valid(value(g))).sort((a,b)=>(value(a)-value(b))*(reverse?-1:1));
  for(let i=0;i<z.length;){let j=i+1;while(j<z.length&&value(z[j])===value(z[i]))j++;const p=z.length===1?.5:(i+j-1)/2/(z.length-1);for(let k=i;k<j;k++)assign(z[k],curve(p),p);i=j;}
 }
 function calculate(g,edition,paused=[]){
  g.forEach(x=>{x.oc={};x.rekordy=[];x.grupa=grupa(x);if(valid(x.ludnosc)&&x.powierzchnia>0)x.gestosc=x.ludnosc/x.powierzchnia;});
  for(const group of ['miasto','wies']){
   const z=g.filter(x=>x.grupa===group);
   STATY.forEach(s=>rank(z,x=>x[s.k],(x,v)=>x.oc[s.k]=v,kier(s,group)==='o'));
   const brak=STATY.filter(s=>s[group]&&z.filter(x=>valid(x[s.k])).length<z.length*.8).map(s=>s.k);
   z.forEach(x=>{let sum=0,w=0,available=0;STATY.forEach(s=>{const weight=paused.includes(s.k)||brak.includes(s.k)?0:s[group];if(!weight)return;w+=weight;if(x.oc[s.k]!=null)available+=weight;sum+=weight*(x.oc[s.k]??65);});x.srednia=sum/w;x.pokrycie=available/w;});
   rank(z.filter(x=>x.pokrycie>=.75),x=>x.srednia,(x,v,p)=>{x.ovr=v;x.percentyl=p;});
   z.filter(x=>x.pokrycie<.75).forEach(x=>{x.ovr=null;x.percentyl=null;});
   for(const woj of new Set(z.map(x=>x.woj))){const l=z.filter(x=>x.woj===woj&&x.ovr!=null).sort((a,b)=>b.srednia-a.srednia);l.forEach((x,i)=>x.pozycjaWoj=i&&x.srednia===l[i-1].srednia?l[i-1].pozycjaWoj:i+1);}
  }
  // Rzadkość z rekordzistek: pierwsza piątka w Polsce albo w województwie, w obie strony.
 // Wodociągi i kanalizacja się nasycają (wiele gmin ma 100%), więc nie tworzą rekordów.
 // Grupa remisowa, która wychodzi poza piątkę, odpada (rekord ma coś znaczyć).
 const OPIS={ludnosc:['najwięcej mieszkańców','najmniej mieszkańców'],powierzchnia:['największa powierzchnia','najmniejsza powierzchnia'],gestosc:['najgęściej zaludniona','najrzadziej zaludniona'],
  saldo_migracji:['największy napływ mieszkańców','największy odpływ mieszkańców'],przyrost_naturalny:['najwyższy przyrost naturalny','najniższy przyrost naturalny'],
  pit_na_mieszk:['najwyższy dochód gminy z PIT na mieszkańca','najniższy dochód gminy z PIT na mieszkańca'],bezrobocie_proc:['najwyższe bezrobocie','najniższe bezrobocie'],
  lesistosc_proc:['najbardziej zalesiona','najmniej zalesiona'],szkoly_na_1000:['najwięcej szkół na 1000 os.','najmniej szkół na 1000 os.'],
  firmy_na_1000:['najwięcej firm na 1000 os.','najmniej firm na 1000 os.'],zadluzenie_na_mieszk:['najbardziej zadłużona','najmniej zadłużona'],
  mieszkanie_m2_os:['najwięcej metrów mieszkania na osobę','najciaśniej w mieszkaniach'],obciazenie_demograficzne:['najstarsza demograficznie','najmłodsza demograficznie'],
  drogi_na_100km2:['najgęstsza sieć dróg','najrzadsza sieć dróg'],odleglosc_stolica:['najdalej od stolicy województwa','najbliżej stolicy województwa']};
 const TOP=3;   // podium: legendarna 1. w Polsce, diamentowa 2.–3. w Polsce, złota 1. w województwie, srebrna 2.–3. w województwie
 const scopes=[['pl',g],...Array.from(new Set(g.map(x=>x.woj)),w=>[w,g.filter(x=>x.woj===w)])];
 for(const [scope,z] of scopes)for(const s of STATY){
  if(s.bezRekordu||paused.includes(s.k))continue;
  const a=z.filter(x=>valid(x[s.k]));if(a.length<TOP+1)continue;
  for(const [dir,znak] of [['max',-1],['min',1]]){
   const l=a.slice().sort((p,q)=>(p[s.k]-q[s.k])*znak);
   for(let i=0;i<l.length&&i<TOP;){let j=i+1;while(j<l.length&&l[j][s.k]===l[i][s.k])j++;if(j>TOP)break;
    for(let t=i;t<j;t++)l[t].rekordy.push({k:s.k,dir,scope,miejsce:i+1,rok:edition,wartosc:l[t][s.k],
     opis:(i+1)+'. miejsce '+(scope==='pl'?'w Polsce':'w woj. '+scope.replace(/ie$/,'im'))+': '+(OPIS[s.k]?OPIS[s.k][dir==='max'?0:1]:s.n)});
    i=j;}
  }
 }
 // legendarna: 1. miejsce w Polsce · diamentowa: pierwsza piątka Polski · złota: 1. miejsce w województwie · srebrna: pierwsza piątka województwa
 g.forEach(x=>{const r=x.rekordy,pl=r.filter(q=>q.scope==='pl'),w=r.filter(q=>q.scope!=='pl');
  x.rekordy.sort((p,q)=>(p.scope==='pl'?0:1)-(q.scope==='pl'?0:1)||p.miejsce-q.miejsce);
  x.rz=pl.some(q=>q.miejsce===1)?'legenda':pl.length?'diament':w.some(q=>q.miejsce===1)?'zloto':w.length?'srebro':'zwykla';});
  return g;
 }
 function upgrade(g,all,owned,learning){const mnpK=+g.k.slice(2,4)>=61,county=mnpK?[]:all.filter(x=>x.k.slice(0,4)===g.k.slice(0,4)),count=county.filter(x=>owned.has(x.k)).length;
  const hits=Math.max(0,Number(learning['kontur:'+g.k]?.ok)||0),contour=Math.min(4,Math.floor(hits/10)),powiat=county.length>0&&count===county.length?1:0;
  return {bonus:owned.has(g.k)?contour+powiat:0,powiat,contour,hits,count,total:county.length};
 }
 const score=(g,k,bonus=0,records=false)=>g.oc[k]==null?null:Math.min(99,g.oc[k]+bonus+(records&&g.rekordy.some(r=>r.k===k)?5:0));
 return {STATY,TWARZ,grupa,kier,curve,rank,calculate,upgrade,score};
})();

/* Karty gmin: wspólna logika dla albumu (karty.html), gier (animacja „do inwentarza”) i menu (przycisk Kolekcja).
   Karta jest zdobyta, gdy:
   - trafisz gminę po konturze (Do sześciu razy sztuka, Kształt gminy), nawet z podpowiedziami, albo
   - zbierzesz 3/4/5/6/7 fragmentów zależnie od rzadkości. */
window.Karty=(function(){
  const RZ={legenda:"Legendarna",diament:"Diamentowa",zloto:"Złota",srebro:"Srebrna",zwykla:"Zwykła"},KOLEJ=["legenda","diament","zloto","srebro","zwykla"];
  const RODZAJE=["miasto","herb","miejsce","rzeka","klub","gmina"];
  const PROG=3, PROGI={zwykla:3,srebro:4,zloto:5,diament:6,legenda:7};
  const prog=g=>PROGI[g.rz]||3;
  let DANE=null;
  const Model=window.KartyModel;
  const norm=s=>String(s||"").toLowerCase().replace(/ł/g,"l").normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]/g,"");
  const WOJ_KOD={"02":"dolnośląskie","04":"kujawsko-pomorskie","06":"lubelskie","08":"lubuskie","10":"łódzkie","12":"małopolskie","14":"mazowieckie","16":"opolskie","18":"podkarpackie","20":"podlaskie","22":"pomorskie","24":"śląskie","26":"świętokrzyskie","28":"warmińsko-mazurskie","30":"wielkopolskie","32":"zachodniopomorskie"};

  // CIEK: ręczne ciekawostki z panelu admina; FAKTY: nagłówek ciekawostki każdej gminy z polskiatlas.pl (pełne teksty w fakty/<woj>.json)
  let CIEK={},FAKTY={};const FAKTY_WOJ={};
  const naglowekFaktu=k=>FAKTY[k]||(CIEK[k]&&CIEK[k][0]?CIEK[k][0].t:'');
  async function zaladuj(){
    if(DANE)return DANE;
    fetch("ciekawostki.json").then(r=>r.ok?r.json():{}).then(c=>{CIEK=c||{};}).catch(()=>{});
    const fakty=fetch("fakty-karty.json").then(r=>r.ok?r.json():{}).catch(()=>({}));
    const b=await fetch("baza.json").then(r=>r.json());
    const extra=await fetch("karty-dane.json").then(r=>{if(!r.ok)throw Error("Nie udało się wczytać danych kart");return r.json();});
    // odległość od najbliższej stolicy województwa (narzedzia/odleglosci_stolic.py); brak pliku nie psuje kart
    const geo=await fetch("karty-geo.json").then(r=>r.ok?r.json():{gminy:{}}).catch(()=>({gminy:{}}));
    const g=b.gminy.filter(x=>/[123]$/.test(x.k));
    // rzadkość: im mniej mieszkańców, tym rzadsza; 3 najmniejsze miasta i 3 najmniejsze gminy są diamentowe
    const z=g.filter(x=>x.ludnosc).sort((a,c)=>a.ludnosc-c.ludnosc),n=z.length;
    const diam=new Set(z.filter(x=>x.typ==="gmina miejska").slice(0,3).concat(z.filter(x=>x.typ!=="gmina miejska").slice(0,3)).map(x=>x.k));
    z.forEach((x,i)=>{x.rz=diam.has(x.k)?"diament":i<n*.03?"zloto":i<n*.15?"srebro":i<n*.45?"braz":"zwykla";});
    g.forEach(x=>{if(!x.rz)x.rz="zwykla";x.woj=WOJ_KOD[x.k.slice(0,2)];});
    g.forEach(x=>{x._staryProg={zwykla:3,braz:4,srebro:5,zloto:6,diament:7}[x.rz];const fresh=extra.gminy?.[x.k];if(fresh)Object.assign(x,fresh);const gg=geo.gminy?.[x.k];if(gg)Object.assign(x,gg);if(x.odleglosc_stolica!=null&&x.odleglosc_stolica<1){x.stolicaWoj=true;delete x.odleglosc_stolica;}});
    g.sort((a,c)=>(a.ludnosc||1e9)-(c.ludnosc||1e9)).forEach((x,i)=>x.nr=i+1);
    const pow={};(b.powiaty||[]).forEach(p=>pow[p.k]=p.n);
    g.forEach(x=>{const kp=x.k.slice(0,4);x.powiat=+kp.slice(2)>=61?"miasto na prawach powiatu":"powiat "+(pow[kp]||"");});
    const PO_K={},PO_N={};g.forEach(x=>{PO_K[x.k]=x;(PO_N[norm(x.n)]=PO_N[norm(x.n)]||[]).push(x);});
    DANE={g,PO_K,PO_N,edycja:extra.rok||"edycja 2026",meta:extra};FAKTY=await fakty;przelicz();return DANE;
  }
  const STATY=Model.STATY;
  // nazwa wskaźnika w grach (taka jak na karcie) i podpowiedź kierunku: przy gęstości wygrywa niska
  function nazwaGry(k){const s=STATY.find(x=>x.k===k);return s?(s.gra||s.n):k;}
  function kierunek(k,gr){const s=STATY.find(x=>x.k===k);if(!s)return '';
    if(typeof s.t==='object'&&!gr)return 'Podpowiedź: w miastach wygrywa WIĘCEJ, na wsi MNIEJ'+(k==='gestosc'?' (gęstość)':'')+'. Liczy się ocena gminy w jej grupie.';
    const t=Model.kier(s,gr);
    if(k==='gestosc')return t==='o'?'Podpowiedź: na wsi wygrywa NISKA gęstość':'Podpowiedź: w mieście wygrywa WYSOKA gęstość';
    return t==='o'?'Podpowiedź: mniej znaczy lepiej, wygrywa najniższa wartość':'Podpowiedź: więcej znaczy lepiej, wygrywa najwyższa wartość';}
  function przelicz(){Model.calculate(DANE.g,DANE.edycja,DANE.meta.wstrzymane||[]);}
  // ulepszenia: kolekcja i nauka czytane raz na jedno rysowanie (album sortuje setki kart po OVR),
  // gminy powiatu z gotowego indeksu; pamięć znika w następnym obrocie pętli zdarzeń
  let PAMIEC=null;
  function pamiec(){
    if(!PAMIEC){let n={};try{n=JSON.parse(localStorage.getItem("nauka-v1")||"{}");}catch{}
      if(!DANE.POW4){DANE.POW4=new Map();DANE.g.forEach(x=>{const k=x.k.slice(0,4);if(!DANE.POW4.has(k))DANE.POW4.set(k,[]);DANE.POW4.get(k).push(x);});}
      PAMIEC={mam:zdobyte().mam,n,u:new Map()};setTimeout(()=>{PAMIEC=null;},0);}
    return PAMIEC;
  }
  function ulepszenie(g){const p=pamiec();let u=p.u.get(g.k);if(!u){u=Model.upgrade(g,DANE.POW4.get(g.k.slice(0,4))||[],p.mam,p.n);p.u.set(g.k,u);}return u;}
  function komplet(g){return g.ovr!=null;}
  function wynik(g,k,o={}){return Model.score(g,k,o.rowna?0:ulepszenie(g).bonus,!!o.rekordy);}
  function ocenaOVR(g,rowna=false){return g.ovr==null?null:Math.min(99,g.ovr+(rowna?0:ulepszenie(g).bonus));}
  function gminaPoNazwie(n){
    const l=DANE.PO_N[norm(n)];if(!l)return null;
    return l.find(x=>x.typ==="gmina miejska")||l.find(x=>x.typ==="gmina miejsko-wiejska")||l[0];
  }
  /* zdobyte karty:
     1. Kształt gminy: trafiona gmina to od razu karta,
     2. gry gminne (herby, Gdzie ta gmina, Ciepło-zimno, Kształt gminy): 3–7 trafień tej samej gminy to karta,
     3. wszystkie inne gry dają żetony; 25 żetonów to paczka z 2–7 kartami (zależnie od rodzaju paczki). */
  const PACZKA=25;
  const SZANSE=[["legenda",.001],["diament",.009],["zloto",.04],["srebro",.15],["zwykla",.80]];
  function paczki(){try{return JSON.parse(localStorage.getItem("karty-paczki")||"[]");}catch(e){return [];}}
  function odznaki(){try{return JSON.parse(localStorage.getItem("karty-zestawy-v1")||"{}");}catch{return {};}}
  function zetony(){return (+localStorage.getItem("karty-zetony")||0)+Object.keys(odznaki()).length*25;}
  function zdobyte(stare=false){
    let n={};try{n=JSON.parse(localStorage.getItem("nauka-v1")||"{}");}catch(e){}
    const pkt={},od=new Set(paczki().concat(Object.values(dzienne()).map(r=>r.k).filter(Boolean)));
    Object.entries(n).forEach(([klucz,r])=>{
      if(!(r.ok>0))return;
      const i=klucz.indexOf(":"),rodz=klucz.slice(0,i),id=klucz.slice(i+1);
      let g=null;
      if(rodz==="kontur"){g=DANE.PO_K[id]||gminaPoNazwie(id);if(g)od.add(g.k);return;}
      if(rodz==="gmina")g=DANE.PO_K[id];
      else if(rodz==="herb")g=gminaPoNazwie(id);
      if(g)pkt[g.k]=(pkt[g.k]||0)+r.ok;
    });
    Object.values(JSON.parse(localStorage.getItem("karty-nagrody-v1")||"{}")).forEach(r=>{if(r&&r.k)od.add(r.k);});
    const postep={};
    Object.entries(pkt).forEach(([k,v])=>{const limit=stare?(localStorage.getItem("karty-zasady")==="3"?DANE.PO_K[k]._staryProg:3):prog(DANE.PO_K[k]);if(v>=limit)od.add(k);postep[k]={size:Math.min(v,limit)};});
    return {mam:od,postep};
  }
  // jednorazowo przy zmianie zasad: karty zdobyte po staremu zostają w kolekcji
  function migracja(){
    if(localStorage.getItem("karty-zasady")==="4"){archiwizuj();return;}
    try{
      const stare=JSON.parse(localStorage.getItem("karty-ogloszone")||"[]");
      localStorage.setItem("karty-paczki",JSON.stringify([...new Set(paczki().concat(stare,[...zdobyte(true).mam]))]));
    }catch(e){}
    localStorage.setItem("karty-zasady","4");archiwizuj();
  }
  // paczki czekają na otwarcie; gracz otwiera je sam, po jednej (w środku 2–7 kart)
  function czekajace(){try{return JSON.parse(localStorage.getItem("karty-paczki-czekaja")||"[]");}catch(e){return [];}}
  function dodajCzekajaca(id,kolor){const l=czekajace();l.push({id,kolor,od:Date.now()});localStorage.setItem("karty-paczki-czekaja",JSON.stringify(l));}
  function liczbaPaczek(){return Math.floor(zetony()/PACZKA)+czekajace().length;}
  // sześć rodzajów paczek: im lepsza paczka, tym więcej kart i rzadsze karty w środku
  const PACZKI=[["zwykla",.50],["braz",.27],["srebro",.14],["zloto",.06],["diament",.025],["legenda",.005]];
  const KART_W_PACZCE={zwykla:2,braz:3,srebro:4,zloto:5,diament:6,legenda:7};
  const NAZWA_PACZKI={zwykla:"Zwykła",braz:"Brązowa",srebro:"Srebrna",zloto:"Złota",diament:"Diamentowa",legenda:"Legendarna"};
  // gwarancja: w paczce od srebrnej wzwyż co najmniej jedna karta tej rzadkości lub lepsza
  const GWARANCJA={srebro:"srebro",zloto:"zloto",diament:"diament",legenda:"legenda"};
  const DUPLIKAT=2;   // żetony za kartę, którą już masz
  const DROP={zwykla:[["legenda",.001],["diament",.009],["zloto",.04],["srebro",.15],["zwykla",.80]],braz:[["legenda",.002],["diament",.013],["zloto",.065],["srebro",.24],["zwykla",.68]],srebro:[["legenda",.005],["diament",.025],["zloto",.17],["srebro",.55],["zwykla",.25]],zloto:[["legenda",.02],["diament",.08],["zloto",.60],["srebro",.30]],diament:[["legenda",.10],["diament",.50],["zloto",.30],["srebro",.10]],legenda:[["legenda",.30],["diament",.45],["zloto",.20],["srebro",.05]]};
  function archiwizuj(){
    const owned=zdobyte().mam,records=JSON.parse(localStorage.getItem("karty-rekordy-v1")||"{}"),badges=odznaki();
    for(const k of owned){const g=DANE.PO_K[k];if(g?.rekordy.length&&!records[k+":"+DANE.edycja])records[k+":"+DANE.edycja]={rz:g.rz,rekordy:g.rekordy};}
    for(const woj of new Set(DANE.g.map(g=>g.woj))){const set=DANE.g.filter(g=>g.woj===woj&&g.rekordy.length);if(set.length&&set.every(g=>owned.has(g.k)))badges[DANE.edycja+":"+woj]={woj,rok:DANE.edycja};}
    localStorage.setItem("karty-rekordy-v1",JSON.stringify(records));localStorage.setItem("karty-zestawy-v1",JSON.stringify(badges));
  }
  function losuj(tabela,r=Math.random()){for(const [k,p]of tabela){if(r<p)return k;r-=p;}return tabela.at(-1)[0];}
  function losowaKarta(kolor,bez=new Set(),rz=losuj(DROP[kolor]||DROP.zwykla)){
    const mam=zdobyte().mam;
    let pula=DANE.g.filter(g=>g.rz===rz&&!mam.has(g.k)&&!bez.has(g.k));
    if(!pula.length)pula=DANE.g.filter(g=>g.rz===rz&&!bez.has(g.k));
    if(!pula.length)pula=DANE.g.filter(g=>!bez.has(g.k));
    return pula[Math.floor(Math.random()*pula.length)];
  }
  // cała zawartość paczki: 2–7 różnych kart, posortowanych od najsłabszej (najlepsza na koniec)
  function zawartoscPaczki(kolor){
    const n=KART_W_PACZCE[kolor]||2,bez=new Set(),l=[];
    for(let i=0;i<n;i++){const g=losowaKarta(kolor,bez);if(!g)break;bez.add(g.k);l.push(g);}
    const min=GWARANCJA[kolor];
    if(min&&l.length&&!l.some(g=>KOLEJ.indexOf(g.rz)<=KOLEJ.indexOf(min))){
      bez.delete(l[0].k);const g=losowaKarta(kolor,bez,min);if(g)l[0]=g;
    }
    return l.sort((a,b)=>KOLEJ.indexOf(b.rz)-KOLEJ.indexOf(a.rz)||(a.ovr||0)-(b.ovr||0));
  }
  async function otworzPaczke(){
    await zaladuj();migracja();
    const otworz=()=>{
      // najpierw paczki z nagród (dziennych, za poziomy i mecze), potem paczki za żetony
      const cz=czekajace(),zNagrody=cz.length>0;let kolor;
      if(zNagrody)kolor=cz.shift().kolor;
      else{if(zetony()<PACZKA)return null;kolor=losuj(PACZKI);}
      const karty=zawartoscPaczki(kolor);if(!karty.length)return null;
      const mam=zdobyte().mam,dupl=karty.filter(g=>mam.has(g.k)).length;
      if(zNagrody)localStorage.setItem("karty-paczki-czekaja",JSON.stringify(cz));
      localStorage.setItem("karty-zetony",String((+localStorage.getItem("karty-zetony")||0)-(zNagrody?0:PACZKA)+dupl*DUPLIKAT));
      localStorage.setItem("karty-paczki",JSON.stringify([...new Set(paczki().concat(karty.map(g=>g.k)))]));
      localStorage.setItem("karty-ogloszone",JSON.stringify([...new Set((ogloszone()||[]).concat(karty.map(g=>g.k)))]));
      return karty.map(g=>({...g,_paczka:true,_kolorPaczki:kolor,_duplikat:mam.has(g.k),_joker:false}));
    };
    return navigator.locks?navigator.locks.request("polskoznawca-paczka",otworz):otworz();
  }
  // Jedno rozliczenie na typ zadania i dzień, niezależnie od przeładowania strony.
  // Rekord jest jednocześnie dowodem przyznania i własnością karty: jeden zapis.
  function dzienne(){try{return JSON.parse(localStorage.getItem("karty-dzienne-v1")||"{}");}catch(e){return {};}}
  async function nagrodaDnia(typ,dzien,{ukonczone=false,poddane=false}={}){
    if(!ukonczone||poddane||!["wyzwanie","miasto","gmina","lancuch","trasa","sledztwo"].includes(typ)||!/^\d{4}-\d{2}-\d{2}$/.test(dzien))return null;
    await zaladuj();migracja();
    const przyznaj=()=>{
      const klucz=typ+":"+dzien,zapis=dzienne();if(zapis[klucz])return null;
      const kolor=losuj(PACZKI);
      zapis[klucz]={kolor,przyznano:Date.now(),czeka:true};
      localStorage.setItem("karty-dzienne-v1",JSON.stringify(zapis));
      dodajCzekajaca(klucz,kolor);
      return {paczka:true,kolor};
    };
    // Dwie otwarte karty przeglądarki nie mogą naliczyć tej samej nagrody.
    if(typeof navigator!=="undefined"&&navigator.locks)return navigator.locks.request("polskoznawca-dzienna-nagroda",przyznaj);
    return przyznaj();
  }
  // kolorWymuszony: np. legendarna paczka za skarb tygodnia w Podboju
  async function nagrodaZa(id,kolorWymuszony){
    await zaladuj();migracja();
    const przyznaj=()=>{
      const zapis=JSON.parse(localStorage.getItem("karty-nagrody-v1")||"{}");
      if(zapis[id])return null;
      const kolor=kolorWymuszony&&NAZWA_PACZKI[kolorWymuszony]?kolorWymuszony:losuj(PACZKI);
      // nagroda raz na zadanie; paczka czeka w albumie, aż gracz ją otworzy
      zapis[id]={kolor,czeka:true};localStorage.setItem("karty-nagrody-v1",JSON.stringify(zapis));
      dodajCzekajaca(id,kolor);
      return {paczka:true,kolor};
    };
    return navigator.locks?navigator.locks.request("polskoznawca-nagroda",przyznaj):przyznaj();
  }
  function widziane(){try{return JSON.parse(localStorage.getItem("karty-widziane")||"[]");}catch(e){return [];}}
  function ogloszone(){try{return JSON.parse(localStorage.getItem("karty-ogloszone")||"null");}catch(e){return null;}}
  async function nowe(){
    await zaladuj();migracja();const zPaczek=[];const {mam}=zdobyte();
    let og=ogloszone();
    if(og===null){og=[...mam];localStorage.setItem("karty-ogloszone",JSON.stringify(og));return [];}   // pierwszy raz: bez zalewu kart
    const n=[...mam].filter(k=>og.indexOf(k)<0);
    if(n.length)localStorage.setItem("karty-ogloszone",JSON.stringify(og.concat(n)));
    return n.map(k=>{const g=DANE.PO_K[k];g._paczka=zPaczek.indexOf(k)>=0;return g;}).sort((a,b)=>KOLEJ.indexOf(a.rz)-KOLEJ.indexOf(b.rz));
  }
  async function liczbaNowych(){await zaladuj();migracja();const {mam}=zdobyte(),w=widziane();return [...mam].filter(k=>w.indexOf(k)<0).length;}

  /* ================== WYGLĄD KARTY (wspólny dla albumu i prezentacji) ================== */
  const IK={
   ludnosc:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><circle cx="9" cy="8" r="3.5"/><path d="M2 21c0-4 3-6.5 7-6.5s7 2.5 7 6.5"/><circle cx="17.5" cy="9" r="2.6"/><path d="M17 14.6c3 .2 5 2.3 5 6.4"/></svg>',
   powierzchnia:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><rect x="3" y="3" width="18" height="18" rx="1"/><path d="M3 9h3M3 15h3M9 3v3M15 3v3"/></svg>',
   gestosc:'<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="6" cy="6" r="2"/><circle cx="12" cy="6" r="2"/><circle cx="18" cy="6" r="2"/><circle cx="6" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="18" cy="12" r="2"/><circle cx="6" cy="18" r="2"/><circle cx="12" cy="18" r="2"/><circle cx="18" cy="18" r="2"/></svg>',
   saldo_migracji:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M4 8h14l-4-4M20 16H6l4 4"/></svg>',
   przyrost_naturalny:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M3 19l7-7 4 3 7-10M15 5h6v6"/></svg>',
   szkoly_na_1000:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8l9-5 9 5-9 5zM6 10v7c4 3 8 3 12 0v-7M21 8v7"/></svg>',
   dochod_na_mieszk:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><circle cx="12" cy="12" r="9"/><path d="M9 8h6l-6 8h6"/></svg>',
   bezrobocie_proc:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V4h6v3M3 13h18"/></svg>',
   wodociag_proc:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z"/></svg>',
   kanalizacja_proc:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><circle cx="12" cy="12" r="9"/><path d="M7 9h10M6 12h12M7 15h10"/></svg>',
   lesistosc_proc:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"><path d="M12 2l6 9h-3l4 6H5l4-6H6z"/><path d="M12 17v5"/></svg>',
   firmy_na_1000:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"><path d="M3 21V9l6 4V9l6 4V5h6v16z"/></svg>',
   zadluzenie_na_mieszk:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M8 12h8"/></svg>',
   mieszkanie_m2_os:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"><path d="M3 11l9-7 9 7v10H3z"/><path d="M9 21v-6h6v6"/></svg>',
   obciazenie_demograficzne:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 3v18M4 7h16M4 7l-2 6h4zM20 7l-2 6h4z"/></svg>',
   drogi_na_100km2:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M8 3L4 21M16 3l4 18M12 5v3M12 11v3M12 17v3"/></svg>',
   odleglosc_stolica:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="18" r="2.5"/><path d="M18 3l1.5 3 3.5.5-2.5 2.4.6 3.4L18 10.6l-3.1 1.7.6-3.4L13 6.5l3.5-.5z"/><path d="M8 16c3-2 4-4 8-5" stroke-dasharray="2 2.5"/></svg>'};
  const TYP={"gmina miejska":"MIASTO","gmina wiejska":"WIEŚ","gmina miejsko-wiejska":"M-W"};
  const WS={"dolnośląskie":"DLŚ","kujawsko-pomorskie":"K-P","lubelskie":"LUB","lubuskie":"LBU","łódzkie":"ŁDZ","małopolskie":"MAŁ","mazowieckie":"MAZ","opolskie":"OPO","podkarpackie":"PKR","podlaskie":"PDL","pomorskie":"POM","śląskie":"ŚLĄ","świętokrzyskie":"ŚWK","warmińsko-mazurskie":"W-M","wielkopolskie":"WLK","zachodniopomorskie":"ZPM"};
  const mnp=g=>+g.k.slice(2,4)>=61;
  const liczba=(v,d)=>Number(v).toLocaleString("pl-PL",{maximumFractionDigits:d==null?1:d});
  function wartosc(g,k){
    const v=g[k];if(!Number.isFinite(v))return "brak danych";
    if(k==="ludnosc")return liczba(v,0)+" mieszk.";
    if(k==="powierzchnia")return liczba(v,1)+" km²";
    if(k==="gestosc")return liczba(v,0)+" os./km²";
    if(k==="saldo_migracji"||k==="przyrost_naturalny")return (v>0?"+":"")+liczba(v)+"‰";
    if(k==="pit_na_mieszk")return liczba(v,0)+" zł/os.";
    if(k==="szkoly_na_1000")return liczba(v,2)+" / 1000 os.";
    if(k==="firmy_na_1000")return liczba(v,0)+" / 1000 os.";
    if(k==="zadluzenie_na_mieszk")return liczba(v,0)+" zł/os.";
    if(k==="mieszkanie_m2_os")return liczba(v,1)+" m²/os.";
    if(k==="obciazenie_demograficzne")return liczba(v,1)+" na 100";
    if(k==="drogi_na_100km2")return liczba(v,0)+" km/100 km²";
    if(k==="odleglosc_stolica")return liczba(v,0)+" km";
    return liczba(v)+"%";
  }
  let HERBY={};
  function herbSrc(g){
    if(HERBY[g.n]&&g.typ!=="gmina wiejska")return HERBY[g.n];
    return g.herb?"https://commons.wikimedia.org/wiki/Special:FilePath/"+encodeURIComponent(g.herb)+"?width=80":"";
  }
  const esc=t=>String(t).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"})[c]);
  // Awers kolekcjonerski: kluczowe dane, prawdziwe rekordy, następnie najmocniejsze
  // oceny bazowe w grupie. To tylko kolejność prezentacji, nie zmiana obliczeń OVR.
  const ETYKIETY={ludnosc:"Ludność",powierzchnia:"Powierzchnia",gestosc:"Gęstość",
    saldo_migracji:"Migracja",przyrost_naturalny:"Przyrost naturalny",pit_na_mieszk:"PIT na os.",
    bezrobocie_proc:"Bezrobocie",firmy_na_1000:"Firmy",zadluzenie_na_mieszk:"Zadłużenie",
    mieszkanie_m2_os:"Mieszkanie / os.",obciazenie_demograficzne:"Obciążenie demogr.",
    lesistosc_proc:"Lesistość",drogi_na_100km2:"Drogi twarde",szkoly_na_1000:"Szkoły",
    odleglosc_stolica:"Do stolicy woj.",wodociag_proc:"Wodociągi",kanalizacja_proc:"Kanalizacja"};
  const IK_STAT=k=>IK[k]||(k==="pit_na_mieszk"?IK.dochod_na_mieszk:IK.ludnosc);
  const wstrzymane=()=>DANE?.meta?.wstrzymane||[];
  const statNaKarcie=k=>STATY.find(s=>s.k===k);
  function statystykiFrontu(g,{mini=false,ukryj=null,zablokowana=false}={}){
    const grupa=g.grupa||Model.grupa(g),pauza=wstrzymane(),dozwolone=k=>!pauza.includes(k)&&statNaKarcie(k)&&!statNaKarcie(k).info;
    const stałe=Model.TWARZ[grupa].filter(dozwolone);
    // W Karcie w ciemno pozycja ani podkreślenie wskaźnika nie zdradza ukrytej odpowiedzi.
    // Pozostaje dotychczasowy stały zestaw, z dodatkowym ukrytym polem jeśli nie było go na awersie.
    if(ukryj)return [...new Set([...stałe,...(dozwolone(ukryj)?[ukryj]:[])])].map(k=>({k}));
    const kluczowe=grupa==="wies"?["ludnosc","lesistosc_proc","saldo_migracji","przyrost_naturalny","bezrobocie_proc"]:
      ["ludnosc","pit_na_mieszk","bezrobocie_proc","firmy_na_1000","saldo_migracji"];
    const rekordy=new Map();
    if(!zablokowana)for(const r of g.rekordy||[])if(dozwolone(r.k)&&Number.isFinite(g[r.k])&&!rekordy.has(r.k))rekordy.set(r.k,r);
    const najlepsze=STATY.filter(s=>dozwolone(s.k)&&s[grupa]>0&&Number.isFinite(g.oc?.[s.k])&&Number.isFinite(g[s.k]))
      .sort((a,b)=>g.oc[b.k]-g.oc[a.k]||b[grupa]-a[grupa]).map(s=>s.k);
    const wyroznik=zablokowana?undefined:[...rekordy.keys(),...najlepsze].find(k=>k!=="ludnosc");
    const lista=mini?["ludnosc",wyroznik,...kluczowe]:["ludnosc",wyroznik,...kluczowe,...[...rekordy.keys()].slice(0,2),...najlepsze,...stałe];
    return [...new Set(lista.filter(dozwolone))].slice(0,mini?2:8).map(k=>({k,rekord:rekordy.get(k),wyroznik:k===wyroznik}));
  }
  function statTitle(s){return s.k==="pit_na_mieszk"?"Dochód gminy z PIT na mieszkańca (nie pensja)":s.n;}
  // Barwa oznacza mocną/słabą ocenę bazową względem tej samej grupy, nigdy samą
  // surową liczbę ani premię. Krzywa Model.curve: 85 i 50 to okolice 5% skrajów.
  // Regionalne i krajowe podium również może wyróżniać pole. Powierzchnia jest neutralna.
  function skrajStat(g,s,q){
    const base=g.oc?.[s.k],gr=g.grupa||Model.grupa(g),kr=Model.kier(s,gr);
    if(!Number.isFinite(g[s.k])||!Number.isFinite(base)||s.info||s.k==="powierzchnia"||!["r","o"].includes(kr)||wstrzymane().includes(s.k))return null;
    if(base>=85)return {kl:"kk-skraj-plus",znak:"▲ Atut",opis:"Wysoka ocena bazowa "+base+" (85–94), w swojej grupie"};
    if(base<=50)return {kl:"kk-skraj-minus",znak:"▼ Słabość",opis:"Niska ocena bazowa "+base+" (40–50), w swojej grupie"};
    if(q.rekord){
      const z=znakRekordu(q.rekord,g);if(z==="neutral")return null;
      return z==="plus"?{kl:"kk-skraj-plus",znak:"▲ Atut",opis:"Korzystny rekord w Polsce lub województwie według zasad gry"}
        :{kl:"kk-skraj-minus",znak:"▼ Słabość",opis:"Niekorzystny rekord w Polsce lub województwie według zasad gry"};
    }
    return null;
  }
  function statHTML(g,q,ot,o,oc,mini){
    const s=statNaKarcie(q.k),kr=typeof s.t==="object"?Model.kier(s,g.grupa||Model.grupa(g)):null,show=ot&&o.ukryj!==s.k;
    const raw=show?wartosc(g,s.k):"",pkt=show&&oc[s.k]!=null?oc[s.k]:"?";
    const rekord=q.rekord?((q.rekord.dir==="min"?"↓ ":"↑ ")+q.rekord.miejsce+". "+(q.rekord.scope==="pl"?"w Polsce":"w woj.")):"";
    // Tryb w ciemno: brak nowych oznaczeń na całej karcie, również niejawnych.
    const skraj=show&&!o.ukryj?skrajStat(g,s,q):null;
    const title=statTitle(s)+(kr?" · "+(kr==="o"?"Na wsi mniej = lepiej":"W mieście więcej = lepiej"):"")+(show?" · "+raw:"")+(rekord?" · "+(q.rekord.opis||rekord):"")+(skraj?" · "+skraj.opis:"");
    const classes=[kr?"kier-"+(kr==="o"?"dol":"gora"):"",q.wyroznik?"kk-wyroznienie":"",skraj?.kl].filter(Boolean).join(" ");
    return '<span data-k="'+s.k+'"'+(classes?' class="'+classes+'"':'')+' title="'+esc(title)+'">'
      +(!mini?IK_STAT(s.k):'')+'<em>'+(!mini&&kr?'<u>'+(kr==="o"?"▼":"▲")+'</u>':'')+esc(ETYKIETY[s.k]||s.n)+'</em>'
      +(!mini?'<b>'+pkt+'</b>':'')+'<i>'+esc(raw)+'</i>'
      +(skraj||rekord&&!mini?'<small class="kk-rekord-znak"'+(skraj?' aria-label="'+esc(skraj.opis+(rekord&&!mini?", "+rekord:""))+'"':'')+'>'+(skraj?'<mark>'+skraj.znak+'</mark>':'')+(rekord&&!mini?'<strong>'+esc(rekord)+'</strong>':'')+'</small>':'')+'</span>';
  }
  function naglowekKarty(g,tyl=false){
    const typ=mnp(g)?"MNP":TYP[g.typ]||"GM";
    return '<div class="kk-top"><span>POLSKI ATLAS</span><span>'+(tyl?'REWERS · ':'')+esc(WS[g.woj]||"")+' · '+typ+'</span></div>';
  }
  function tozsamoscKarty(g,nazwa,ot,pelna){
    const jednostka=ot?(mnp(g)?"Miasto na prawach powiatu":esc(g.typ))+(pelna?" · woj. "+esc(g.woj):"")+(mnp(g)?"":(pelna?"<br>":" · ")+esc(String(g.powiat).replace(/^powiat /,pelna?"powiat ":"pow. "))):"woj. "+esc(g.woj);
    return '<div class="kk-tozsamosc"><div class="kk-nazwa">'+(ot?nazwa.html:"???")+'</div><div class="kk-jedn">'+jednostka+'</div></div>';
  }
  function stopkaKarty(g,tyl=false,pokaz=false){
    return '<div class="kk-rz"'+(tyl&&!pokaz&&g.k==='1009032'?' data-nb="1"':'')+'><span>'+RZ[g.rz].toUpperCase()+'</span><span>#'+g.nr+'</span></div>';
  }
  function lewaKarty(g,h,ocena,bonus,ot,blind,pokaz=false){
    return '<div class="kk-lewa"><small class="kk-ocena-label">OVR</small>'+(pokaz?'<span class="kk-ovr" aria-label="OVR '+ocena+'">'+ocena+'</span>':'<button type="button" class="kk-ovr" data-ovr="'+g.k+'" aria-label="OVR '+ocena+(!ot||blind?'':' – dlaczego taka ocena?')+'"'+(!ot||blind?' disabled':'')+'>'+ocena+'</button>')
      +(ot&&bonus?'<small class="kk-premia">+'+bonus+'</small>':'')
      +'<div class="kk-herb-pole">'+(h?'<img class="kk-herb" alt="Herb: '+esc(g.n)+'" loading="lazy" src="'+esc(h)+'" onerror="this.remove()">':'')+'</div></div>';
  }
  function zachetaFaktu(g,fakt){
    return '<button type="button" class="kk-wst" data-c="'+g.k+'" aria-label="Czy wiesz, że… '+esc(fakt)+'? Odkryj ciekawostkę">'+KULA+'<span class="kk-wst-tekst"><small>CZY WIESZ, ŻE…</small><strong>'+esc(fakt)+'</strong><em>Odkryj ciekawostkę</em></span><i aria-hidden="true">›</i></button>';
  }
  // Szerokości glifów w 1/1000 em: Barlow Condensed 800 (Google Fonts v13)
  // oraz bezpieczne maksimum Rubik 800 / Liberation Sans Bold na czas ładowania fontu.
  const ZNAKI_NAZW="ABCDEFGHIJKLMNOPQRSTUVWXYZĄĆĘŁŃÓŚŹŻ0123456789-–",SZER_BARLOW=[508, 477, 470, 480, 441, 427, 473, 483, 235, 462, 505, 437, 558, 522, 479, 474, 467, 481, 454, 485, 480, 506, 707, 490, 492, 419, 508, 470, 441, 516, 522, 479, 454, 419, 419, 456, 294, 451, 446, 508, 450, 451, 422, 446, 446, 337, 383],SZER_AWARYJNA=[735, 722, 722, 728, 667, 632, 778, 759, 346, 686, 722, 611, 842, 730, 778, 691, 778, 722, 680, 652, 736, 710, 944, 715, 695, 672, 735, 722, 667, 619, 730, 778, 680, 672, 672, 699, 556, 677, 684, 709, 668, 671, 599, 694, 662, 474, 564];
  function szerokoscSlowa(w,tab){
    return [...w.toLocaleUpperCase("pl-PL")].reduce((sum,c)=>sum+(tab[ZNAKI_NAZW.indexOf(c)]??1000),0)/1000;
  }
  // Zachowujemy całe wyrazy, ale dobieramy wielkość według ich rzeczywistej
  // szerokości w kroju, zamiast przyjmować, że każda litera ma pełne em.
  function nazwaKarty(n){
    const words=String(n).trim().split(/\s+/);
    const szer=tab=>Math.max(1,...words.map(w=>szerokoscSlowa(w,tab)));
    const rozmiar=(tab,margines)=>Math.min(10.2,margines/szer(tab)).toFixed(2)+"cqw";
    return {html:words.map(w=>'<span class="kk-slowo">'+esc(w)+'</span>').join(" "),size:rozmiar(SZER_BARLOW,68.5),fallback:rozmiar(SZER_AWARYJNA,80)};
  }
  // tryb: "mini" (album), "pelna" (podgląd i prezentacja)
  function karta(g,o){
    o=o||{};const ot=o.otwarta!==false,pelna=o.tryb==="pelna",u=o.rowna?{bonus:0,count:0,total:0,hits:0}:ulepszenie(g),oc=Object.fromEntries(Object.entries(g.oc||{}).map(([k,v])=>[k,Math.min(99,v+u.bonus)])),h=ot?herbSrc(g):"";
    const rows=statystykiFrontu(g,{mini:!pelna,ukryj:o.ukryj,zablokowana:!ot}),nazwa=ot?nazwaKarty(g.n):null;
    const st=ot?'<div class="kk-stat-head">'+(pelna?'<span>Wskaźniki</span><span>Oceny</span>':'<span>Najważniejsze dane</span>')+'</div><div class="kk-st">'+rows.map(q=>statHTML(g,q,ot,o,oc,!pelna)).join("")+'</div>':
      '<div class="kk-mask"><span>Do zdobycia</span><b>'+Math.max(0,Number(o.postep)||0)+' / '+prog(g)+'</b><small>fragmentów</small></div>';
    const fakt=ot&&pelna&&!o.ukryj&&!o.rowna&&naglowekFaktu(g.k);
    const kulka=ot&&!fakt&&!o.ukryj&&!o.pokaz&&CIEK[g.k]?'<button type="button" class="kk-pb" data-c="'+g.k+'" aria-label="Ciekawostki">'+KULA+'</button>':"";
    const ocena=ot&&g.ovr!=null?Math.min(99,g.ovr+u.bonus):"?";
    return '<div class="kk karta-atlas kk-'+(pelna?"pelna":"mini")+' r-'+g.rz+(u.bonus===5?' holograficzna':'')+(ot?"":" zablokowana")+(o.ukryj?' kk-blind':'')+'" data-k="'+g.k+'"'+(ot?' style="--kk-nazwa-max:'+nazwa.size+';--kk-nazwa-awaryjna:'+nazwa.fallback+'"':'')+(o.ukryj?' data-blind="true"':'')+'>'+
      (o.nowa?'<span class="kk-nowa">NOWA</span>':'')+'<span class="kk-ramka"></span><span class="kk-polysk" aria-hidden="true"></span>'
      +'<div class="kk-tresc">'+naglowekKarty(g)
      +'<div class="kk-hero">'+lewaKarty(g,h,ocena,u.bonus,ot,o.ukryj,o.pokaz)+'<div class="kk-mapka" data-m="'+g.k+'"></div>'+kulka+'</div>'
      +tozsamoscKarty(g,nazwa,ot,pelna)
      +st
      +(fakt?zachetaFaktu(g,fakt):'')
      +(pelna&&ot&&!o.ukryj&&!o.bezSzczegolow?szczegoly(g,u,o):'')+stopkaKarty(g)+'</div></div>';
  }
  // rekord dobry (zielony), zły (czerwony) albo neutralny (złoty)
  function znakRekordu(r,g){
    if(r.k==='powierzchnia')return 'neutral';
    const s=STATY.find(x=>x.k===r.k),lepiejMniej=s&&Model.kier(s,(g&&g.grupa)||'miasto')==='o';
    return (r.dir==='max')!==lepiejMniej?'plus':'minus';
  }
  // rekordy: zielone dobre, czerwone złe, złote neutralne; krajowe z flagą i większe
  // kompakt: krótszy opis („1. w Polsce · najwięcej mieszkańców”), żeby wszystkie zmieściły się pod kartą
  function rekordyHTML(g,limit,kompakt){
    if(!g.rekordy||!g.rekordy.length)return '';
    const l=limit?g.rekordy.slice(0,limit):g.rekordy;
    return '<ul class="kk-rekordy'+(kompakt?' kompakt'+(l.length>=5?' dwie':''):'')+'">'+l.map(r=>{const z=znakRekordu(r,g),kraj=r.scope==='pl';
      const tekst=kompakt?(r.miejsce+'. '+(kraj?'w Polsce':'w woj.')+' · '+String(r.opis).split(': ').slice(1).join(': ')):r.opis;
      return '<li class="'+z+(kraj?' kraj':'')+'"><i>'+(kraj?'🇵🇱':'')+(z==='plus'?'▲':z==='minus'?'▼':'●')+'</i><span>'+esc(tekst)+'</span></li>';}).join('')
      +(limit&&g.rekordy.length>limit?'<li class="wiecej">+ '+(g.rekordy.length-limit)+' w albumie</li>':'')+'</ul>';
  }
  // odwrót karty: postęp ulepszeń, pozostałe wskaźniki i pozostałe rekordy
  function tyl(g,o={}){
    // Wstęp / demonstracja korzysta z realnych danych bazowych, nigdy z kolekcji gracza.
    const u=o.rowna?{bonus:0,count:0,total:0,hits:0}:ulepszenie(g),m=mnp(g),nazwa=nazwaKarty(g.n),wstrz=wstrzymane(),h=herbSrc(g);
    const przod=new Set(statystykiFrontu(g).map(q=>q.k)),reszta=STATY.filter(s=>!przod.has(s.k)&&!wstrz.includes(s.k)&&!s.info);
    const oc=Object.fromEntries(Object.entries(g.oc||{}).map(([k,v])=>[k,Math.min(99,v+u.bonus)]));
    const rekordy=new Map();for(const r of g.rekordy||[])if(!rekordy.has(r.k))rekordy.set(r.k,r);
    const pasek=(n,v,mx)=>'<label><span>'+n+'</span><i><b style="width:'+Math.round(100*Math.min(v,mx)/Math.max(1,mx))+'%"></b></i><em>'+Math.min(v,mx)+'/'+mx+'</em></label>';
    const pol=(g.pozycjaWoj?'#'+g.pozycjaWoj+' w woj. '+esc(g.woj.replace(/ie$/,'im')):'')
      +(g.stolicaWoj?(g.pozycjaWoj?' · ':'')+'stolica województwa':g.odleglosc_stolica!=null?(g.pozycjaWoj?' · ':'')+(g.odleglosc_stolica<1?'stolica województwa':liczba(g.odleglosc_stolica,0)+' km do: '+esc(g.najblizsza_stolica)):'');
    const fakt=naglowekFaktu(g.k);
    return '<div class="kk kk-pelna kk-odwrot karta-atlas-tyl r-'+g.rz+' karta-atlas" style="--kk-nazwa-max:'+nazwa.size+';--kk-nazwa-awaryjna:'+nazwa.fallback+'"><span class="kk-ramka"></span><span class="kk-polysk" aria-hidden="true"></span>'
      +'<div class="kk-tresc">'+naglowekKarty(g,true)
      +'<div class="kk-hero">' +lewaKarty(g,h,ocenaOVR(g,o.rowna)??'?',u.bonus,true,false,o.pokaz)
      +(o.pokaz?'<div class="kk-mapka" data-m="'+g.k+'"></div>':'<div class="kk-o-blok kk-o-postep"><b>Ulepszenia karty</b>'+(m?'':pasek('Powiat',u.count,u.total))+pasek('Kontury',u.hits,40)
      +'<p>Premia <strong>+'+u.bonus+'</strong>'+(u.bonus===5?' · hologram':' · przy +5 hologram')+'</p></div>')+'</div>'
      +tozsamoscKarty(g,nazwa,true,true)
      +'<div class="kk-stat-head"><span>Pozostałe wskaźniki</span><span>Oceny</span></div><div class="kk-st">'+reszta.map(s=>statHTML(g,{k:s.k,rekord:rekordy.get(s.k)},true,{},oc,false)).join('')+'</div>'
      +(pol?'<p class="kk-o-pol">'+pol+'</p>':'')
      +(fakt&&!o.pokaz?zachetaFaktu(g,fakt):'')
      +stopkaKarty(g,true,o.pokaz)+'</div></div>';
  }

  // Dwie strony są zwykłymi, osobnymi elementami dokumentu. Na Androidzie
  // backface-visibility przy zagnieżdżonych SVG może przepuszczać odbicie.
  function flipHTML(g,o={},enc=false){
    return '<div class="kk-flip'+(enc?' enc-flip':'')+'" data-strona="przod"'+(enc?' role="button" tabindex="0" aria-label="Odwróć kartę" aria-pressed="false"':'')+'>'
      +'<div class="kk-strona przod" aria-hidden="false">'+karta(g,o)+'</div>'
      +'<div class="kk-strona tyl" hidden inert aria-hidden="true">'+tyl(g,o)+'</div></div>';
  }
  function ustawStroneKarty(root,odwrot=false){
    const front=root?.querySelector(".kk-strona.przod"),back=root?.querySelector(".kk-strona.tyl");
    if(!front||!back)return false;
    const active=odwrot?back:front,inactive=odwrot?front:back;
    // Najpierw ukrywamy poprzednią stronę, potem pokazujemy nową — nigdy obie naraz.
    inactive.hidden=true;inactive.inert=true;inactive.setAttribute("aria-hidden","true");
    active.hidden=false;active.inert=false;active.setAttribute("aria-hidden","false");
    root.dataset.strona=odwrot?"tyl":"przod";
    root.classList.toggle("odwrocona",!!odwrot);
    if(root.getAttribute("role")==="button"){
      root.setAttribute("aria-pressed",String(!!odwrot));
      root.setAttribute("aria-label",odwrot?"Pokaż awers karty":"Odwróć kartę");
    }
    return !!odwrot;
  }
  function odwrocKarte(root){return ustawStroneKarty(root,root?.dataset.strona!=="tyl");}

  function panel(g){
    const u=ulepszenie(g),r=rekordyHTML(g),m=+g.k.slice(2,4)>=61,przod=new Set(statystykiFrontu(g).map(q=>q.k));
    return '<div class="kk-panel">'
      +(g.pozycjaWoj?'<p class="kk-poz">#'+g.pozycjaWoj+' w woj. '+esc(g.woj.replace(/ie$/,'im'))+' · '+(g.grupa==='wies'?'wśród wsi':'wśród miast i M-W')+'</p>':'')
      +(g.odleglosc_stolica!=null?'<p class="kk-poz">'+(g.odleglosc_stolica<1?'Stolica województwa':'Do stolicy województwa: '+liczba(g.odleglosc_stolica,0)+' km ('+esc(g.najblizsza_stolica)+(g.inne_woj?', sąsiednie województwo':'')+')')+'</p>':'')
      +(r?'<b class="kk-pn">Rekordy</b>'+r:'<p class="kk-brak">Bez rekordów w pierwszej piątce.</p>')
      +(naglowekFaktu(g.k)?'<b class="kk-pn">Ciekawostka</b><button type="button" class="kk-fakt" data-c="'+g.k+'"><span>'+esc(naglowekFaktu(g.k))+'</span><i>czytaj ›</i></button>':'')
      +'<b class="kk-pn">Pozostałe dane</b><div class="kk-reszta">'+STATY.filter(s=>!przod.has(s.k)&&!s.info&&!wstrzymane().includes(s.k)).map(s=>'<span>'+(IK[s.k]||'')+'<em>'+s.n+'</em><i>'+wartosc(g,s.k)+'</i><b>'+(g.oc[s.k]??'–')+'</b></span>').join('')+'</div>'
      +'<div class="kk-postep">'+(m?'':'<label><span>Powiat</span><progress value="'+u.count+'" max="'+Math.max(1,u.total)+'"></progress><em>'+u.count+'/'+u.total+'</em></label>')
      +'<label><span>Kontury</span><progress value="'+Math.min(40,u.hits)+'" max="40"></progress><em>'+Math.min(40,u.hits)+'/40</em></label></div>'
      +(u.bonus?'<p class="kk-bonus">Premia karty: +'+u.bonus+(u.bonus===5?' · karta holograficzna':'')+'</p>':'')
      +'</div>';
  }
  function szczegoly(g,u,o){
    const records=rekordyHTML(g);
    const history=JSON.parse(localStorage.getItem('karty-rekordy-v1')||'{}');
    const years=Object.entries(history).filter(([k])=>k.startsWith(g.k+':')&&!k.endsWith(':'+DANE.edycja)).map(([k])=>k.split(':')[1]);
    return '<div class="kk-details">'+(g.pozycjaWoj?'<p>#'+g.pozycjaWoj+' w woj. '+esc(g.woj)+' · '+(g.grupa==='wies'?'wsie':'miasta i M-W')+'</p>':'<p>OVR czeka na komplet danych GUS.</p>')
     +(o.rowna?'': '<label>Powiat '+u.count+'/'+u.total+' <progress value="'+u.count+'" max="'+Math.max(1,u.total)+'"></progress></label><label>Kontury '+Math.min(40,u.hits)+'/40 <progress value="'+Math.min(40,u.hits)+'" max="40"></progress></label>')
     +(records||'')
     +(years.length?'<p>Zachowane odznaczenia: '+years.map(esc).join(', ')+'</p>':'')
     +'<small>Forma: brak porównywalnych danych wieloletnich. PIT/os. to dochód gminy z PIT na mieszkańca, nie pensja. Zestaw GUS '+esc(DANE.edycja)+'. '+esc(DANE.meta.szkoly_status||'')+((DANE.meta.wstrzymane||[]).length?' Wstrzymane w OVR: '+esc((DANE.meta.wstrzymane||[]).map(k=>STATY.find(s=>s.k===k)?.n||k).join(', '))+'.':'')+'</small>'
     +(u.bonus===5?'<button type="button" data-tilt>✦ Włącz połysk przy przechylaniu</button>':'')+'</div>';
  }
  function dlaczego(g){
    const u=ulepszenie(g),d=document.createElement('div');d.className='kk-ciek';d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');d.setAttribute('aria-label','Wyjaśnienie OVR');
    d.innerHTML='<div class="kk-ciek-pole"><div class="kk-ciek-gora"><div><b>Dlaczego '+(ocenaOVR(g)??'?')+'?</b><small>'+esc(g.n)+'</small></div><button aria-label="Zamknij">×</button></div><p>Porównanie: '+(g.grupa==='wies'?'gminy wiejskie':'miasta, MNP i gminy miejsko-wiejskie')+'.</p><ul>'+STATY.filter(s=>s[g.grupa]&&!DANE.meta.wstrzymane?.includes(s.k)).map(s=>'<li>'+s.n+(Model.kier(s,g.grupa)==='o'?' (mniej = lepiej)':typeof s.t==='object'?' (więcej = lepiej)':'')+': '+(g.oc[s.k]??'brak danych')+' × '+s[g.grupa]+'</li>').join('')+'</ul><p>Średnia ważona: '+(g.srednia==null?'brak danych':g.srednia.toFixed(2))+'. Pozycja tej średniej w grupie przechodzi przez krzywą 40–94 → OVR '+(g.ovr??'?')+'.</p><p>Powiat +'+u.powiat+', kontury +'+u.contour+'. Premia do OVR i każdego wskaźnika: +'+u.bonus+' (limit 99).</p><p>'+esc(DANE.meta.szkoly_status||'')+'</p><p>Brak danych nie oznacza zera. Niepełne karty nie mają OVR i nie uczestniczą w Karcie w ciemno.</p></div>';
    const before=document.activeElement,close=()=>{d.remove();before?.focus({preventScroll:true});};d.onclick=e=>{if(e.target===d||e.target.closest('.kk-ciek-gora button'))close();};d.onkeydown=e=>{if(e.key==='Escape')close();};document.body.appendChild(d);d.querySelector('button').focus({preventScroll:true});
  }
  document.addEventListener('click',async e=>{
    const b=e.target.closest?.('[data-ovr]');if(b){if(b.closest('[data-blind]'))return;e.stopPropagation();if(!b.closest('.zablokowana'))dlaczego(DANE.PO_K[b.dataset.ovr]);return;}
    const tilt=e.target.closest?.('[data-tilt]');if(tilt){e.stopPropagation();if(matchMedia('(prefers-reduced-motion: reduce)').matches){tilt.textContent='Ograniczenie ruchu — połysk statyczny';return;}try{if(typeof DeviceOrientationEvent==='undefined')throw Error('Brak czujnika przechylenia');if(DeviceOrientationEvent.requestPermission&&await DeviceOrientationEvent.requestPermission()!=='granted')throw Error('Brak zgody na czujnik');const card=tilt.closest('.kk');const fn=v=>{if(!card.isConnected){window.removeEventListener('deviceorientation',fn);return;}card.style.setProperty('--x',Math.max(0,Math.min(100,50+(v.gamma||0)))+'%');card.style.setProperty('--kat',90+(v.beta||0));};window.addEventListener('deviceorientation',fn);tilt.textContent='✦ Połysk włączony';tilt.disabled=true;}catch(err){tilt.textContent=err.message+' — przesuń palcem po karcie';}}
  },true);
  const KULA='<svg viewBox="0 0 40 40" aria-hidden="true"><defs><clipPath id="kkKl"><circle cx="20" cy="20" r="17"/></clipPath></defs><g clip-path="url(#kkKl)"><rect width="40" height="20" fill="#F4F4F2"/><rect y="20" width="40" height="20" fill="#DC1E35"/></g><circle cx="20" cy="20" r="17" fill="none" stroke="#3A2A14" stroke-width="2.4"/><ellipse cx="14" cy="17" rx="3.4" ry="4.2" fill="#fff" stroke="#3A2A14" stroke-width="1.6"/><ellipse cx="26" cy="17" rx="3.4" ry="4.2" fill="#fff" stroke="#3A2A14" stroke-width="1.6"/><ellipse cx="14.6" cy="17.8" rx="1.9" ry="2.4" fill="#1D140A"/><ellipse cx="26.6" cy="17.8" rx="1.9" ry="2.4" fill="#1D140A"/></svg>';
  function linki(g){
    return '<div class="kk-linki"><a class="kk-domapy" data-przejscie="#306078" href="https://xoogklastry.github.io/plots/?q='+g.k+'&tab=przeglad"><img src="mapapolski.svg?v=1" alt="" width="22" height="22" style="vertical-align:-6px"> polskiatlas.pl</a><a href="encyklopedia.html#g'+g.k+'">📊 Dane</a>'+(g.wiki?'<a href="'+g.wiki+'" target="_blank" rel="noopener">📖 Wikipedia</a>':'')+'</div>';
  }
  function ciekawostki(k){
    const g=DANE.PO_K[k];if(!g)return;
    const w=k.slice(0,2),przed=document.activeElement;
    const d=document.createElement("div");d.className="kk-ciek";d.setAttribute("role","dialog");d.setAttribute("aria-modal","true");d.setAttribute("aria-label","Ciekawostki: "+g.n);
    d.innerHTML='<div class="kk-ciek-pole"><div class="kk-ciek-gora"><span class="kk-ciek-kula">'+KULA+'</span><div><b>CIEKAWOSTKI</b><small>'+esc(g.n)+'</small></div><button type="button" aria-label="Zamknij">✕</button></div><ol></ol><a class="kk-ciek-mapa" data-przejscie="#306078" href="https://xoogklastry.github.io/plots/?q='+k+'&tab=przeglad"><img class="ik-mapa" src="mapapolski.svg?v=1" alt="" width="26" height="26"> Więcej o gminie na polskiatlas.pl ›</a></div>';
    const lista=l=>{d.querySelector("ol").innerHTML=l.map(x=>'<li>'+(x.n?'<b>'+esc(x.n)+'</b>':'')+'<p>'+esc(x.t)+'</p>'+(x.link?'<a href="'+esc(x.link)+'" target="_blank" rel="noopener">'+esc(x.etykieta||"Zobacz")+' ›</a>':'')+'</li>').join("");};
    const moje=CIEK[k]||[];lista(moje.length?moje:[{t:FAKTY[k]?"Wczytuję…":"Nie ma jeszcze ciekawostki o tej gminie."}]);
    if(FAKTY[k])(FAKTY_WOJ[w]=FAKTY_WOJ[w]||fetch("fakty/"+w+".json").then(r=>{if(!r.ok)throw Error();return r.json();})).then(f=>lista(moje.concat(f[k]||[])))
      .catch(()=>{delete FAKTY_WOJ[w];lista(moje.length?moje:[{n:FAKTY[k],t:"Pełny opis wczyta się, gdy wróci internet."}]);});
    const zamknij=()=>{d.remove();if(przed&&przed.focus)przed.focus({preventScroll:true});};
    d.onclick=e=>{if(e.target===d||e.target.closest(".kk-ciek-gora button"))zamknij();};
    d.onkeydown=e=>{if(e.key==="Escape"){e.stopPropagation();zamknij();}};
    document.body.appendChild(d);d.querySelector(".kk-ciek-gora button").focus({preventScroll:true});
  }
  (function(){let n=0,t=0;document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest(".kk-odwrot [data-nb]");if(!b)return;
   const d=Date.now();n=d-t<1500?n+1:1;t=d;if(n>=3){n=0;try{if(!localStorage.getItem("kk-o-nb")){localStorage.setItem("kk-o-nb","1");if(navigator.vibrate)navigator.vibrate(25);}}catch(er){}}},true);})();
  document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest(".kk-pb,.kk-wst,.kk-fakt");if(b){e.stopPropagation();e.preventDefault();ciekawostki(b.dataset.c);}},true);
  function styl(){
    if(document.getElementById("kk-styl"))return;
    let fontTitle=document.querySelector('link[href*="Barlow+Condensed"]');
    if(!fontTitle){fontTitle=document.createElement("link");fontTitle.rel="stylesheet";fontTitle.href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700;800&family=Bungee&display=swap";document.head.appendChild(fontTitle);}
    if(document.fonts?.load){
      const fontGotowy=()=>{if(document.documentElement.classList.contains("kk-font-barlow"))return;
        document.fonts.load('800 32px "Barlow Condensed"',ZNAKI_NAZW).then(faces=>{
          if(faces.length&&faces.every(f=>f.status==="loaded"&&f.family.replace(/["']/g,"")==="Barlow Condensed"))document.documentElement.classList.add("kk-font-barlow");
        }).catch(()=>{});
      };
      fontTitle.addEventListener("load",fontGotowy,{once:true});
      document.fonts.ready.then(fontGotowy);
    }
    const extra=document.createElement("link");extra.rel="stylesheet";extra.href="karty-v4.css";document.head.appendChild(extra);
    const s=document.createElement("style");s.id="kk-styl";
    s.textContent=`
@media(prefers-reduced-motion:reduce){.pk *,.pk,.kk{animation:none!important;transition:none!important}}

.kk{--x:50%;--y:50%;position:relative;aspect-ratio:5/8;container-type:inline-size;border-radius:6% / 3.75%;overflow:hidden;background:var(--tlo);color:#14233A;filter:drop-shadow(0 6px 10px rgba(30,60,40,.16));cursor:pointer;transition:transform .15s;font-family:Rubik,RubikZ,system-ui,sans-serif}
.kk.kk-mini{aspect-ratio:5/7}
.kk .kk-ramka{position:absolute;inset:3cqw;border-radius:4cqw;border:.8cqw solid var(--ramka);pointer-events:none;z-index:3}
.kk .kk-lewa{position:absolute;left:7cqw;top:9cqw;width:22cqw;display:flex;flex-direction:column;align-items:center;gap:.6cqw;z-index:2}
.kk .kk-ovr{font-family:"Barlow Condensed",Bungee,BungeeZ,sans-serif;font-weight:800;font-size:19cqw;line-height:.85}
.kk .kk-typ{font-family:"Barlow Condensed",sans-serif;font-weight:700;font-size:5.4cqw;letter-spacing:.1cqw;white-space:nowrap}
.kk .kk-herb{width:13cqw;height:15cqw;object-fit:contain}
.kk .kk-kres{width:10cqw;height:.7cqw;background:var(--ramka)}
.kk .kk-wojs{font-size:4cqw;font-weight:900;letter-spacing:.3cqw}
.kk .kk-mapka{position:absolute;right:6cqw;top:8cqw;width:60cqw;height:52cqw;border-radius:4cqw;overflow:hidden;border:.8cqw solid #14233A;background:#DDE5D6;z-index:1}
.kk.kk-mini .kk-mapka{height:56cqw}
.kk-mapka img{position:absolute;width:256px;height:256px;max-width:none;user-select:none;pointer-events:none}
.kk-mapka svg{position:absolute;inset:0;width:100%;height:100%}
.kk-mapka .atr{position:absolute;right:1px;bottom:0;font:600 7px/1.2 Rubik,RubikZ,sans-serif;color:#333;background:rgba(255,255,255,.75);padding:0 3px;border-radius:3px 0 0 0;z-index:2}
.kk .kk-nazwa{position:absolute;left:4cqw;right:4cqw;top:63cqw;text-align:center;font-family:"Barlow Condensed",sans-serif;font-weight:800;font-size:10cqw;line-height:1;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.kk.kk-mini .kk-nazwa{top:68cqw;font-size:11cqw}
.kk .kk-jedn{position:absolute;left:6cqw;right:6cqw;top:74.5cqw;text-align:center;font-size:3.8cqw;font-weight:700;line-height:1.25;opacity:.85}
.kk.kk-mini .kk-jedn{top:81cqw;font-size:5cqw}
.kk .kk-linia{position:absolute;left:14cqw;right:14cqw;top:85cqw;height:.6cqw;background:var(--ramka);opacity:.7}
.kk .kk-st{position:absolute;left:5cqw;right:5cqw;top:87cqw;background:rgba(255,255,255,.38);border-radius:3cqw;padding:1.6cqw 2.4cqw;display:grid;grid-template-columns:1fr 1fr;column-gap:4cqw;row-gap:1.8cqw}
.kk .kk-st span{display:grid;grid-template-columns:4.6cqw minmax(0,1fr) auto;grid-template-rows:auto auto;column-gap:1.6cqw;align-items:center}
.kk .kk-st svg{grid-row:1/3;width:4.6cqw;height:4.6cqw}
.kk .kk-st em{font-style:normal;font-family:"Barlow Condensed",sans-serif;font-weight:700;font-size:3.6cqw;text-transform:uppercase;white-space:nowrap;line-height:1.05}
.kk .kk-st span.kier-gora,.kk .kk-st span.kier-dol{margin:-.8cqw -1.2cqw;padding:.8cqw 1.2cqw;border-radius:2cqw}
.kk .kk-st span.kier-gora{background:rgba(39,174,96,.24);box-shadow:inset 0 0 0 .5cqw #1E8A4C}
.kk .kk-st span.kier-dol{background:rgba(230,126,34,.24);box-shadow:inset 0 0 0 .5cqw #C25E0B}
.kk .kk-st em u{text-decoration:none;display:inline-block;margin-right:.8cqw;padding:0 .9cqw;border-radius:1cqw;color:#fff;font-size:3.2cqw;line-height:1.25;vertical-align:.2cqw}
.kk .kk-st .kier-gora em u{background:#1E8A4C}.kk .kk-st .kier-dol em u{background:#C25E0B}
.kk .kk-st b{grid-row:1/3;grid-column:3;font-family:"Barlow Condensed",sans-serif;font-weight:800;font-size:6.8cqw;line-height:1;text-align:right;min-width:7cqw}
.kk .kk-st i{font-style:normal;font-weight:700;font-size:2.8cqw;opacity:.75;white-space:nowrap}
.kk .kk-rz{position:absolute;left:0;right:0;top:143cqw;text-align:center;font-size:3.6cqw;font-weight:900;letter-spacing:.6cqw;color:var(--ramka)}
.kk.kk-mini .kk-rz{top:113cqw;font-size:4.6cqw}
.kk::after{content:"";position:absolute;inset:0;pointer-events:none;z-index:4;mix-blend-mode:var(--mieszanie,soft-light);opacity:var(--blask,.6);background:var(--holo)}
.kk-polysk{position:absolute;inset:0;z-index:5;pointer-events:none;overflow:hidden;border-radius:inherit}
.kk-polysk::before{content:"";position:absolute;top:-25%;bottom:-25%;left:0;width:38%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.08) 25%,rgba(255,255,255,.75) 50%,rgba(255,255,255,.08) 75%,transparent);transform:translateX(-160%) skewX(-16deg);mix-blend-mode:soft-light}
.kk-polysk::after{content:"";position:absolute;inset:0;opacity:0;background:radial-gradient(circle at 18% 22%,#fff 0 .6cqw,transparent 1.2cqw),radial-gradient(circle at 82% 30%,#fff 0 .5cqw,transparent 1cqw),radial-gradient(circle at 70% 78%,#fff 0 .7cqw,transparent 1.4cqw),radial-gradient(circle at 26% 70%,#fff 0 .4cqw,transparent .9cqw)}
.kk.kk-pelna .kk-polysk::before{animation:kkPolysk 4.8s cubic-bezier(.4,0,.2,1) infinite}
.kk.kk-mini:not(.r-zwykla):not(.zablokowana) .kk-polysk::before{animation:kkPolysk 7s cubic-bezier(.4,0,.2,1) infinite}
.kk.kk-mini:nth-child(3n+2) .kk-polysk::before{animation-delay:2.3s}.kk.kk-mini:nth-child(3n) .kk-polysk::before{animation-delay:4.6s}
.kk.r-srebro .kk-polysk::before{mix-blend-mode:screen;opacity:.55}
.kk.r-zloto .kk-polysk::before,.kk.r-diament .kk-polysk::before,.kk.r-legenda .kk-polysk::before{mix-blend-mode:screen;opacity:.75}
.kk.kk-pelna:is(.r-zloto,.r-diament,.r-legenda) .kk-polysk::after{animation:kkIskry 2.4s ease-in-out infinite}
.kk.holograficzna .kk-polysk{background:linear-gradient(125deg,rgba(255,0,128,.12),rgba(255,214,0,.12),rgba(0,220,160,.12),rgba(0,140,255,.12),rgba(190,0,255,.12));background-size:300% 300%;animation:kkTecza 6s linear infinite;mix-blend-mode:color-dodge}
@keyframes kkPolysk{0%,55%{transform:translateX(-160%) skewX(-16deg)}100%{transform:translateX(330%) skewX(-16deg)}}
@keyframes kkIskry{0%,100%{opacity:0;transform:scale(.6)}50%{opacity:.9;transform:scale(1)}}
@keyframes kkTecza{to{background-position:300% 0}}
@media (prefers-reduced-motion:reduce){.kk-polysk::before,.kk-polysk::after,.kk-polysk{animation:none!important}}
.kk.r-zwykla{--tlo:linear-gradient(160deg,#FBF6E8,#E2D6B8);--ramka:#9C8A62;--holo:none;--blask:0}
.kk.r-braz{--tlo:linear-gradient(155deg,#F6D2AE 0%,#D99A62 28%,#F0BC8C 46%,#B8723E 70%,#E1A472 100%);--ramka:#6E3A14;--holo:radial-gradient(circle at var(--x) var(--y),rgba(255,226,196,.85),transparent 45%),linear-gradient(115deg,transparent 35%,rgba(255,236,214,.55) 48%,transparent 60%);--blask:.55}
.kk.r-srebro{--tlo:linear-gradient(155deg,#FFFFFF 0%,#C9CED4 24%,#F1F3F5 44%,#A3ABB3 68%,#E2E6EA 86%,#B7BEC5 100%);--ramka:#5E6872;--holo:radial-gradient(circle at var(--x) var(--y),rgba(255,255,255,1),transparent 40%),linear-gradient(115deg,transparent 32%,rgba(255,255,255,.75) 47%,transparent 58%);--blask:.7}
.kk.r-zloto{--tlo:linear-gradient(155deg,#FFF4B8 0%,#EDBE3A 26%,#FFE48A 46%,#C8901B 70%,#F6D368 88%,#B98212 100%);--ramka:#6E4A00;--holo:radial-gradient(circle at var(--x) var(--y),rgba(255,251,214,1),transparent 40%),linear-gradient(115deg,transparent 34%,rgba(255,248,200,.7) 48%,transparent 60%);--blask:.75}
.kk.r-diament{--tlo:radial-gradient(circle at 30% 18%,rgba(255,255,255,.9),transparent 38%),linear-gradient(155deg,#F4FCFF 0%,#BFE7FF 30%,#E9F7FF 50%,#9ED3FF 72%,#E3D9FF 100%);--ramka:#2F6FD0;--mieszanie:screen;--blask:.55;--holo:radial-gradient(circle at var(--x) var(--y),rgba(255,255,255,.9),transparent 30%),linear-gradient(calc(var(--kat,115) * 1deg),transparent 30%,rgba(170,225,255,.6) 45%,rgba(230,210,255,.5) 55%,transparent 70%);filter:drop-shadow(0 0 7px rgba(110,190,255,.75)) drop-shadow(0 6px 10px rgba(30,60,40,.18))}
.kk.r-diament.kk-pelna{animation:kkDiament 3.2s ease-in-out infinite}
@keyframes kkDiament{50%{filter:drop-shadow(0 0 14px rgba(140,205,255,.95)) drop-shadow(0 6px 10px rgba(30,60,40,.18))}}
.kk.r-legenda{--tlo:radial-gradient(circle at 50% 0%,rgba(255,255,255,.55),transparent 45%),linear-gradient(155deg,#FFF0A8 0%,#E0A417 24%,#FFDF73 44%,#B57A08 66%,#F2C94C 84%,#9E6A05 100%);--ramka:#5A3A00;--mieszanie:soft-light;--blask:.8;--holo:radial-gradient(circle at var(--x) var(--y),rgba(255,250,210,1),transparent 38%),repeating-linear-gradient(115deg,transparent 0 14px,rgba(255,245,190,.38) 14px 18px);filter:drop-shadow(0 0 10px rgba(255,196,40,.85)) drop-shadow(0 6px 10px rgba(60,40,0,.25))}
.kk.r-legenda .kk-ramka{border-width:1cqw;box-shadow:inset 0 0 0 1cqw rgba(255,240,170,.85),inset 0 0 0 1.7cqw #6E4A00}
.kk.r-legenda .kk-ramka::before,.kk.r-legenda .kk-ramka::after{content:"";position:absolute;width:11cqw;height:11cqw;background:radial-gradient(circle,#FFF3B0 0 18%,#B57A08 19% 30%,transparent 31%),conic-gradient(from 45deg,#FFE48A,#9E6A05,#FFE48A,#9E6A05,#FFE48A);-webkit-mask:radial-gradient(circle,#000 62%,transparent 64%);mask:radial-gradient(circle,#000 62%,transparent 64%)}
.kk.r-legenda .kk-ramka::before{left:-4cqw;top:-4cqw}.kk.r-legenda .kk-ramka::after{right:-4cqw;bottom:-4cqw}
.kk.r-legenda::after{background:var(--holo),radial-gradient(circle,rgba(255,255,230,.95) 0 1.2%,transparent 1.6%) 0 0/22% 18%,radial-gradient(circle,rgba(255,240,180,.8) 0 .9%,transparent 1.3%) 9% 7%/17% 23%;animation:kkIskry 9s linear infinite}
@keyframes kkIskry{to{background-position:0 0,40% -60%,-30% 70%}}
.kk.r-legenda.kk-pelna{animation:kkLegenda 2.6s ease-in-out infinite}
@keyframes kkLegenda{50%{filter:drop-shadow(0 0 18px rgba(255,205,60,1)) drop-shadow(0 6px 10px rgba(60,40,0,.25))}}
@media (prefers-reduced-motion:reduce){.kk.r-legenda,.kk.r-diament,.kk.r-legenda::after{animation:none!important}}
.kk.zablokowana{--tlo:#2A2F3A!important;color:#8B93A6}.kk.zablokowana::after{display:none}.kk.zablokowana .kk-mapka{filter:grayscale(1) brightness(.35);border-color:#454C5C}.kk.zablokowana .kk-ramka{border-color:#454C5C}
.kk .kk-pb{position:absolute;right:4cqw;top:56cqw;z-index:6;width:14cqw;height:14cqw;padding:0;border:none;background:none;cursor:pointer;animation:kkPbSkok 2.4s ease-in-out infinite;filter:drop-shadow(0 0 1.5cqw rgba(255,215,90,.9))}
.kk .kk-pb svg{width:100%;height:100%;display:block}
.kk .kk-wst{position:absolute;right:6cqw;top:49cqw;z-index:6;width:60cqw;min-height:11cqw;display:flex;align-items:center;gap:1.8cqw;padding:1.2cqw 2.2cqw;border:.8cqw solid #14233A;border-radius:0 0 4cqw 4cqw;background:#FFF6E0;color:#14233A;font:700 max(10px,3.5cqw)/1.12 Rubik,RubikZ,sans-serif;text-align:left;cursor:pointer}
.kk .kk-wst svg{width:7cqw;height:7cqw;flex:none}
.kk .kk-wst span{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.kk .kk-wst:focus-visible{outline:3px solid #2F7BE0;outline-offset:1px}
.kk-fakt{display:flex;align-items:center;gap:10px;width:100%;min-height:46px;padding:8px 12px;margin:0 0 10px;border:2px solid rgba(20,35,58,.25);border-radius:12px;background:#FFF6E0;color:#14233A;font:700 14px/1.25 Rubik,RubikZ,sans-serif;text-align:left;cursor:pointer}
.kk-fakt span{flex:1}.kk-fakt i{font-style:normal;font-size:12px;white-space:nowrap;opacity:.75}
.kk .kk-pb::after{content:"";position:absolute;inset:-10%;border-radius:50%;background:conic-gradient(from 0deg,transparent,rgba(255,255,255,.85),transparent 30%);animation:kkPbBlysk 2s linear infinite;mix-blend-mode:overlay;pointer-events:none}
@keyframes kkPbSkok{0%,100%{transform:translateY(0) rotate(-4deg)}50%{transform:translateY(-1.5cqw) rotate(4deg);filter:drop-shadow(0 0 2.5cqw rgba(255,235,140,1))}}
@keyframes kkPbBlysk{to{transform:rotate(360deg)}}
.kk.kk-mini .kk-pb{top:60cqw;width:16cqw;height:16cqw}
.kk-linki{display:flex;flex-wrap:wrap;gap:10px;justify-content:center}
.kk-linki a.kk-domapy{background:#306078;color:#fff}
.kk-linki a{min-height:44px;padding:0 16px;border-radius:12px;border:3px solid #3A2A14;box-shadow:0 4px 0 #3A2A14;background:#FFF6E0;color:#3A2A14;font:800 14px Rubik,RubikZ,sans-serif;display:flex;align-items:center;gap:6px;text-decoration:none}
.kk-ciek{position:fixed;inset:0;z-index:7000;background:rgba(40,28,10,.7);display:grid;place-items:center;padding:16px;animation:pkWej .25s both}
.kk-ciek-pole{width:100%;max-width:420px;max-height:90vh;overflow:auto;background:#FFF6E0;color:#3A2A14;border:4px solid #3A2A14;border-radius:20px;box-shadow:0 7px 0 #3A2A14;padding:16px;font-family:Rubik,RubikZ,system-ui,sans-serif;animation:kkCiek .45s cubic-bezier(.3,1.5,.5,1) both}
@keyframes kkCiek{from{transform:scale(.7) rotate(-3deg);opacity:0}}
.kk-ciek-gora{display:flex;align-items:center;gap:12px;padding-bottom:12px;border-bottom:3px dashed rgba(58,42,20,.35)}
.kk-ciek-gora b{display:block;font-family:Bungee,BungeeZ,sans-serif;font-weight:400;font-size:22px;letter-spacing:.5px}
.kk-ciek-gora small{display:block;font-weight:800;font-size:13px;color:#7A6440}
.kk-ciek-gora div{flex:1}
.kk-ciek-gora button{width:40px;height:40px;border-radius:12px;border:3px solid #3A2A14;background:#fff;font-weight:900;font-size:16px;cursor:pointer}
.kk-ciek-kula{width:52px;height:52px;flex:none;animation:kkPbSkok 2.4s ease-in-out infinite}.kk-ciek-kula svg{width:100%;height:100%}
.kk-ciek ol{margin:12px 0 0;padding-left:22px;display:flex;flex-direction:column;gap:12px}
.kk-ciek li{font-weight:700;line-height:1.4}.kk-ciek li::marker{font-family:Bungee,BungeeZ,sans-serif;color:#E84A3C}
.kk-ciek li p{margin:0}.kk-ciek li b{display:block;font-weight:900}.kk-ciek li p{font-weight:500}
.kk-ciek-mapa .ik-mapa{vertical-align:middle;margin-right:4px}.kk-ciek-mapa{display:block;margin-top:16px;padding:12px 0 2px;border-top:3px dashed rgba(58,42,20,.35);color:inherit;font-weight:900;text-decoration:underline}
.kk-ciek li a{display:inline-flex;margin-top:6px;min-height:38px;align-items:center;padding:0 14px;border-radius:10px;border:3px solid #3A2A14;box-shadow:0 3px 0 #3A2A14;background:#F5B82E;color:#3A2A14;text-decoration:none;font-weight:900}
.kk-rekordy{list-style:none;margin:4px 0 0;padding:0;display:flex;flex-direction:column;gap:5px}
.kk-rekordy li{display:flex;align-items:flex-start;gap:7px;padding:5px 9px;border-radius:10px;border:2px solid;font:800 12.5px/1.3 Rubik,RubikZ,sans-serif}
.kk-rekordy li i{font-style:normal;font-size:11px;margin-top:2px}
.kk-rekordy li.plus{background:#E1F5DA;border-color:#2E8B3D;color:#1E5E28}
.kk-rekordy li.minus{background:#FDE2DE;border-color:#C7372B;color:#8A1F17}
.kk-rekordy li.neutral{background:#FFF1C2;border-color:#B8860B;color:#6E5100}
.kk-rekordy li.kraj{font-size:13px;border-width:2.5px;box-shadow:0 2px 0 rgba(58,42,20,.25)}
.kk-rekordy li:not(.kraj){font-size:11.5px;padding:4px 8px}
.kk-rekordy li.wiecej{border:none;background:none;color:#FFF6E0;font-size:11.5px;justify-content:center;padding:0}
.kk-tyl{width:100%;height:100%;box-sizing:border-box;border-radius:5% / 3%;background:repeating-linear-gradient(135deg,rgba(255,255,255,.18) 0 8px,transparent 8px 18px),#FFF6E0;border:4px solid #3A2A14;box-shadow:0 6px 0 #3A2A14;padding:12px;display:flex;flex-direction:column;gap:8px;overflow:hidden;color:#3A2A14;font-family:Rubik,RubikZ,sans-serif}
.kk-tyl.r-legenda,.kk-tyl.r-diament{background:repeating-linear-gradient(135deg,rgba(255,255,255,.35) 0 8px,transparent 8px 18px),linear-gradient(160deg,#F2FBFF,#D6E9FF 50%,#EAD9FF)}
.kk-tyl.r-zloto{background:repeating-linear-gradient(135deg,rgba(255,255,255,.3) 0 8px,transparent 8px 18px),linear-gradient(160deg,#FFF3C2,#F2CF5C)}
.kk-tyl-zrodla{margin-top:auto;font-size:9.5px;font-weight:700;opacity:.7;text-align:center}
.kk-tyl-tytul{font-family:"Barlow Condensed",Bungee,BungeeZ,sans-serif;font-weight:800;font-size:22px;text-transform:uppercase;text-align:center}
.kk-tyl-sekcja{background:rgba(255,255,255,.6);border:2px solid rgba(58,42,20,.35);border-radius:12px;padding:7px 9px;display:flex;flex-direction:column;gap:4px}
.kk-tyl-sekcja b{font-family:Bungee,BungeeZ,sans-serif;font-weight:400;font-size:12.5px}
.kk-tyl-sekcja p{margin:0;font-size:12px;font-weight:700}
.kk-tyl-sekcja label{display:grid;grid-template-columns:58px 1fr 40px;align-items:center;gap:6px;font-size:11.5px;font-weight:800}
.kk-tyl-sekcja progress{width:100%;height:9px;accent-color:#27AE60}
.kk-tyl-sekcja em{font-style:normal;text-align:right}
.kk-tyl-st{display:grid;grid-template-columns:1fr 1fr;gap:4px 8px}
.kk-tyl-st span{display:grid;grid-template-columns:1fr auto;grid-template-rows:auto auto;column-gap:4px;font-size:11px}
.kk-tyl-st em{font-style:normal;font-weight:800;text-transform:uppercase;font-size:10px;letter-spacing:.2px}
.kk-tyl-st i{font-style:normal;grid-row:2;opacity:.75;font-size:10.5px}
.kk-tyl-st strong{grid-row:1/3;grid-column:2;font-family:"Barlow Condensed",sans-serif;font-size:18px;align-self:center}
.kk-tyl .kk-rekordy li{font-size:10.5px;padding:3px 7px}
.kk.kk-odwrot::before{display:none!important}
.kk.kk-odwrot{height:100%;aspect-ratio:auto!important;display:flex;flex-direction:column;justify-content:space-between;gap:6px;padding:7% 6% 0;box-sizing:border-box}
.kk-odwrot .kk-o-gora{display:flex;align-items:center;justify-content:center;gap:3cqw;margin-top:1cqw}
.kk-odwrot .kk-o-ovr{font-family:"Barlow Condensed",Bungee,BungeeZ,sans-serif;font-weight:800;font-size:10cqw;line-height:1}
.kk-odwrot .kk-o-nazwa{font-family:"Barlow Condensed",sans-serif;font-weight:800;font-size:8.5cqw;text-transform:uppercase;line-height:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:70%}
.kk-odwrot .kk-o-blok{background:rgba(255,255,255,.38);border-radius:3cqw;padding:2cqw 3cqw;display:flex;flex-direction:column;gap:1.2cqw}
.kk-odwrot .kk-o-blok>b{font-family:"Barlow Condensed",sans-serif;font-weight:800;font-size:4.4cqw;text-transform:uppercase;letter-spacing:.3cqw;opacity:.8}
.kk-odwrot label{display:grid;grid-template-columns:17cqw 1fr 11cqw;align-items:center;gap:2cqw;font-family:"Barlow Condensed",sans-serif;font-weight:700;font-size:4.2cqw;text-transform:uppercase}
.kk-odwrot label i{height:2.4cqw;border-radius:2cqw;background:rgba(58,42,20,.18);overflow:hidden}
.kk-odwrot label i b{display:block;height:100%;background:#27AE60;border-radius:2cqw}
.kk-odwrot label em{font-style:normal;text-align:right}
.kk-odwrot .kk-o-blok p{margin:0;font-size:3.6cqw!important;font-weight:700;color:inherit!important;text-shadow:none!important}
.kk-odwrot .kk-o-st{display:grid;grid-template-columns:1fr 1fr;column-gap:4cqw;row-gap:1.8cqw}
.kk-odwrot .kk-o-st span{display:grid;grid-template-columns:4.4cqw minmax(0,1fr) auto;grid-template-rows:auto auto;column-gap:1.4cqw;align-items:center}
.kk-odwrot .kk-o-st svg{grid-row:1/3;width:4.4cqw;height:4.4cqw}
.kk-odwrot .kk-o-st em{font-style:normal;font-family:"Barlow Condensed",sans-serif;font-weight:700;font-size:3.5cqw;text-transform:uppercase;line-height:1.05}
.kk-odwrot .kk-o-st strong{grid-row:1/3;grid-column:3;font-family:"Barlow Condensed",sans-serif;font-weight:800;font-size:6.4cqw;line-height:1}
.kk-odwrot .kk-o-st i{font-style:normal;font-weight:700;font-size:2.8cqw;opacity:.75;white-space:nowrap}
.kk-odwrot .kk-o-pol{margin:0;text-align:center;font-size:3.6cqw!important;font-weight:800;color:inherit!important;text-shadow:none!important}
.kk-odwrot .kk-rz{position:static;margin-top:0;padding-bottom:7cqw}
.kk-odwrot .kk-o-herb{flex:1;min-height:0;display:grid;place-items:center}
.kk-odwrot .kk-o-herb img{max-width:46cqw;max-height:100%;object-fit:contain;filter:drop-shadow(0 1.2cqw 1.2cqw rgba(0,0,0,.3))}
.kk-odwrot .kk-o-ovr-lista{display:grid;gap:1.2cqw}
.kk-odwrot .kk-o-ovr-lista span{display:grid;grid-template-columns:30cqw 1fr 8cqw;align-items:center;gap:2cqw}
.kk-odwrot .kk-o-ovr-lista em{font-style:normal;font-family:"Barlow Condensed",sans-serif;font-weight:700;font-size:3.5cqw;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.kk-odwrot .kk-o-ovr-lista i{height:2.2cqw;border-radius:2cqw;background:rgba(58,42,20,.16);overflow:hidden}
.kk-odwrot .kk-o-ovr-lista i b{display:block;height:100%;background:var(--ramka)}
.kk-odwrot .kk-o-ovr-lista strong{font-family:"Barlow Condensed",sans-serif;font-weight:800;font-size:4.6cqw;text-align:right}
.kk-rekordy.kompakt{display:grid;grid-template-columns:1fr;gap:3px}
.kk-rekordy.kompakt.dwie{grid-template-columns:1fr 1fr}
.kk-rekordy.kompakt.dwie li{font-size:10.5px!important}
.kk-rekordy.kompakt li{font-size:11px!important;padding:3px 8px!important;line-height:1.25}
.kk-rekordy.kompakt li.kraj{font-size:12px!important;padding:4px 8px!important}
.kk-panel{width:min(92vw,380px);background:#FFF6E0;color:#3A2A14;border:3px solid #3A2A14;border-radius:16px;box-shadow:0 4px 0 #3A2A14;padding:10px 12px;display:flex;flex-direction:column;gap:6px;font-family:Rubik,RubikZ,sans-serif}
.kk-panel p{margin:0;font-weight:700;font-size:12.5px;color:#7A6440}
.kk-panel .kk-pn{font-family:Bungee,BungeeZ,sans-serif;font-weight:400;font-size:14px}
.kk-postep{display:grid;gap:4px}
.kk-reszta{display:grid;gap:3px}
.kk-reszta span{display:grid;grid-template-columns:16px minmax(0,1fr) auto 28px;gap:6px;align-items:center;font:700 12px Rubik,RubikZ,sans-serif;padding:3px 0;border-bottom:1px dashed rgba(58,42,20,.25)}
.kk-reszta span:last-child{border-bottom:none}
.kk-reszta svg{width:16px;height:16px}
.kk-reszta em{font-style:normal}
.kk-reszta i{font-style:normal;color:#7A6440}
.kk-reszta b{text-align:right;font-family:Bungee,BungeeZ,sans-serif;font-weight:400}
.kk-postep label{display:grid;grid-template-columns:64px 1fr 46px;align-items:center;gap:8px;font-weight:800;font-size:12px}
.kk-postep progress{width:100%;height:10px;accent-color:#27AE60}
.kk-postep em{font-style:normal;text-align:right}
.kk .kk-nowa{position:absolute;left:50%;top:1.5cqw;transform:translateX(-50%);background:#E84A3C;color:#fff;font-size:4.5cqw;font-weight:900;padding:.5cqw 3cqw;border-radius:0 0 2cqw 2cqw;z-index:5}
/* Nowa karta: pojedynczy, płynny układ zamiast nakładających się bloków absolutnych. */
.kk.karta-atlas{--atrament:#26392f;--papier:#fffaf0;--linia:#b9ae98;--metal:#a58c64;--tlo:#fff8e9;--ramka:#8e7650;display:block;aspect-ratio:auto;padding:0;border:1px solid var(--ramka);border-radius:4.5%;box-sizing:border-box;box-shadow:0 3px 0 #30271f44;color:var(--atrament);filter:none;background:var(--tlo);isolation:isolate}
.kk.karta-atlas::before{display:none!important}.kk.karta-atlas::after{z-index:0;opacity:.16;pointer-events:none}
.kk.karta-atlas>.kk-ramka{inset:1.75cqw;border-radius:3cqw;border:1px solid var(--ramka);box-shadow:none;z-index:1}
.kk.karta-atlas>.kk-ramka::before,.kk.karta-atlas>.kk-ramka::after{display:none}
.kk.karta-atlas>.kk-polysk{z-index:7;opacity:.2}.kk.karta-atlas.kk-mini .kk-polysk::before{animation:none}
.kk.karta-atlas.r-srebro{--tlo:#edf1f0;--ramka:#758692}
.kk.karta-atlas.r-zloto{--tlo:#fff0c4;--ramka:#a67c25}
.kk.karta-atlas.r-diament{--tlo:#e4f2f8;--ramka:#6488a5}
.kk.karta-atlas.r-legenda{--tlo:#fae3b2;--ramka:#825724}
.kk.karta-atlas.r-diament,.kk.karta-atlas.r-legenda{animation:none}
.kk.karta-atlas.r-legenda>.kk-ramka{border-width:.6cqw;box-shadow:inset 0 0 0 .45cqw #fff1c8}
.kk.karta-atlas .kk-top,.kk.karta-atlas .kk-hero,.kk.karta-atlas .kk-tozsamosc,.kk.karta-atlas .kk-stat-head,.kk.karta-atlas .kk-st,.kk.karta-atlas .kk-mask,.kk.karta-atlas .kk-rz{position:relative;z-index:2;min-width:0}
.kk.karta-atlas .kk-tresc{display:flex;flex-direction:column;gap:2cqw;padding:5cqw 5cqw 4.5cqw;box-sizing:border-box;min-width:0;position:relative;z-index:2}
.kk.karta-atlas .kk-top{display:flex;justify-content:space-between;align-items:center;font:800 3.8cqw/1 Rubik,RubikZ,sans-serif;letter-spacing:.18cqw;gap:2cqw;white-space:nowrap;color:var(--atrament);padding:0 1cqw}
.kk.karta-atlas .kk-top span:last-child{font-weight:700;letter-spacing:0}
.kk.karta-atlas .kk-hero{display:grid;grid-template-columns:29% minmax(0,1fr);height:43cqw;gap:2.4cqw}
.kk.karta-atlas .kk-lewa{position:relative;inset:auto;width:auto;min-height:0;z-index:2;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:0;min-width:0;padding:1cqw 0;background:transparent;border-radius:2cqw;border:0}
.kk.karta-atlas .kk-ocena-label{font:800 3.5cqw/1 Rubik,RubikZ,sans-serif;letter-spacing:.2cqw;opacity:.76}
.kk.karta-atlas .kk-ovr{font-family:"Barlow Condensed",Rubik,RubikZ,sans-serif;font-size:18cqw;line-height:.96;font-weight:800;letter-spacing:-.03em;padding:0;min-height:0;border:0;box-shadow:none;background:none;color:inherit;width:auto}
.kk.karta-atlas .kk-ovr:focus-visible{outline:2px solid #31654f;outline-offset:2px}
.kk.karta-atlas .kk-premia{position:absolute;left:auto;right:-1cqw;top:-.8cqw;font:800 3.3cqw/1 Rubik,RubikZ,sans-serif;padding:1.2cqw;background:#315b45;color:white}
.kk.karta-atlas .kk-herb-pole{flex:1;min-height:0;display:grid;place-items:center;width:100%;margin-top:1cqw}
.kk.karta-atlas .kk-herb{width:18cqw;height:19cqw;max-height:100%;object-fit:contain;filter:drop-shadow(0 1px 1px #232b2230)}
.kk.karta-atlas .kk-mapka{position:relative;inset:auto;width:auto;height:auto;min-width:0;overflow:hidden;border-radius:2.8cqw;border:1px solid #4d594577;background:#dce7dc}
html.kk-font-barlow .kk{--kk-nazwa-rozmiar:var(--kk-nazwa-max)}
.kk.karta-atlas .kk-tozsamosc{display:grid;gap:1.15cqw;text-align:center;padding:0 1cqw}
.kk.karta-atlas .kk-nazwa{position:static;font:800 min(10.2cqw,var(--kk-nazwa-rozmiar,var(--kk-nazwa-awaryjna,10.2cqw)))/1.04 "Barlow Condensed",Rubik,RubikZ,sans-serif;letter-spacing:0;text-transform:uppercase;white-space:normal;overflow:visible;text-overflow:clip;overflow-wrap:normal;word-break:normal;hyphens:none}
.kk.karta-atlas .kk-jedn{position:static;opacity:1;color:#384b3d;font:600 3.8cqw/1.2 Rubik,RubikZ,sans-serif;text-align:center;overflow-wrap:normal;word-break:normal;hyphens:none}
.kk.karta-atlas .kk-stat-head{display:flex;justify-content:space-between;align-items:center;font:800 3.7cqw/1 "Barlow Condensed",Rubik,RubikZ,sans-serif;text-transform:uppercase;letter-spacing:.18cqw;margin-top:.7cqw;padding:0 1cqw}
.kk.karta-atlas .kk-st{position:relative;inset:auto;margin:0;padding:0;background:transparent;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 2cqw;align-items:stretch}
.kk.karta-atlas .kk-st>span{display:grid;grid-template-columns:minmax(0,1fr) auto;grid-template-rows:auto auto;gap:.45cqw 1cqw;align-items:center;border:0;border-bottom:1px solid #77674838;border-radius:0;background:transparent;padding:1.6cqw .8cqw;margin:0;min-width:0;box-shadow:none;color:var(--atrament)}
.kk.karta-atlas .kk-st>span.kk-wyroznienie{background:#fffaf088;border-color:var(--ramka)}
.kk.karta-atlas .kk-st>span svg{display:none}
.kk.karta-atlas .kk-st>span em{grid-column:1/-1;min-width:0;font:700 max(10px,4.3cqw)/1.1 "Barlow Condensed",Rubik,RubikZ,sans-serif;white-space:normal;overflow-wrap:normal;word-break:normal;hyphens:none;color:inherit}
.kk.karta-atlas .kk-st>span i{grid-column:1;grid-row:2;font:600 max(9px,3.35cqw)/1.14 Rubik,RubikZ,sans-serif;white-space:normal;overflow-wrap:normal;word-break:normal;opacity:.9;color:inherit}
.kk.karta-atlas .kk-st>span b{grid-column:2;grid-row:2;min-width:0;color:#294a36;font:800 max(15px,7.3cqw)/1 "Barlow Condensed",Rubik,RubikZ,sans-serif;text-align:right;font-variant-numeric:tabular-nums}
.kk.karta-atlas .kk-st>span u{font-size:2.9cqw;padding:.15cqw .65cqw;vertical-align:0}
.kk.karta-atlas .kk-rekord-znak{grid-column:1/-1;color:#6b5425;font:800 max(8px,3cqw)/1.05 Rubik,RubikZ,sans-serif;text-align:right;border-top:1px solid #bcae8c66;padding-top:.45cqw;margin-top:.4cqw}
.kk.karta-atlas .kk-rz{display:flex;justify-content:space-between;align-items:center;position:relative;inset:auto;margin:0;padding:1.7cqw .7cqw 0;border-top:1px solid var(--ramka);font:800 3.8cqw/1 Rubik,RubikZ,sans-serif;letter-spacing:.2cqw;color:var(--atrament)}
.kk.karta-atlas .kk-wst{position:relative;inset:auto;width:100%;min-height:8.5cqw;border:1px solid #74634750;border-radius:2cqw;padding:1.3cqw 2cqw;background:#fffaf0cc;color:var(--atrament);font:600 3.7cqw/1.1 Rubik,RubikZ,sans-serif;gap:1.5cqw;z-index:8}
.kk.karta-atlas .kk-wst svg{width:6cqw;height:6cqw}.kk.karta-atlas .kk-wst span{-webkit-line-clamp:1;text-overflow:ellipsis}
.kk.karta-atlas .kk-pb{top:43cqw;bottom:auto;right:7cqw;width:10cqw;height:10cqw;animation:none;filter:none}
.kk.karta-atlas .kk-pb::after{display:none}.kk.karta-atlas .kk-nowa{font-size:3.4cqw;left:auto;right:5.4cqw;top:0;transform:none;padding:.6cqw 1.9cqw}
.kk.karta-atlas:has(.kk-nowa) .kk-top{padding-top:2.8cqw}
.kk.karta-atlas.kk-mini{aspect-ratio:auto;padding:0}.kk.karta-atlas.kk-mini .kk-tresc{min-height:140cqw;height:100%;gap:1.8cqw;justify-content:space-between}
.kk.karta-atlas.kk-mini .kk-hero{height:45cqw}.kk.karta-atlas.kk-mini .kk-nazwa{font-size:min(10.2cqw,var(--kk-nazwa-rozmiar,var(--kk-nazwa-awaryjna,10.2cqw)))}
.kk.karta-atlas .kk-slowo,.kk.karta-atlas-tyl .kk-slowo{display:inline-block;white-space:nowrap;word-break:normal;overflow-wrap:normal;hyphens:none}
.kk.karta-atlas.kk-mini .kk-jedn{font-size:max(8px,3.8cqw)}.kk.karta-atlas.kk-mini .kk-stat-head{font-size:max(8px,3.75cqw)}
.kk.karta-atlas.kk-mini .kk-st{grid-template-columns:minmax(0,1fr);gap:0}.kk.karta-atlas.kk-mini .kk-st>span{grid-template-columns:minmax(0,1fr);grid-template-rows:auto auto;gap:.5cqw;padding:1.25cqw .8cqw}
.kk.karta-atlas.kk-mini .kk-st>span em{font-size:max(9px,4.5cqw);grid-column:1}.kk.karta-atlas.kk-mini .kk-st>span i{grid-column:1;font-size:max(9px,4cqw)}
.kk.karta-atlas.kk-mini .kk-st>span b,.kk.karta-atlas.kk-mini .kk-st>span svg{display:none}
.kk.karta-atlas.kk-mini .kk-rz{font-size:4cqw}
@container (max-width:215px){.kk.karta-atlas.kk-pelna .kk-st,.kk.karta-atlas-tyl .kk-o-st{grid-template-columns:minmax(0,1fr)}}
.kk.karta-atlas.zablokowana{--tlo:#e3e3db!important;--ramka:#92958b;color:#57615a}
.kk.karta-atlas.zablokowana .kk-lewa,.kk.karta-atlas.zablokowana .kk-mask{background:#d7d9d3}
.kk.karta-atlas.zablokowana .kk-mapka{filter:grayscale(1) brightness(.85);border-color:#a6aaa2}
.kk.karta-atlas .kk-mask{text-align:center;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:25cqw;border:1px dashed #92998e;border-radius:3cqw;font:700 4cqw/1.2 Rubik,RubikZ,sans-serif;gap:1.1cqw}
.kk.karta-atlas .kk-mask b{font:800 12cqw/1 "Barlow Condensed",Rubik,RubikZ,sans-serif}
.kk.karta-atlas .kk-mask small{font-size:4cqw}
.kk.karta-atlas.kk-pelna.kk-blind .kk-st>span{padding-top:1.15cqw;padding-bottom:1.15cqw}
.kk.karta-atlas.kk-pelna.kk-blind .kk-hero{height:41cqw}
.kk.kk-odwrot.karta-atlas-tyl{padding:5.5% 6% 4.5%;display:flex;flex-direction:column;justify-content:flex-start;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;gap:4px;box-shadow:none;filter:none}
.kk.karta-atlas-tyl .kk-o-gora{flex-direction:column;gap:1cqw}.kk.karta-atlas-tyl .kk-o-nazwa{max-width:100%;text-align:center;white-space:normal;overflow:visible;overflow-wrap:normal;word-break:normal;hyphens:none;font-size:min(8.5cqw,var(--kk-nazwa-rozmiar,var(--kk-nazwa-awaryjna,8.5cqw)));line-height:1.04}
.kk.karta-atlas-tyl .kk-o-blok{background:#fffaf0e8;border:1px solid #42331d20;padding:2cqw;gap:1cqw;flex-shrink:0}
.kk.karta-atlas-tyl .kk-o-st{gap:1cqw 2cqw}
.kk.karta-atlas-tyl .kk-o-st span{grid-template-columns:minmax(0,1fr) auto;column-gap:1cqw}.kk.karta-atlas-tyl .kk-o-st svg{display:none}
.kk.karta-atlas-tyl .kk-o-st em{grid-column:1/-1;font-size:max(10px,4.3cqw);overflow-wrap:normal;word-break:normal;hyphens:none}
.kk.karta-atlas-tyl .kk-o-st i{grid-column:1;grid-row:2;font-size:max(9px,3.35cqw);white-space:normal;overflow-wrap:normal;word-break:normal}
.kk.karta-atlas-tyl .kk-o-st strong{grid-column:2;grid-row:2;font-size:6.8cqw;color:#294a36}
.kk.karta-atlas-tyl .kk-o-herb{flex:1;min-height:0;overflow:hidden}
.kk.karta-atlas-tyl .kk-o-herb img{max-height:24cqw;max-width:28cqw}
.kk.karta-atlas-tyl .kk-rz{position:static;margin:auto 0 0;padding:1cqw 0 0;line-height:1;font-size:3.7cqw;flex-shrink:0}
@media (prefers-reduced-motion:reduce){.kk.karta-atlas,.kk.karta-atlas::after,.kk.karta-atlas *,.kk.karta-atlas *::before,.kk.karta-atlas *::after{animation:none!important;transition:none!important}}

/* Powierzchnia matowego papieru i cienki tłoczony rant. Wskaźniki pozostają czytelne. */
.kk.karta-atlas>.kk-ramka{box-shadow:none}
.kk.karta-atlas.r-srebro>.kk-ramka,.kk.karta-atlas.r-zloto>.kk-ramka,.kk.karta-atlas.r-diament>.kk-ramka,.kk.karta-atlas.r-legenda>.kk-ramka{border-width:.55cqw}
.kk.karta-atlas:not(.holograficzna)>.kk-polysk{display:none}
.kk.karta-atlas:not(.holograficzna)::after{animation:none}
.kk.karta-atlas.kk-pelna:not(.holograficzna){animation:none}
.kk.kk-odwrot.karta-atlas-tyl{background:#fff8e9;color:#26392f}
.kk.kk-odwrot.karta-atlas-tyl.r-srebro{background:#edf1f0}
.kk.kk-odwrot.karta-atlas-tyl.r-zloto{background:#fff0c4}
.kk.kk-odwrot.karta-atlas-tyl.r-diament{background:#e4f2f8}
.kk.kk-odwrot.karta-atlas-tyl.r-legenda{background:#fae3b2}
.kk.karta-atlas-tyl::after,.kk.karta-atlas-tyl>.kk-polysk{display:none}
/* Kolekcja: drukowana karta z metalowym rantem i jednolitą tablicą nazwy.
   Rzadkości mają własny kolor i materiał, a nie tylko inny odcień tła.
   Awers/rewers pozostają w zwykłym przepływie dokumentu. */
.kk.karta-atlas,.kk.kk-odwrot.karta-atlas-tyl{
  --plate:#29483d;--plate2:#426356;--plate-text:#fff9e9;--foil-dark:#665542;--foil-light:#dfd3b8;--foil-mid:#a89a7d;
  --stock:#f9f4e8;--ink:#24362f;--tile:#fffaf0;--tile-line:#c8bfa9;
  color:var(--ink);border:3px solid transparent;border-radius:4.7%;
  background:linear-gradient(145deg,var(--stock),var(--stock)) padding-box,linear-gradient(145deg,var(--foil-light) 0%,var(--foil-mid) 27%,var(--foil-light) 46%,var(--foil-dark) 72%,var(--foil-mid) 91%) border-box;
  box-shadow:0 2px 0 var(--foil-dark),0 6px 12px #24251e30;filter:none;animation:none;
}
.kk.karta-atlas.r-srebro,.kk.karta-atlas-tyl.r-srebro{
  --plate:#344c61;--plate2:#536d82;--foil-dark:#525e70;--foil-light:#f7fbff;--foil-mid:#a0afbd;--stock:#e6edf1;--tile:#f7fafc;--tile-line:#b8c5cf
}
.kk.karta-atlas.r-zloto,.kk.karta-atlas-tyl.r-zloto{
  --plate:#62440b;--plate2:#8b6219;--foil-dark:#855918;--foil-light:#fff0a9;--foil-mid:#d1a146;--stock:#fbf0d1;--tile:#fff9e8;--tile-line:#ddc48a
}
.kk.karta-atlas.r-diament,.kk.karta-atlas-tyl.r-diament{
  --plate:#20556e;--plate2:#397e95;--foil-dark:#365f83;--foil-light:#ebfcff;--foil-mid:#83c0d8;--stock:#e3f1f8;--tile:#f6fcff;--tile-line:#afcddc
}
.kk.karta-atlas.r-legenda,.kk.karta-atlas-tyl.r-legenda{
  --plate:#632d3c;--plate2:#8b4251;--foil-dark:#713f38;--foil-light:#fff0ad;--foil-mid:#cf9d48;--stock:#f8e8d7;--tile:#fff6e8;--tile-line:#d8b8a1
}
.kk.karta-atlas.zablokowana{
  --plate:#4c5654;--plate2:#69716e;--foil-dark:#6f7773;--foil-light:#c2c7c1;--foil-mid:#9b9f9a;--stock:#d9ded9;--ink:#3b4743;--tile:#e9ebe7;--tile-line:#b4bdb6;--plate-text:#fff
}
.kk.karta-atlas>.kk-ramka,.kk.karta-atlas-tyl>.kk-ramka{
  inset:1.55cqw;border:1px solid var(--foil-mid);border-radius:3.1cqw;box-shadow:none
}
.kk.karta-atlas.r-legenda>.kk-ramka,.kk.karta-atlas-tyl.r-legenda>.kk-ramka{border:1px solid var(--foil-dark);box-shadow:inset 0 0 0 .45cqw var(--foil-light)}
.kk.karta-atlas .kk-tresc{padding:3.7cqw 3.7cqw 3.7cqw;gap:1.7cqw}
.kk.karta-atlas .kk-top{font-size:3.3cqw;letter-spacing:.23cqw;color:var(--plate);padding:.3cqw .65cqw;line-height:1.1}
.kk.karta-atlas .kk-top span:first-child{display:flex;align-items:center;gap:1cqw}
.kk.karta-atlas .kk-top span:first-child::before{content:"";width:2.6cqw;height:2.6cqw;flex:none;background:linear-gradient(#fff 0 50%,#cd4144 50%);border:1px solid #735b3d;border-radius:50%}
.kk.karta-atlas .kk-hero{height:48.5cqw;gap:1.1cqw;grid-template-columns:30% minmax(0,1fr);padding:.8cqw;background:var(--foil-mid);border:1px solid var(--foil-dark);border-radius:3.5cqw;box-sizing:border-box}
.kk.karta-atlas .kk-lewa{padding:1.7cqw .8cqw 1cqw;background:linear-gradient(155deg,var(--plate2),var(--plate));color:var(--plate-text);border-radius:2.5cqw;gap:.45cqw;box-shadow:inset 0 0 0 1px #ffffff22}
.kk.karta-atlas .kk-ocena-label{font-size:3.1cqw;font-weight:800;opacity:1;letter-spacing:.36cqw}
.kk.karta-atlas .kk-ovr{font-size:17.5cqw;line-height:.9;color:var(--plate-text);text-shadow:0 1px 0 #0005}
.kk.karta-atlas .kk-ovr:focus-visible{outline:2px solid #fff;outline-offset:1px}
.kk.karta-atlas .kk-premia{right:.1cqw;top:.45cqw;background:#fff9e7;color:var(--plate);border:1px solid var(--foil-mid);border-radius:1.4cqw;padding:.7cqw}
.kk.karta-atlas .kk-herb-pole{width:23cqw;max-width:100%;margin-top:1.3cqw;flex:1;min-height:0;border-top:1px solid #ffffff4d}
.kk.karta-atlas .kk-herb{width:20cqw;height:21cqw;max-height:100%;filter:drop-shadow(0 1px 1px #0006) drop-shadow(0 0 1px #fff)}
.kk.karta-atlas .kk-mapka{border:1px solid var(--foil-dark);border-radius:2.45cqw;background:#dddccc}
.kk.karta-atlas .kk-tozsamosc{
  padding:1.8cqw 1cqw 1.6cqw;gap:1cqw;
  background:linear-gradient(95deg,var(--plate),var(--plate2) 53%,var(--plate));
  border:1px solid var(--foil-dark);border-radius:2.5cqw;color:var(--plate-text)
}
.kk.karta-atlas .kk-nazwa{color:inherit;text-shadow:0 1px 0 #0003}
.kk.karta-atlas .kk-jedn{font-size:3.45cqw;color:var(--plate-text);opacity:.95}
.kk.karta-atlas .kk-stat-head{margin-top:0;font-size:3.4cqw;letter-spacing:.2cqw;color:var(--plate);padding:0 .5cqw}
.kk.karta-atlas .kk-st{gap:1.05cqw}
.kk.karta-atlas .kk-st>span{
  border:1px solid var(--tile-line);border-radius:1.75cqw;background:var(--tile);padding:1.1cqw 1.45cqw;gap:.35cqw .75cqw;color:var(--ink);
  box-shadow:0 .35cqw 0 #1e271013;align-content:center
}
.kk.karta-atlas .kk-st>span.kk-wyroznienie{background:var(--tile);border-color:var(--foil-dark);box-shadow:inset .9cqw 0 0 var(--foil-mid)}
.kk.karta-atlas .kk-st>span em{font-size:max(10px,4.05cqw);line-height:1.04}
.kk.karta-atlas .kk-st>span i{font-size:max(9px,3.05cqw);line-height:1.08;opacity:1}
.kk.karta-atlas .kk-st>span b{background:var(--plate);color:var(--plate-text);border:1px solid var(--foil-mid);border-radius:1.2cqw;padding:.3cqw .9cqw;min-width:7cqw;font-size:max(16px,6.6cqw);text-align:center;line-height:1}
.kk.karta-atlas .kk-rekord-znak{font-size:max(8px,2.85cqw);color:var(--plate);border-top:0;padding:0;margin:0}
.kk.karta-atlas .kk-wst{background:var(--tile);color:var(--plate);border:1px solid var(--tile-line);border-radius:1.9cqw;min-height:7.8cqw}
.kk.karta-atlas .kk-pb{position:absolute;top:auto;bottom:2.5cqw;right:2cqw;transform:none;width:9cqw;height:9cqw;filter:drop-shadow(0 1px 1px #0005);border-radius:50%;background:#fffaf0;border:1px solid var(--foil-dark)}
.kk.karta-atlas .kk-rz,.kk.karta-atlas-tyl .kk-rz{
  background:linear-gradient(90deg,var(--foil-light),var(--foil-mid) 55%,var(--foil-light));border:1px solid var(--foil-dark);border-radius:1.75cqw;padding:1.15cqw 1.6cqw;margin:0;letter-spacing:.2cqw;
  color:#302515;text-shadow:0 1px 0 #ffffff60
}
.kk.karta-atlas .kk-rz span:first-child::before{content:"";display:inline-block;width:2.2cqw;height:2.2cqw;background:var(--plate);transform:rotate(45deg);margin-right:1.2cqw;vertical-align:.35cqw}
.kk.karta-atlas.kk-mini .kk-tresc{min-height:140cqw;gap:1.3cqw;justify-content:space-between}
.kk.karta-atlas.kk-mini .kk-hero{height:47cqw}.kk.karta-atlas.kk-mini .kk-nazwa{font-size:min(10.2cqw,var(--kk-nazwa-rozmiar,var(--kk-nazwa-awaryjna,10.2cqw)))}
.kk.karta-atlas.kk-mini .kk-jedn{font-size:max(8px,3.45cqw)}
.kk.karta-atlas.kk-mini .kk-st{gap:.9cqw}.kk.karta-atlas.kk-mini .kk-st>span{padding:.8cqw 1.6cqw;gap:.3cqw}
.kk.karta-atlas.kk-mini .kk-st>span em{font-size:max(9px,4.5cqw)}.kk.karta-atlas.kk-mini .kk-st>span i{font-size:max(9px,4cqw)}
.kk.karta-atlas.zablokowana .kk-lewa{background:var(--plate);color:var(--plate-text)}
.kk.karta-atlas.zablokowana .kk-mask{background:var(--tile);border-color:var(--foil-dark)}
.kk.karta-atlas.kk-blind .kk-hero{height:43cqw}
.kk.karta-atlas-tyl .kk-o-gora{padding:2cqw 1.2cqw;margin:0;background:linear-gradient(95deg,var(--plate),var(--plate2));color:var(--plate-text);border:1px solid var(--foil-dark);border-radius:2.5cqw;gap:.6cqw}
.kk.karta-atlas-tyl .kk-o-ovr{font-size:12cqw;line-height:.88}
.kk.karta-atlas-tyl .kk-o-blok{background:var(--tile);border:1px solid var(--tile-line);border-radius:2cqw}
.kk.karta-atlas-tyl .kk-o-st span{border-bottom:1px solid var(--tile-line);padding:.8cqw 0}
.kk.karta-atlas-tyl .kk-o-st strong{color:var(--plate)}
.kk.karta-atlas-tyl .kk-o-herb img{filter:drop-shadow(0 2px 1px #362b2140)}
.kk.karta-atlas-tyl .kk-o-pol{color:var(--ink)!important}
.kk.karta-atlas-tyl .kk-rz{text-align:center}
.kk.karta-atlas:not(.holograficzna)::after,.kk.karta-atlas-tyl::after{display:none}

/* Skrajne oceny: obwódka i łagodne podświetlenie, plus/minus opisane słowem. */
.kk.karta-atlas .kk-st>span.kk-skraj-plus{--skraj:#287b47;--skraj-tlo:#e5f4e8;--skraj-swiatlo:#63be8059;--skraj-tekst:#15592d}
.kk.karta-atlas .kk-st>span.kk-skraj-minus{--skraj:#b33942;--skraj-tlo:#f9e3e3;--skraj-swiatlo:#e7757559;--skraj-tekst:#8b2230}
.kk.karta-atlas .kk-st>span:is(.kk-skraj-plus,.kk-skraj-minus){border-color:var(--skraj);background:var(--skraj-tlo);box-shadow:inset 0 0 1.8cqw var(--skraj-swiatlo),0 0 .85cqw var(--skraj-swiatlo);color:var(--ink)}
.kk.karta-atlas .kk-st>span:is(.kk-skraj-plus,.kk-skraj-minus)>b{background:var(--skraj-tekst);color:#fff;border-color:var(--skraj);box-shadow:0 0 1.5cqw var(--skraj-swiatlo)}
.kk.karta-atlas .kk-rekord-znak{display:flex;justify-content:space-between;align-items:center;gap:.45cqw;flex-wrap:wrap;text-align:left;line-height:1.15}
.kk.karta-atlas .kk-rekord-znak strong{font:inherit;margin-left:auto}
.kk.karta-atlas .kk-rekord-znak mark{display:inline-block;background:transparent;color:var(--skraj-tekst);font:800 max(8px,2.95cqw)/1.15 Rubik,RubikZ,sans-serif;white-space:nowrap;letter-spacing:0}
/* Oba boki mają ten sam układ i kolorystykę. Rewers zastępuje mapkę postępem,
   zamiast dublować mapę i obciążać telefon drugą instancją kafelków. */
.kk.kk-odwrot.karta-atlas-tyl{display:block;height:auto;padding:0}
.kk.karta-atlas-tyl .kk-o-postep{position:relative;min-width:0;min-height:0;gap:1.6cqw;padding:2.5cqw 2.6cqw;justify-content:center;box-sizing:border-box;overflow:hidden;border:1px solid var(--foil-dark);border-radius:2.45cqw;color:var(--plate)}
.kk.karta-atlas-tyl .kk-o-postep>b{font-size:4.7cqw;letter-spacing:.05cqw;opacity:1}
.kk.karta-atlas-tyl .kk-o-postep label{grid-template-columns:16cqw minmax(0,1fr) 9cqw;gap:1cqw;font-size:3.75cqw;color:var(--ink)}
.kk.karta-atlas-tyl .kk-o-postep label i{height:2.8cqw}
.kk.karta-atlas-tyl .kk-o-postep p{font-size:3.7cqw!important;line-height:1.2}
.kk.karta-atlas-tyl .kk-rz{display:flex;justify-content:space-between;align-items:center}
.kk.karta-atlas-tyl .kk-o-pol{font-size:3.35cqw!important;font-weight:650;line-height:1.2;padding:.7cqw}
.kk.karta-atlas .kk-wst{display:flex;align-items:center;gap:2.3cqw;padding:2.2cqw;min-height:12.5cqw;border:1px solid var(--foil-dark);border-radius:2.4cqw;background:linear-gradient(120deg,var(--tile),var(--stock));color:var(--plate);box-shadow:inset 0 1px 0 #fff8,0 .5cqw 0 var(--foil-mid);text-align:left}
.kk.karta-atlas .kk-wst svg{width:9cqw;height:9cqw;flex:none}
.kk.karta-atlas .kk-wst .kk-wst-tekst{display:grid;min-width:0;flex:1;gap:.65cqw;overflow:visible}
.kk.karta-atlas .kk-wst-tekst small{font:800 max(8px,2.9cqw)/1.05 Rubik,RubikZ,sans-serif;letter-spacing:.16cqw}
.kk.karta-atlas .kk-wst-tekst strong{font:800 max(10px,4cqw)/1.14 Rubik,RubikZ,sans-serif;overflow-wrap:normal;word-break:normal;hyphens:none;white-space:normal;color:var(--ink)}
.kk.karta-atlas .kk-wst-tekst em{font:700 max(9px,3.2cqw)/1.1 Rubik,RubikZ,sans-serif;font-style:normal;text-decoration:underline;text-underline-offset:.4cqw}
.kk.karta-atlas .kk-wst>i{display:grid;place-items:center;flex:none;font:800 7cqw/1 Rubik,RubikZ,sans-serif;background:var(--plate);color:var(--plate-text);border-radius:50%;width:7.3cqw;height:7.3cqw}
.kk.karta-atlas .kk-wst:hover,.kk.karta-atlas .kk-wst:focus-visible{outline:2px solid var(--plate);outline-offset:1px}

/* Wspólna bariera nawet przy starym HTML z pamięci: jedna strona, bez lustra i bez absolutnego nakładania. */
.kk-flip{height:auto!important;perspective:none!important;transform:none!important;animation:none!important}
.kk-flip>.kk-strona{position:relative!important;inset:auto!important;transform:none!important;backface-visibility:visible!important;-webkit-backface-visibility:visible!important;transition:none!important;min-width:0}
.kk-flip>.kk-strona[hidden],.kk-flip[data-strona="przod"]>.tyl,.kk-flip[data-strona="tyl"]>.przod,.kk-flip:not([data-strona]):not(.odwrocona)>.tyl,.kk-flip:not([data-strona]).odwrocona>.przod{display:none!important;visibility:hidden!important;pointer-events:none!important}
.kk-flip>.kk-strona>.kk{width:100%!important;height:auto!important;aspect-ratio:auto!important;transform:none!important}
.kk-flip>.kk-strona>.kk-odwrot{overflow:visible!important}
.kk-flip .kk-o-herb{position:relative;flex:0 0 auto;max-height:24cqw;min-height:0}
.kk-flip[data-strona="przod"]>.przod,.kk-flip[data-strona="tyl"]>.tyl{animation:kkPokazStrone .15s ease-out both}
@keyframes kkPokazStrone{from{opacity:.64}to{opacity:1}}
@media(prefers-reduced-motion:reduce){.kk-flip>.kk-strona{animation:none!important}}

/* prezentacja nowej karty, jak po otwarciu paczki */
.pk{position:fixed;inset:0;z-index:6000;overflow:hidden;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;font-family:Rubik,RubikZ,system-ui,sans-serif;color:#FFF6E0;animation:pkWej .35s both;
  background:radial-gradient(ellipse at 50% 38%,rgba(255,246,224,.16),transparent 60%),repeating-linear-gradient(45deg,rgba(255,255,255,.025) 0 3px,transparent 3px 9px),radial-gradient(ellipse at 50% 45%,#4E7A43,#2C4A26 75%)}
@keyframes pkWej{from{opacity:0}}
.pk.r-zwykla{--pk1:#4A3A1E;--pk2:#FFF6E0}.pk.r-braz{--pk1:#5A3216;--pk2:#E7A06B}.pk.r-srebro{--pk1:#3E4248;--pk2:#E6EEF6}.pk.r-zloto{--pk1:#6A4A00;--pk2:#F5B82E}.pk.r-diament{--pk1:#24406A;--pk2:#9FD8FF}
.pk-kula{position:absolute;left:50%;top:64%;width:86px;height:86px;margin-left:-43px;z-index:2;transition:transform .6s cubic-bezier(.5,-0.4,.5,1.4),opacity .5s}
.pk-kula svg,.pk-kula img{width:100%;height:100%;display:block;overflow:visible;animation:pkSkok .62s cubic-bezier(.3,0,.7,1) infinite alternate;transform-origin:50% 100%}
.pk-kula .pb-cialo,.pk-kula .pb-cien,.pk-kula .pb-eye-motion,.pk-kula .pb-zr{animation:none!important}
.pk-kula::after{content:"";position:absolute;left:12%;right:12%;bottom:-10px;height:12px;border-radius:50%;background:rgba(0,0,0,.28);animation:pkCien .62s cubic-bezier(.3,0,.7,1) infinite alternate}
@keyframes pkSkok{0%{transform:translateY(0) scale(1.12,.86)}18%{transform:translateY(-6px) scale(.95,1.06)}100%{transform:translateY(-70px) scale(1,1)}}
@keyframes pkCien{0%{transform:scale(1);opacity:.9}100%{transform:scale(.55);opacity:.4}}
.pk.faza4 .pk-kula{transform:translate(38vw,-30vh) scale(.45) rotate(360deg);opacity:0}
.pk-iskry{position:absolute;inset:0;pointer-events:none}
.pk-iskry i{position:absolute;bottom:-10px;width:5px;height:5px;border-radius:50%;background:var(--pk2);opacity:.55;animation:pkIskra linear infinite}
@keyframes pkIskra{to{transform:translateY(-110vh);opacity:0}}
.pk-krok{position:absolute;top:32%;left:50%;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center;opacity:0}
.pk-krok.widac{animation:pkKrok 1.1s cubic-bezier(.2,1.2,.3,1) both}
@keyframes pkKrok{0%{opacity:0;transform:translate(-50%,-30%) scale(1.6)}25%{opacity:1;transform:translate(-50%,-50%) scale(1)}80%{opacity:1}100%{opacity:0;transform:translate(-50%,-60%) scale(.9)}}
.pk-krok small{font-size:13px;letter-spacing:4px;color:#FFE7A3;font-weight:900;text-shadow:0 2px 0 #3A2A14}
.pk-krok b{font-family:Bungee,"Barlow Condensed",sans-serif;font-weight:400;font-size:clamp(30px,10vw,52px);line-height:1;color:#FFF6E0;text-shadow:0 4px 0 #3A2A14}
.pk-krok svg{width:110px;height:110px}.pk-krok svg path{fill:#F5B82E;stroke:#3A2A14;stroke-width:3;vector-effect:non-scaling-stroke;stroke-linejoin:round}
.pk-krok .pk-ovr{font-family:"Barlow Condensed",sans-serif;font-weight:800;font-size:clamp(96px,32vw,160px);line-height:.9;color:var(--pk2);-webkit-text-stroke:3px #3A2A14;text-shadow:0 6px 0 #3A2A14}
.pk-rekordy{margin-top:8px}.pk-rekordy .kk-rekordy li{font-size:12px}
.pk-karta{width:min(74vw,300px,calc((100vh - 270px) / 1.6));position:relative;z-index:2;opacity:0}
.pk.faza4,.pk.podsum{overflow-y:auto;justify-content:safe center}.pk.faza4 .pk-karta{animation:pkKarta .9s cubic-bezier(.2,1.3,.3,1) both}
@keyframes pkKarta{0%{opacity:0;transform:translateY(22px) scale(.86)}100%{opacity:1;transform:none}}
.pk-blysk{position:absolute;inset:0;background:#FFF6E0;opacity:0;pointer-events:none;z-index:3}
.pk.faza4 .pk-blysk{animation:pkBlysk .7s both}
@keyframes pkBlysk{0%{opacity:.9}100%{opacity:0}}
.pk-dol{position:relative;z-index:2;display:flex;gap:10px;opacity:0;transition:opacity .4s}
.pk.faza5 .pk-dol{opacity:1}
.pk-dol button,.pk-dol a{min-height:50px;padding:0 18px;border-radius:14px;border:4px solid #3A2A14;box-shadow:0 5px 0 #3A2A14;background:#FFF6E0;color:#3A2A14;font:800 15px Rubik,RubikZ,sans-serif;display:grid;place-items:center;text-decoration:none}
.pk-dol .glowny{background:#F5B82E}
.pk-pomin{position:absolute;right:14px;top:calc(env(safe-area-inset-top,0px) + 12px);z-index:5;background:#FFF6E0;border:3px solid #3A2A14;color:#3A2A14;border-radius:10px;padding:5px 12px;font:900 12px Rubik,RubikZ,sans-serif;box-shadow:0 3px 0 #3A2A14}
.pk-licznik{position:absolute;left:14px;top:calc(env(safe-area-inset-top,0px) + 14px);z-index:5;font:900 12px Rubik,RubikZ,sans-serif;letter-spacing:2px;color:#3A2A14;background:#F5B82E;border:3px solid #3A2A14;border-radius:10px;padding:4px 10px}
.pk-sum{position:relative;z-index:2;width:min(94vw,440px);max-height:calc(var(--app-h,100vh) - 150px);overflow-y:auto;overflow-x:hidden;display:flex;flex-direction:column;align-items:center;gap:10px;padding:4px 2px 8px}
.pk-sum h2{margin:0;font:400 clamp(20px,6vw,28px)/1.1 Bungee,BungeeZ,sans-serif;color:#FFF6E0;text-shadow:0 3px 0 #3A2A14;text-align:center}
.pk-sum h2 small{display:block;font:800 12px Rubik,RubikZ,sans-serif;letter-spacing:2px;color:#FFE7A3;margin-top:4px}
.pk-siatka{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px 10px;width:100%}
.pk-siatka>div{position:relative;min-width:0;animation:pkMini .5s cubic-bezier(.2,1.3,.3,1) both}
@keyframes pkMini{from{opacity:0;transform:translateY(30px) scale(.7)}}
.pk-siatka .pk-znak{position:absolute;left:50%;bottom:-8px;transform:translateX(-50%);z-index:6;white-space:nowrap;font:900 10px Rubik,RubikZ,sans-serif;letter-spacing:1px;padding:2px 7px;border-radius:8px;border:2px solid #3A2A14;background:#E84A3C;color:#fff}
.pk-siatka .pk-znak.dup{background:#FFF6E0;color:#3A2A14}
.pk.podsum .pk-dol{opacity:1}
.kd-plecak{position:fixed;right:14px;top:calc(env(safe-area-inset-top,0px) + 12px);z-index:6100;width:52px;height:52px;border-radius:14px;background:#F5B82E;border:3px solid #3A2A14;box-shadow:0 4px 0 #3A2A14;display:grid;place-items:center}
.kd-plecak.bum{animation:kdBum .35s}@keyframes kdBum{50%{transform:scale(1.3)}}
@media (prefers-reduced-motion:reduce){.pk *,.pk,.pk-kula svg{animation:none!important}.pk-karta,.pk-dol{opacity:1!important}}

/* Dialog ujawnienia: rzeczywista karta, bez opóźnionych przycisków i nachodzących nagłówków. */
.pk{margin:0;width:100%;height:100%;max-width:none;max-height:none;padding:calc(env(safe-area-inset-top,0px) + 74px) 12px calc(env(safe-area-inset-bottom,0px) + 18px);box-sizing:border-box;border:0;isolation:isolate;gap:12px}
.pk:not([open]){display:none}.pk::backdrop{background:#284839}.pk .pk-head{position:fixed;inset:calc(env(safe-area-inset-top,0px) + 10px) 12px auto;display:flex;align-items:center;gap:8px;justify-content:space-between;z-index:8}
.pk .pk-head .pk-licznik,.pk .pk-head .pk-pomin{position:static;min-width:0;margin:0;line-height:1.2;letter-spacing:.5px;min-height:44px;display:grid;place-items:center;flex:none;box-sizing:border-box;white-space:normal}
.pk .pk-head .pk-licznik{flex:1;background:#fff6e0;justify-content:start;padding:7px 10px}.pk .pk-head .pk-pomin{padding:7px 12px}
.pk{overscroll-behavior:contain;overflow-anchor:none;overflow-x:hidden}.pk .pk-karta{width:min(82vw,300px);max-width:100%;flex:none;touch-action:pan-y pinch-zoom}.pk .pk-karta[hidden],.pk .pk-dol[hidden]{display:none!important}.pk.faza4,.pk.podsum{justify-content:flex-start}
.pk .pk-dol{flex:none;flex-wrap:wrap;justify-content:center;position:relative;padding:4px 0 6px;background:none;width:min(100%,440px)}.pk .pk-dol button,.pk .pk-dol a{min-height:44px;flex:1;text-align:center;padding:0 8px}
.pk.r-legenda{--pk1:#80532c;--pk2:#f6dfa0;background:radial-gradient(ellipse at 50% 30%,#8f723a,#3a3720 76%)}.pk.r-diament{background:radial-gradient(ellipse at 50% 30%,#668da6,#243d50 76%)}.pk.r-zloto{background:radial-gradient(ellipse at 50% 30%,#a4783a,#493b28 76%)}.pk.r-srebro{background:radial-gradient(ellipse at 50% 30%,#708887,#334c49 76%)}
.pk.faza4 .pk-blysk{animation:pkDelikatny .55s both;background:radial-gradient(ellipse at 50% 34%,var(--pk2),transparent 60%)}@keyframes pkDelikatny{0%{opacity:.32}100%{opacity:0}}
.pk.faza4 .pk-karta{animation:pkRozwin .58s cubic-bezier(.18,.84,.35,1) both}.pk.r-zloto.faza4 .pk-karta{animation:pkObrot .8s cubic-bezier(.18,.84,.35,1) both}.pk.r-diament.faza4 .pk-karta,.pk.r-legenda.faza4 .pk-karta{animation:pkObrot .95s cubic-bezier(.18,.84,.35,1) both}@keyframes pkRozwin{from{transform:translateY(24px) scale(.9);opacity:0}to{transform:none;opacity:1}}@keyframes pkObrot{from{transform:translateY(22px) scale(.86) rotate(-2deg);opacity:.2}to{transform:none;opacity:1}}
.pk .pk-sum{width:min(100%,440px);max-height:none;overflow:visible;flex:none}.pk .pk-siatka>div{animation:pkRozwin .42s both}.pk .pk-kula svg,.pk .pk-kula img{animation:pkSkok .95s cubic-bezier(.3,0,.7,1) infinite alternate}.pk .pk-kula::after{animation:pkCien .95s infinite alternate}
.pk :is(button,a):focus-visible{outline:3px solid #f7d676;outline-offset:3px}
.pk .kd-plecak{display:none;pointer-events:none}.pk.pk-finish .kd-plecak{display:grid}
@media(max-height:700px){.pk.faza4,.pk.podsum{justify-content:flex-start}.pk .pk-dol{background:#2f4d37e8;border-radius:12px}}
@media(max-width:350px){.pk .pk-siatka{grid-template-columns:repeat(2,minmax(0,1fr))}.pk .pk-head .pk-licznik,.pk .pk-head .pk-pomin{font-size:11px}}
@media(prefers-reduced-motion:reduce){.pk *,.pk,.pk *::before,.pk *::after{animation:none!important;transition:none!important}.pk .pk-kula{display:none}}
`;
    document.head.appendChild(s);
  }
  const IKONA='<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#3A2A14" stroke-width="2" stroke-linejoin="round"><rect x="3" y="4" width="11" height="16" rx="2" fill="#B9E3FF" transform="rotate(-10 8 12)"/><rect x="10" y="4" width="11" height="16" rx="2" fill="#FFF6E0" transform="rotate(8 15 12)"/></svg>';

  /* ================== MAPA: zwykły podkład topograficzny (OpenTopoMap) z konturem gminy ================== */
  let GEO=null,GEO_P=null,WOJ=null;
  function ladujSkrypt(src){return new Promise((ok,zle)=>{if(src.indexOf("topojson")>=0&&window.topojson)return ok();const s=document.createElement("script");s.src=src;s.onload=ok;s.onerror=zle;document.head.appendChild(s);});}
  function geometrie(){
    if(GEO_P)return GEO_P;
    GEO_P=Promise.all([ladujSkrypt("topojson-client.min.js?v=17"),fetch("gminy.topojson?v=17").then(r=>r.json()),fetch("herby.json").then(r=>r.json()).catch(()=>({miasta:[]}))]).then(([_,t,h])=>{
      GEO={};
      const obj=Object.values(t.objects).sort((a,c)=>c.geometries.length-a.geometries.length)[0];
      topojson.feature(t,obj).features.forEach(f=>{if(!f.geometry)return;const ps=f.geometry.type==="Polygon"?[f.geometry.coordinates]:f.geometry.coordinates;let b=[1e9,1e9,-1e9,-1e9];
        ps.forEach(p=>p[0].forEach(([x,y])=>{b[0]=Math.min(b[0],x);b[1]=Math.min(b[1],y);b[2]=Math.max(b[2],x);b[3]=Math.max(b[3],y);}));f._bb=b;GEO[String(f.properties.k)]=f;
        // Geometria służy tylko do mapki; nie nadpisuje danych GUS ani rekordów.
      });
      (h.miasta||[]).forEach(c=>HERBY[c.n]=c.img);
      if(DANE)przelicz();
      return GEO;
    });
    return GEO_P;
  }
  const lon2x=(lo,z)=>(lo+180)/360*256*Math.pow(2,z);
  const lat2y=(la,z)=>{const s=Math.sin(la*Math.PI/180);return (.5-Math.log((1+s)/(1-s))/(4*Math.PI))*256*Math.pow(2,z);};
  function mapa(el){
    if(el.dataset.zrob)return;const f=GEO&&GEO[el.dataset.m];if(!f)return;
    const W=el.clientWidth,H=el.clientHeight;if(!W||!H)return;el.dataset.zrob=1;
    const b=f._bb;let z=15;
    while(z>5&&((lon2x(b[2],z)-lon2x(b[0],z))*1.25>W||(lat2y(b[1],z)-lat2y(b[3],z))*1.25>H))z--;
    const cx=(lon2x(b[0],z)+lon2x(b[2],z))/2,cy=(lat2y(b[1],z)+lat2y(b[3],z))/2,x0=cx-W/2,y0=cy-H/2;
    let h="";
    for(let tx=Math.floor(x0/256);tx<=Math.floor((x0+W)/256);tx++)for(let ty=Math.floor(y0/256);ty<=Math.floor((y0+H)/256);ty++){
      const s="abc"[(tx+ty)%3];
      h+='<img alt="" src="https://'+s+'.tile.opentopomap.org/'+z+'/'+tx+'/'+ty+'.png" data-osm="https://tile.openstreetmap.org/'+z+'/'+tx+'/'+ty+'.png" style="left:'+(tx*256-x0).toFixed(1)+'px;top:'+(ty*256-y0).toFixed(1)+'px">';
    }
    const ps=f.geometry.type==="Polygon"?[f.geometry.coordinates]:f.geometry.coordinates;
    const d=ps.map(p=>p.map(r=>"M"+r.map(([lo,la])=>(lon2x(lo,z)-x0).toFixed(1)+" "+(lat2y(la,z)-y0).toFixed(1)).join("L")+"Z").join("")).join("");
    // poza gminą lekko przyciemnione, granica gminy wyraźnie
    h+='<svg viewBox="0 0 '+W+' '+H+'"><path d="M0 0H'+W+'V'+H+'H0Z'+d+'" fill="rgba(27,51,43,.30)" fill-rule="evenodd"/><path d="'+d+'" fill="rgba(250,248,234,.05)" fill-rule="evenodd" stroke="#fff9e8" stroke-width="3" opacity=".9"/><path d="'+d+'" fill="none" stroke="#31654f" stroke-width="1.7"/></svg>'
      +'<span class="atr">© OSM, OpenTopoMap</span>';
    el.innerHTML=h;
    el.querySelectorAll("img").forEach(i=>i.onerror=()=>{if(i.dataset.osm&&i.src!==i.dataset.osm)i.src=i.dataset.osm;else i.style.display="none";});
  }
  const widok=window.IntersectionObserver?new IntersectionObserver(w=>w.forEach(e=>{if(e.isIntersecting){mapa(e.target);widok.unobserve(e.target);}}),{rootMargin:"300px"}):null;
  function podepnijMapy(root){geometrie().then(()=>root.querySelectorAll(".kk-mapka").forEach(el=>{if(widok&&!el.closest(".pk,.kk-podglad"))widok.observe(el);else mapa(el);}));}
  function holo(el){
    const ruch=(x,y)=>{el.style.setProperty("--x",x+"%");el.style.setProperty("--y",y+"%");el.style.setProperty("--kat",90+x);el.style.transform="perspective(700px) rotateY("+((x-50)/7)+"deg) rotateX("+((50-y)/7)+"deg)";};
    if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;
    el.addEventListener("pointermove",e=>{if(e.pointerType==="touch")return;const r=el.getBoundingClientRect();ruch(100*(e.clientX-r.left)/r.width,100*(e.clientY-r.top)/r.height);});
    el.addEventListener("pointerleave",()=>{el.style.transform="";});
    el.addEventListener("pointercancel",()=>{el.style.transform="";});
  }

  /* ================== PREZENTACJA NOWEJ KARTY (jak otwieranie paczki w grach piłkarskich) ================== */
  async function prezentacja(karty,naKoniec){
    if(!karty||!karty.length)return;
    styl();
    await zaladuj();
    try{await geometrie();}catch(e){}
    let i=0,zakonczona=false,ujawniona=false,podsumowana=false,timery=[];
    const wiele=karty.length>1,kolorP=karty[0]._kolorPaczki,bezRuchu=matchMedia("(prefers-reduced-motion: reduce)").matches;
    const w=document.createElement("dialog"),powrot=document.activeElement;
    w.className="pk";w.setAttribute("aria-label","Odsłanianie zdobytych kart");
    const zaplanuj=(fn,ms)=>{const t=setTimeout(()=>{if(!zakonczona)fn();},ms);timery.push(t);return t;};
    const zatrzymaj=()=>{timery.forEach(clearTimeout);timery=[];};
    const otworz=()=>{if(!w.isConnected){document.body.appendChild(w);w.showModal();}};
    const usun=()=>{if(w.open)w.close();w.remove();if(powrot?.isConnected)powrot.focus({preventScroll:true});naKoniec&&naKoniec();};
    const zakoncz=()=>{
      if(zakonczona)return;zakonczona=true;zatrzymaj();
      // Ostatni ruch jest wyłącznie ozdobą: własność kart już zapisana przez reguły gry.
      if(bezRuchu||!w.animate){usun();return;}
      w.querySelectorAll("button").forEach(b=>b.disabled=true);
      const pl=document.createElement("span");pl.className="kd-plecak";pl.innerHTML=IKONA;pl.setAttribute("aria-hidden","true");w.appendChild(pl);w.classList.add("pk-finish");
      const k=w.querySelector(".pk-karta,.pk-siatka");
      if(k?.animate){const r=k.getBoundingClientRect(),c=pl.getBoundingClientRect();k.animate([{transform:"none",opacity:1},{transform:"translate("+(c.left+26-r.left-r.width/2)+"px,"+(c.top+26-r.top-r.height/2)+"px) scale(.1) rotate(12deg)",opacity:.34}],{duration:480,easing:"cubic-bezier(.5,0,.75,0)",fill:"forwards"});}
      w.animate([{opacity:1},{opacity:0}],{duration:300,delay:480,fill:"forwards"});setTimeout(()=>pl.classList.add("bum"),480);setTimeout(usun,780);
    };
    // po kilku kartach z paczki: wszystkie naraz na stole
    const podsumowanie=()=>{
      if(zakonczona||podsumowana)return;zatrzymaj();podsumowana=true;ujawniona=true;
      const naj=karty.reduce((a,g)=>KOLEJ.indexOf(g.rz)<KOLEJ.indexOf(a.rz)?g:a,karty[0]);
      const dupl=karty.filter(g=>g._duplikat).length;
      w.className="pk podsum r-"+naj.rz;
      w.innerHTML='<div class="pk-head"><span class="pk-licznik">CAŁA PACZKA · '+karty.length+' KART'+(karty.length<5?'Y':'')+'</span><button type="button" class="pk-pomin" aria-label="Zakończ odsłanianie kart">Gotowe ›</button></div><div class="pk-sum"><h2>'+(kolorP?esc(NAZWA_PACZKI[kolorP]||"")+" paczka":"Nowe karty")+'<small>'+karty.length+' '+(karty.length<5?"KARTY":"KART")+(dupl?" · DUPLIKATY: +"+dupl*DUPLIKAT+" ŻETONÓW":"")+'</small></h2>'
        +'<div class="pk-siatka">'+karty.map((g,n)=>'<div style="animation-delay:'+(n*.06).toFixed(2)+'s">'+karta(g,{tryb:"mini"})+'<span class="pk-znak'+(g._duplikat?' dup">JUŻ MASZ':'">NOWA')+'</span></div>').join("")+'</div></div>'
        +'<div class="pk-dol"><button type="button" class="glowny" data-a="koniec">Do kolekcji</button><a href="karty.html">Zobacz album</a></div>';
      otworz();w.querySelectorAll(".pk-siatka .kk").forEach(el=>holo(el));podepnijMapy(w);
      w.querySelector("[data-a=koniec]").onclick=zakoncz;w.querySelector(".pk-pomin").onclick=zakoncz;w.querySelector("[data-a=koniec]").focus({preventScroll:true});w.scrollTop=0;
    };
    const pokaz=()=>{
      if(zakonczona)return;zatrzymaj();ujawniona=false;podsumowana=false;
      const g=karty[i],pelne=g.rz==="legenda"||g.rz==="diament"||g.rz==="zloto";
      const szybko=wiele&&!pelne;
      w.className="pk r-"+g.rz;
      const wo=WOJ&&WOJ[g.woj]?WOJ[g.woj]:"";
      let iskry="";if(!bezRuchu)for(let n=0;n<(pelne?12:5);n++)iskry+='<i style="left:'+(Math.random()*100).toFixed(1)+'%;animation-duration:'+(3+Math.random()*4).toFixed(1)+'s;animation-delay:'+(-Math.random()*6).toFixed(1)+'s"></i>';
      w.innerHTML='<div class="pk-iskry" aria-hidden="true">'+iskry+'</div><div class="pk-kula" aria-hidden="true">'+(window.PB?(PB.gracz||PB.svg)("zwykla"):'<img src="kulka.svg" alt="">')+ '</div><div class="pk-blysk" aria-hidden="true"></div>'
        +'<div class="pk-head"><span class="pk-licznik">'+(g._paczka?"Z PACZKI":"NOWA KARTA")+(wiele?" "+(i+1)+" / "+karty.length:"")+(g._duplikat?" · JUŻ MASZ +"+DUPLIKAT+" ŻETONY":"")+(g._joker?" · +1 PODPOWIEDŹ 50/50":"")+'</span><button type="button" class="pk-pomin">'+(wiele?"Pokaż wszystkie ›":"Pomiń animację ›")+'</button></div>'
        +'<div class="pk-krok k1" aria-hidden="true"><small>WOJEWÓDZTWO</small>'+wo+'<b>'+esc(g.woj)+'</b></div>'
        +'<div class="pk-krok k2" aria-hidden="true"><small>'+(mnp(g)?"MIASTO NA PRAWACH POWIATU":esc(g.typ.toUpperCase()))+'</small><b>'+(mnp(g)?"MNP":TYP[g.typ]||"GM")+'</b><small style="letter-spacing:2px">'+esc(g.powiat)+'</small></div>'
        +'<div class="pk-krok k3" aria-hidden="true"><small>'+RZ[g.rz].toUpperCase()+' KARTA</small><span class="pk-ovr">'+(g.ovr||"?")+'</span></div>'
        +'<div class="pk-karta" hidden inert>'+karta(g,{tryb:"pelna",bezSzczegolow:true})+'<div class="pk-rekordy">'+rekordyHTML(g,2)+'</div></div>'
        +'<div class="pk-dol" hidden>'+(i+1<karty.length?'<button type="button" class="glowny" data-a="dalej">Następna karta</button>':wiele?'<button type="button" class="glowny" data-a="podsum">Cała paczka</button>':'<button type="button" class="glowny" data-a="koniec">Do kolekcji</button>')+'<a href="karty.html">Zobacz album</a></div>';
      otworz();w.scrollTop=0;w.querySelector(".pk-pomin").focus({preventScroll:true});
      const kroki=bezRuchu||szybko?[]:[[".k1",120],[".k2",1000],[".k3",1880]];
      kroki.forEach(([sel,ms])=>zaplanuj(()=>{w.querySelectorAll(".pk-krok").forEach(x=>x.classList.remove("widac"));w.querySelector(sel).classList.add("widac");},ms));
      const odslon=(pominieto=false)=>{
        if(ujawniona||zakonczona)return;ujawniona=true;zatrzymaj();
        // Mina zmienia się dopiero podczas ujawnienia prawdziwej karty.
        window.PB?.ustawMine?.(w.querySelector(".pk-kula .pb-kula"),g._duplikat?"wink":"delight");
        w.querySelectorAll(".pk-krok").forEach(x=>x.classList.remove("widac"));w.classList.add("faza4","faza5");
        const pole=w.querySelector(".pk-karta");pole.hidden=false;pole.inert=false;w.querySelector(".pk-dol").hidden=false;
        holo(pole.querySelector(".kk"));podepnijMapy(w);
        if(!wiele){w.querySelector(".pk-pomin").textContent="Gotowe ›";}
        if(pelne&&!bezRuchu&&!pominieto&&window.ZP&&ZP.fanfary)zaplanuj(ZP.fanfary,250);
        w.querySelector(".pk-dol [data-a]").focus({preventScroll:true});
      };
      w.querySelector(".pk-pomin").onclick=()=>{if(wiele)podsumowanie();else if(!ujawniona)odslon(true);else zakoncz();};
      w.querySelectorAll(".pk-dol [data-a]").forEach(b=>b.onclick=()=>{if(!ujawniona||zakonczona)return;const a=b.dataset.a;if(a==="dalej"){i++;pokaz();}else if(a==="podsum")podsumowanie();else zakoncz();});
      if(bezRuchu)odslon(true);else zaplanuj(odslon,szybko?180:2800);
    };
    w.addEventListener("cancel",e=>{e.preventDefault();if(zakonczona)return;if(podsumowana||(!wiele&&ujawniona))zakoncz();else if(wiele)podsumowanie();else w.querySelector(".pk-pomin").click();});
    // kontury województw do pierwszego kroku prezentacji
    if(!WOJ){try{const gj=await fetch("woj-lekkie.json?v=1").then(r=>r.json());WOJ={};
      gj.features.forEach(f=>{const ps=f.geometry.type==="Polygon"?[f.geometry.coordinates]:f.geometry.coordinates;let b=[1e9,1e9,-1e9,-1e9];ps.forEach(p=>p[0].forEach(([x,y])=>{b[0]=Math.min(b[0],x);b[1]=Math.min(b[1],y);b[2]=Math.max(b[2],x);b[3]=Math.max(b[3],y);}));
        const k=Math.cos((b[1]+b[3])/2*Math.PI/180),s=Math.min(100/((b[2]-b[0])*k),100/(b[3]-b[1]));
        WOJ[f.properties.nazwa]='<svg viewBox="0 0 100 100"><path d="'+ps.map(p=>"M"+p[0].filter((_,i)=>i%2===0).map(([x,y])=>((x-b[0])*k*s+(100-(b[2]-b[0])*k*s)/2).toFixed(1)+" "+((b[3]-y)*s+(100-(b[3]-b[1])*s)/2).toFixed(1)).join("L")+"Z").join("")+'"/></svg>';});}catch(e){WOJ={};}}
    pokaz();
  }
  function doInwentarza(karty){prezentacja(karty);}

  async function sprawdzPoGrze(){
    try{
      const n=await nowe(),p=liczbaPaczek();
      const info=()=>{if(p>0&&window.ZP&&ZP.komunikat)ZP.komunikat(p===1?"Masz paczkę do otwarcia w albumie kart":"Masz "+p+" paczki do otwarcia w albumie kart",4000);};
      if(n.length)setTimeout(()=>prezentacja(n,info),1200);else setTimeout(info,1200);
      return {karty:n,paczki:p};
    }catch(e){}
  }
  return {nazwaGry,kierunek,herbSrc,tyl,flipHTML,ustawStroneKarty,odwrocKarte,panel,rekordyHTML,komplet,ulepszenie,wynik,ocenaOVR,odznaki,archiwizuj,prog,PROGI,PACZKI,DROP,losuj,nagrodaZa,nagrodaDnia,linki,ciekawostki,liczbaPaczek,otworzPaczke,zawartoscPaczki,czekajace,KART_W_PACZCE,NAZWA_PACZKI,DUPLIKAT,PACZKA,SZANSE,zetony,migracja,STATY,przelicz,zaladuj,zdobyte,nowe,liczbaNowych,widziane,doInwentarza,prezentacja,sprawdzPoGrze,karta,styl,podepnijMapy,geometrie,holo,wartosc,RZ,KOLEJ,PROG,gminaPoNazwie,dane:()=>DANE,IKONA,WS};
})();

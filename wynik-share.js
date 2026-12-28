/* Polski Atlas: The Game — lokalna pocztówka z rzeczywiście rozegranych rund.
   Nie przyznaje punktów/nagród, nie zapisuje postępu i nie wysyła wyniku do serwera. */
(function(root,factory){
  const api=factory(root);
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(root)root.WynikShare=api;
})(typeof window!=="undefined"?window:null,root=>{
  "use strict";
  const W=1080,H=1920,INK="#382815",CREAM="#FFF6E0",GOLD="#F2C14E";
  const COLORS={g:"#8EC881",y:"#F2C14E",r:"#F3897A"};
  const MINI={o:"Skąd pochodzi?",y:"Gdzie ten zabytek?",a:"Zabytki i bitwy"};
  const KOSTKA={mapa:"Mapa",zdjecia:"Zdjęcia",symbole:"Symbole",granice:"Granice",liczby:"Liczby",woda:"Rzeki"};
  const RANGI=[[85,"Geograf roku"],[70,"Kartograf"],[50,"Przewodnik"],[30,"Krajoznawca"],[0,"Turysta"]];
  const TYPY={z:"satellite",g:"pin",k:"map",h:"shield",m:"camera",r:"river",w:"scales",t:"car",c:"football",s:"neighbors",v:"compass",p:"capital",q:"lightning",o:"person",a:"castle",y:"pin"};
  const FORMA=new Intl.NumberFormat("pl-PL",{maximumFractionDigits:0});
  const fmt=n=>FORMA.format(n);
  const kolor=p=>p>=700?"g":p>=300?"y":"r"; // identyczne progi jak ekran wyniku
  function model(p){
    if(!Array.isArray(p.res)||p.res.length===0||p.res.length>2000)throw Error("Brak wyniku do pokazania.");
    // 1200 punktów jest możliwe dzięki rzeczywistej premii za trafienie w 1 km.
    const rows=p.res.map(r=>{
      if(!r||!Object.hasOwn(TYPY,r.t)||!Number.isFinite(r.pts)||r.pts<0||r.pts>1200)throw Error("Nieprawidłowy wynik rundy.");
      return {t:r.t,ikona:TYPY[r.t],pts:r.pts,kolor:kolor(r.pts)};
    });
    const url=new URL("wyzwanie.html",p.href);
    if(!/^https?:$/.test(url.protocol))throw Error("Nieprawidłowy adres gry.");
    // Nie kopiujemy dowolnego query/hash, nazwy gracza, rywala ani deklarowanego wyniku.
    let title="Wyzwanie dnia",date="",cta="Zagraj w aktualne wyzwanie";
    if(p.tryb==="dzien"){
      if(Number.isSafeInteger(p.nr)&&p.nr>0)title+=" #"+p.nr;
      if(/^\d{4}-\d{2}-\d{2}$/.test(p.date||""))date=p.date.split("-").reverse().join(".");
    }else if(p.tryb==="mini"){
      const g=Object.hasOwn(MINI,p.gra)?p.gra:"o";url.searchParams.set("tryb","mini");url.searchParams.set("gra",g);
      title=MINI[g];date="Minigra";cta="Zagraj w tę minigrę";
    }else if(p.tryb==="kostka"){
      const k=Object.hasOwn(KOSTKA,p.kat)?p.kat:"mapa";url.searchParams.set("tryb","kostka");url.searchParams.set("kat",k);
      title="Rzut kostką · "+KOSTKA[k];cta="Zagraj w tej kategorii";
    }else if(p.tryb==="turniej"){
      url.searchParams.set("tryb","turniej");title="Własna gra";cta="Ułóż własną grę";
      if(/^[a-z0-9]{1,32}$/i.test(p.seed||"")&&/^[a-zA-Z0-9+/]{1,2500}$/.test(p.kod||"")){
        url.searchParams.set("seed",p.seed);url.searchParams.set("k",p.kod);cta="Zagraj w ten zestaw";
      }
    }else throw Error("Tego trybu nie udostępniamy w tej karcie.");
    const suma=rows.reduce((a,r)=>a+r.pts,0),max=rows.length*1000,proc=Math.round(100*suma/max),ranga=RANGI.find(([n])=>proc>=n)[1];
    const count={g:0,y:0,r:0};rows.forEach(r=>count[r.kolor]++);
    const base=new URL("./",url);
    // Adres na grafice jest krótki, klikany link w panelu i opisie ma pełny tryb/zestaw.
    const address=base.host+base.pathname.replace(/\/$/,"");
    const text="Polski Atlas: The Game · "+title+"\n"+fmt(suma)+" / "+fmt(max)+" pkt · "+ranga+" ("+proc+"% punktów)\n"+cta;
    return {rows,suma,max,proc,ranga,count,title,date,cta,address,url:url.href,text};
  }
  async function image(src){
    const im=new Image();im.src=src;
    try{await im.decode();return im;}catch(e){return null;}
  }
  async function icons(rows){
    const group={};
    for(const row of rows){
      const a=root.PAIkony?.assets[row.ikona];
      if(!a)continue;const file=a.href.split("#")[0];
      (group[file]||(group[file]=new Set())).add(row.ikona);
    }
    const bag={};
    await Promise.all(Object.entries(group).map(async([file,ids])=>{
      try{
        const r=await fetch(file);if(!r.ok)return;
        // Tylko nasze lokalne, wersjonowane pliki ikon, nigdy treść/URL od gracza.
        const doc=new DOMParser().parseFromString(await r.text(),"image/svg+xml");
        await Promise.all([...ids].map(async id=>{
          const symbol=doc.querySelector("symbol[id='"+id+"']");if(!symbol)return;
          const svg='<svg xmlns="http://www.w3.org/2000/svg" width="72" height="72" viewBox="'+symbol.getAttribute("viewBox")+'">'+symbol.innerHTML+'</svg>';
          const im=await image("data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg));if(im)bag[id]=im;
        }));
      }catch(e){/* Offline: pokazujemy numer rundy zamiast ikony. */}
    }));
    return bag;
  }
  function round(g,x,y,w,h,r){
    g.beginPath();
    if(g.roundRect)g.roundRect(x,y,w,h,r);
    else g.rect(x,y,w,h);
  }
  function panel(g,x,y,w,h,r,color,shadow=false){
    if(shadow){g.fillStyle=INK;round(g,x,y+12,w,h,r);g.fill();}
    round(g,x,y,w,h,r);g.fillStyle=color;g.fill();g.lineWidth=7;g.strokeStyle=INK;g.stroke();
  }
  function txt(g,s,x,y,pt,weight=700,color=INK,max=880,family="Rubik,RubikZ,system-ui,sans-serif"){
    g.fillStyle=color;g.font=weight+" "+pt+"px "+family;g.fillText(String(s),x,y,max);
  }
  async function render(m,format="9x16"){
    if(format==="1x1")return renderSquare(m);
    // Lokalna, częściowo offline grafika, bez pobierania danych o innych graczach.
    if(document.fonts?.ready)await Promise.race([document.fonts.ready,new Promise(ok=>setTimeout(ok,850))]);
    const [logo,marks]=await Promise.all([image("logo-gry-static.svg?v=1"),m.rows.length<=16?icons(m.rows):{}]);
    const c=document.createElement("canvas");c.width=W;c.height=H;
    const g=c.getContext("2d");if(!g)throw Error("Nie można przygotować obrazka.");
    g.fillStyle="#538258";g.fillRect(0,0,W,H);
    // Stonowane pasy i kremowa ramka jak na planszy; margines na interfejs Stories.
    g.fillStyle="#649368";g.fillRect(0,0,W,138);g.fillRect(0,1770,W,150);
    panel(g,64,130,952,1510,46,CREAM,true);
    g.textAlign="center";g.textBaseline="middle";
    if(logo)g.drawImage(logo,355,184,370,370*156/284);
    else{txt(g,"POLSKI ATLAS",540,250,57,900);txt(g,"THE GAME",540,317,39,900,"#B6322C");}
    txt(g,m.title,540,435,48,900,INK,854);
    if(m.date)txt(g,m.date,540,490,30,650,"#73573B");
    panel(g,123,545,834,438,34,GOLD,true);
    txt(g,m.ranga.toUpperCase(),540,613,43,850,INK,750);
    txt(g,fmt(m.suma),540,745,174,900,INK,760,"Bungee,BungeeZ,Rubik,RubikZ,system-ui,sans-serif");
    txt(g,"z "+fmt(m.max)+" punktów",540,843,42,650);
    g.fillStyle="#FFF8E7";round(g,181,904,718,30,15);g.fill();
    g.fillStyle="#477C4C";const bar=718*Math.min(1,m.proc/100);
    if(bar>0){round(g,181,904,bar,30,Math.min(15,bar/2));g.fill();}
    txt(g,m.proc+"% punktów · "+m.rows.length+" "+(m.rows.length===1?"pytanie":m.rows.length%10>=2&&m.rows.length%10<=4&&!(m.rows.length%100>=12&&m.rows.length%100<=14)?"pytania":"pytań"),540,1046,35,800,"#365E3B");
    // Osiem pytań dnia i krótkie turnieje: rzeczywiste typy/zdobyte punkty
    // w kolejności rund. Przy dłuższych grach uczciwe liczby zamiast obciętych wierszy.
    if(m.rows.length<=16){
      const n=m.rows.length,cols=n<=8?Math.min(n,4):6,rws=Math.ceil(n/cols),size=cols<=4?170:114,step=size+14;
      const y0=1090+(3-rws)*22;
      m.rows.forEach((r,i)=>{
        const row=Math.floor(i/cols),j=i%cols,k=Math.min(cols,n-row*cols);
        const x=540-(k*size+(k-1)*14)/2+j*step,y=y0+row*112;
        panel(g,x,y,size,98,17,COLORS[r.kolor]);
        if(marks[r.ikona])g.drawImage(marks[r.ikona],x+(size-43)/2,y+5,43,43);
        else txt(g,String(i+1),x+size/2,y+29,31,800);
        txt(g,fmt(r.pts),x+size/2,y+76,29,850,INK,size-12);
      });
    }else{
      const data=[["g","700+"],["y","300–699"],["r","0–299"]];
      data.forEach(([k,label],i)=>{
        const x=126+i*280;panel(g,x,1172,268,168,18,COLORS[k]);
        txt(g,m.count[k],x+134,1231,58,900);
        txt(g,label+" pkt",x+134,1299,30,700);
      });
    }
    txt(g,"700+   ·   300–699   ·   0–299 pkt",540,1472,28,650,"#73573B");
    // Kolorom towarzyszą liczby; wynik nie jest weryfikowany przez ranking.
    g.fillStyle="#C9B89A";g.fillRect(125,1510,830,2);
    txt(g,m.cta,540,1550,38,800,INK,820);
    txt(g,m.address,540,1599,27,700,"#73573B",820);
    txt(g,"SPRAWDŹ, ILE WIESZ O POLSCE",540,1710,30,850,CREAM,880);
    return new Promise((ok,zle)=>c.toBlob(b=>b?ok(b):zle(Error("Nie udaje się zapisać obrazu PNG.")),"image/png"));
  }
  // Kwadrat do feedu ma osobny układ, nie przycięty pionowy obrazek.
  async function renderSquare(m){
    const c=document.createElement("canvas");c.width=c.height=W;
    const g=c.getContext("2d");g.fillStyle="#538258";g.fillRect(0,0,W,W);
    const logo=await image("logo-gry-kompakt.svg?v=1");
    panel(g,42,42,996,986,38,CREAM,true);g.textAlign="center";g.textBaseline="middle";
    if(logo)g.drawImage(logo,285,70,510,510*64/348);
    else txt(g,"POLSKI ATLAS: THE GAME",540,122,40,900);
    txt(g,m.title,540,200,45,900,INK,900);if(m.date)txt(g,m.date,540,248,27,650);
    panel(g,100,288,880,340,28,GOLD,true);
    txt(g,m.ranga.toUpperCase(),540,333,35,800);txt(g,fmt(m.suma),540,449,142,900);
    txt(g,"z "+fmt(m.max)+" punktów · "+m.proc+"%",540,560,39,700);
    // Wszystkie pytania, bez usuwania rund. Przy dłuższych zestawach liczniki.
    if(m.rows.length<=16){
      const cols=Math.min(8,m.rows.length),size=91,marks=await icons(m.rows);
      m.rows.forEach((r,i)=>{
        const row=Math.floor(i/cols),num=Math.min(cols,m.rows.length-row*cols);
        const x=540-(num*size+(num-1)*11)/2+(i%cols)*(size+11),y=665+row*85;
        panel(g,x,y,size,74,10,COLORS[r.kolor]);
        if(marks[r.ikona])g.drawImage(marks[r.ikona],x+30,y+4,31,31);else txt(g,i+1,x+size/2,y+22,23,800);
        txt(g,fmt(r.pts),x+size/2,y+54,22,800);
      });
    }else{
      [["g","700+"],["y","300–699"],["r","0–299"]].forEach(([k,label],i)=>{
        const x=128+i*278;panel(g,x,675,258,123,15,COLORS[k]);txt(g,m.count[k],x+129,712,39,900);txt(g,label+" pkt",x+129,772,25,700);
      });
    }
    txt(g,m.rows.length+" rund · 700+ / 300–699 / 0–299 pkt",540,865,26,650);
    txt(g,m.cta,540,931,33,800);txt(g,m.address,540,979,25,650);
    return new Promise((ok,zle)=>c.toBlob(b=>b?ok(b):zle(Error("PNG")),"image/png"));
  }
  let dialog=null;
  function otworz(data){
    let m;
    try{m=model(data);}catch(e){root.ZP?.komunikat?.(e.message||"Nie ma wyniku.");return;}
    return podglad(m,(format)=>render(m,format));
  }
  function podglad(m,renderer){
    if(dialog)return;
    const focus=document.activeElement,d=document.createElement("dialog");dialog=d;
    d.className="wynik-share-modal";d.setAttribute("aria-labelledby","wynik-share-tytul");
    // Stałe znaczniki. Wszystkie wartości wyniku trafiają przez textContent/bezpieczny obraz canvas.
    d.innerHTML='<header><div><h2 id="wynik-share-tytul"></h2><p>Obraz PNG · wybierz format</p></div><button type="button" class="wynik-share-x" aria-label="Zamknij podgląd">×</button></header>'
      +'<div class="wynik-share-format" role="group" aria-label="Format obrazka"><button type="button" data-format="9x16" aria-pressed="true">9:16 · Stories</button><button type="button" data-format="1x1" aria-pressed="false">1:1 · Post</button></div><div class="wynik-share-rys"><img alt="" hidden><p>Przygotowuję obrazek…</p></div><div class="wynik-share-akcje"><button type="button" data-action="download" disabled>Pobierz PNG</button><button type="button" data-action="native" disabled hidden>Udostępnij obrazek</button></div>'
      +'<label for="wynik-share-url">Link</label><div class="wynik-share-link"><input id="wynik-share-url" readonly><button type="button" data-action="copy">Kopiuj</button></div><p role="status" aria-live="polite" class="wynik-share-status"></p>';
    document.body.appendChild(d);const $=q=>d.querySelector(q);
    const im=$("img"),desc=$(".wynik-share-rys p"),status=$(".wynik-share-status"),input=$("input"),save=$('[data-action="download"]'),share=$('[data-action="native"]');
    input.value=m.url;$("#wynik-share-tytul").textContent=m.heading||"Twój wynik";im.alt=m.alt||m.title+": "+fmt(m.suma)+" z "+fmt(m.max)+" punktów, "+m.ranga;
    let blobUrl="",closed=false,file=null,format="9x16",revision=0;
    const filename=()=> (m.filename||"polski-atlas-wynik")+"-"+format+".png";
    const zamknij=()=>{if(closed)return;closed=true;if(blobUrl)URL.revokeObjectURL(blobUrl);d.remove();if(dialog===d)dialog=null;if(focus?.isConnected)focus.focus();};
    function close(){if(typeof d.close==="function"&&d.open)d.close();else zamknij();}
    d.addEventListener("close",zamknij,{once:true});$(".wynik-share-x").onclick=close;
    if(typeof d.showModal==="function")d.showModal();else d.setAttribute("open","");
    $(".wynik-share-x").focus();
    $('[data-action="copy"]').onclick=async()=>{
      try{await navigator.clipboard.writeText(m.url);status.textContent="Link skopiowany.";}
      catch(e){input.focus();input.select();status.textContent="Zaznaczyliśmy link. Skopiuj go ręcznie.";}
    };
    save.onclick=()=>{
      if(!blobUrl)return;
      const a=document.createElement("a");a.href=blobUrl;a.download=filename();d.appendChild(a);a.click();a.remove();
      status.textContent="Obraz PNG jest gotowy do zapisania.";
    };
    let files=false;
    const configureShare=()=>{
      if(!navigator.share)return;
      try{files=!!file&&!!navigator.canShare?.({files:[file]});}catch(e){files=false;}
      share.hidden=false;share.disabled=false;share.textContent=files?"Udostępnij obrazek":"Udostępnij link";
    };
    configureShare();
    share.onclick=async()=>{
      try{
        // Prawdziwy gest użytkownika: plik jest już gotowy, nie renderujemy go po kliknięciu.
        const payload={title:"Polski Atlas: The Game",text:m.text,url:m.url};
        if(files)payload.files=[file];
        await navigator.share(payload);
      }catch(e){
        if(e?.name!=="AbortError"){
          status.textContent=file?"Nie udało się udostępnić. Pobierz PNG lub skopiuj link.":"Nie udało się udostępnić. Skopiuj link.";
        }
      }
    };
    function generuj(f){
      format=f;const token=++revision;
      if(blobUrl){URL.revokeObjectURL(blobUrl);blobUrl="";}
      file=null;save.disabled=true;im.hidden=true;desc.hidden=false;desc.textContent="Przygotowuję obrazek…";status.textContent="";
      d.querySelectorAll("[data-format]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.format===f)));
      configureShare();
      renderer(f).then(blob=>{
        if(closed||token!==revision)return;
        blobUrl=URL.createObjectURL(blob);im.src=blobUrl;im.hidden=false;desc.hidden=true;save.disabled=false;
        try{file=new File([blob],filename(),{type:"image/png"});}catch(e){file=null;}
        configureShare();
      }).catch(()=>{
        if(closed||token!==revision)return;desc.textContent="Nie udało się przygotować obrazu. Nadal możesz skopiować lub udostępnić link.";status.textContent="Spróbuj ponownie.";
      });
    }
    d.querySelectorAll("[data-format]").forEach(b=>b.onclick=()=>generuj(b.dataset.format));
    generuj(format);

  }
  return {model,kolor,render,otworz,podglad,W,H};
});

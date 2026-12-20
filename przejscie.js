/* Przejście między mapapolski.com a grą PolskoZnawca. Ten sam plik jest w obu projektach (gra i mapa).
   Gra → mapa: kulka toczy się od klikniętego miejsca i rozpłaszcza w pierwszą warstwę, a już na mapie spadają kolejne warstwy,
   składają się w znak, wyskakuje nazwa mapapolski.com i logo odlatuje na swoje miejsce na stronie.
   Mapa → gra: warstwy zwijają się w kulkę, a już w grze wyskakuje napis PolskoZnawca i kulka leci na swoje miejsce.
   Przejscie.do(adres, {x, y, ruch}) zasłania ekran i przechodzi pod adres; druga strona odsłania się sama.
   Druga część trwa, gdy strona pod spodem się wczytuje. Dlatego ruszają się tylko transform i opacity osobnych elementów:
   liczy je karta graficzna i nie zacinają się, gdy przeglądarka jest zajęta. Stuknięcie pomija animację.
   Bez pamięci sesji albo przy innej domenie jest to zwykłe przejście pod adres. */
(function(root){
  const KLUCZ="pz-przejscie",WAZNE=12000,d=root.document;
  const KREM="#F7F6EE",ZIELEN="#7DB36B",MAPA=/\/mapapolski\//.test(root.location.pathname);
  const KULKA='<svg viewBox="0 0 100 100" aria-hidden="true"><defs><clipPath id="pzPr"><circle cx="50" cy="50" r="46"/></clipPath></defs><g clip-path="url(#pzPr)"><rect width="100" height="100" fill="#FFFDF6"/><rect x="-50" y="50" width="200" height="100" fill="#E23B3B"/></g><circle cx="50" cy="50" r="46" fill="none" stroke="#2B1D0E" stroke-width="3.6"/>'
    +[34,66].map(x=>'<ellipse cx="'+x+'" cy="40" rx="9.4" ry="12.4" fill="#fff" stroke="#2B1D0E" stroke-width="3"/><ellipse cx="'+(x+1.6)+'" cy="42.4" rx="5.4" ry="7.2" fill="#1D140A"/><circle cx="'+x+'" cy="39.4" r="2" fill="#fff"/>').join("")+'</svg>';
  /* ---- znak mapapolski.com w częściach: trzy warstwy i mapa Polski (te same kształty co w logo.svg) ---- */
  const ROMB="M16 33.4 47.8 15.7q2.2-1.2 4.4 0L84 33.4q2.6 1.5 0 3L52.2 54.1q-2.2 1.2-4.4 0L16 36.4q-2.6-1.5 0-3Z";
  const svg=t=>'<svg viewBox="0 0 100 100" style="position:absolute;inset:0;width:100%;height:100%;overflow:visible" aria-hidden="true">'+t+'</svg>';
  // kremowa obwódka robi odstęp między warstwami, jak w logo
  const warstwa=(y,kolor)=>svg('<path transform="translate(0 '+y+')" d="'+ROMB+'" fill="'+kolor+'" stroke="'+KREM+'" stroke-width="2.4" stroke-linejoin="round" paint-order="stroke"/>');
  const linie=(y,kolor,p)=>svg('<path transform="translate(0 '+y+')" d="'+p+'" fill="none" stroke="'+kolor+'" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/>');
  const DZIALKI="M24 30.5 58 50M33 25.4 67 44.8M42 20.4 76 39.8M26 41.5 41.5 32.6M39 48.8 59 37.2M50 24.8 62 18M60 30.8 70 25.2M34 26.5 26.5 31";
  const TEREN="M26 35q8-9 16-4t14-4 18 6M31 39q8-7 14-2t14-3 12 4M40 44q6-4 10-1t12-3M41 25q8-5 16-1";
  const POLSKA='<g transform="translate(50 34.8) matrix(.49 .060 -.108 .360 0 0) translate(-50 -50)"><path d="M82.1 26.8 84.3 41.2 80 43.6 86 64.5 75.1 78.9 76.9 84.2 68.5 79 55.6 82 51.9 77.8 49 79.4 45.2 72.9 39.9 72.2 39.2 68.5 34.2 67.2 33.1 70.2 29.2 67.8 29.7 64.6 24.2 63.6 20.8 59.8 14 37.8 16 34.6 14.3 28.6 19.3 25.2 39.7 15.8 46.9 17.8 47.4 20.6 76.6 21.9Z" fill="#FFF9E8"/><path d="M49 76 49.17 73.58 51.28 71.97 54.72 73.07 58.45 72.18 68.39 66.62 70.11 64.28 69.68 59.12 71.15 57.01 70.03 54.43 67.44 53.1 63.35 44.97 57.06 44.72 50.03 41.35 47.23 37.39 43.42 36.19 45.08 33.41 47.72 31.96 49.1 22.6" fill="none" stroke="#386A7C" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></g>';
  // początki liter napisu w logo.svg (320 × 48)
  const LITERY=[0,29.116,47.416,68.724,87.024,108.46,129.192,137.412,153.792,172.444,180.664,191.668,210.96,231.756].map(x=>60+x*.9806).concat(320);
  const ROZSUN=[20,3,-14]; // warstwy rozsunięte przed złożeniem znaku, w setnych wysokości znaku

  const el=(css,html)=>{const e=d.createElement("div");e.style.cssText="position:absolute;"+css;if(html)e.innerHTML=html;return e;};
  const ruszaj=(e,klatki,o)=>e.animate(klatki,Object.assign({fill:"both",easing:"linear"},o));
  const prog=(x,y)=>Math.ceil(Math.hypot(Math.max(x,root.innerWidth-x),Math.max(y,root.innerHeight-y)))+4;
  // koło zasłony: rośnie od kliknięcia, a na końcu zbiega się do logo
  function kolo(x,y,kolor){const r=prog(x,y);return el("left:"+(x-r)+"px;top:"+(y-r)+"px;width:"+2*r+"px;height:"+2*r+"px;border-radius:50%;background:"+kolor+";will-change:transform");}
  function zaslona(){
    const z=d.createElement("div");z.id="pzPrzejscie";z.setAttribute("aria-hidden","true");
    z.style.cssText="position:fixed;inset:0;z-index:2147483000;overflow:hidden;pointer-events:all;contain:strict";return z;
  }
  const kulka=()=>el("left:50%;top:50%;width:132px;height:132px;margin:-66px 0 0 -66px;will-change:transform",KULKA);
  /* znak na środku ekranu; po złożeniu zmniejsza się i staje przed napisem */
  function znak(){
    const W=Math.min(root.innerWidth*.8,460),k=W/320,bok=64*k,duzy=Math.min(root.innerWidth*.6,root.innerHeight*.42,280)/bok;
    const logo=el("left:50%;top:50%;width:"+W+"px;height:"+48*k+"px;margin:"+-24*k+"px 0 0 "+-W/2+"px;transform-origin:0 0;will-change:transform");
    const s=el("left:"+-2*k+"px;top:"+-4*k+"px;width:"+bok+"px;height:"+bok+"px;transform-origin:50% 44%;will-change:transform");
    const w=[[18,"#E0CC98",DZIALKI,"#B99F5E"],[9,"#8DB1A1",TEREN,"#E9F2EC"],[0,"#306078","",""]].map(([y,c,p,l])=>{
      const e=el("inset:0;will-change:transform",warstwa(y,c));
      if(p){e.wzor=el("inset:0;will-change:opacity",linie(y,l,p));e.append(e.wzor);}
      s.append(e);return e;});
    const pl=el("inset:0;transform-origin:50% 35%;will-change:transform",svg(POLSKA));w[2].append(pl);
    logo.append(s);
    return {W,k,logo,s,w,pl,srodek:"translate("+130*k+"px,0) scale("+duzy+")",
      scisnij:"translate("+130*k+"px,0) scale("+duzy*1.07+","+duzy*.88+")"};
  }
  const rozsun=i=>"translateY("+ROZSUN[i]+"%)";

  // ruch(): czy animować; mapa podmienia tę funkcję na swój przełącznik animacji.
  // Ograniczony ruch w systemie: w grze przejście zostaje, ale elementy tylko się pojawiają, bez latania.
  const api={do:(a,o)=>idz(a,o),KULKA,ruch:()=>true};
  const cicho=()=>!MAPA&&!!(root.matchMedia&&root.matchMedia("(prefers-reduced-motion: reduce)").matches);
  let trwa=false;

  /* ================= pierwsza połowa: na stronie, z której wychodzimy ================= */
  function idz(adres,o){
    o=o||{};
    if(trwa)return;
    if(o.ruch===false||!d.body.animate){root.location.href=adres;return;}
    trwa=true;
    const naMape=/\/mapapolski\//.test(adres),kolor=naMape?KREM:ZIELEN;
    const x=o.x??root.innerWidth/2,y=o.y??root.innerHeight/2,dx=x-root.innerWidth/2,dy=y-root.innerHeight/2,c=cicho();
    const z=zaslona(),t=kolo(x,y,kolor),Z=znak(),k=kulka();let koniec;
    z.append(t);
    try{const l=d.createElement("link");l.rel="prefetch";l.href=adres;d.head.append(l);}catch(e){}
    if(naMape){
      Z.w[1].remove();Z.w[2].remove();z.append(Z.logo,k);Z.s.style.transform=Z.srodek;
      if(c){
        k.remove();ruszaj(t,{opacity:[0,1]},{duration:220});
        koniec=ruszaj(Z.w[0],[{opacity:0,transform:rozsun(0)},{opacity:1,transform:rozsun(0)}],{duration:240,delay:120});
      }else{
        ruszaj(t,[{transform:"scale(0)"},{transform:"scale(1)"}],{duration:520,easing:"cubic-bezier(.6,0,.3,1)"});
        // kulka toczy się na środek, podskakuje i rozpłaszcza w pierwszą warstwę
        ruszaj(k,[
          {transform:"translate("+dx+"px,"+dy+"px) scale(.16) rotate(-300deg)",easing:"cubic-bezier(.3,.6,.4,1)"},
          {transform:"translate(0,-20px) scale(1) rotate(0)",offset:.56,easing:"cubic-bezier(.3,0,.5,1)"},
          {transform:"translate(0,-74px) scale(.96,1.06)",offset:.74,easing:"cubic-bezier(.6,0,.9,.6)"},
          {transform:"translate(0,52px) scale(1.1,.9)",opacity:1,offset:.91},
          {transform:"translate(0,84px) scale(1.7,.12)",opacity:0}],{duration:820});
        koniec=ruszaj(Z.w[0],[{opacity:0,transform:rozsun(0)+" scale(.35,.2)"},{opacity:1,offset:.25},{transform:rozsun(0)+" scale(1.12,1.1)",offset:.6},{opacity:1,transform:rozsun(0)+" scale(1)"}],{duration:260,delay:700,easing:"ease-out"});
      }
    }else{
      z.append(Z.logo,k);
      if(c){
        Z.logo.remove();ruszaj(t,{opacity:[0,1]},{duration:220});koniec=ruszaj(k,{opacity:[0,1]},{duration:240,delay:100});
      }else{
        ruszaj(t,[{transform:"scale(0)"},{transform:"scale(1)"}],{duration:520,easing:"cubic-bezier(.6,0,.3,1)"});
        ruszaj(Z.s,[
          {transform:"translate("+(130*Z.k+dx)+"px,"+dy+"px) scale(.2)",easing:"cubic-bezier(.3,.6,.4,1)"},
          {transform:Z.srodek,offset:.5},{transform:Z.srodek,offset:.74,easing:"cubic-bezier(.6,0,.9,.6)"},
          {transform:"translate("+130*Z.k+"px,0) scale(.1) rotate(300deg)"}],{duration:760});
        // warstwy rozsuwają się i zwijają
        Z.w.forEach((w,i)=>ruszaj(w,[{transform:"none"},{transform:"none",offset:.34},{transform:rozsun(i),offset:.6},{transform:"none",offset:.8},{transform:"none"}],{duration:760,easing:"ease-in-out"}));
        ruszaj(Z.logo,[{opacity:1},{opacity:1,offset:.94},{opacity:0}],{duration:770});
        koniec=ruszaj(k,[{transform:"scale(0) rotate(-160deg)"},{transform:"scale(1.18) rotate(10deg)",offset:.65},{transform:"scale(1)"}],{duration:300,delay:690,easing:"ease-out"});
      }
    }
    d.body.appendChild(z);
    let poszlo=false;
    const dalej=()=>{if(poszlo)return;poszlo=true;try{root.sessionStorage.setItem(KLUCZ,JSON.stringify({t:Date.now(),typ:naMape?"mapa":"gra"}));}catch(e){}root.location.href=adres;};
    koniec.onfinish=dalej;setTimeout(dalej,1250); // karta w tle może wstrzymać animację
  }
  // powrót przyciskiem „wstecz” pokazuje stronę z pamięci: zasłona nie może na niej zostać
  root.addEventListener("pageshow",e=>{if(e.persisted){trwa=false;const z=d.getElementById("pzPrzejscie");if(z)z.remove();}});

  /* ================= druga połowa: na nowej stronie ================= */
  const widoczny=e=>{if(!e)return null;const r=e.getBoundingClientRect();return r.width>8&&r.height>4&&r.bottom>0&&r.top<root.innerHeight&&r.right>0?r:null;};
  // gdzie na stronie stoi logo: wstęp, nagłówek albo pole wyszukiwania w ramce (telefon)
  function celMapy(){
    const w=d.querySelector("#wstep .wg .logo img"),r=widoczny(w);if(r)return {e:w,r};
    const g=d.querySelector("header.top .logo img"),q=widoczny(g);if(q)return {e:g,r:q};
    try{const f=d.querySelector("iframe"),i=f.contentDocument.querySelector("#mpLogo img"),a=widoczny(i),b=f.getBoundingClientRect();
      if(a)return {e:i,r:{left:a.left+b.left,top:a.top+b.top,width:a.width,height:a.height}};}catch(e){}
    return null;
  }
  function celGry(){
    for(const s of ["#wstep .ws-kula svg","header.gora img[src*='icon']"]){const e=d.querySelector(s),r=widoczny(e);if(r)return {e,r};}
    return null;
  }
  function odslon(){
    let s=null;
    try{s=JSON.parse(root.sessionStorage.getItem(KLUCZ)||"null");root.sessionStorage.removeItem(KLUCZ);}catch(e){}
    if(!s||!(Date.now()-s.t<WAZNE)||(s.typ==="mapa")!==MAPA)return;
    const z=zaslona(),kolor=MAPA?KREM:ZIELEN,tlo=el("inset:0;background:"+kolor),c=cicho();
    if(!z.animate)return;
    z.append(tlo);
    const scena=MAPA?scenaMapy(z,c):scenaGry(z,c);
    d.documentElement.appendChild(z);
    let gotowe=false,obejrzane=false,wychodzi=false;
    const wyjdz=()=>{
      if(wychodzi||!gotowe||!obejrzane)return;wychodzi=true;z.style.pointerEvents="none";
      const cel=scena.cel(),sx=root.innerWidth/2,sy=root.innerHeight/2;
      const x=cel?cel.r.left+cel.r.width/2:sx,y=cel?cel.r.top+cel.r.height/2:sy;
      if(scena.czekanie)scena.czekanie.cancel();
      let a;
      if(c){a=ruszaj(z,{opacity:[1,0]},{duration:260});}
      else{
        const o=kolo(x,y,kolor);z.insertBefore(o,tlo);tlo.remove();
        a=ruszaj(o,[{transform:"scale(1)"},{transform:"scale(0)"}],{duration:620,easing:"cubic-bezier(.65,0,.25,1)"});
        scena.odlot(cel);
        if(cel)cel.e.style.visibility="hidden"; // prawdziwe logo pokaże się, gdy to z animacji doleci
      }
      const koniec=()=>{if(cel)cel.e.style.visibility="";z.remove();};
      a.onfinish=koniec;setTimeout(koniec,1100);
    };
    const start=()=>{gotowe=true;wyjdz();};
    scena.zagraj(()=>{obejrzane=true;if(!gotowe)scena.czekaj();wyjdz();});
    z.addEventListener("pointerdown",()=>{z.getAnimations({subtree:true}).forEach(a=>{try{if(a!==scena.czekanie)a.finish();}catch(e){}});obejrzane=true;gotowe=gotowe||d.readyState!=="loading";wyjdz();});
    if(d.readyState==="complete")start();else root.addEventListener("load",start,{once:true});
    setTimeout(start,4200);
    setTimeout(()=>{if(z.isConnected&&!wychodzi&&d.hidden)z.remove();},5000);
  }

  function scenaMapy(z,c){
    const Z=znak(),{k}=Z,nazwa=[];z.append(Z.logo);
    // litery wycięte z logo.svg, każda osobno; leżą pod znakiem, bo wyskakują zza niego
    LITERY.slice(0,-1).forEach((x,i)=>{
      const l=el("left:"+x*k+"px;top:0;width:"+(LITERY[i+1]-x)*k+"px;height:"+48*k+"px;background:url(logo.svg) "+-x*k+"px 0/"+320*k+"px "+48*k+"px no-repeat;will-change:transform,opacity");
      Z.logo.insertBefore(l,Z.s);nazwa.push(l);});
    const sc={cel:celMapy,czekanie:null,
      zagraj(gotowe){
        if(c){Z.s.style.transform="none";Z.w.concat(nazwa).forEach((e,i)=>ruszaj(e,{opacity:[0,1]},{duration:240,delay:i*50}));setTimeout(gotowe,1300);return;}
        const T=1420;
        Z.w.forEach((w,i)=>{
          const R=rozsun(i),L={transform:"translateY(-110vh)",easing:"cubic-bezier(.2,.8,.4,1)"};
          const od=i===1?0:150,kl=i?[L,{transform:R+" translateY(5%) scale(1.03,.95)",offset:.36,easing:"ease-out"},{transform:R,offset:.46},{transform:R,offset:.72,easing:"cubic-bezier(.7,0,.7,1)"},{transform:"none"}]
            :[{transform:R},{transform:R,offset:.3},{transform:"translateY("+(ROZSUN[0]+3)+"%)",offset:.38},{transform:R,offset:.48},{transform:R,offset:.72,easing:"cubic-bezier(.7,0,.7,1)"},{transform:"none"}];
          ruszaj(w,kl,{duration:980-od,delay:od});
          if(w.wzor)ruszaj(w.wzor,[{opacity:1},{opacity:0}],{duration:180,delay:800});
        });
        // mapa Polski wyskakuje z górnej warstwy
        ruszaj(Z.pl,[{transform:"translateY(-26%) scale(.2)",opacity:0,easing:"cubic-bezier(.3,0,.3,1)"},{transform:"translateY(-9%) scale(1.22)",opacity:1,offset:.6,easing:"ease-in"},{transform:"none",opacity:1}],{duration:340,delay:430});
        // złożenie, odbicie i przejazd na miejsce przed napisem
        ruszaj(Z.s,[{transform:Z.srodek},{transform:Z.srodek,offset:970/T,easing:"ease-out"},{transform:Z.scisnij,offset:1030/T,easing:"ease-in-out"},{transform:Z.srodek,offset:1100/T,easing:"cubic-bezier(.5,0,.2,1)"},{transform:"none"}],{duration:T});
        nazwa.forEach((l,i)=>ruszaj(l,[{opacity:0,transform:"translate("+-18*k+"px,"+14*k+"px) scale(.4) rotate(-24deg)"},{opacity:1,transform:"translate(0,"+-5*k+"px) scale(1.12) rotate(4deg)",offset:.65},{opacity:1,transform:"none"}],{duration:320,delay:1190+i*28,easing:"ease-out"}));
        setTimeout(gotowe,2180);
      },
      // strona jeszcze się wczytuje: warstwy lekko falują
      czekaj(){if(!c)sc.czekanie=Z.s.animate([{transform:"translateY(0)"},{transform:"translateY(-5%)"},{transform:"translateY(0)"}],{duration:900,iterations:Infinity,easing:"ease-in-out"});},
      odlot(cel){
        if(!cel){ruszaj(Z.logo,[{transform:"none",opacity:1},{transform:"translate("+Z.W*.2+"px,"+10*k+"px) scale(.6)",opacity:0}],{duration:420,easing:"ease-in"});return;}
        const r=Z.logo.getBoundingClientRect();
        ruszaj(Z.logo,[{transform:"none"},{transform:"translate("+(cel.r.left-r.left)+"px,"+(cel.r.top-r.top)+"px) scale("+cel.r.width/Z.W+")"}],{duration:600,easing:"cubic-bezier(.6,0,.25,1)"});
      }};
    return sc;
  }

  function scenaGry(z,c){
    const k=kulka(),rozm=Math.min(root.innerWidth*.066,44),litery=[...("PolskoZnawca")];
    const n=el("left:0;right:0;top:calc(50% + 84px);text-align:center;white-space:nowrap;font:400 "+rozm+"px/1.2 Bungee,BungeeZ,'Arial Black',Arial,sans-serif;color:#FFF6E0;text-shadow:0 4px 0 #3A2A14,2px 0 0 #3A2A14,-2px 0 0 #3A2A14,0 -2px 0 #3A2A14,0 2px 0 #3A2A14");
    const l=litery.map(t=>{const s=d.createElement("span");s.textContent=t;s.style.cssText="display:inline-block;will-change:transform,opacity";n.append(s);return s;});
    z.append(n,k);
    const sc={cel:celGry,czekanie:null,
      zagraj(gotowe){
        if(c){ruszaj(n,{opacity:[0,1]},{duration:260});setTimeout(gotowe,800);return;}
        ruszaj(k,[{transform:"none",easing:"ease-out"},{transform:"translateY(9px) scale(1.14,.84)",offset:.16,easing:"cubic-bezier(.2,.6,.4,1)"},{transform:"translateY(-92px) scale(.95,1.06) rotate(-10deg)",offset:.48,easing:"cubic-bezier(.6,0,.8,.5)"},{transform:"translateY(7px) scale(1.12,.86)",offset:.8,easing:"ease-out"},{transform:"none"}],{duration:760});
        l.forEach((s,i)=>ruszaj(s,[{opacity:0,transform:"translateY(30px) scale(.3)"},{opacity:1,transform:"translateY(-12px) scale(1.12)",offset:.6},{opacity:1,transform:"none"}],{duration:340,delay:240+i*32,easing:"ease-out"}));
        setTimeout(gotowe,1250);
      },
      czekaj(){if(!c)sc.czekanie=k.animate([{transform:"translateY(0)"},{transform:"translateY(-16px)"},{transform:"translateY(0)"}],{duration:700,iterations:Infinity,easing:"ease-in-out"});},
      odlot(cel){
        ruszaj(n,[{opacity:1,transform:"none"},{opacity:0,transform:"translateY(40px) scale(.8)"}],{duration:260,easing:"ease-in"});
        if(!cel){ruszaj(k,[{transform:"none"},{transform:"scale(0) rotate(200deg)"}],{duration:560,easing:"ease-in"});return;}
        const r=k.getBoundingClientRect(),sk=cel.r.width/132*(cel.e.tagName==="IMG"?.8:1);
        ruszaj(k,[{transform:"none"},{transform:"translate("+(cel.r.left+cel.r.width/2-r.left-66)+"px,"+(cel.r.top+cel.r.height/2-r.top-66)+"px) scale("+sk+") rotate(360deg)"}],{duration:600,easing:"cubic-bezier(.6,0,.25,1)"});
      }};
    return sc;
  }

  // zwykłe odnośniki z atrybutem data-przejscie; Ctrl, środkowy przycisk i nowa karta działają normalnie
  d.addEventListener("click",e=>{
    const a=e.target.closest&&e.target.closest("a[data-przejscie]");
    if(!a||e.defaultPrevented||e.button||e.ctrlKey||e.metaKey||e.shiftKey||a.target==="_blank"||root.top!==root)return;
    e.preventDefault();const r=a.getBoundingClientRect(),klaw=!e.clientX&&!e.clientY;
    idz(a.href,{x:klaw?r.left+r.width/2:e.clientX,y:klaw?r.top+r.height/2:e.clientY,ruch:api.ruch()});
  });
  odslon();
  root.Przejscie=api;
})(window);

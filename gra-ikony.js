/* Polski Atlas: The Game — lokalne, dekoracyjne ikony interfejsu.
   Klucze są wyłącznie statyczne, nigdy nie modyfikujemy danych użytkownika,
   tekstu wiadomości, nazw miejsc ani formatu udostępniania wyniku. */
(function(root){
  "use strict";
  const baza={
    "stat-icons.svg?v=1":"target flame star cards chain duel trophy city thermometer chart map book settings person progress rank lock back chevron check close edit",
    "plansza-ikony.svg?v=1":"pin crown passport puzzle star-empty",
    "gra-ikony.svg?v=1":"shield swords treasure capital new-player sprout party flag medal-gold medal-silver medal-bronze lightning burst compass car scales river camera satellite neighbors football gift lightbulb microphone envelope finish castle plus hourglass clock coffee keyboard stadium clipboard search share download",
    "waluty.svg?v=1":"coin token hint"
  };
  const assets=Object.create(null);
  for(const [file,ids] of Object.entries(baza))for(const id of ids.split(" "))assets[id]=Object.freeze({href:file+"#"+id,box:file.startsWith("waluty")?32:24});
  Object.freeze(assets);
  const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  // Domyślnie dekoracja towarzysząca widocznemu tekstowi. Samodzielna ikona
  // musi dostać etykietę (np. miejsce w rankingu), nigdy emoji bez opisu.
  function svg(id,label=""){
    const a=assets[id];if(!a)return "";
    return '<svg class="pa-gra-ikona" width="'+a.box+'" height="'+a.box+'" viewBox="0 0 '+a.box+' '+a.box+'" '+(label?'role="img" aria-label="'+esc(label)+'"':'aria-hidden="true"')+' focusable="false"><use href="'+a.href+'"/></svg>';
  }
  function ustaw(el,id,text="",label=""){
    if(!el)return;
    const a=assets[id];
    el.replaceChildren();
    if(a){
      const ns="http://www.w3.org/2000/svg",s=el.ownerDocument.createElementNS(ns,"svg");
      s.setAttribute("class","pa-gra-ikona");s.setAttribute("width",a.box);s.setAttribute("height",a.box);
      s.setAttribute("viewBox","0 0 "+a.box+" "+a.box);s.setAttribute("focusable","false");
      if(label){s.setAttribute("role","img");s.setAttribute("aria-label",label);}else s.setAttribute("aria-hidden","true");
      const use=el.ownerDocument.createElementNS(ns,"use");use.setAttribute("href",a.href);s.appendChild(use);el.appendChild(s);
    }
    if(text)el.append((a?" ":"")+String(text));
  }
  // Znaczniki w mapie SVG, bez skalowania kroju emoji. Każdy zachowuje
  // wspólne centrum grupy; zestaw ma ograniczoną szerokość nawet przy 8 statusach.
  function mapa(ids,x,y,size,maxWidth=size*3.5){
    const valid=ids.filter(id=>assets[id]);if(!valid.length||![x,y,size,maxWidth].every(Number.isFinite)||size<=0||maxWidth<=0)return "";
    const s=Math.min(size,maxWidth/(valid.length+(valid.length-1)*.12)),step=s*1.12,span=s+(valid.length-1)*step;
    const f=n=>n.toFixed(2);
    return '<g class="pa-ikony-mapy" aria-hidden="true" pointer-events="none">'+valid.map((id,i)=>'<use href="'+assets[id].href+'" x="'+f(x-span/2+i*step)+'" y="'+f(y-s/2)+'" width="'+f(s)+'" height="'+f(s)+'"/>').join("")+'</g>';
  }
  const api=Object.freeze({svg,ustaw,mapa,assets});
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(root)root.PAIkony=api;
})(typeof window!=="undefined"?window:null);

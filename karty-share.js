/* Eksport publicznych danych widocznej strony posiadanej karty. Nie eksportuje
   konta, postępu nauki, zawartości kolekcji ani zewnętrznych kafli/zdjęć. */
(function(root){
  "use strict";
  const INK="#243c32",PAPER="#fff7e2",colors={zwykla:"#9c8a62",braz:"#99572d",srebro:"#697681",zloto:"#a47a21",diament:"#3975bb",legenda:"#a16b1e"};
  const text=(node,sel)=>node.querySelector(sel)?.textContent.trim()||"";
  function snapshot(g,card,url){
    if(!/^\d{7}$/.test(g.k)||!card||card.classList.contains("zablokowana")||card.classList.contains("kk-blind"))throw Error("Karta nie jest dostępna");
    const link=new URL(url);
    if(link.protocol!=="https:"||link.searchParams.get("q")!==g.k)throw Error("Nieprawidłowy link do profilu");
    const side=card.classList.contains("kk-odwrot")?"Rewers":"Awers";
    const rows=[...card.querySelectorAll(".kk-st > [data-k]")].map(r=>({
      name:text(r,"em"),value:text(r,"i"),score:text(r,"b"),rank:text(r,".kk-rekord-znak strong"),
      color:r.classList.contains("kk-skraj-plus")?"#287749":r.classList.contains("kk-skraj-minus")?"#a43730":INK
    }));
    return {heading:"Udostępnij kartę",title:g.n,name:g.n,side,rows,ovr:text(card,".kk-ovr"),bonus:text(card,".kk-premia"),
      kind:g.typ,woj:g.woj,rarity:text(card,".kk-rz span"),number:text(card,".kk-rz span:last-child"),
      fact:text(card,".kk-wst strong"),source:"GUS BDL · granice PRG/GUGiK",code:g.k,
      rim:colors[g.rz]||colors.zwykla,url:link.href,text:g.n+" · "+side+" karty Polski Atlas: The Game",filename:"polski-atlas-"+g.k+"-"+side.toLowerCase(),alt:g.n+" · "+side+" · OVR "+text(card,".kk-ovr")};
  }
  function box(c,x,y,w,h,r,fill,stroke){
    c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill();
    if(stroke){c.lineWidth=4;c.strokeStyle=stroke;c.stroke();}
  }
  function label(c,v,x,y,size,weight=700,color=INK,max=800){
    c.font=weight+" "+size+"px Rubik,RubikZ,system-ui,sans-serif";c.fillStyle=color;c.fillText(v,x,y,max);
  }
  function shape(c,f,x,y,w,h){
    if(!f?.geometry||!f._bb)return false;
    const b=f._bb,co=Math.cos((b[1]+b[3])/2*Math.PI/180),dx=(b[2]-b[0])*co,dy=b[3]-b[1];
    if(dx<=0||dy<=0)return false;const s=Math.min(w/dx,h/dy);
    const ps=f.geometry.type==="Polygon"?[f.geometry.coordinates]:f.geometry.type==="MultiPolygon"?f.geometry.coordinates:[];
    if(!ps.length)return false;
    c.beginPath();for(const poly of ps)for(const ring of poly){ring.forEach(([lo,la],i)=>{
      const xx=x+w/2+(lo-(b[0]+b[2])/2)*co*s,yy=y+h/2-(la-(b[1]+b[3])/2)*s;
      if(i)c.lineTo(xx,yy);else c.moveTo(xx,yy);
    });c.closePath();}
    c.fillStyle="#bed1b7";c.fill("evenodd");c.strokeStyle="#30654f";c.lineWidth=4;c.stroke();return true;
  }
  async function render(m,feature,format){
    const tall=format!=="1x1",W=1080,H=tall?1920:1080,c=document.createElement("canvas");c.width=W;c.height=H;
    const ctx=c.getContext("2d");ctx.fillStyle="#538258";ctx.fillRect(0,0,W,H);
    ctx.textBaseline="middle";ctx.textAlign="center";
    const y=tall?140:45,bot=tall?1750:1030;
    box(ctx,42,y,996,bot-y,36,PAPER,m.rim);box(ctx,64,y+20,952,bot-y-40,25,PAPER,m.rim);
    const logo=new Image();logo.src="logo-gry-kompakt.svg?v=1";try{await logo.decode();ctx.drawImage(logo,380,y+25,320,320*64/348);}catch(e){label(ctx,"POLSKI ATLAS: THE GAME",540,y+55,tall?35:28,900);}
    label(ctx,m.side.toUpperCase()+" · "+m.rarity+" · "+m.number,540,y+101,26,800,m.rim);
    label(ctx,m.name,540,y+(tall?182:145),tall?66:48,900,INK,900);
    label(ctx,m.kind+" · woj. "+m.woj,540,y+(tall?249:191),28,700,INK,900);
    const hero=y+(tall?290:227),hh=tall?315:185;
    box(ctx,100,hero,258,hh,15,"#f0e2ba",m.rim);label(ctx,"OVR",229,hero+32,29,850);
    label(ctx,m.ovr,229,hero+hh*.53,tall?125:90,900);
    if(m.bonus)label(ctx,"z premią "+m.bonus,229,hero+hh-25,24,700);
    box(ctx,383,hero,597,hh,15,"#e3ebd8",m.rim);
    if(!shape(ctx,feature,420,hero+15,523,hh-30))label(ctx,"Brak granic",681,hero+hh/2,24,700);
    const gridY=hero+hh+(tall?59:48),footer=bot-(tall?180:125);
    label(ctx,m.side==="Awers"?"Wskaźniki":"Pozostałe wskaźniki",540,gridY-10,tall?34:27,850);
    const n=Math.ceil(m.rows.length/2),step=Math.min(tall?155:88,(footer-gridY-32)/Math.max(1,n));
    m.rows.forEach((r,i)=>{
      const x=100+(i%2)*452,yy=gridY+20+Math.floor(i/2)*step;
      box(ctx,x,yy,428,step-7,12,"#fffdf3",null);
      ctx.textAlign="left";label(ctx,r.name,x+13,yy+(tall?30:15),tall?28:21,850,r.color,315);
      label(ctx,r.value,x+13,yy+(tall?69:40),tall?30:23,700,INK,308);
      if(r.rank&&tall)label(ctx,r.rank,x+13,yy+108,24,700,r.color,308);
      ctx.textAlign="right";label(ctx,r.score,x+410,yy+(step-7)/2,tall?49:37,900,r.color,87);ctx.textAlign="center";
    });
    if(m.fact){label(ctx,"CZY WIESZ, ŻE…",540,footer+(tall?2:0),tall?23:18,800,m.rim);label(ctx,m.fact,540,footer+(tall?34:25),tall?30:23,850,INK,885);}
    label(ctx,m.url.replace(/^https:\/\//,""),540,bot-(tall?74:61),tall?27:23,800,INK,915);
    label(ctx,m.source,540,bot-(tall?42:36),tall?24:20,650);
    return new Promise((ok,fail)=>c.toBlob(b=>b?ok(b):fail(Error("PNG")),"image/png"));
  }
  function open(g,card,link){
    const m=snapshot(g,card,link);
    // Geometry is identical to the card's boundary dataset, but no raster or herb
    // asset is redistributed: those require separate per-file attribution/licenses.
    root.WynikShare.podglad(m,async format=>{
      const geo=await root.Karty.geometrie().catch(()=>({}));return render(m,geo[g.k],format);
    });
  }
  root.KartyShare={open,snapshot,render};
})(window);

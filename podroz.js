(function(){
  "use strict";
  const $=id=>document.getElementById(id);
  const M=window.PodrozModel;
  const RAIL='<svg viewBox="0 0 64 42" aria-hidden="true"><g stroke="#3B2A17" stroke-width="2" stroke-linejoin="round"><path d="M4 31V11q0-5 5-5h35q5 0 9 7l7 14q2 5-3 5H4Z" fill="#FFF6DF"/><path d="M4 23h54l2 5H4Z" fill="#E25446"/><path d="M12 12h10v9H12zM28 12h10v9H28zM45 12h4l7 9H45z" fill="#A4D5E4"/><circle cx="16" cy="33" r="4" fill="#5A4A34"/><circle cx="47" cy="33" r="4" fill="#5A4A34"/><path d="M2 39h60M6 36h52" stroke-linecap="round"/></g></svg>';
  const ROAD='<svg viewBox="0 0 64 42" aria-hidden="true"><g stroke="#3B2A17" stroke-width="2" stroke-linejoin="round"><path d="M5 31V20l8-5 7-10h22l10 12 7 3v11Z" fill="#F5B845"/><path d="m22 8-7 9h30l-6-9Z" fill="#A4D5E4"/><path d="M31 8v9M5 24h7m45 0h-5" fill="none"/><circle cx="17" cy="31" r="6" fill="#5A4A34"/><circle cx="47" cy="31" r="6" fill="#5A4A34"/><path d="M3 39h16m6 0h14m6 0h16" stroke-linecap="round"/></g></svg>';
  let data,mode="mixed",level=4,rounds=[],index=0,selected=[],results=[],checked=false,previousSlots=[];
  const element=(tag,className,text)=>{const e=document.createElement(tag);if(className)e.className=className;if(text!==undefined)e.textContent=text;return e;};
  const announce=text=>{$("pd-announcement").textContent=text;};
  const screen=id=>{for(const n of ["pd-start","pd-play","pd-finish"])$(n).hidden=n!==id;document.getElementById("podroz-app").scrollTop=0;};
  function settingInfo(){
    const n=data.routes.filter(r=>mode==="mixed"||r.type===mode).length;
    $("pd-info").textContent=(mode==="road"?Math.min(5,n):5)+" etapów · pula "+n+" rzeczywistych tras";
  }
  function summaryScore(){return M.summary(results);}
  function hud(){
    $("pd-round").textContent=index+1+"/"+rounds.length;
    $("pd-score").textContent=summaryScore().ok;
    $("pd-progress").replaceChildren(...rounds.map((_,i)=>element("i",i<index?"done":i===index?"akt":"")));
    $("pd-progress").setAttribute("aria-label","Etap "+(index+1)+" z "+rounds.length);
  }
  function getRound(){return rounds[index];}
  function start(){
    rounds=M.session(data,mode,level);index=0;results=[];
    if(!rounds.length)return;
    screen("pd-play");nextRound();
  }
  function nextRound(){
    const r=getRound();selected=[];checked=false;previousSlots=[];
    $("pd-route").dataset.type=r.type;
    delete $("pd-route").dataset.finished;
    $("pd-tag").textContent=r.label;
    $("pd-kind").textContent=r.type==="rail"?"Linia kolejowa":"Autostrada";
    $("pd-vehicle").innerHTML=r.type==="rail"?RAIL:ROAD;
    $("pd-board-title").textContent=r.type==="rail"?"TABLICA STACJI":"MIEJSCA NA TRASIE";
    $("pd-board-label").textContent=r.type==="rail"?"STACJA / PUNKT":"MIEJSCOWOŚĆ / WĘZEŁ";
    $("pd-route-note").textContent=r.type==="rail"?"Kolejność wybranych stacji, nie rozkład jazdy.":"Kolejność wybranych punktów, nie odległości w km.";
    $("pd-from").textContent=r.start;$("pd-to").textContent=r.finish;
    $("pd-feedback").hidden=true;$("pd-options-panel").hidden=false;
    $("pd-options").replaceChildren(...r.options.map(x=>{
      const b=element("button","pd-option");b.type="button";b.dataset.name=x;
      b.append(element("span","",x),element("span","","＋"));b.setAttribute("aria-pressed","false");
      b.addEventListener("click",()=>toggle(x));
      return b;
    }));
    renderSlots();hud();$("podroz-app").scrollTop=0;
    announce("Nowy etap. "+r.label+", od "+r.start+" do "+r.finish+".");
    $("pd-options").querySelector("button")?.focus({preventScroll:true});
  }
  function toggle(name){
    if(checked)return;
    const pos=selected.indexOf(name);
    if(pos<0){if(selected.length>=getRound().order.length)return;selected.push(name);}
    else selected.splice(pos,1);
    renderSlots();
    announce(pos<0?name+": miejsce "+selected.length:name+" usunięto z kolejności.");
  }
  function adjust(i,d){
    if(checked)return;
    selected=M.move(selected,i,d);renderSlots();announce("Zmieniono kolejność.");
    const buttons=$("pd-stations").querySelectorAll(".pd-adjust");
    const focusTarget=buttons[i+d]?.querySelector(d<0?"button:first-child":"button:last-child");
    if(focusTarget&&!focusTarget.disabled)focusTarget.focus({preventScroll:true});
    else buttons[i+d]?.querySelector("button:not(:disabled)")?.focus({preventScroll:true});
  }
  function renderSlots(grade){
    const r=getRound();
    $("pd-board-counter").textContent=selected.length+"/"+r.order.length;
    const displayed=r.order.map((answer,i)=>grade?answer:selected[i]||"");
    $("pd-stations").replaceChildren(...r.order.map((_,i)=>{
      const name=displayed[i],li=element("li","pd-station"+(name?" filled":"")),item=element("div","pd-station-body");
      if(grade)li.classList.add(grade.positions[i]?"ok":"bad");
      // Numer pola jest kolejnością w zadaniu, nie kilometrażem ani godziną.
      const number=element("span","pd-pos",String(i+1).padStart(2,"0"));
      number.setAttribute("aria-label","Miejsce "+(i+1));
      const label=element("div","pd-name-cell");
      const plate=element(name?"b":"em","pd-name",name||"Zakryte");
      if(!name){
        plate.setAttribute("aria-label","Zakryta nazwa miejsca");
        plate.append(element("span","pd-shutter"));
      }else if(previousSlots[i]!==name){
        plate.classList.add("pd-flip");
      }
      label.append(plate);
      if(grade&&!grade.positions[i])label.append(element("small","pd-your-choice","Twój wybór: "+selected[i]));
      item.append(number,label);
      if(grade){
        const label=grade.positions[i]?"Poprawne miejsce":"Zła pozycja";
        const mark=element("span","pd-status-mark",grade.positions[i]?"✓":"×");
        mark.setAttribute("aria-label",label);mark.title=label;item.append(mark);
      }else if(name){
        const controls=element("span","pd-adjust");
        for(const [d,arrow,action] of [[-1,"↑","Przesuń wcześniej"],[1,"↓","Przesuń później"]]){
          const b=element("button","",arrow);b.type="button";b.disabled=i+d<0||i+d>=selected.length;
          b.setAttribute("aria-label",action+": "+name);b.addEventListener("click",()=>adjust(i,d));controls.append(b);
        }
        item.append(controls);
      }else item.append(element("span","pd-empty"));
      li.append(item);return li;
    }));
    previousSlots=displayed;
    $("pd-options").querySelectorAll("button").forEach(b=>{
      const n=selected.indexOf(b.dataset.name);b.setAttribute("aria-pressed",String(n>=0));b.lastElementChild.textContent=n>=0?String(n+1):"＋";
    });
    $("pd-check").disabled=checked||selected.length!==r.order.length;
    $("pd-clear").disabled=checked||selected.length===0;
    $("pd-check").textContent=selected.length===r.order.length?"Sprawdź":"Ułożono "+selected.length+"/"+r.order.length;
  }
  function sourceLink(r){
    const s=data.sources[r.source],div=element("div");
    const a=element("a","",s.label);a.href=s.url;a.target="_blank";a.rel="noopener noreferrer";
    div.append(a,element("span",""," · "+r.ref));
    if(s.edition){
      const direct=element("a","","Wydanie z 18.12.2026 (PDF)");direct.href=s.edition;direct.target="_blank";direct.rel="noopener noreferrer";
      div.append(element("br"),direct);
    }
    return div;
  }
  function check(){
    if(checked)return;
    const r=getRound(),g=M.grade(r,selected);if(!g)return;
    checked=true;results.push({...g,round:r});renderSlots(g);hud();
    $("pd-board-title").textContent="PRAWIDŁOWA KOLEJNOŚĆ";
    $("pd-options-panel").hidden=true;$("pd-feedback").hidden=false;
    if(g.perfect)$("pd-route").dataset.finished="true";
    const title=g.perfect?"Jedziemy dalej!":g.ok?"Prawie na miejscu!":"Sprawdźmy kolejność";
    $("pd-result").textContent=title;
    $("pd-result-detail").textContent=g.ok+" / "+g.n+" punktów ułożonych we właściwych miejscach.";
    $("pd-correct-wrap").hidden=g.perfect;
    $("pd-correct").replaceChildren(...[r.start,...r.order,r.finish].map(x=>element("span","",x)));
    $("pd-source").replaceChildren(sourceLink(r));
    $("pd-next").textContent=index+1===rounds.length?"Zobacz wynik":"Następny etap";
    // Reakcja wyłącznie na już oceniony wybór. Żadnej podpowiedzi przy układaniu.
    try{window.PB?.reakcja?.(g.perfect,title,1600,g.perfect?"delight":"thinking");}catch(e){}
    announce(title+" "+g.ok+" z "+g.n+" trafień.");
    $("pd-result").focus({preventScroll:true});
    $("pd-route").scrollIntoView({block:"start",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
  }
  function getBest(){
    const key="podroz-rekord-v1-"+mode+"-"+level;
    try{const raw=localStorage.getItem(key);if(raw===null)return null;const n=Number(raw);return Number.isInteger(n)&&n>=0&&n<=100?n:null;}catch(e){return null;}
  }
  function finish(){
    checked=false;
    const s=summaryScore(),old=getBest(),best=old===null||s.percent>old;
    let saved=false;
    try{if(best)localStorage.setItem("podroz-rekord-v1-"+mode+"-"+level,String(s.percent));saved=true;}catch(e){}
    screen("pd-finish");
    $("pd-finish-title").textContent=s.percent===100?"Perfekcyjna podróż!":"Dojechaliśmy!";
    $("pd-final-points").textContent=s.ok+" / "+s.n+" · "+s.percent+"%";
    $("pd-best").textContent=(best&&saved?"Nowy rekord!":old!==null?"Rekord: "+old+"%.":"Rekord nie został zapisany.")+" Całe trasy bez błędów: "+s.perfect+" / "+s.rounds+".";
    $("pd-final-routes").replaceChildren(...results.map(g=>{
      const div=element("div","pd-final-route");
      div.append(element("b","",g.round.label+" · "+g.round.start+" → "+g.round.finish),element("strong","",g.ok+" / "+g.n+" punktów"),element("small","",[g.round.start,...g.round.order,g.round.finish].join(" → ")),sourceLink(g.round));
      return div;
    }));
    if(window.PB?.gracz)$("pd-finish-ball").innerHTML=PB.gracz(s.percent>=80?"delight":"proud");
    $("pd-finish-title").focus({preventScroll:true});
  }
  $("pd-go").onclick=start;
  $("pd-clear").onclick=()=>{if(!checked){selected=[];renderSlots();announce("Wyczyszczono kolejność.");}};
  $("pd-check").onclick=check;
  $("pd-next").onclick=()=>{if(!checked)return;if(++index>=rounds.length)finish();else nextRound();};
  $("pd-replay").onclick=start;
  $("pd-mode-back").onclick=()=>{screen("pd-start");$("pd-go").focus({preventScroll:true});};
  document.querySelectorAll("[data-mode]").forEach(b=>b.onclick=()=>{
    mode=b.dataset.mode;document.querySelectorAll("[data-mode]").forEach(el=>el.setAttribute("aria-pressed",String(el===b)));settingInfo();
  });
  document.querySelectorAll("[data-level]").forEach(b=>b.onclick=()=>{
    level=Number(b.dataset.level);document.querySelectorAll("[data-level]").forEach(el=>el.setAttribute("aria-pressed",String(el===b)));
  });
  async function load(){
    $("pd-load").textContent="Wczytuję wykaz rzeczywistych tras…";
    try{
      const response=await fetch("podroz-dane.json?v=1");if(!response.ok)throw new Error("Brak danych");
      data=M.validate(await response.json());$("pd-load").hidden=true;$("pd-config").hidden=false;settingInfo();
    }catch(e){
      $("pd-load").textContent="Nie udało się wczytać tras. ";
      const retry=element("button","klocek jasny","Ponów");retry.type="button";retry.onclick=load;$("pd-load").append(retry);
    }
  }
  if(window.ZP){ZP.fitViewport();ZP.registerSW();}
  load();
})();

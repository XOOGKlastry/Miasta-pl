/* Supabase REST: konto (Google przez OAuth PKCE, e-mail z hasłem, kod e-mail), zapis postępu, ranking i gry online. */
window.Online=(()=>{
 const config=()=>window.ONLINE_CONFIG||{},read=()=>{try{return JSON.parse(localStorage.getItem('online-session')||'null');}catch{return null;}};
 const enabled=()=>/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(config().url)&&!!config().key;
 const save=s=>{localStorage.setItem('online-session',JSON.stringify({...s,expires_at:Date.now()+s.expires_in*1000}));return s;};
 async function request(path,body,token,method){
  if(!enabled())throw Error('Konta online wymagają konfiguracji Supabase.');
  const r=await fetch(config().url+path,{method:method||(body?'POST':'GET'),headers:{apikey:config().key,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify(body)}:{})});
  const data=await r.json().catch(()=>null);
  if(!r.ok){const t=String(data?.msg||data?.message||data?.error_description||'');const e=Error(poPolsku(t,data?.error_code||data?.code)||'Nie udało się połączyć.');e.status=r.status;throw e;}
  return data;
 }
 // komunikaty serwera kont po polsku; teksty z naszych funkcji bazy są już po polsku
 function poPolsku(t,kod){
  const m=[[/invalid login credentials/i,'Zły e-mail albo hasło.'],[/already (been )?registered|user_already_exists/i,'Konto z tym adresem już istnieje. Wybierz „Mam konto”.'],[/email not confirmed/i,'Najpierw potwierdź adres linkiem z wiadomości e-mail.'],
   [/password should|weak_password/i,'Hasło jest za słabe. Użyj co najmniej 8 znaków, najlepiej kilku słów.'],[/rate limit|too many|only request this after/i,'Za dużo prób. Odczekaj kilka minut.'],[/email.*(invalid|not authorized)|validate email/i,'Sprawdź adres e-mail.'],
   [/signups? (is |are )?(not allowed|disabled)/i,'Zakładanie kont jest chwilowo wyłączone.'],[/token has expired|otp_expired/i,'Kod jest nieprawidłowy albo wygasł. Poproś o nowy.'],[/provider is not enabled/i,'Ten sposób logowania nie jest jeszcze włączony.'],[/jwt expired|invalid jwt/i,'Sesja wygasła. Zaloguj się ponownie.']];
  for(const [w,o] of m)if(w.test(t)||w.test(String(kod||'')))return o;
  return t;
 }
 let refreshing;
 async function session(){
  let s=read();if(!s||!enabled())return null;
  if(s.expires_at>Date.now()+60000)return s;
  if(!refreshing)refreshing=request('/auth/v1/token?grant_type=refresh_token',{refresh_token:s.refresh_token}).then(save).catch(e=>{
   // tylko odmowa serwera kończy sesję; brak internetu nie wylogowuje gracza
   if(e.status>=400&&e.status<500&&e.status!==429)localStorage.removeItem('online-session');return null;}).finally(()=>refreshing=null);
  return refreshing;
 }
 async function oauth(provider){
  if(!['google','facebook'].includes(provider))throw Error('Nieobsługiwany dostawca.');
  if(!enabled())throw Error('Konta online wymagają konfiguracji Supabase.');
  const bytes=crypto.getRandomValues(new Uint8Array(48)),b64=b=>btoa(String.fromCharCode(...b)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  const verifier=b64(bytes);sessionStorage.setItem('pkce-verifier',verifier);
  const challenge=b64(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))));
  const u=new URL(config().url+'/auth/v1/authorize');u.search=new URLSearchParams({provider,redirect_to:new URL('logowanie.html',location.href).href,code_challenge:challenge,code_challenge_method:'s256',scopes:provider==='facebook'?'email':'openid email profile'}).toString();location.assign(u.href);
 }
 // przycisk Google na stronie: token tożsamości idzie prosto do Supabase, bez przekierowań i bez sekretu dostawcy
 const googleId=()=>/^[\w-]+\.apps\.googleusercontent\.com$/.test(config().googleClientId||'')?config().googleClientId:'';
 async function googlePrzycisk(miejsce,poWejsciu){
  if(!googleId())return false;
  if(!window.google?.accounts?.id)await new Promise((ok,zle)=>{const s=document.createElement('script');s.src='https://accounts.google.com/gsi/client';s.async=true;s.onload=ok;s.onerror=()=>zle(Error('Nie udało się połączyć z Google.'));document.head.append(s);});
  // Google dostaje skrót, Supabase wartość jawną: token z innej sesji nie przejdzie
  const nonce=[...crypto.getRandomValues(new Uint8Array(32))].map(b=>b.toString(16).padStart(2,'0')).join('');
  const skrot=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(nonce)))].map(b=>b.toString(16).padStart(2,'0')).join('');
  google.accounts.id.initialize({client_id:googleId(),nonce:skrot,auto_select:false,callback:o=>poWejsciu(()=>googleWejdz(o.credential,nonce))});
  google.accounts.id.renderButton(miejsce,{type:'standard',theme:'outline',size:'large',shape:'pill',text:'continue_with',locale:'pl',width:Math.max(200,Math.min(400,Math.round(miejsce.clientWidth)||300))});
  return true;
 }
 async function googleWejdz(token,nonce){return save(await request('/auth/v1/token?grant_type=id_token',{provider:'google',id_token:token,nonce}));}
 async function callback(){
  // link potwierdzający z e-maila wraca z sesją po znaku #
  const h=new URLSearchParams(location.hash.slice(1));
  if(h.get('error_description')){const t=h.get('error_description');history.replaceState(null,'',location.pathname);throw Error(poPolsku(t,h.get('error_code')));}
  if(h.get('access_token')&&h.get('refresh_token')){
   const s={access_token:h.get('access_token'),refresh_token:h.get('refresh_token'),expires_in:+h.get('expires_in')||3600};history.replaceState(null,'',location.pathname);
   s.user=await request('/auth/v1/user',null,s.access_token);save(s);return;
  }
  const u=new URL(location.href),failure=u.searchParams.get('error_description'),code=u.searchParams.get('code');if(failure)throw Error(failure);if(!code)return;
  const verifier=sessionStorage.getItem('pkce-verifier');if(!verifier)throw Error('Sesja logowania wygasła. Zaloguj się ponownie.');
  save(await request('/auth/v1/token?grant_type=pkce',{auth_code:code,code_verifier:verifier}));sessionStorage.removeItem('pkce-verifier');u.searchParams.delete('code');history.replaceState(null,'',u);
 }
 // co naprawdę działa na serwerze: ekran logowania pokazuje tylko to
 async function metody(){const d=await request('/auth/v1/settings'),e=d.external||{},poczta=!!config().emailReady;
  return {google:!!e.google,facebook:!!e.facebook,haslo:!!e.email&&(!!d.mailer_autoconfirm||poczta),rejestracja:!d.disable_signup,kod:!!e.email&&poczta};}
 async function zaloguj(email,haslo){return save(await request('/auth/v1/token?grant_type=password',{email,password:haslo}));}
 // zwraca true, gdy konto działa od razu; false, gdy trzeba potwierdzić adres linkiem
 async function zarejestruj(email,haslo){
  const d=await request('/auth/v1/signup?redirect_to='+encodeURIComponent(new URL('logowanie.html',location.href).href),{email,password:haslo});
  if(d&&d.access_token){save(d);return true;}
  if(d&&d.identities&&!d.identities.length)throw Error('Konto z tym adresem już istnieje. Wybierz „Mam konto”.');
  return false;
 }
 // po zalogowaniu: profil z rankingu na tym telefonie przechodzi na konto (powiaty, monety, wiadomości)
 async function polacz(){const s=await session();if(!s)return null;const u=urzadzenie();return zapiszJa(await request('/rest/v1/rpc/konto_polacz',{p_device:u.id,p_token:u.sekret},s.access_token));}
 async function usunKonto(){const s=await session();if(!s)throw Error('Zaloguj się ponownie.');await request('/rest/v1/rpc/konto_usun',{},s.access_token);localStorage.removeItem('online-session');}
 const postep={
  async pobierz(){const s=await session();if(!s)throw Error('Zaloguj się ponownie.');const r=await request('/rest/v1/rpc/postep_pobierz',{},s.access_token);return r&&r[0]||null;},
  async zapisz(dane,wersja){const s=await session();if(!s)throw Error('Zaloguj się ponownie.');return +(await request('/rest/v1/rpc/postep_zapisz',{p_dane:dane,p_wersja:wersja||0},s.access_token));}
 };
 async function email(email){return request('/auth/v1/otp',{email,create_user:true});}
 async function verify(email,token){return save(await request('/auth/v1/verify',{email,token,type:'email'}));}
 async function logout(){const s=await session();if(s)await request('/auth/v1/logout',{},s.access_token).catch(()=>{});localStorage.removeItem('online-session');}
 function points(){try{return Object.values(JSON.parse(localStorage.getItem('nauka-v1')||'{}')).reduce((a,r)=>a+Math.max(0,Number(r.ok)||0)*10,0);}catch{return 0;}}
 // statystyki do profilu w rankingu: liczby, kody kart i za osobną zgodą identyfikatory widocznych ozdób (rysowane u oglądającego)
 async function statystyki(visible,owner){
  await Karty.zaladuj();Karty.migracja();
  const D=Karty.dane(),mam=Karty.zdobyte().mam,KOL=Karty.KOLEJ,rz={},woj={},l=[];KOL.forEach(r=>rz[r]=0);
  for(const k of mam){const g=D.PO_K[k];if(!g)continue;rz[g.rz]++;woj[g.woj]=(woj[g.woj]||0)+1;l.push(g);}
  const naj=l.filter(g=>g.ovr!=null).sort((a,b)=>KOL.indexOf(a.rz)-KOL.indexOf(b.rz)||b.ovr-a.ovr).slice(0,3).map(g=>g.k);
  const nw=Object.keys(woj).sort((a,b)=>woj[b]-woj[a])[0];
  const czytaj=(k,d)=>{try{return JSON.parse(localStorage.getItem(k)||'null')||d;}catch(e){return d;}};
  const kd=czytaj('ciemno-ranking',{}),saga=czytaj('saga-v1',{gw:{}}),gw=Object.values(saga.gw||{}).map(Number).filter(x=>x>0);
  const avatar=visible===true&&avatarAllowed(owner)&&window.Wardrobe?.publicSnapshot?.();
  return {v:1,...(avatar?{avatar}:{}),rz,naj,woj:nw?{n:nw,ile:woj[nw],z:D.g.filter(g=>g.woj===nw).length}:null,kd:{w:+kd.w||0,r:+kd.r||0,p:+kd.p||0},
   poz:gw.length,gw:gw.reduce((a,b)=>a+b,0),lan:+localStorage.getItem('lancuch-rekord')||0,ser:(czytaj('dzis-seria',{n:0}).n)||0,odz:Object.keys(Karty.odznaki()).length};
 }
 function profilLokalny(){try{return JSON.parse(localStorage.getItem('ranking-profile')||'{}');}catch(e){return {};}}
 function avatarOwner(s=read()){if(s)return s.user?.id?"account:"+s.user.id:"";try{const u=JSON.parse(localStorage.getItem("ranking-urzadzenie")||"null");return u?.id?"device:"+u.id:"";}catch{return "";}}
 function avatarAllowed(owner=avatarOwner()){const p=profilLokalny();return !!owner&&owner===avatarOwner()&&p.visible!==false&&p.avatar===true&&p.avatarOwner===owner;}
 const zapiszJa=id=>{if(typeof id==='string'&&/^[0-9a-f-]{36}$/.test(id))localStorage.setItem('ranking-ja',id);return id;};
 const ja=()=>localStorage.getItem('ranking-ja')||'';
 // nowe parametry (statystyki, wiadomości); gdy baza ma jeszcze starą wersję funkcji, zapis idzie bez nich
 // nowe funkcje mają końcówkę „2”; stare zostają w bazie jako zapas
 async function rpcZapasowo(fn,pelne,podstawowe,token){
  try{return await request('/rest/v1/rpc/'+fn+'2',pelne,token);}
  catch(e){if(/function|schema cache|not find/i.test(e.message))return request('/rest/v1/rpc/'+fn,podstawowe,token);throw e;}
 }
 async function publish(nick,visible,dm){
  const s=await session();if(!s)throw Error('Zaloguj się, aby zapisać wynik.');
  const n=nick.trim();if(n.length<3||n.length>24)throw Error('Pseudonim musi mieć od 3 do 24 znaków.');
  await Karty.zaladuj();Karty.migracja();
  let d={};try{d=JSON.parse(localStorage.getItem('ciemno-ranking')||'{}');}catch(e){}
  const baza={p_nickname:n,p_visible:visible,p_points:points(),p_cards:Karty.zdobyte().mam.size,p_duel_points:Math.max(0,Number(d.pkt)||0),p_duel_wins:Math.max(0,Number(d.w)||0)};
  return zapiszJa(await rpcZapasowo('publish_score',{...baza,p_stats:await statystyki(!!visible,avatarOwner(s)),p_dm_open:dm!==false},baza,s.access_token));
 }
 // ranking bez logowania: losowy identyfikator urządzenia i sekret zapisane tylko na tym telefonie
 function urzadzenie(){
  let u=null;try{u=JSON.parse(localStorage.getItem('ranking-urzadzenie')||'null');}catch(e){}
  if(!u||!u.id||!u.sekret){const b=new Uint8Array(24);crypto.getRandomValues(b);u={id:crypto.randomUUID?crypto.randomUUID():'10000000-1000-4000-8000-100000000000'.replace(/[018]/g,c=>(c^crypto.getRandomValues(new Uint8Array(1))[0]&15>>c/4).toString(16)),sekret:Array.from(b,x=>x.toString(16).padStart(2,'0')).join('')};localStorage.setItem('ranking-urzadzenie',JSON.stringify(u));}
  return u;
 }
 async function publishGuest(nick,visible,dm){
  const n=String(nick||'').trim();if(n.length<3||n.length>24)throw Error('Pseudonim musi mieć od 3 do 24 znaków.');
  await Karty.zaladuj();Karty.migracja();
  const u=urzadzenie();let d={};try{d=JSON.parse(localStorage.getItem('ciemno-ranking')||'{}');}catch(e){}
  const baza={p_device:u.id,p_token:u.sekret,p_nickname:n,p_visible:!!visible,p_points:points(),p_cards:Karty.zdobyte().mam.size,p_duel_points:Math.max(0,Number(d.pkt)||0),p_duel_wins:Math.max(0,Number(d.w)||0)};
  return zapiszJa(await rpcZapasowo('publish_guest_score',{...baza,p_stats:await statystyki(!!visible,avatarOwner(null)),p_dm_open:dm!==false},baza));
 }
 // zapis profilu tym sposobem, jakim gracz dołączył (konto albo telefon)
 async function odswiezProfil(){
  const p=profilLokalny();if(!p.nick)return null;
  return (await session())?publish(p.nick,p.visible!==false,p.dm):publishGuest(p.nick,p.visible!==false,p.dm);
 }
 const dolaczony=()=>!!profilLokalny().nick;
 // wiadomości i wyzwania: rozpoznanie gracza po koncie albo po sekrecie urządzenia
 async function rpcGracza(fn,body){const s=await session(),u=urzadzenie();return request('/rest/v1/rpc/'+fn,{p_device:u.id,p_token:u.sekret,...body},s&&s.access_token);}
 async function profil(id){const r=await request('/rest/v1/rpc/player_profile',{p_id:id});return r&&r[0]||null;}
 async function wyslij(do_,tresc,rodzaj,dane){return rpcGracza('send_message',{p_to:do_,p_body:String(tresc||'').slice(0,200),p_kind:rodzaj||'msg',p_payload:dane||null});}
 async function skrzynka(){const l=await rpcGracza('inbox',{});if(l&&l[0]&&l[0].me)zapiszJa(l[0].me);return l||[];}
 async function nieprzeczytane(){if(!enabled()||!dolaczony())return 0;try{return +(await rpcGracza('unread_count',{}))||0;}catch(e){return 0;}}
 async function przeczytane(inny){return rpcGracza('mark_read',{p_other:inny});}
 // walki na żywo: serwer liczy czas i obrażenia, telefon odpytuje stan
 const walka={
  ping:()=>rpcGracza('live_ping',{}),
  online:()=>request('/rest/v1/rpc/live_online',{}),
  profil:id=>request('/rest/v1/rpc/live_profile',{p_id:id}).then(r=>r&&r[0]||null),
  zapros:(do_,tryb,edycja)=>rpcGracza('live_invite',{p_to:do_,p_mode:tryb,p_edition:edycja||null}),
  odpowiedz:(id,tak)=>rpcGracza('live_respond',{p_id:id,p_accept:!!tak}),
  stan:id=>rpcGracza('live_state',{p_id:id}),
  strzal:(id,runda,pts)=>rpcGracza('live_answer',{p_id:id,p_round:runda,p_pts:Math.round(pts)}),
  opusc:id=>rpcGracza('live_leave',{p_id:id})
 };
 // wydarzenie tygodnia na planszy: wynik (suma punktów krainy tygodnia) i tabela
 const wydarzenie={
  zapisz:(tydzien,pkt)=>rpcGracza('event_publish',{p_week:tydzien,p_score:Math.round(pkt)}),
  ranking:tydzien=>request('/rest/v1/rpc/event_leaderboard',{p_week:tydzien||null})
 };
 // Podbój Polski: powiaty na mapie, próby (ziarno pytań wydaje serwer), pojedynki o twierdze, monety (skarbiec), skarb tygodnia, oblężenia
 const podboj={
  mapa:()=>request('/rest/v1/rpc/conq_mapa',{}),
  pionki:()=>request('/rest/v1/rpc/conq_pionki',{}),
  pionek:kod=>rpcGracza('conq_pionek',{p_kod:kod==null?null:String(kod)}),
  ja:()=>rpcGracza('conq_ja',{}),
  start:(k,rodzaj,pojedynek)=>rpcGracza('conq_start',{p_k:k,p_rodzaj:rodzaj,p_pojedynek:pojedynek||null}),
  wynik:(id,dobre)=>rpcGracza('conq_wynik',{p_id:id,p_score:Math.round(dobre)}),
  tydzien:()=>request('/rest/v1/rpc/conq_tydzien',{}),
  kupAtak:()=>rpcGracza('conq_kup_atak',{}),
  tarcza:k=>rpcGracza('conq_tarcza',{p_k:k}),
  odsiecz:k=>rpcGracza('conq_odsiecz',{p_k:k}),
  stolica:k=>rpcGracza('conq_stolica',{p_k:k}),
  ranking:()=>request('/rest/v1/rpc/conq_ranking',{})
 };
 async function zablokuj(inny,zglos){return rpcGracza('block_player',{p_other:inny,p_report:!!zglos});}
 async function ranking(mode){try{return await request('/rest/v1/rpc/leaderboard2',{p_mode:mode});}catch(e){if(/function|schema cache|not find/i.test(e.message))return request('/rest/v1/rpc/leaderboard',{p_mode:mode});throw e;}}
 async function gate(){
  if(!enabled()||!config().requireAccount)return;
  if(['logowanie.html','ranking.html','profil.html','karty.html','encyklopedia.html','statystyki.html','admin.html'].includes(location.pathname.split('/').pop()))return;
  if(await session())return;
  sessionStorage.setItem('login-return',location.pathname+location.search+location.hash);location.replace('logowanie.html');
 }
 return {metody,zaloguj,zarejestruj,polacz,usunKonto,postep,enabled,session,oauth,googlePrzycisk,googleWejdz,email,verify,callback,logout,points,publish,publishGuest,ranking,gate,statystyki,odswiezProfil,dolaczony,profilLokalny,avatarOwner,avatarAllowed,ja,profil,wyslij,skrzynka,nieprzeczytane,przeczytane,zablokuj,urzadzenie,walka,wydarzenie,podboj};
})();

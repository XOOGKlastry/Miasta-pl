/* Sprawdzenie wyłącznie własnej kolizji z czasów przed rezerwacją pseudonimów. */
window.RankingNick=(()=>{
 async function konflikt(){
  const o=window.Online,c=window.ONLINE_CONFIG;
  if(!o?.enabled())return false;
  const s=await o.session(),u=o.urzadzenie();
  const r=await fetch(c.url+'/rest/v1/rpc/ranking_nick_konflikt',{
   method:'POST',headers:{apikey:c.key,'Content-Type':'application/json',...(s?.access_token?{Authorization:'Bearer '+s.access_token}:{})},
   body:JSON.stringify({p_device:u.id,p_token:u.sekret})
  });
  // Zgodność ze starszą bazą: nie blokuj profilu, tylko nie pokazuj niepewnego ostrzeżenia.
  if(!r.ok)return false;
  return (await r.json())===true;
 }
 return {konflikt};
})();

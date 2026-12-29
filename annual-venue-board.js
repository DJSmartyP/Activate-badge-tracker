/* Official annual venue leaderboard (Activate's "This Year" endpoint).
   Never infer annual positions from all-time totals or from playerRank. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.ActivateAnnualBoard=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const integer=v=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0?v:null;
  const name=v=>typeof v==='string'?v.trim().replace(/\s+/g,' '):'';
  const normal=v=>name(v).toLowerCase();
  const yearAt=t=>Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',year:'numeric'}).format(new Date(t)));
  function normalize(raw){
    if(!Array.isArray(raw)||raw.length>100)throw new Error('Invalid annual leaderboard');
    const seen=new Set();
    return raw.map((r,i)=>{
      const playerName=name(r?.playerName),rank=integer(r?.rank),score=integer(r?.score),playerRank=integer(r?.playerRank);
      if(!playerName||playerName.length>100||rank===null||rank<1||score===null||(!Object.prototype.hasOwnProperty.call(r,'playerRank')||(r.playerRank!==null&&playerRank===null))||seen.has(normal(playerName)))throw new Error('Invalid annual leaderboard row');
      if(i>0&&(rank<raw[i-1].rank||score>raw[i-1].score))throw new Error('Invalid annual leaderboard order');
      seen.add(normal(playerName));
      return {playerName,rank,score,playerRank};
    });
  }
  function validRecord(raw,id){
    if(!raw||String(raw.venueId)!==String(id)||!/^\d+$/.test(String(id)))return null;
    const stamp=new Date(raw.capturedAt);if(!Number.isFinite(stamp.valueOf())||raw.year!==yearAt(stamp))return null;
    try{return {venueId:String(id),year:raw.year,capturedAt:stamp.toISOString(),rows:normalize(raw.rows)}}catch{return null}
  }
  function capture(raw,id,requestedAt,receivedAt,prior=null){
    const start=new Date(requestedAt),received=new Date(receivedAt);
    if(!Number.isFinite(start.valueOf())||!Number.isFinite(received.valueOf())||received<start||yearAt(start)!==yearAt(received))throw new Error('Annual refresh crossed year-end; retry.');
    const rows=normalize(raw),year=yearAt(received),old=validRecord(prior,id);
    if(old&&old.year!==year&&old.rows.length&&JSON.stringify(old.rows)===JSON.stringify(rows))throw new Error('Prior season board still returned; annual reset not verified.');
    const next={venueId:String(id),year,capturedAt:received.toISOString(),rows};
    if(!validRecord(next,id))throw new Error('Wrong venue');
    return next;
  }
  function current(record,id,now=new Date()){
    const r=validRecord(record,id);return r&&r.year===yearAt(now)&&Date.parse(r.capturedAt)<=+new Date(now)?r:null;
  }
  function ownRow(rows,player){return rows.find(r=>normal(r.playerName)===normal(player))||null}
  function cutoff(rows){const top=rows.filter(r=>r.rank===30);return top.length?top[0].score:null}
  return Object.freeze({normalize,validRecord,capture,current,ownRow,cutoff,yearAt});
});

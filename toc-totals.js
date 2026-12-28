/* Activate TOC: official player/location aggregate only. No lifetime-delta inference. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.ActivateTOC=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const ZONE='Europe/London';
  const normalName=value=>String(value??'').trim().replace(/\s+/g,' ').toLowerCase();
  const asInt=value=>{
    if(typeof value!=='number' && !(typeof value==='string'&&/^\d+$/.test(value.trim())))return null;
    const n=Number(value);return Number.isSafeInteger(n)&&n>=0?n:null;
  };
  const asRank=value=>{const n=asInt(value);return n!==null&&n>0?n:null;};
  const iso=value=>{
    if(value===null||value===undefined||value==='')return null;
    const d=new Date(value);return Number.isFinite(d.valueOf())?d.toISOString():null;
  };
  function yearAt(value=new Date()){
    const date=iso(value);if(!date)return null;
    return Number(new Intl.DateTimeFormat('en-GB',{timeZone:ZONE,year:'numeric'}).format(new Date(date)));
  }
  function validAnnual(value,expectedYear){
    if(!value||typeof value!=='object')return null;
    const year=asInt(value.year),score=asInt(value.score),capturedAt=iso(value.capturedAt);
    if(year!==expectedYear||score===null||!capturedAt||yearAt(capturedAt)!==year)return null;
    return {year,score,rank:asRank(value.rank),capturedAt,yearAttribution:'inferred-from-sync-date'};
  }
  function clean(record,player,locationId){
    const id=asInt(locationId),name=normalName(player);
    if(id===null||!name||!record||normalName(record.player)!==name||asInt(record.locationId)!==id)return {player:name,locationId:id,annual:{},allTime:null,lastAttempt:null};
    const annual={};
    for(const [key,val] of Object.entries(record.annual||{})){
      const year=asInt(key),item=validAnnual(val,year);
      if(item&&year>=2000&&year<=2200)annual[year]=item;
    }
    const score=asInt(record.allTime?.score),capturedAt=iso(record.allTime?.capturedAt);
    const attemptStatus=['ok','annual-unavailable','all-time-unavailable','rollover-ambiguous','cross-year','network-unavailable','scope-mismatch','unverified-network'].includes(record.lastAttempt?.status)?record.lastAttempt.status:null;
    const attemptDate=iso(record.lastAttempt?.capturedAt);
    return {player:name,locationId:id,annual,allTime:score!==null&&capturedAt?{score,capturedAt}:null,lastAttempt:attemptStatus&&attemptDate?{status:attemptStatus,capturedAt:attemptDate}:null};
  }
  function update(record,data,context){
    const {player,locationId,requestedAt,receivedAt,networkVerified=true}=context||{};
    const next=clean(record,player,locationId);
    const stamp=iso(receivedAt);
    const start=iso(requestedAt);
    if(!stamp||!start||stamp<start||next.lastAttempt?.capturedAt>stamp)return next;
    // Do not use an old service-worker response or a scope-mismatched response.
    const attempt=status=>{next.lastAttempt={status,capturedAt:stamp};return next;};
    if(!networkVerified)return attempt('unverified-network');
    if(!data || normalName(data.playerName)!==next.player || asInt(data.locationId)!==next.locationId)return attempt('scope-mismatch');
    const latest=asInt(data.totalScore);
    if(latest!==null&&(!next.allTime||stamp>=next.allTime.capturedAt))next.allTime={score:latest,capturedAt:stamp};
    const year=yearAt(stamp);
    if(yearAt(start)!==year)return attempt('cross-year');
    const score=asInt(data.yearlyScore);
    if(score===null)return attempt('annual-unavailable');
    const prior=Object.values(next.annual).filter(x=>x.year<year).sort((a,b)=>b.year-a.year)[0];
    // The endpoint has no year metadata. If its first new-year response repeats
    // the last non-zero prior-year number, don't relabel it as fresh annual data.
    if(!next.annual[year]&&prior&&prior.score>0&&prior.score===score)return attempt('rollover-ambiguous');
    const saved=next.annual[year];
    if(!saved||stamp>=saved.capturedAt)next.annual[year]={year,score,rank:asRank(data.yearlyRank),capturedAt:stamp,yearAttribution:'inferred-from-sync-date'};
    return attempt(latest===null?'all-time-unavailable':'ok');
  }
  function failed(record,context,status='network-unavailable'){
    const next=clean(record,context.player,context.locationId);
    const capturedAt=iso(context.receivedAt);
    if(capturedAt&&(!next.lastAttempt||capturedAt>=next.lastAttempt.capturedAt))next.lastAttempt={status,capturedAt};
    return next;
  }
  function summary(record,player,locationId,now=new Date()){
    const next=clean(record,player,locationId),year=yearAt(now);
    const current=next.annual[year]||null;
    const previous=Object.values(next.annual).filter(x=>x.year<year).sort((a,b)=>b.year-a.year);
    const attemptYear=yearAt(next.lastAttempt?.capturedAt);
    const latestAttempt=attemptYear===year?next.lastAttempt:null;
    const fresh=!!(current&&latestAttempt&&['ok','all-time-unavailable'].includes(latestAttempt.status)&&latestAttempt.capturedAt===current.capturedAt&&Date.parse(now)>=Date.parse(current.capturedAt)&&Date.parse(now)-Date.parse(current.capturedAt)<=86400000);
    return {year,tournamentYear:year+1,current,previous,allTime:next.allTime,latestAttempt,fresh,rank:current?.rank??null,top30:current?.rank!=null?current.rank<=30:null};
  }
  return Object.freeze({yearAt,asInt,asRank,clean,update,failed,summary});
});

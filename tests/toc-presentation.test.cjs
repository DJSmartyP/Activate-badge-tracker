'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path'), vm=require('node:vm'), T=require('../toc-totals.js');
const root=path.join(__dirname,'..'), html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const src=fs.readFileSync(path.join(root,'app.js'),'utf8');
const block=src.slice(src.indexOf('function setTOCMarkup('),src.indexOf('let tocRefreshBusy=false;'));
const capture='2026-12-28T12:00:00Z', venue={id:'venue92',activateLocationId:92,name:'Watford'};
const record=T.update(null,{playerName:'Fixture Player',locationId:92,yearlyScore:871320,yearlyRank:3,totalScore:900000},{player:'Fixture Player',locationId:92,requestedAt:capture,receivedAt:capture});
function render(now,stored=record,player='Fixture Player',loc=venue,source='Activate-scores.ca'){
 const nodes={tocScoreCard:{dataset:{},querySelector:()=>null,contains:()=>false},tocStatsCard:{dataset:{},querySelector:()=>null,contains:()=>false}};
 const context={state:{playerProfile:{source},officialScoreTotalsByLocation:{[loc.id]:stored}},$:(id)=>nodes[id],document:{activeElement:null},ensureOfficialTotalsStore:()=>{},activeLocation:()=>loc,tocPlayer:()=>player,ActivateTOC:{summary:(r,p,id)=>T.summary(r,p,id,now)},tocRefreshBusy:false,esc:s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')};
 vm.runInNewContext(block+'\nrenderTOCTotals()',context);
 return [nodes.tocScoreCard.innerHTML,nodes.tocStatsCard.innerHTML];
}
test('Home TOC is immediately after trophy and before pinned badges; Stats is full detail',()=>{
 assert.ok(html.indexOf('id="homeSummary"')<html.indexOf('id="tocScoreCard"'));
 assert.ok(html.indexOf('id="tocScoreCard"')<html.indexOf('id="homePins"'));
 assert.ok(html.indexOf('id="tocStatsCard"')<html.indexOf('id="statsCards"'));
 assert.match(html,/data-open-missing-levels/);
 assert.match(html,/Community credits/);
 assert.doesNotMatch(html,/user-scalable=no/);
});
test('annual and lifetime distinct; rank shown; only detail has refresh',()=>{
 const [home,detail]=render('2026-12-28T13:00:00Z');
 for(const view of [home,detail]){assert.match(view,/871,320/);assert.match(view,/900,000/);assert.match(view,/#3/);assert.match(view,/In Top 30/);}
 assert.doesNotMatch(home,/refreshTOCTotals/);
 assert.match(detail,/id="refreshTOCTotals"/);assert.match(home,/data-open-toc-standings/);
});
test('January opens blank annual score, previous snapshot not confirmed qualification',()=>{
 const [home,detail]=render('2027-01-01T13:00:00Z');
 for(const view of [home,detail]){assert.match(view,/Not synced/);assert.match(view,/900,000/);assert.match(view,/final result unconfirmed/);assert.doesNotMatch(view,/class="toc-qualified"/);assert.match(view,/2027/);}
 assert.match(home,/2026 snapshot/);
});
test('stale rank labelled as snapshot; no positive qualification styling',()=>{
 const [home,detail]=render('2026-12-30T13:00:00Z');
 for(const view of [home,detail]){assert.match(view,/Last snapshot: In Top 30/);assert.doesNotMatch(view,/class="toc-qualified"/);}
});
test('player or venue mismatches do not show another player annual totals',()=>{
 for(const [h,d] of [render('2026-12-28T13:00:00Z',record,'Other Player'),render('2026-12-28T13:00:00Z',record,'Fixture Player',{...venue,activateLocationId:94})]){
  assert.doesNotMatch(h+d,/871,320|900,000|#3/);assert.match(h+d,/Not synced/);
 }
});
test('manual profile gets clear connect link, no scores',()=>{
 const [home,detail]=render('2026-12-28T13:00:00Z',record,'Fixture Player',venue,'Manual setup');
 assert.match(home,/data-view="settings"/);assert.match(detail,/Connect an Activate player/);assert.doesNotMatch(home+detail,/871,320/);
});

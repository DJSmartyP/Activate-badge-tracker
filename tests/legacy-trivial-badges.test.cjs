const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'..');
const source=fs.readFileSync(path.join(root,'app.js'),'utf8').split("if('serviceWorker' in navigator)")[0];
const baseBadges=JSON.parse(fs.readFileSync(path.join(root,'badges.json'),'utf8'));
const watched=['Easter Egg Trivial','Pop Quiz'];
const venue=(...games)=>({id:'venue',name:'Example venue',activateLocationId:1,rooms:['Hoops'],activateGameKeys:games.map(g=>'Hoops||'+g)});
function appFor(location){
  const inputs={};
  const document={getElementById:id=>inputs[id]??={value:''}};
  const c=vm.createContext({document,baseBadges,location});
  vm.runInContext(source+`
    BADGES=baseBadges;
    state={locations:[location],activeLocation:location.id,earned:{},pins:[],history:[],badgeAwards:{}};
    GAME_CATALOG={Hoops:{cooperative:['Trivia','Trivial'],competitive:[]}};
    const picked=BADGES.map((b,i)=>[b,i]).filter(([b])=>['Easter Egg Trivial','Pop Quiz'].includes(b.name)).map(([,i])=>i);
    const other=BADGES.map((b,i)=>[b,i]).filter(([b])=>!['Easter Egg Trivial','Pop Quiz'].includes(b.name)).slice(0,37).map(([,i])=>i);
    for(const i of [...other,...picked]){
      state.earned[i]=true;
      recordBadgeAward(i);
      state.history.push({badge:i,date:'2026-10-06'});
    }
  `,c);
  return {run:expr=>vm.runInContext(expr,c),inputs};
}
test('switching to Trivia drops only the two legacy awards from the live count',()=>{
  const {run,inputs}=appFor(venue('Trivia'));
  assert.equal(run('earnedCount()'),37);
  assert.equal(run('Object.keys(state.earned).length'),39);
  assert.equal(run('Object.keys(state.badgeAwards).length'),39);
  assert.equal(run('state.history.length'),39);
  assert.equal(run('picked.some(i=>availableHere(BADGES[i]))'),false);
  inputs.badgeAvailability={value:'legacy'};
  assert.deepEqual(Array.from(run('filteredBadgeIndices().map(i=>BADGES[i].name)')),watched);
});
test('Trivial venues and unsynced locations do not lose awards',()=>{
  for(const loc of [venue('Trivial'),venue('Trivia','Trivial'),venue(),{id:'home',rooms:['Hoops']}]){
    const {run}=appFor(loc);
    assert.equal(run('earnedCount()'),39);
  }
});
test('another location can still qualify with its Trivial badges',()=>{
  const {run}=appFor(venue('Trivia'));
  assert.equal(run("platinumProgressForLocation({id:'other',rooms:['Hoops'],activateLocationId:2,activateGameKeys:['Hoops||Trivial']}).current - platinumProgressForLocation().current"),2);
});

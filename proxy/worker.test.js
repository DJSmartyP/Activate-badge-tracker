import assert from 'node:assert/strict';
import test from 'node:test';
import worker from './worker.js';

test('rejects unrelated paths',async()=>{
  const response=await worker.fetch(new Request('https://worker.example/not-allowed'),{});
  assert.equal(response.status,404);
});

test('forwards an allowed public player-location lookup with the API key',async()=>{
  const originalFetch=globalThis.fetch;
  let forwarded;
  globalThis.fetch=async(url,options)=>{
    forwarded={url,options};
    return Response.json([{id:92,name:'Watford'}]);
  };
  try{
    const response=await worker.fetch(new Request('https://worker.example/api/public/activate/player/DJ%20Smarty/locations',{
      headers:{Origin:'https://djsmartyp.github.io'}
    }),{ACTIVATE_API_KEY:'test-key',ACTIVATE_RATE_LIMITER:{limit:async()=>({success:true})}});
    assert.equal(response.status,200);
    assert.equal(response.headers.get('Access-Control-Allow-Origin'),'https://djsmartyp.github.io');
    assert.equal(forwarded.url,'https://www.activate-scores.ca/api/public/activate/player/DJ%20Smarty/locations');
    assert.equal(forwarded.options.headers['x-api-key'],'test-key');
  }finally{
    globalThis.fetch=originalFetch;
  }
});

test('returns 429 without an upstream request when the shared limit is reached',async()=>{
  const originalFetch=globalThis.fetch;
  let fetchCalled=false;
  globalThis.fetch=async()=>{fetchCalled=true;throw new Error('fetch must not be called')};
  try{
    const response=await worker.fetch(
      new Request('https://worker.example/api/public/activate/locations'),
      {ACTIVATE_API_KEY:'test-key',ACTIVATE_RATE_LIMITER:{limit:async()=>({success:false})}}
    );
    assert.equal(response.status,429);
    assert.equal(response.headers.get('Retry-After'),'60');
    assert.equal(fetchCalled,false);
  }finally{
    globalThis.fetch=originalFetch;
  }
});

test('fails closed when the API key is not configured',async()=>{
  const originalFetch=globalThis.fetch;
  let fetchCalled=false;
  globalThis.fetch=async()=>{fetchCalled=true;throw new Error('fetch must not be called')};
  try{
    const response=await worker.fetch(new Request('https://worker.example/api/public/activate/locations'),{});
    assert.equal(response.status,503);
    assert.equal(fetchCalled,false);
  }finally{
    globalThis.fetch=originalFetch;
  }
});

test('rejects browser requests from other origins',async()=>{
  const response=await worker.fetch(new Request('https://worker.example/api/public/activate/badges/Player',{
    headers:{Origin:'https://attacker.example'}
  }),{});
  assert.equal(response.status,403);
});

test('annual board forwards numeric venue only to official route without secret',async()=>{
  const originalFetch=globalThis.fetch;let forwarded;
  globalThis.fetch=async(url,options)=>{forwarded={url,options};return Response.json([{playerName:'Fixture',rank:1,score:100,playerRank:10}])};
  try{
    const response=await worker.fetch(new Request('https://worker.example/api/public/activate/location/92/yearly-leaders',{headers:{Origin:'https://djsmartyp.github.io'}}),{ACTIVATE_API_KEY:'test-key',ACTIVATE_RATE_LIMITER:{limit:async()=>({success:true})}});
    assert.equal(response.status,200);assert.equal(response.headers.get('Access-Control-Allow-Origin'),'https://djsmartyp.github.io');assert.equal(response.headers.get('Cache-Control'),'no-store');
    assert.equal(forwarded.url,'https://playactivate.com/api/location/92/yearly-leaders');assert.equal(forwarded.options.headers['x-api-key'],undefined);assert.equal(forwarded.options.redirect,'manual');
  }finally{globalThis.fetch=originalFetch}
});
test('annual board rejects query, unrelated routes, disallowed origins and non-GET',async()=>{
  const base='https://worker.example/api/public/activate/location/92/yearly-leaders';
  assert.equal((await worker.fetch(new Request(base+'?year=2025'),{})).status,400);
  assert.equal((await worker.fetch(new Request(base.replace('/92/','/other/')),{})).status,404);
  assert.equal((await worker.fetch(new Request(base,{headers:{Origin:'https://attacker.example'}}),{})).status,403);
  assert.equal((await worker.fetch(new Request(base,{method:'POST'}),{})).status,405);
});

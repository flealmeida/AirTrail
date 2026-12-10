const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const OWNER='f6b50ef8-ae81-4d9d-a9a3-516dedb4256f';
const secret={id:'synthetic',updated_at:'test',data:{year:2099,date:'2099-01-02',route:'Example (AAA) -> Example (BBB)',trip:'Private test note',priceEur:123,duration:'1h 00m'}};
const summary={groups:[{year:2099,route:secret.data.route,tripType:'Holiday',count:2,distance:200,minutes:120,longestMinutes:60}],trips:[{year:null,type:null,count:1}]};
function harness(){
  const nodes=new Map(),calls=[],timers=[];let auth,resolvePrivate,delay=false,options;
  const node=id=>{
    if(!nodes.has(id))nodes.set(id,{hidden:true,value:'',textContent:'',elements:{email:{value:''},password:{value:''}},
      setAttribute(){},focus(){},replaceChildren(){},add(){},appendChild(){},addEventListener(){},reset(){},
      querySelector(){return {disabled:false}},closest(){return node(id+'-card')}});
    return nodes.get(id);
  };
  const db={auth:{onAuthStateChange(fn){auth=fn},async signOut(){return {error:null}}},from(table){
    calls.push(table);return {select(){return this},eq(){return this},order(){return this},
      async single(){return {data:{data:summary},error:null}},
      range(){return delay?new Promise(r=>resolvePrivate=r):Promise.resolve({data:[secret],error:null})}};
  }};
  const c={document:{getElementById:node},window:{supabase:{createClient(_u,_k,o){options=o;return db}},addEventListener(){}},
    localStorage:{removeItem(){}},fetch(){},setTimeout(fn){timers.push(fn)},requestAnimationFrame(fn){fn()},
    Option:function(){},structuredClone,RAW:[],PUBLIC_SUMMARY:null,FLIGHTS:[],activeYears:new Set(),charts:{},map:{invalidateSize(){}},
    processFlights(){return c.RAW.map(x=>({...x}))},updateStats(){},buildFilters(){},refresh(){c.rendered=c.FLIGHTS.map(x=>({...x}))}};
  vm.createContext(c);vm.runInContext(fs.readFileSync('manager.js','utf8'),c);
  async function settle(){for(let i=0;i<8;i++)await Promise.resolve()}
  async function event(user){auth(user?'SIGNED_IN':'SIGNED_OUT',user?{user}:null);while(timers.length)timers.shift()();await settle()}
  return {c,calls,node,event,settle,get options(){return options},delay(){delay=true},resolve(){resolvePrivate({data:[secret],error:null})}};
}
test('anonymous and non-owner sessions request only aggregate data',async()=>{
  const h=harness();await h.settle();
  assert.deepEqual(h.calls,['airtrail_summary']);assert.equal(h.c.RAW[0].count,2);
  assert.equal(h.node('s-spent-card').hidden,true);
  await h.event({id:'another-user'});
  assert.ok(h.calls.every(t=>t==='airtrail_summary'));
  assert.equal(h.node('flight-log-section').hidden,true);
  assert.equal(h.options.auth.persistSession,false);
});
test('owner data is cleared on sign-out, including a late private response',async()=>{
  const h=harness();await h.settle();await h.event({id:OWNER});
  assert.equal(h.c.RAW[0].priceEur,123);assert.equal(h.node('spend-section').hidden,false);
  h.delay();const pending=h.node('reload-flights').onclick();await h.settle();
  await h.event(null);assert.equal(h.node('spend-section').hidden,true);
  h.resolve();await pending;await h.settle();
  assert.equal(h.c.RAW[0].count,2);
  assert.ok(!JSON.stringify(h.c.rendered).includes('Private test note'));
  assert.ok(!h.c.RAW.some(x=>'priceEur' in x));
});
test('published files contain no bundled flight records',()=>{
  const html=fs.readFileSync('index.html','utf8');
  assert.match(html,/let RAW = \[\];/);
  for(const name of ['flights_data.json','flights_compact.json'])assert.equal(fs.existsSync(name),false);
  assert.doesNotMatch(fs.readFileSync('supabase/setup.sql','utf8'),/insert into public\.airtrail_flights\s*\(id,data\)/i);
});

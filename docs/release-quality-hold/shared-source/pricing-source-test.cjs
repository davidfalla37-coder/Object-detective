const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const dir=process.env.OD_PRICING_CANDIDATE||path.join(__dirname,'candidate');
const read=tier=>fs.readFileSync(path.join(dir,tier+'.html'),'utf8');
const approved=JSON.parse(fs.readFileSync(path.join(__dirname,'pricing.json'),'utf8'));
const formatted=p=>'£'+(p/100).toFixed(2);
const pricing='Planned UK pricing: '+formatted(approved.monthly_pence)+' monthly or '+formatted(approved.annual_pence)+' annually.';
function callbacks(source,id){
 const needle='document.getElementById("'+id+'").addEventListener("click",';
 const start=source.indexOf(needle);
 assert.ok(start>=0,needle);
 const end=source.indexOf('});',start);
 assert.ok(end>start);
 return source.slice(start,end+3);
}
function harness(bridge) {
 const fields=new Map(),handlers=new Map(),screens=[],focused=[],calls=[];
 const document={getElementById(id){if(!fields.has(id))fields.set(id,{textContent:'',focus(){focused.push(id)},addEventListener(event,cb){assert.equal(event,'click');handlers.set(id,cb)}});return fields.get(id)}};
 const window=bridge?{AndroidPlayCatalogue:{showPlans(){calls.push('showPlans')}}}:{};
 const context=vm.createContext({document,window,showScreen:page=>screens.push(page)});
 return {context,fields,handlers,screens,focused,calls};
}
for(const tier of ['free','pro','ios']){
 test(tier+' exact prices and embedded script syntax',()=>{
  const source=read(tier);
  assert.equal(source.split(pricing).length,2);
  assert.doesNotMatch(source,/£4\.99 monthly|£39\.99 annually/);
  let parsed=0;
  for(const [,js] of source.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)){if(js.trim()){new vm.Script(js);parsed++}}
  assert.ok(parsed>0);
  assert.match(source,/od-build" content="1\.30\.22"/);
  if(tier==='pro')assert.match(source,/Founding tester · Lifetime Pro/);
  else assert.match(source,/Continue using Free/);
 });
 if(tier!=='pro')test(tier+' home upgrade opens settings without invoking billing',()=>{
  const s=read(tier), h=harness(true);
  assert.match(s, /id="od-home-pro"[^>]*>Upgrade to Pro — view plans<\/button>/);
  vm.runInContext(callbacks(s,'od-home-pro'),h.context);
  assert.deepEqual(h.calls,[]);
  h.handlers.get('od-home-pro')();
  assert.deepEqual(h.screens,['settings']);
  assert.deepEqual(h.focused,['od-plan-choice']);
  assert.deepEqual(h.calls,[]);
  const line=s.split('\n').find(l=>l.includes('document.getElementById("od-continue-free").addEventListener'));
  vm.runInContext(line,h.context);h.handlers.get('od-continue-free')();
  assert.deepEqual(h.screens,['settings','home']);
 });
 for(const bridge of [true,false])test(tier+' plan handler '+(bridge?'mock bridge':'unavailable bridge'),()=>{
  const s=read(tier),h=harness(bridge);
  const id=tier==='pro'?'od-pro-settings-plans':'od-view-pro-plans';
  vm.runInContext(callbacks(s,id),h.context);
  assert.deepEqual(h.calls,[]);
  h.handlers.get(id)();
  if(bridge&&tier!=='ios')assert.deepEqual(h.calls,['showPlans']);
  else{
    assert.deepEqual(h.calls,[]);
    assert.match(h.fields.get(tier==='pro'?'od-pro-plan-status':'od-plan-status').textContent,/no payment has been taken/i);
  }
 });
}

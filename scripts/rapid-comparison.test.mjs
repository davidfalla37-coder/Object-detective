import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

for(const path of ['app/src/main/assets/index-2.html','editions/pro/app/src/main/assets/index-2.html','editions/ios/index.html']){
 const html=fs.readFileSync(path,'utf8');
 test(path+' rapid zoom swaps keep the new photo and restore scrolling',()=>{
   const nodes=new Map(),queue=[];
   const document={body:{style:{overflow:'auto'}},getElementById(id){
     if(!nodes.has(id)){
       const listeners={};
       nodes.set(id,{
         id,style:{},complete:true,naturalWidth:640,naturalHeight:480,clientWidth:320,clientHeight:440,
         src:id,getAttribute(k){return this[k]},setAttribute(k,v){this[k]=v},removeAttribute(k){delete this[k]},
         getClientRects:()=>[{}],focus(){},addEventListener(k,fn){listeners[k]=fn},
         click(){listeners.click()},showModal(){this.open=true},close(){this.open=false;queue.push(listeners.close)}
       });
     }
     return nodes.get(id);
   }};
   vm.runInNewContext(html.slice(html.indexOf('function odComparisonZoomGeometry('),html.indexOf('// OD_COMPARISON_ZOOM_END')),{
     document,window:{addEventListener(){}},getComputedStyle:()=>({visibility:'visible'}),
     MutationObserver:class{observe(){}},requestAnimationFrame:fn=>fn()
   });
   const dialog=nodes.get('od-photo-zoom'),image=nodes.get('od-zoom-photo');
   for(const primary of [true,false]){
     const [a,b]=primary?['visual-user-photo','visual-reference-image']:['visual-reference-image','visual-user-photo'];
     nodes.get(a).click();
     assert.equal(image.src,a);
     dialog.close();
     nodes.get(b).click();
     queue.shift()();
     assert.equal(image.src,b);
     assert.equal(dialog.open,true);
     assert.equal(document.body.style.overflow,'hidden');
     nodes.get('od-zoom-in').click();
     assert.equal(nodes.get('od-zoom-reset').textContent,'150%');
     nodes.get('od-zoom-close').click();
     queue.shift()();
     assert.equal(document.body.style.overflow,'auto');
   }
 });
}

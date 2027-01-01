import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const paths=['app/src/main/assets/index-2.html','editions/pro/app/src/main/assets/index-2.html','editions/ios/index.html','editions/ios/app/src/main/assets/index-2.html','editions/ios/app/src/main/assets/index.html'];
for(const path of paths){
  const h=fs.readFileSync(path,'utf8');
  const inspect=h.slice(h.indexOf('async function inspectPhoto('),h.indexOf('function loadImage('));
  const signature=h.slice(h.indexOf('const odReferenceSignatures='),h.indexOf('async function preparePhotoEvidence('));
  function setup(){
    const fixture=(width,height,offset)=>({width,height,naturalWidth:width,naturalHeight:height,offset});
    const loaded=new Map();
    const c={loadImage:async f=>{if(!loaded.has(f))throw Error('decode');return loaded.get(f)},document:{createElement(){
      let image;
      const canvas={width:0,height:0,getContext(){return{
        fillRect(){},drawImage(i){image=i},getImageData(){
          const pixels=new Uint8ClampedArray(canvas.width*canvas.height*4);
          for(let j=0;j<pixels.length;j+=4){const n=(Math.floor(j/4)*71+image.offset)%255;pixels[j]=n;pixels[j+1]=n;pixels[j+2]=n;pixels[j+3]=255}
          return {data:pixels};
        }
      }}};
      return canvas;
    }}};
    const f=vm.runInNewContext(signature+'\n'+inspect+'\n({inspectPhoto,odReferenceSignatures,odReferenceImageSignature,odReferenceNearCopy})',c);
    return {f,loaded,fixture};
  }
  test(path+' signs all inspected original files, including additional restored/cached-result photos',async()=>{
    const {f,loaded,fixture}=setup();
    const first={},second={},third={};
    loaded.set(first,fixture(800,600,0));loaded.set(second,fixture(1000,800,40));loaded.set(third,fixture(160,120,90));
    for(const file of [first,second,third])assert.notEqual((await f.inspectPhoto(file)).level,'invalid');
    assert.ok(f.odReferenceSignatures.has(first),'first inspection did not sign the original');
    assert.ok(f.odReferenceSignatures.has(second),'additional original was not signed');
    assert.ok(f.odReferenceSignatures.has(third),'small but readable original was not signed');
    const own=f.odReferenceImageSignature(loaded.get(second));
    assert.equal(f.odReferenceNearCopy(f.odReferenceSignatures.get(second),own),true);
    assert.equal(f.odReferenceNearCopy(f.odReferenceSignatures.get(first),own),false);
  });
  test(path+' unreadable input does not retain a misleading signature',async()=>{
    const {f,fixture,loaded}=setup();const bad={},unusable={};loaded.set(unusable,fixture(12,12,20));
    assert.equal((await f.inspectPhoto(bad)).level,'invalid');
    assert.equal(f.odReferenceSignatures.has(bad),false);
    assert.equal((await f.inspectPhoto(unusable)).level,'warn');
    assert.equal(f.odReferenceSignatures.has(unusable),false);
  });
}
test('iPhone web and Android wrappers are byte-identical',()=>{const source=fs.readFileSync(paths[2]);for(const p of paths.slice(3))assert.deepEqual(fs.readFileSync(p),source)});

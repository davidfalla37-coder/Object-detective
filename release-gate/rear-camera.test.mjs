// Run from repo root with node --test release-gate/rear-camera.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

for (const prefix of ['', 'editions/pro/', 'editions/ios/']) {
  const src = prefix + 'app/src/main/';
  test((prefix || 'Free') + ' Android wrapper requests rear capture every launch', () => {
    const kt = readFileSync(src + 'java/com/objectdetective/app/MainActivity.kt','utf8');
    const block = kt.split('val cameraIntent = Intent(MediaStore.ACTION_IMAGE_CAPTURE).apply {')[1].split('startActivityForResult(cameraIntent, FILE_REQUEST_CODE)')[0];
    assert.match(block,/putExtra\("android.intent.extras.CAMERA_FACING", 0\)/);
    assert.match(block,/putExtra\("android.intent.extra.USE_FRONT_CAMERA", false\)/);
    assert.match(block,/putExtra\(MediaStore.EXTRA_OUTPUT, cameraUri\)/);
    assert.match(block,/FLAG_GRANT_WRITE_URI_PERMISSION/);
    assert.match(kt,/Intent\(Intent.ACTION_GET_CONTENT\)/);
  });
  const pages = [src+'assets/index-2.html'];
  if (prefix === 'editions/ios/') pages.push(prefix+'index.html',src+'assets/index.html');
  for (const path of pages) {
    const html = readFileSync(path,'utf8');
    const limit = prefix === 'editions/pro/' ? 15 : 5;
    test(path+' rear input and repeat capture', () => {
      assert.match(html,/<input id="camera-file"[^>]*capture="environment"/);
      assert.match(html,/const cameraFile=document.getElementById\('camera-file'\)/);
      assert.match(html,/takePhoto.onclick=openCamera/);
      let opens = 0;
      const ctx = {takePhoto:{disabled:false},activeInvestigation:false,selectedFiles:[],PRO_PHOTO_LIMIT:limit,
        cameraFile:{value:'previous',click(){assert.equal(this.value,'');opens++;}}};
      vm.runInNewContext(html.match(/function openCamera\(\)[^]*?\n\}/)[0],ctx);
      ctx.openCamera();
      ctx.cameraFile.value='old';
      ctx.selectedFiles.length=limit-1;
      ctx.openCamera();
      assert.equal(opens,2);
      ctx.selectedFiles.length=limit;
      ctx.openCamera();
      ctx.selectedFiles.length=0;
      ctx.activeInvestigation=true;
      ctx.openCamera();
      assert.equal(opens,2);
    });
  }
}

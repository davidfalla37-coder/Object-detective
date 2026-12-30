import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
// Source-level regression, not evidence of physical lens selection.
function cases(sources) {
  const checks=[];
  function check(label,condition){checks.push({label,pass:!!condition});}
  const nativePaths=Object.keys(sources).filter(p=>p.endsWith("MainActivity.kt"));
  const webPaths=Object.keys(sources).filter(p=>p.endsWith(".html"));
  for(const p of nativePaths){
    const s=sources[p];
    const capture=s.match(/val cameraIntent = Intent\(MediaStore\.ACTION_IMAGE_CAPTURE\)\.apply \{([\s\S]*?)\n\s*\}/)?.[1]||"";
    const gallery=s.match(/val galleryIntent = Intent\(Intent\.ACTION_GET_CONTENT\)\.apply \{([\s\S]*?)\n\s*\}/)?.[1]||"";
    check(p+" rear preference",/putExtra\("android\.intent\.extras\.CAMERA_FACING", 0\)/.test(capture)&&/putExtra\("android\.intent\.extra\.USE_FRONT_CAMERA", false\)/.test(capture)&&/putExtra\("camerafacing", "back"\)/.test(capture));
    check(p+" original image output and URI permissions retained",/putExtra\(MediaStore\.EXTRA_OUTPUT, cameraUri\)/.test(capture)&&capture.includes("FLAG_GRANT_READ_URI_PERMISSION")&&capture.includes("FLAG_GRANT_WRITE_URI_PERMISSION"));
    check(p+" gallery retains multiple selection without camera hints",gallery.includes("EXTRA_ALLOW_MULTIPLE")&&!/CAMERA_FACING|USE_FRONT_CAMERA|camerafacing/.test(gallery));
    check(p+" chooser invokes camera only when capture enabled",/if \(captureEnabled\) \{[\s\S]*?startActivityForResult\(cameraIntent, FILE_REQUEST_CODE\)\s*\} else \{/.test(s));
  }
  for(const p of webPaths){
    const s=sources[p];
    check(p+" investigation requests outward-facing lens",/<input\b[^>]*id="camera-file"[^>]*capture="environment"[^>]*>/.test(s));
    check(p+" opens photo input, not gallery",/function openCamera\(\)\{[\s\S]*?cameraFile\.value='';\s*cameraFile\.click\(\);/.test(s)&&s.includes("takePhoto.onclick=openCamera;"));
    check(p+" gallery does not request camera",/<input\b[^>]*id="gallery-file"[^>]*>/.test(s)&&!/<input\b[^>]*id="gallery-file"[^>]*capture=/.test(s));
  }
  check("Pro repair camera requests outward-facing lens",/<input\b[^>]*id="pro-repair-camera-file"[^>]*capture="environment"[^>]*>/.test(sources["editions/pro/app/src/main/assets/index-2.html"]));
  check("iPhone wrapper entrypoints stay identical to iPhone web",sources["editions/ios/index.html"]===sources["editions/ios/app/src/main/assets/index.html"]&&sources["editions/ios/index.html"]===sources["editions/ios/app/src/main/assets/index-2.html"]);
  return checks;
}
const paths=[
  "app/src/main/java/com/objectdetective/app/MainActivity.kt",
  "editions/pro/app/src/main/java/com/objectdetective/app/MainActivity.kt",
  "editions/ios/app/src/main/java/com/objectdetective/app/MainActivity.kt",
  "app/src/main/assets/index-2.html",
  "editions/pro/app/src/main/assets/index-2.html",
  "editions/ios/index.html",
  "editions/ios/app/src/main/assets/index.html",
  "editions/ios/app/src/main/assets/index-2.html"
];
const sources=Object.fromEntries(paths.map(p=>[p,fs.readFileSync(p,'utf8')]));
for(const {label,pass} of cases(sources))test(label,()=>assert.equal(pass,true));

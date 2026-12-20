#!/usr/bin/env python3
"""Derive iPhone web test from reviewed Free source; no deploy or build.

Usage: python sync-iphone-web.py <patched Free index-2.html> <iPhone index.html>
Copy the same patched Free source to the iPhone comparison APK's Android asset
only when its next controlled candidate is authorised. Keep manifest/icon from
ios-web-test; the browser document is not a native iOS application.
"""
import sys
from pathlib import Path

def sync(free):
    # Fail rather than silently generate a dated or partly adapted app.
    def once(old, new):
        nonlocal free
        if free.count(old) != 1:
            raise ValueError(f"Expected one exact shared-source anchor: {old[:100]}")
        free = free.replace(old, new, 1)

    once('<title>Object Detective</title>', '''<title>Object Detective — iPhone Test</title>
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" type="image/svg+xml" href="object-detective-icon.svg">
<link rel="apple-touch-icon" href="object-detective-icon.svg">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Object Detective">
<meta name="theme-color" content="#07101f">''')
    once('> PREVIEW BUILD</span>', '> IPHONE TEST</span>')
    once('<div class="feedback-status" id="feedback-status" role="status"></div>', '''<button class="secondary" type="button" id="share-confirmed-feedback">Share test result with developer</button>
      <p>Choose a messaging app and send the report to your tester contact. No photographs are attached.</p>
      <div class="feedback-status" id="feedback-status" role="status"></div>''')
    once("document.getElementById('share-correction').onclick=", """document.getElementById('share-confirmed-feedback').onclick=()=>shareFeedback(feedbackText('test result','Tester assessment: '+(currentFeedbackData?.user_confirmed_result?'Confirmed correct':'Not yet confirmed')),'feedback-status');
document.getElementById('share-correction').onclick=""")
    once("'App version: 1.29'", "'iPhone test source: Free parity'")
    once('Actual prices, renewal terms and eligibility will be supplied by Google Play before purchase.', 'Actual prices, renewal terms and eligibility must be confirmed before purchase.')
    once('<a class="link-button" href="https://play.google.com/store/account/subscriptions" target="_blank" rel="noopener noreferrer">Manage Google Play subscriptions</a>', '')
    once('<a class="link-button" id="rate-app" href="https://play.google.com/store/apps/details?id=com.objectdetective.app" rel="noopener">Open Object Detective on Google Play</a>', '')
    once('<p class="photo-guide">The Play Store rating option depends on the app and testing track available to your account.</p>', '')
    once('if(window.AndroidPlayCatalogue&&typeof window.AndroidPlayCatalogue.showPlans==="function")window.AndroidPlayCatalogue.showPlans();\n    else document.getElementById("od-plan-status").textContent="Google Play plan information is unavailable in this build. Free remains available; no payment has been taken.";', 'document.getElementById("od-plan-status").textContent="Pro subscriptions are not enabled in this iPhone test. Free remains available; no payment has been taken.";')
    # Portable barcode JSON requests; Safari may not expose AbortSignal.timeout.
    once('const response=await fetch("https://kscnivjkldtssskwhsfk.supabase.co/functions/v1/lookup-barcode-preview",{method:"POST",headers:{"Content-Type":"application/json"},signal:AbortSignal.timeout(12000),body:JSON.stringify({code,format:lookupFormat,mode:"extras",needImage:!existing})});\n      const extra=response.ok?await response.json():null;', 'const response=await refFetch("https://kscnivjkldtssskwhsfk.supabase.co/functions/v1/lookup-barcode-preview",12000,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({code,format:lookupFormat,mode:"extras",needImage:!existing})});\n      const extra=response.payload;')
    once('const response=await fetch("https://kscnivjkldtssskwhsfk.supabase.co/functions/v1/lookup-barcode-preview",{\n        method:"POST",headers:{"Content-Type":"application/json"},signal:AbortSignal.timeout(20000),body:JSON.stringify({code,format:lookupFormat})\n      });\n      const data=await response.json().catch(()=>({}));', 'const response=await refFetch("https://kscnivjkldtssskwhsfk.supabase.co/functions/v1/lookup-barcode-preview",20000,{\n        method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({code,format:lookupFormat})\n      });\n      const data=response.payload||{};')
    once('<button class="primary" id="open-scanner" type="button" style="width:100%">▦ Scan QR code or barcode</button>', '''<button class="primary" id="open-scanner" type="button" style="width:100%">▦ Scan QR code or barcode</button>
    <input id="od-web-barcode-file" type="file" accept="image/*" capture="environment" hidden>''')
    once('}else window.onNativeBarcodeError("The scanner is unavailable in this browser.");', '''}else if(typeof window.BarcodeDetector==="function"){
      scannerEl("od-web-barcode-file").value="";
      scannerEl("od-web-barcode-file").click();
    }else window.onNativeBarcodeError("Camera barcode scanning is not supported by this browser.");''')
    once('  scannerEl("scanner-open-qr").addEventListener("click",()=>{', '''  // Read one unambiguous decoded code, not a guessed identity. Feature-detect
  // the browser API; unsupported browsers retain manual entry and photo fallback.
  function odSelectWebBarcode(hits){
    const allowed=new Set(["QR_CODE","EAN_13","EAN_8","UPC_A","UPC_E","CODE_128","CODE_39","CODE_93","ITF","DATA_MATRIX","PDF417","AZTEC","CODABAR"]);
    const matches=new Map();
    for(const hit of Array.isArray(hits)?hits:[]){
      const value=typeof hit?.rawValue==="string"?hit.rawValue.trim():"";
      const format=String(hit?.format||"").toUpperCase();
      if(value&&value.length<=4096&&allowed.has(format))matches.set(format+"\\n"+value,{value,format});
    }
    return matches.size===1?[...matches.values()][0]:null;
  }
  scannerEl("od-web-barcode-file").addEventListener("change",async event=>{
    const file=event.target.files?.[0];if(!file)return;
    const generation=++barcodeLookupGeneration;
    scannerState.value="";scannerState.format="";scannerState.isQr=false;scannerState.isUrl=false;
    scannerEl("scanner-result").classList.add("hidden");scannerEl("scanner-product-details").classList.add("hidden");
    scannerEl("scanner-search-product").disabled=false;
    scannerEl("scanner-status").textContent="Reading barcode photograph…";
    let url="";
    try{
      if(file.size>20*1024*1024||!/^image\\//i.test(file.type))throw Error("Choose an image under 20 MB.");
      url=URL.createObjectURL(file);
      const image=new Image();
      await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;image.src=url;});
      const detector=new window.BarcodeDetector();
      const hit=odSelectWebBarcode(await detector.detect(image));
      if(generation!==barcodeLookupGeneration)return;
      if(hit)window.onNativeBarcodeScanned(hit.value,hit.format);
      else window.onNativeBarcodeError("No single clear barcode was detected. Photograph one code or enter its printed number.");
    }catch{
      if(generation===barcodeLookupGeneration)window.onNativeBarcodeError("Unable to read the barcode photograph.");
    }finally{if(url)URL.revokeObjectURL(url);}
  });
  scannerEl("scanner-open-qr").addEventListener("click",()=>{''')
    return free

if __name__ == '__main__':
    if len(sys.argv)!=3: raise SystemExit(__doc__)
    src,dst=map(Path,sys.argv[1:])
    dst.write_text(sync(src.read_text()),encoding="utf-8")

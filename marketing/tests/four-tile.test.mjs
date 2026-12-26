import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {createRequire} from "node:module";
const {chromium}=createRequire(import.meta.url)("playwright");
const root=process.cwd(),origin="https://od-marketing-qa.invalid";
const types={".html":"text/html",".js":"text/javascript",".css":"text/css",".jpg":"image/jpeg",".webp":"image/webp",".xml":"application/xml"};
const browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
try{
 for(const width of [320,390,768,1440]){
  const context=await browser.newContext({viewport:{width,height:844},isMobile:width<500,hasTouch:width<500});
  await context.addInitScript(()=>{
   window.__shareRecords=[];
   Object.defineProperty(navigator,"share",{configurable:true,value:async value=>{window.__shareRecords.push(value);}});
  });
  const page=await context.newPage();const outside=[];
  await page.route("**/*",async route=>{
   const u=new URL(route.request().url());
   if(u.origin!==origin){outside.push(u.href);return route.abort();}
   const file=path.resolve(root,"."+ (u.pathname==="/" ? "/index.html":u.pathname));
   if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return route.fulfill({status:404,body:"not found"});
   return route.fulfill({contentType:types[path.extname(file)]||"application/octet-stream",body:fs.readFileSync(file)});
  });
  await page.goto(origin+"/",{waitUntil:"load"});
  assert.equal((await page.locator("h1").innerText()).trim(),"What is that thing?");
  assert.equal(await page.locator(".case").count(),3);
  assert.equal(await page.locator(".challenge-grid>article").count(),4);
  for(const img of await page.locator("img").all()){await img.scrollIntoViewIfNeeded();await img.evaluate(i=>i.decode());}
  assert.ok(await page.locator("img").evaluateAll(images=>images.every(i=>i.complete&&i.naturalWidth>0)));
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
  assert.ok(await page.locator(".answers button").evaluateAll(xs=>xs.every(x=>x.getBoundingClientRect().height>=44)));
  for(const link of await page.locator("[data-play-source]").evaluateAll(xs=>xs.map(x=>x.href))){
   const u=new URL(link);assert.equal(u.hostname,"play.google.com");assert.equal(u.searchParams.get("id"),"com.objectdetective.app");
   assert.match(u.searchParams.get("referrer"),/utm_campaign=mystery_challenge/);
  }
  const rects=await page.locator(".challenge-grid>article").evaluateAll(xs=>xs.map(x=>{const r=x.getBoundingClientRect();return {x:r.x,top:r.top+scrollY,bottom:r.bottom+scrollY,right:r.right}}));
  if(width<=850){assert.ok(Math.abs(rects[0].top-rects[1].top)<1&&rects[2].top>rects[0].bottom&&Math.abs(rects[2].top-rects[3].top)<1,"two-by-two layout")}
  else{assert.ok(rects.every(r=>Math.abs(r.top-rects[0].top)<1),"one compact row")}
  assert.ok(Math.max(...rects.map(r=>r.bottom))<=844,"all four unplayed tiles fit an 844px tall viewport: width "+width+" bottom "+Math.max(...rects.map(r=>r.bottom)));
  assert.ok(rects.every((r,i)=>rects.every((s,j)=>i===j||r.right<=s.x+1||s.right<=r.x+1||r.bottom<=s.top+1||s.bottom<=r.top+1)),"no overlapping tiles");
  const matches=await page.locator(".case").evaluateAll(cards=>cards.every(card=>{
   const photo=card.querySelector(".case-photo").getBoundingClientRect(),img=card.querySelector(".case-photo img").getBoundingClientRect(),buttons=card.querySelector(".answers").getBoundingClientRect();
   return img.bottom<=photo.bottom+1&&photo.bottom<=buttons.top;
  }));assert.ok(matches);
  await page.locator('[data-guess="multimeter"]').click();await page.locator('[data-guess="clamp"]').click();await page.locator('[data-guess="sewing"]').click();
  assert.equal(await page.locator("#progress").textContent(),"You got 2 of 3 right!");
  assert.equal(await page.locator(".answer:visible").count(),3);
  assert.equal(await page.locator(".answers button:disabled").count(),9);
  assert.equal(await page.locator(".case .correct").count(),3);
  assert.equal(await page.locator(".case .incorrect").count(),1);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
  await page.locator("#share").click();const shared=await page.evaluate(()=>window.__shareRecords);
  assert.equal(shared.length,1);assert.match(shared[0].text,/2\/3/);
  assert.equal(shared[0].url,"https://davidfalla37-coder.github.io/Object-detective/");
  await page.locator("#reset").click();assert.equal(await page.locator("#progress").textContent(),"0 of 3 answered");
  assert.equal(await page.locator(".answer:visible").count(),0);
  assert.equal(await page.locator(".answers button:enabled").count(),9);
  const guideLinks=await page.locator("nav.guides a").evaluateAll(xs=>xs.map(x=>x.getAttribute("href")));
  assert.equal(guideLinks.length,3);
  for(const href of guideLinks){
   await page.goto(origin+"/"+href,{waitUntil:"load"});
   assert.ok(await page.locator("h1").innerText());
   assert.ok(await page.locator("main h2").count()>=3);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
   for(const link of await page.locator('a[href*="play.google.com"]').evaluateAll(xs=>xs.map(x=>x.href))){
    const u=new URL(link);assert.equal(u.searchParams.get("id"),"com.objectdetective.app");assert.match(u.searchParams.get("referrer"),/utm_campaign=identification_guides/);
   }
   assert.ok((await page.locator('link[rel="canonical"]').getAttribute("href")).endsWith(href));
  }
  assert.deepEqual(outside,[]);
  console.log("FOUR_TILE_PASS",width,"grid bottom",Math.round(Math.max(...rects.map(r=>r.bottom))),"all four tiles, real photos, quiz, tagged links and three guides");
  await context.close();
 }
}catch(error){
 process.stderr.write("::error title=Four tile acceptance::"+String(error?.stack||error).replaceAll("%","%25").replaceAll("\n","%0A").replaceAll("\r","%0D")+"\n");
 throw error;
}finally{await browser.close();}

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {createRequire} from "node:module";
const {chromium}=createRequire(import.meta.url)("playwright");
const root=process.cwd(),origin="https://od-marketing-qa.invalid";
const types={".html":"text/html",".js":"text/javascript",".css":"text/css",".jpg":"image/jpeg",".webp":"image/webp"};
const browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
try{
 for(const width of [390,1440]){
  const context=await browser.newContext({viewport:{width,height:844},isMobile:width<500,hasTouch:width<500});
  await context.addInitScript(()=>{
   window.__shareRecords=[];
   Object.defineProperty(navigator,"share",{configurable:true,value:async value=>{window.__shareRecords.push(value);}});
  });
  const page=await context.newPage();const outside=[];
  await page.route("**/*",async route=>{
   const u=new URL(route.request().url());
   if(u.origin!==origin){outside.push(u.href);return route.abort();}
   const file=path.resolve(root,"."+ (u.pathname==="/"?"/index.html":u.pathname));
   if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return route.fulfill({status:404,body:"not found"});
   return route.fulfill({contentType:types[path.extname(file)]||"application/octet-stream",body:fs.readFileSync(file)});
  });
  await page.goto(origin+"/",{waitUntil:"load"});
  assert.equal((await page.locator("h1").innerText()).replace(/\s+/g," ").trim(),"What is that thing?","hero heading");
  assert.equal(await page.locator(".case").count(),3);
  for(const img of await page.locator("img").all()){await img.scrollIntoViewIfNeeded();await img.evaluate(i=>i.decode());}
  assert.equal(await page.locator("img").evaluateAll(images=>images.every(i=>i.complete&&i.naturalWidth>0)),true);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
  assert.ok(await page.locator(".case").evaluateAll(cards=>cards.every(card=>{
   const image=card.querySelector(".case-photo img").getBoundingClientRect(),photo=card.querySelector(".case-photo").getBoundingClientRect(),buttons=card.querySelector(".answers").getBoundingClientRect();
   return image.bottom<=photo.bottom+1&&photo.bottom<=buttons.top;
  })));
  for(const link of await page.locator("[data-play-source]").evaluateAll(xs=>xs.map(x=>x.href))){
   const u=new URL(link);assert.equal(u.hostname,"play.google.com");assert.equal(u.searchParams.get("id"),"com.objectdetective.app");assert.match(u.searchParams.get("referrer"),/utm_campaign=mystery_challenge/);
  }
  await page.locator('[data-guess="multimeter"]').click();
  await page.locator('[data-guess="clamp"]').click();
  await page.locator('[data-guess="sewing"]').click();
  assert.equal(await page.locator("#progress").textContent(),"You got 2 of 3 right!");
  assert.equal(await page.locator(".answer:visible").count(),3);
  assert.equal(await page.locator(".answers button:disabled").count(),9);
  assert.equal(await page.locator(".case .correct").count(),3);
  assert.equal(await page.locator(".case .incorrect").count(),1);
  await page.locator("#share").click();
  const shared=await page.evaluate(()=>window.__shareRecords);
  assert.equal(shared.length,1);assert.match(shared[0].text,/2\/3/);assert.equal(shared[0].url,"https://davidfalla37-coder.github.io/Object-detective/");
  await page.locator("#reset").click();assert.equal(await page.locator("#progress").textContent(),"0 of 3 answered");
  assert.equal(await page.locator(".answer:visible").count(),0);
  assert.equal(await page.locator(".answers button:enabled").count(),9);
  assert.deepEqual(outside,[]);
  await context.close();
  console.log("PASS real photo rendering, score, share, reset, install links, no outside requests, no horizontal overflow",width);
 }
}finally{await browser.close();}

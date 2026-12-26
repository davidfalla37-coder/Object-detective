import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {createRequire} from "node:module";
const {chromium}=createRequire(import.meta.url)("playwright");
const root=process.cwd(),origin="https://od-pocketsite.invalid";
const types={".html":"text/html",".js":"application/javascript",".css":"text/css",".jpg":"image/jpeg",".webp":"image/webp",".xml":"application/xml"};
const executablePath=process.env.OD_CHROMIUM||undefined;
const browser=await chromium.launch({headless:true,executablePath,args:["--no-sandbox"]});
try{
 for(const [width,height] of [[320,568],[360,600],[390,650],[412,720],[768,844],[1440,900]]){
  const context=await browser.newContext({viewport:{width,height},isMobile:width<500,hasTouch:width<500,colorScheme:"dark",deviceScaleFactor:1});
  await context.addInitScript(()=>{window.__shares=[];Object.defineProperty(navigator,"share",{configurable:true,value:async value=>window.__shares.push(value)});});
  const page=await context.newPage(),outside=[],errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route("**/*",async route=>{
   const u=new URL(route.request().url());
   if(u.origin!==origin){outside.push(u.href);return route.abort();}
   const file=path.resolve(root,"."+(u.pathname==="/"?"/index.html":u.pathname));
   if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return route.fulfill({status:404,body:"not found"});
   return route.fulfill({contentType:types[path.extname(file)]||"application/octet-stream",body:fs.readFileSync(file)});
  });
  await page.goto(origin+"/",{waitUntil:"load"});
  assert.equal(await page.locator(".challenge-grid>.tile").count(),4);
  assert.equal(await page.locator(".answers:visible").count(),0);
  const dims=await page.evaluate(()=>({vw:innerWidth,doc:document.documentElement.scrollWidth,gridBottom:document.querySelector(".challenge-grid").getBoundingClientRect().bottom,shareBottom:document.querySelector("#share").getBoundingClientRect().bottom,cols:getComputedStyle(document.querySelector(".challenge-grid")).gridTemplateColumns,tiles:[...document.querySelectorAll(".challenge-grid>.tile")].map(x=>({w:x.getBoundingClientRect().width,h:x.getBoundingClientRect().height})),visiblePhotos:[...document.querySelectorAll(".challenge-grid img")].every(x=>x.complete&&x.naturalWidth>0)}));
  console.log("POCKET_DIMENSIONS",width,height,JSON.stringify(dims));
  assert.equal(dims.visiblePhotos,true);
  assert.ok(dims.doc<=width,"horizontal overflow");
  assert.ok(dims.gridBottom<=height,"all four tiles must fit the initial viewport");
  assert.ok(dims.shareBottom<=height,"share must fit the initial viewport");
  assert.equal(dims.cols.split(" ").length,width<621?2:4);
  if(width<500)assert.ok(dims.tiles.every(t=>t.h<=180),"phone tiles must not exceed 180px");
  assert.ok(await page.locator(".challenge-grid>.tile,#share").evaluateAll(xs=>xs.every(x=>x.getBoundingClientRect().height>=44)));
  if(process.env.OD_SCREENSHOTS)await page.screenshot({path:path.join(process.env.OD_SCREENSHOTS,"pocket-"+width+".png")});
  for(const link of await page.locator("[data-play-source]").evaluateAll(xs=>xs.map(x=>x.href))){
    const u=new URL(link);assert.equal(u.hostname,"play.google.com");assert.equal(u.searchParams.get("id"),"com.objectdetective.app");assert.match(u.searchParams.get("referrer"),/utm_campaign=mystery_challenge/);
  }
  for(const [i,guess] of [[1,"multimeter"],[2,"clamp"],[3,"sewing"]]){
    const tile=page.locator('[data-case="'+i+'"]'),dialog=page.locator('#case-'+i);
    await tile.click();assert.equal(await dialog.evaluate(el=>el.open),true);assert.equal(await page.locator("dialog[open]").count(),1);
    const d=await dialog.boundingBox();assert.ok(d.y>=0&&d.y+d.height<=height+1,"dialog must fit viewport");
    assert.ok(await dialog.locator(".answers button").evaluateAll(xs=>xs.every(x=>x.getBoundingClientRect().height>=44)));
    if(process.env.OD_SCREENSHOTS&&width===360&&i===1)await page.screenshot({path:path.join(process.env.OD_SCREENSHOTS,"pocket-question.png")});
    await dialog.locator('[data-guess="'+guess+'"]').click();assert.equal(await dialog.locator(".answer").isVisible(),true);
    assert.equal(await dialog.locator(".answers button:disabled").count(),3);
    await dialog.locator(".done").click();assert.equal(await dialog.evaluate(el=>el.open),false);
    assert.equal(await tile.evaluate(el=>document.activeElement===el),true);
  }
  assert.equal(await page.locator("#progress").textContent(),"You got 2 of 3 right!");
  await page.locator("#share").click();const shared=await page.evaluate(()=>window.__shares);
  assert.equal(shared.length,1);assert.match(shared[0].text,/2\/3/);assert.equal(shared[0].url,"https://davidfalla37-coder.github.io/Object-detective/");
  await page.locator("#reset").click();assert.equal(await page.locator("#progress").textContent(),"0 of 3 answered");
  await page.locator('[data-case="1"]').click();assert.equal(await page.locator('#case-1 .answers button:enabled').count(),3);await page.locator("#case-1 .close-dialog").click();
  await page.locator(".info details").first().locator("summary").click();assert.equal(await page.locator("nav[aria-label='Identification guides'] a:visible").count(),3);
  await page.locator(".photo-credits summary").click();assert.equal(await page.locator(".photo-credits li:visible").count(),3);
  assert.deepEqual(outside,[]);assert.deepEqual(errors,[]);
  await context.close();
  console.log("PASS",width,height,"initial layout, quiz dialog, correct/wrong answers, score, close/focus, share/reset, guide and credits links");
 }
}finally{await browser.close();}

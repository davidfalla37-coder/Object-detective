const { chromium } = require('playwright');
const {test} = require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const directory=process.env.OD_PRICING_CANDIDATE || path.join(__dirname,'candidate');
const price='Planned UK pricing: £7.99 monthly or £69.99 annually.';
const phone={width:393,height:852};
const launch=()=>chromium.launch({headless:true,...(process.env.OD_CHROMIUM ? {executablePath:process.env.OD_CHROMIUM} : {}),args:['--no-sandbox']});
async function open(browser,tier,hasBridge) {
 const context=await browser.newContext({viewport:phone,isMobile:true,hasTouch:true,deviceScaleFactor:2});
 const source=fs.readFileSync(path.join(directory,tier+'.html'),'utf8');
 await context.route('**/*',async route=>{
   const url=new URL(route.request().url());
   if(url.hostname==='od-pricing.test'&&url.pathname==='/')return route.fulfill({contentType:'text/html',body:source});
   return route.fulfill({status:200,json:{},headers:{'access-control-allow-origin':'*'}});
 });
 await context.addInitScript(({hasBridge})=>{
   localStorage.setItem('object-detective-guide-complete-v1','yes');
   window.odTestPlanCalls=0;
   if(hasBridge) window.AndroidPlayCatalogue={showPlans(){window.odTestPlanCalls++}};
 },{hasBridge});
 const page=await context.newPage();
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto('https://od-pricing.test/',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>typeof window.odShowScreen==='function');
 return {context,page,errors};
}
async function verifyCommon(page){
 const visible=page.locator('.od-screen.active');
 assert.ok(await visible.count()===1);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),true,'no horizontal overflow');
}
for(const [tier,hasBridge] of [['free',true],['free',false],['ios',false],['pro',true],['pro',false]])test(tier+' — mobile price and explicit plan opt-in '+(hasBridge?'with mock bridge':'without bridge'),{timeout:30000},async()=>{
 const browser=await launch();
 try{
 const {page,errors,context}=await open(browser,tier,hasBridge);
 const html=fs.readFileSync(path.join(directory,tier+'.html'),'utf8');
 assert.ok(html.includes(price)); assert.ok(!html.includes('£4.99 monthly'));assert.ok(!html.includes('£39.99 annually'));
 assert.equal(await page.evaluate(()=>window.odTestPlanCalls),0,'no automatic checkout');
 if(tier==='pro'){
   await page.locator('button[data-page=settings]').click();
   assert.match(await page.locator('#od-pro-planned-price').innerText(),/£7\.99 monthly or £69\.99 annually/);
   assert.ok(await page.locator('#founding-verify').isVisible(),'founding lifetime restore retained');
   await page.locator('#od-pro-settings-plans').click();
   if(hasBridge)assert.equal(await page.evaluate(()=>window.odTestPlanCalls),1);
   else assert.match(await page.locator('#od-pro-plan-status').innerText(),/No payment has been taken/);
 }else{
   const upgrade=page.locator('#od-home-pro');
   assert.ok(await upgrade.isVisible());assert.match(await upgrade.innerText(),/Upgrade to Pro/);
   await upgrade.click();
   assert.ok(await page.locator('#od-plan-choice').isVisible());
   assert.match(await page.locator('#od-plan-choice').innerText(),/£7\.99 monthly or £69\.99 annually/);
   assert.equal(await page.evaluate(()=>window.odTestPlanCalls),0,'navigation alone does not start plan call');
   await page.locator('#od-view-pro-plans').click();
   if(hasBridge)assert.equal(await page.evaluate(()=>window.odTestPlanCalls),1);
   else assert.match(await page.locator('#od-plan-status').innerText(),/no payment has been taken/i);
   await page.locator('#od-continue-free').click();
   assert.ok(await page.locator('#od-start-investigation').isVisible());
   await page.locator('#od-start-investigation').click();
   assert.ok(await page.locator('#identify').isVisible(),'Free investigation still available');
 }
 await verifyCommon(page);
 assert.deepEqual(errors,[],'no in-page JavaScript exceptions');
 await context.close();
 }finally{await browser.close()}
});

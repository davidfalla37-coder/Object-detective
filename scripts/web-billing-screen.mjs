import {chromium} from 'playwright';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome'});
try{
for(const path of ["editions/ios/app/src/main/assets/index-2.html","editions/ios/index.html","editions/ios/app/src/main/assets/index.html"]){
 for(const enabled of [false,true]){
 let html=readFileSync(path,'utf8'),reply,calls=0;
 if(enabled)html=html.replace('</head>','<meta name="od-web-account" content="enabled"></head>');
 const page=await browser.newPage({viewport:{width:375,height:812}});
 await page.route('**/*',route=>{
    const r=route.request();
    if(r.url()==='https://od-test.local/')return route.fulfill({contentType:'text/html',body:html});
    if(r.url()==='https://od-test.local/api/plan/status'&&r.method()==='POST'&&!r.postData()){
       calls++;return route.fulfill(reply);
    }
    return route.abort();
 });
 await page.addInitScript(()=>localStorage.setItem('object-detective-guide-complete-v1','yes'));
 await page.goto('https://od-test.local/');
 await page.evaluate(()=>window.odShowScreen('settings'));
 await page.locator('#od-view-pro-plans').click({timeout:3000});
 assert.ok((await page.locator('#od-web-plans').innerText()).includes('£25.89'));
 assert.equal(await page.locator('#od-web-status').isVisible(),enabled);
 assert.equal(calls,0);
 if(enabled){
 for(const [status,tier,expected] of [[200,'pro','active Pro'],[401,'pro','Sign in'],[200,'complimentary','complimentary'],[200,'free','Free access'],[403,'pro','Do not buy again'],[503,'pro','Could not verify'],[200,'invalid','Could not verify']]){
   reply={status,json:{tier,validUntil:new Date(Date.now()+50000).toISOString()}};
   await page.locator('#od-web-status').click({timeout:3000});
   await page.waitForFunction(s=>document.querySelector('#od-plan-status').textContent.includes(s),expected,{timeout:4000});
 }
 assert.equal(calls,7);
 }
 console.log('PLAN PASS',path,enabled);
 await page.close();
 }
}
}finally{await browser.close()}

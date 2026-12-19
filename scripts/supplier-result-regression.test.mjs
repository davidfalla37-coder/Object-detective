import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const html=fs.readFileSync('app/src/main/assets/index-2.html','utf8');
const between=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i+1);assert.ok(i>=0&&j>i,a);return html.slice(i,j)};
const nodes=new Map();
function node(id=''){
 if(!nodes.has(id))nodes.set(id,{hidden:false,classes:new Set(),children:[],classList:{toggle(name,flag){const c=nodes.get(id).classes;flag?c.add(name):c.delete(name);}},replaceChildren(){this.children=[]},appendChild(el){this.children.push(el)}});
 return nodes.get(id);
}
const document={getElementById:node,createElement:()=>({})};
const f=vm.runInNewContext(between('function refWords(','async function searchReferenceCatalogue(')+'\n'+between('function odResultSummary(','function odCompactValue(')+'\n'+between('function odToyCategory(','function buildShopSearchTerms(')+'\n'+between('function isWholeVehicleResult(','function buildVehicleSearchTerms(')+'\n({odResultSummary,odSupplierSearchPlan,odMarketplaceVisibility,odIsVehiclePart,odMotorcyclePart,isWholeVehicleResult,odRenderSupplierSearch})',{URL,usefulText:v=>typeof v==='string'?v:'',document});
test('battery installation detail is short, original evidence retained, no stop-start guess',()=>{
 const raw='Renault Hi-Life car starter battery with installed hold-down and terminal wiring';
 assert.equal(f.odResultSummary({object:raw}).text,'Renault Hi-Life car starter battery');
 assert.equal(f.odResultSummary({object:raw}).full,raw);
 assert.equal(f.odResultSummary({object:'Renault Hi-Life stop-start battery installed in tray'}).text,'Renault Hi-Life stop-start battery');
 assert.equal(f.odResultSummary({object:'Sony DualSense controller with microphone'}).text,'Sony DualSense controller with microphone');
});
test('vehicle part has one shopping area and clears the hidden general supplier list',()=>{
 const battery={object:'Renault Hi-Life car starter battery with installed hold-down and terminal wiring',brand:'Renault'};
 f.odRenderSupplierSearch({object:'Bosch cordless drill'},'Bosch drill');
 assert.ok(node('od-specialist-shops').children.length>0);
 assert.equal(f.odIsVehiclePart(battery),true);
 f.odRenderSupplierSearch(battery,'Renault battery');
 assert.equal(node('od-specialist-shops').children.length,0);
 assert.equal(node('od-specialist-shops').hidden,true);
 assert.equal(node('shop-etsy').classes.has('hidden'),true);
 assert.equal(node('shop-vinted').classes.has('hidden'),true);
 assert.match(html,/classList\.toggle\('hidden',isVehiclePart\|\|\(!query&&!isWholeVehicle\)\)/);
 assert.match(html,/classList\.toggle\("hidden",part\|\|\(!rawQuery&&!whole\)\)/);
});
test('part, accessory, toy, and whole vehicle routing does not cross categories',()=>{
 for(const object of ['car battery charger','car floor mat','car key','car mobile phone holder','car dash cam','car polish','Hot Wheels model car','car battery terminal','car tyre'])assert.equal(f.isWholeVehicleResult({object}),false,object);
 assert.equal(f.isWholeVehicleResult({object:'Renault Megane car'}),true);
 assert.equal(f.odIsVehiclePart({object:'LEGO Technic sports car',is_vehicle_part:true}),false);
 assert.equal(f.odMotorcyclePart({object:'motorcycle oil filter',is_vehicle_part:true}),true);
 assert.equal(f.odMotorcyclePart({object:'car brake disc',is_vehicle_part:true}),false);
});
test('specialist suppliers and marketplace visibility work across multiple object types and successive investigations',()=>{
 for(const [object,want] of [['Sony DualSense controller','Currys'],['Ryobi drill','Screwfix'],['washing machine','AO'],['LEGO toy','Smyths Toys'],['Omron proximity sensor','RS'],['wristwatch','Watch Shop'],['gold necklace','H. Samuel'],['novel book','Waterstones'],['garden lawnmower','B&Q'],['sofa','Dunelm'],['guitar','Gear4music']]){
  f.odRenderSupplierSearch({object},object);
  const links=node('od-specialist-shops').children;
  assert.ok(links.some(a=>a.textContent===want),object);
  assert.equal(new Set(links.map(a=>a.textContent)).size,links.length);
 }
 f.odRenderSupplierSearch({object:'vintage necklace'},'vintage necklace');
 assert.equal(node('shop-etsy').classes.has('hidden'),false);
 f.odRenderSupplierSearch({object:'denim jeans'},'denim jeans');
 assert.equal(node('shop-etsy').classes.has('hidden'),true);
 assert.equal(node('shop-vinted').classes.has('hidden'),false);
 f.odRenderSupplierSearch({object:'Sony controller'},'Sony controller');
 assert.equal(node('shop-vinted').classes.has('hidden'),true);
 f.odRenderSupplierSearch({object:'Renault Megane car'},'Renault Megane');
 assert.equal(node('od-specialist-shops').children.length,0);
 assert.equal(node('od-specialist-shops').hidden,true);
});
test('fitment note is outside the grid and contrast follows theme, no invented new price',()=>{
 assert.match(html,/<a id="vehicle-battery-more"[^>]*>[\s\S]*?<\/a>\s*<\/div>\s*<p id="od-battery-fitment-note"/);
 assert.match(html,/#result \.vehicle-note,#result \.vehicle-title\{color:var\(--text\)!important/);
 assert.match(html,/#result \[hidden\]\{display:none!important\}/);
 assert.match(html,/no verified new price available from this photo/);
 assert.match(html,/New replacement price: check the supplier/);
});

test('direct vehicle trim pages are verified for both current marketplaces, not ordinary models',()=>{
 const build=vm.runInNewContext(between('function buildVehicleSearchTerms(','function isWatchStrap(')+'\n buildVehicleSearchTerms',{usefulText:v=>typeof v==='string'?v:''});
 const q=url=>new URL(url).searchParams.get('q');
 const rs=build({brand:'Renault',model:'Megane',object:'Renault Mégane Renaultsport (R.S.) three-door hot hatchback'});
 assert.equal(rs.autoTraderUrl,'https://www.autotrader.co.uk/cars/used/renault/coupe/megane/renaultsport');
 assert.equal(rs.cazooUrl,'https://www.cazoo.co.uk/cars/renault/megane/renaultsport/');
 for(const [brand,model,object,at,cz] of [
 ['Ford','Focus','Ford Focus ST hatchback','ford/focus/st','ford/focus/st/'],
 ['Ford','Focus','Ford Focus RS hatchback','ford/focus/rs','ford/focus/rs/'],
 ['Volkswagen','Golf','Volkswagen Golf GTI hatchback','volkswagen/golf/gti','volkswagen/golf/gti/'],
 ['Volkswagen','Golf','Volkswagen Golf GTD hatchback','volkswagen/golf/gtd','volkswagen/golf/gtd/'],
 ['Volkswagen','Golf','Volkswagen Golf R hatchback','volkswagen/golf/r','volkswagen/golf/r/'],
 ['Honda','Civic','Honda Civic Type R hatchback','honda/civic/type-r/','honda/civic/type-r/'],
 ['Ford','Focus','Ford Focus ST-Line hatchback','','ford/focus/st-line/'],
 ['Renault','Megane','Renault Megane R.S. Line hatchback','','renault/megane/rsline/'],
 ['Renault','Megane R.S. 265','Renault Megane Renaultsport 265 coupe','','renault/megane/renaultsport-265/'],
 ]){
  const result=build({brand,model,object});
  assert.equal(result.catalogueUrl,at?'https://www.autotrader.co.uk/cars/used/'+at:'',object);
  assert.equal(result.cazooUrl,'https://www.cazoo.co.uk/cars/'+cz,object);
 }
 for(const [brand,model,object,variant] of [
 ['BMW','3 Series','BMW 330d M Sport saloon','330d M Sport'],
 ['Audi','A4','Audi RS4 Avant estate','RS4 Avant'],
 ['Mercedes-Benz','C-Class','Mercedes-Benz C63 AMG saloon','C63 AMG'],
 ['Toyota','Yaris Hybrid','Toyota Yaris Hybrid hatchback','Hybrid'],
 ['Yamaha','MT-07','Yamaha MT-07 motorcycle','MT-07'],
 ['Renault','Megane','Renault Megane RS265 Trophy coupe','RS265 Trophy'],
 ['Ford','Focus','Ford Focus ST-Line X hatchback','ST-Line X'],
 ['Volkswagen','Golf','Volkswagen Golf R-Line hatchback','R-Line'],
 ['Volkswagen','Golf','Volkswagen Golf GTI Clubsport hatchback','GTI Clubsport'],
 ]){
  const result=build({brand,model,object});
  for(const url of [result.autoTraderUrl,result.cazooUrl]){
   const query=q(url);assert.ok(query,object);assert.ok(query.includes(variant),object);assert.ok(query.includes(brand),object);assert.ok(query.includes('"'),object);
  }
 }
 const regular=build({brand:'Renault',model:'Megane',object:'Renault Megane diesel hatchback'});
 assert.equal(regular.catalogueUrl,'');assert.match(q(regular.autoTraderUrl),/Megane diesel/);
 const privateFields=build({brand:'Renault',model:'Megane',object:'Renault Megane hatchback KF15 UVV',vin:'VF1RFB00012345678',registration:'KF15 UVV'});
 for(const link of [privateFields.autoTraderUrl,privateFields.cazooUrl]){assert.doesNotMatch(q(link),/KF15|UVV|VF1RFB/i);}
 assert.match(html,/cazoo.href=vehicleQuery.cazooUrl/);
 assert.match(html,/Web search — Cazoo/);
 assert.doesNotMatch(html,/motors\.co\.uk|shop-motors|sell-motors|Search MOTORS/);
});

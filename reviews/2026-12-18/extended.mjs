import fs from 'node:fs';
import {validCatalogueRow,lookupCatalogue} from './supabase/functions/_shared/product-catalogue.mjs';
const types={'p5st-her9':'fridge freezer','qbg3-d468':'monitor','t2v6-g4nf':'printer','t9u7-4d2j':'tumble dryer','bghd-e2wd':'washing machine','pd96-rr3d':'television','8t9c-g3tn':'freezer','q8py-6w3f':'dishwasher','5xn2-dv4h':'air conditioner','gaa3-swy6':'air purifier','mgiu-hu4z':'dehumidifier','2te3-nmxp':'ceiling fan','8dv7-nngq':'ventilating fan','ifxy-2uty':'uninterruptible power supply'};
const fields={screen_size_inches:'Screen size (in)',screen_size:'Screen size',native_resolution:'Native resolution',display_type:'Display type',product_technology:'Technology',marking_technology:'Printing technology',print_speed_monochrome:'Monochrome speed',defrost_type:'Defrost type',total_volume_cu_ft:'Volume (cu ft)',configuration:'Configuration',load_configuration:'Loading configuration',dryer_type:'Dryer type',type:'Product type',dishwasher_size:'Dishwasher size',capacity_maximum_number_of_place_settings:'Place settings',cooling_capacity_btu_hour:'Cooling capacity (BTU/h)',voltage_volts:'Voltage (V)',room_size_sq_ft:'Room size (sq ft)',dehumidifier_type:'Dehumidifier type',dehumidifier_water_removal_capacity_per_appendix_x1_pints_day:'Water removal (US pints/day)',product_type:'Product type',indoor_outdoor:'Indoor or outdoor',ceiling_fan_size_diameters_in_inches:'Fan diameter (in)',unit_type:'Unit type',number_of_speeds:'Speed settings',duct_size:'Duct size',power_conversion_mechanism:'Power conversion mechanism',active_output_power_rating_minimum_configuration_w:'Minimum configuration output (W)'};
const key=v=>v.toLowerCase().replace(/[^a-z0-9]/g,'');
let all=[],freq=new Map();
for(const [d,rows] of Object.entries(JSON.parse(fs.readFileSync('raw.json'))))for(const r of rows){
 const brand=r.brand_name?.trim(),code=r.model_number?.trim(),id='epa-'+d+'-'+r.pd_id,type=types[d];
 if(!code||!brand||!type)continue;
 if(type==='printer'&&!/printer/i.test(r.product_type||r.type||''))continue;
 if(type==='fridge freezer'&&!/refrigerator.freezer/i.test(r.product_class||''))continue;
 if(type==='monitor'&&r.display_type!=='Monitor')continue;
 const k=key(code);freq.set(k,(freq.get(k)||0)+1);
 if(!/^[A-Za-z0-9][A-Za-z0-9 &+.'()/-]{0,69}$/.test(brand)||k.length<5||/\.{2}|[xX]{2,}|^0+$/.test(code)||!/^[A-Za-z0-9.-]+$/.test(code)||!/[a-z0-9]$/i.test(code))continue;
 const b=brand.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 const record={id,brand,name:brand+' '+code+' '+type,type,codes:[code],aliases:[],source:'https://data.energystar.gov/d/'+d,checked:'2026-12-18',market:'US certification listing; regional availability not verified',codeOrigin:'model number',imageRights:'link-only',sourcePolicy:'external-ocr-only',sourceLicense:'EPA open data'};
 if(!validCatalogueRow(record,b))continue;
 const result={brand,object:type},match=(text)=>lookupCatalogue(result,[{photoIndex:0,text}],[record]);
 if(match(brand+' '+code)?.id!==id||match(brand+' '+code+'Z')||match('replacement '+brand+' '+code)||lookupCatalogue(result,[{photoIndex:0,text:brand},{photoIndex:1,text:code}],[record]))continue;
 const specs={};for(const [field,label] of Object.entries(fields))if(r[field]&&/^[A-Za-z0-9 .,()/+%:-]{1,120}$/.test(r[field]))specs[label]=r[field];
 if(Object.keys(specs).length)all.push([id,b,brand,code,type,d,specs]);
}
const groups=new Map();for(const a of all){const k=key(a[3]);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(a)}
const out=[];for(const [k,rows] of groups){if(rows.length!==freq.get(k)||new Set(rows.map(a=>JSON.stringify(a.slice(1)))).size!==1)continue;out.push(rows[0])}
if(new Set(out.map(a=>a[0])).size!==out.length)throw Error('duplicate ID');
console.log(all.length,out.length,out.filter(a=>Object.keys(a[6]).length).length);
for(const t of Object.values(types))console.log(t,out.filter(a=>a[4]===t).length);
for(let i=0;i<out.length;i+=250)fs.writeFileSync('extra'+i,JSON.stringify(out.slice(i,i+250)));

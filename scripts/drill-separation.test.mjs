import test from 'node:test';
import assert from 'node:assert/strict';
const item={object:'DeWalt DCD776 18V XR cordless combi drill with slide-on battery',brand:'DeWalt',confidence:.99,model_number:'DCD776',exact_match_status:'exact'};
const body={photoIndex:0,text:'DEWALT DCD776 TYPE 20 18V'};
const pack={photoIndex:1,text:'DEWALT DCB181 18V 1.5Ah 27Wh'};
for (const path of ['supabase/functions/_shared','editions/pro/supabase/functions/_shared','supabase/functions/investigate-object','supabase/functions/investigate-object-preview','supabase/functions/investigate-object-free-preview']){
 const {lookupCatalogue}=await import('../'+path+'/product-catalogue.mjs');
 test(path+' separates drill and pack in both photo orders',()=>{
  for(const evidence of [[body,pack],[pack,body],[body]]){
   const hit=lookupCatalogue(item,evidence);
   assert.equal(hit?.modelVerification?.code,'DCD776');
   assert.equal(hit.modelVerification.authority,'manufacturer-catalogue');
   assert.equal(hit.imageRights,'link-only');
  }
 });
 test(path+' battery, conflicts and accessories do not confirm the drill',()=>{
  for(const [delta,rows] of [[{},[pack]],[{},[]],[{model_number:'DCB181'},[body,pack]],[{object:'Battery for cordless drill'},[body]],[{object:'Cordless drill bit'},[body]],[{},[body,{photoIndex:1,text:'DEWALT DCD777'}]],[{identity_model_disputed:true},[body]],[{},[{photoIndex:0,text:'DCD776'},pack]]]){
    assert.ok(!lookupCatalogue({...item,...delta},rows)?.modelVerification,JSON.stringify([delta,rows]));
  }
 });
}

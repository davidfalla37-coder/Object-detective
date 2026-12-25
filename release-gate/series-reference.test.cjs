const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),test=require('node:test');
const filename=process.env.OD_HTML;
const html=fs.readFileSync(filename,'utf8');
const ctx=vm.createContext({URL,URLSearchParams,Date,AbortSignal,console,fetch:()=>{throw Error('No network')}});
const slice=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)+a.length));
vm.runInContext(slice('function refWords','async function searchReferenceCatalogue'),ctx);
if(typeof ctx.odCatalogueCandidate==='undefined')vm.runInContext(slice('function odCatalogueCandidate','function odShowCatalogueCandidate'),ctx);
const actual={object:'Casio G-Shock analog-digital wristwatch',brand:'Casio',model:'G-Shock GA-2000 series (likely)',model_number:'Unknown',variant:'Black and yellow colourway; exact variant unconfirmed',part_number:'',confidence:.99,exact_match_status:'likely'};
test('actual AI series response selects the reviewed watch picture as a family only',()=>{const ref=ctx.refKnownCatalogue(actual);assert.ok(ref);assert.equal(ref.familyOnly,true);assert.match(ref.title,/exact variant not verified/);assert.match(ref.sourceUrl,/GA-2000/);});
test('an explicit different model is never replaced by a GA-2000 picture',()=>{for(const data of [{...actual,model_number:'GA-2100'},{...actual,model:'G-Shock GA-2100 series (likely)'},{...actual,model:'G-Shock GA-2000 series',model_number:'GA-2000-1A2'}])assert.equal(ctx.refKnownCatalogue(data),null);});
test('existing exact-code reference still works; accessories rejected',()=>{const ref=ctx.refKnownCatalogue({...actual,model_number:'GA-2000'});assert.ok(ref);assert.equal(!!ref.familyOnly,false);assert.equal(ctx.refKnownCatalogue({...actual,object:'Casio G-Shock watch strap replacement'}),null);});

test('fresh AI wording with a leading likely selects a family picture, never a different model',()=>{const data={...actual,object:'Casio G-Shock analogue-digital wristwatch with fitted strap (likely GA-2000 series)',model:'Likely G-Shock GA-2000 series'}; const ref=ctx.refKnownCatalogue(data);assert.ok(ref);assert.equal(ref.familyOnly,true);assert.equal(ctx.refKnownCatalogue({...data,model:'Likely G-Shock GA-2100 series'}),null);assert.equal(ctx.refKnownCatalogue({...data,model_number:'GA-2100'}),null);});

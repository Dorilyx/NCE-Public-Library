// Static regression tests: node test.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const ctx=vm.createContext({TextEncoder,Blob});vm.runInContext(['engine.js','compiler.js'].map(x=>fs.readFileSync(path.join(__dirname,x),'utf8')).join('\n'),ctx);
const example=JSON.parse(fs.readFileSync(path.join(__dirname,'example.json'),'utf8'));
const get=(files,kind,p)=>files[`data/nce_demo/${kind}/${p}`];
const failure=files=>JSON.parse(get(files,'loot_table','nce/failure_item.json')).pools[0].entries[0];
const f=ctx.compile(example);assert.equal(Object.keys(f).length,45);assert.equal(failure(f).name,'minecraft:flint');assert.equal(f['NCE-LICENSE.txt'],fs.readFileSync(path.join(__dirname,'LICENSE'),'utf8'));
assert.deepEqual(failure(f).modifier[0].components,example.failure_item.components);
for(const n of ['cleanup_invalid','remnant_inventory','remnant_drop'])assert.match(get(f,'function',`advancement/crafting/shared/${n}.mcfunction`),/nce_demo:nce\/failure_item/);
for(const [k,v] of Object.entries(f)){if(k.endsWith('.json')||k.endsWith('.mcmeta'))JSON.parse(v);if(k.includes('/recipe/'))assert.match(v,/Fractured Catalyst/);}
assert.match(get(f,'function','advancement/crafting/shared/failed_recipe.mcfunction'),/Fractured Catalyst/);
const defaultConfig=structuredClone(example);delete defaultConfig.failure_item;assert.equal(failure(ctx.compile(defaultConfig)).name,'minecraft:paper');
const vanilla={...example,failure_item:{item:'minecraft:brick'}};assert.deepEqual(failure(ctx.compile(vanilla)).modifier[0].components,{});
const custom={...example,failure_item:{item:'minecraft:charcoal',components:{'minecraft:custom_name':{text:'Quote " and \\ and $ literal'},'minecraft:custom_data':{custom_marker:42}}}};const changed=ctx.compile(custom);assert.deepEqual(failure(changed).modifier[0].components,custom.failure_item.components);
for(const [k,v] of Object.entries(f))if(!k.includes('/recipe/')&&!k.endsWith('/failed_recipe.mcfunction')&&!k.endsWith('/failure_item.json'))assert.equal(changed[k],v,`Unexpected unrelated file change: ${k}`);
const bad=[null,{item:'minecraft:air'},{item:'minecraft:knowledge_book'},{item:'paper'},{item:'minecraft:paper',count:2},{item:'minecraft:paper',components:[]},{item:'minecraft:paper',components:{'minecraft:custom_data':{nce_token:'x'}}},{item:'minecraft:paper',components:{'minecraft:custom_data':'{nce_token:"x"}'}},{item:'minecraft:paper',components:{'minecraft:item_model':'bad'}},{item:'minecraft:paper',components:{'minecraft:enchantment_glint_override':'true'}}];
for(const item of bad)assert.throws(()=>ctx.compile({...example,failure_item:item}));
const dup=structuredClone(example);dup.recipes.push({...dup.recipes[0],id:'duplicate'});assert.throws(()=>ctx.compile(dup),/collision/);
console.log('PASS: customized dummy, default fallback, bare item, namespace routing, success-path invariance, 10 negative dummy cases, collision rejection.');

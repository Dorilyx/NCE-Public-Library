/* NCE recipe compiler and ZIP writer. */
const NCE_LICENSE = "MIT License\n\nCopyright (c) 2026 Novaterra Project\n\nPermission is hereby granted, free of charge, to any person obtaining a copy\nof this software and associated documentation files (the \"Software\"), to deal\nin the Software without restriction, including without limitation the rights\nto use, copy, modify, merge, publish, distribute, sublicense, and/or sell\ncopies of the Software, and to permit persons to whom the Software is\nfurnished to do so, subject to the following conditions:\n\nThe above copyright notice and this permission notice shall be included in all\ncopies or substantial portions of the Software.\n\nTHE SOFTWARE IS PROVIDED \"AS IS\", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR\nIMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,\nFITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE\nAUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER\nLIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,\nOUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE\nSOFTWARE.\n";
const rid=/^[a-z0-9_.-]+:[a-z0-9_./-]+$/;
const nsre=/^[a-z0-9_-]+$/;
const pathre=/^[a-z0-9_-]+(?:\/[a-z0-9_-]+)*$/;
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const need=(ok,msg)=>{if(!ok)throw Error(msg)};
const j=x=>JSON.stringify(x,null,2)+'\n';
const sorted=a=>a.slice().sort().join('|');
const textComp=(text,color)=>({text,color,italic:false});
// Default pack-wide failure output.
const DEFAULT_FAILURE_ITEM={item:'minecraft:paper',components:{'minecraft:custom_name':textComp('Failed Craft','gray'),'minecraft:lore':[textComp('The ingredients failed validation.','gray')],'minecraft:custom_data':{nce_failure:true}}};
function failureItem(config){
 const f=Object.hasOwn(config,'failure_item')?config.failure_item:DEFAULT_FAILURE_ITEM;
 need(obj(f)&&typeof f.item==='string'&&rid.test(f.item)&&!['minecraft:air','minecraft:knowledge_book'].includes(f.item),'Dummy item must be a concrete namespaced item other than air or knowledge_book.');
 need(f.count===undefined||f.count===1,'Dummy item count must be one.');
 const components=f.components===undefined?{}:f.components;
 need(obj(components)&&Object.keys(components).every(k=>rid.test(k)),'Dummy item components must be an object with namespaced keys.');
 if(Object.hasOwn(components,'minecraft:custom_data')){const d=components['minecraft:custom_data'];need(obj(d),'Dummy custom data must be a JSON object.');need(!Object.hasOwn(d,'nce_token'),'nce_token is reserved for provisional crafting tokens.');}
 if(Object.hasOwn(components,'minecraft:item_model'))need(typeof components['minecraft:item_model']==='string'&&rid.test(components['minecraft:item_model']),'Invalid dummy item model ID.');
 if(Object.hasOwn(components,'minecraft:enchantment_glint_override'))need(typeof components['minecraft:enchantment_glint_override']==='boolean','Dummy glint override must be true or false.');
 return {item:f.item,components};
}
function failureLabel(f){const n=f.components['minecraft:custom_name'];return typeof n==='string'&&n.trim()?n:obj(n)&&typeof n.text==='string'&&n.text.trim()&&!n.extra?n.text:f.item;}
function compile(config){
 need(obj(config),'Configuration must be an object.');
 const failure=failureItem(config), failureName=failureLabel(failure);
 const ns=config.namespace; need(typeof ns==='string'&&nsre.test(ns)&&ns!=='minecraft','Choose a unique namespace (lowercase letters, digits, _ or -; not minecraft).');
 need(Array.isArray(config.recipes)&&config.recipes.length>0,'Add at least one recipe.');
 const files={},add=(kind,path,value)=>{const k=`data/${ns}/${kind}/${path}.${kind==='function'?'mcfunction':'json'}`;need(!(k in files),'Duplicate path '+k); files[k]=typeof value==='string'?value:j(value)};
 files['NCE-LICENSE.txt']=NCE_LICENSE;
 files['pack.mcmeta']=j({pack:{description:`NCE Public • ${ns} • experimental`,min_format:[129,0],max_format:[129,0]}});
 for(const [name,body] of Object.entries(ENGINE)){const code=body.replaceAll('__NS__',ns);add('function','advancement/crafting/shared/'+name.replace('.mcfunction',''),name==='failed_recipe.mcfunction'?code.replace(/^tellraw @s .*$/m,()=>`tellraw @s ${JSON.stringify({text:'[NCE] Invalid ingredients. Craft consumed; '+failureName+'.',color:'red'})}`):code);}
 const loot=(item,components)=>({type:'minecraft:chest',pools:[{rolls:1,entries:[{type:'minecraft:item',name:item,modifier:[{type:'minecraft:set_components',components}]}]}]});
 add('loot_table','nce/failure_item',loot(failure.item,failure.components));
 const seen=new Set(), signatures=[];
 config.recipes.forEach((r,i)=>{
  const id=r.id;need(typeof id==='string'&&pathre.test(id)&&!seen.has(id),'Invalid or duplicate recipe ID: '+id);seen.add(id);
  const family='nce/'+id, recipe=family, token=ns+':'+family, success_tag=ns+'.nce.success.'+id.replaceAll('/','.') , full=ns+':'+recipe, base='crafting/'+family, fbase='advancement/'+base;
  const pred=[], ids=[];const ing=x=>{need(obj(x)&&typeof x.item==='string'&&rid.test(x.item)&&x.item!=='minecraft:air','Each ingredient needs a concrete namespaced item ID (no tags).'); const p={items:x.item,count:{min:1,max:64}};
    if(x.custom_data!==undefined&&x.custom_data!==''){need(typeof x.custom_data==='string'&&x.custom_data.trim().startsWith('{')&&x.custom_data.trim().endsWith('}'),'custom_data must be an SNBT compound string.');p.predicates={'minecraft:custom_data':x.custom_data};}
    if(x.components!==undefined){need(obj(x.components)&&Object.keys(x.components).every(k=>rid.test(k)),'Ingredient components must be a component object with namespaced keys.');p.components=x.components;}
    pred.push(p);ids.push(x.item);return x.item;};
  let native, shape=null;
  if(r.type==='shaped'){
    need(Array.isArray(r.pattern)&&r.pattern.length>=1&&r.pattern.length<=3&&r.pattern.every(x=>typeof x==='string'&&x.length>=1&&x.length<=3&&x.length===r.pattern[0].length),'Shaped pattern must be a rectangular 1–3 by 1–3 grid.');
    need(obj(r.key),'Shaped recipe needs a key object.'); const rows=r.pattern.slice();while(rows.length&&/^ *$/.test(rows[0]))rows.shift();while(rows.length&&/^ *$/.test(rows.at(-1)))rows.pop();need(rows.length>0,'Empty recipe.');while(rows.every(s=>s[0]===' '))for(let k=0;k<rows.length;k++)rows[k]=rows[k].slice(1);while(rows.every(s=>s.at(-1)===' '))for(let k=0;k<rows.length;k++)rows[k]=rows[k].slice(0,-1);
    const keys={};shape=rows.map(row=>Array.from(row,s=>{if(s===' ')return '';need(Object.hasOwn(r.key,s),'Missing key '+s);return keys[s]=ing(r.key[s]);}));
    need(Object.keys(r.key).every(k=>Object.hasOwn(keys,k)),'Unused ingredient key.');native={type:'minecraft:crafting_shaped',pattern:rows,key:keys};
  }else{need(r.type==='shapeless'&&Array.isArray(r.ingredients)&&r.ingredients.length>=1&&r.ingredients.length<=9,'Shapeless requires 1–9 ingredients.');native={type:'minecraft:crafting_shapeless',ingredients:r.ingredients.map(ing)};}
  const signature=sorted(ids),sh=shape&&JSON.stringify(shape), mirror=shape&&JSON.stringify(shape.map(row=>row.slice().reverse()));
  for(const s of signatures)need(!(s.signature===signature&&(!shape||!s.sh||s.sh===sh||s.sh===mirror)),'Native recipe collision: '+id+' and '+s.id+' (components cannot distinguish native recipes).');signatures.push({signature,sh,id});
  need(obj(r.output)&&typeof r.output.item==='string'&&rid.test(r.output.item)&&!['minecraft:air','minecraft:knowledge_book'].includes(r.output.item),'Output must be a concrete item other than air or knowledge_book.');const components=r.output.components??{};need(obj(components)&&Object.keys(components).every(k=>rid.test(k)),'Output components must use namespaced component keys.');need(!Object.hasOwn(components['minecraft:custom_data']??{},'nce_token'),'nce_token is reserved.');need(r.output.count===undefined||r.output.count===1,'Preview supports exactly one output item per craft.');
  const title=r.title??id;need(typeof title==='string'&&title.length>0,'Provide a title.');const preview={'minecraft:custom_name':textComp(title+' (Unverified)','light_purple'),'minecraft:lore':[textComp('Components checked when taken.','gray'),textComp('Invalid ingredients are consumed.','red'),textComp('Failed result: '+failureName+'.','gray')],'minecraft:custom_data':{nce_token:token}};
  if(r.preview_model){need(typeof r.preview_model==='string'&&rid.test(r.preview_model),'Invalid preview model ID.');preview['minecraft:item_model']=r.preview_model;}
  add('recipe',recipe,{...native,result:{id:'minecraft:knowledge_book',components:preview},show_notification:false});
  const lootid=ns+':nce/output/'+id;add('loot_table','nce/output/'+id,loot(r.output.item,components));
  const adv=(suffix,trigger,conditions)=>add('advancement',base+'/'+suffix,{criteria:{requirement:{trigger:'minecraft:'+trigger,...(conditions?{conditions}:{})}},rewards:{function:ns+':'+fbase+'/'+suffix}});
  adv('recipe','recipe_crafted',{recipes:full,ingredients:pred});adv('recipe_failed','recipe_crafted',{recipes:full});adv('tick_clear','tick');adv('tick_notice','tick');adv('crafter','crafter_recipe_crafted',{recipes:full});
  const args={family,token,recipe,success_tag};const call=(suffix,fn,a=args)=>add('function',fbase+'/'+suffix,`function ${ns}:advancement/crafting/shared/${fn} ${JSON.stringify(a)}\n`);
  call('recipe','success',{...args,advancement:family+'/recipe',loot:lootid,particle:'particle minecraft:happy_villager ~ ~1 ~ 0.3 0.3 0.3 0.01 8 force',sound:'playsound minecraft:entity.player.levelup player @s ~ ~ ~ 0.2 1'});call('recipe_failed','failure');call('tick_clear','cleanup');call('tick_notice','notice');call('crafter','crafter');
 });
 return files;
}
// ZIP store (no dependencies, UTF-8 paths, CRC32).
function zipFiles(files){const enc=new TextEncoder(),chunks=[],central=[];let off=0,cs=0;const table=Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=(n&1)?0xedb88320^(n>>>1):n>>>1;return n>>>0});const crc=b=>{let c=0xffffffff;for(const x of b)c=table[(c^x)&255]^(c>>>8);return(c^0xffffffff)>>>0};
 for(const [name,str] of Object.entries(files)){const n=enc.encode(name),b=enc.encode(str),c=crc(b);const h=new Uint8Array(30+n.length),d=new DataView(h.buffer);d.setUint32(0,0x04034b50,true);d.setUint16(4,20,true);d.setUint16(6,0x800,true);d.setUint32(14,c,true);d.setUint32(18,b.length,true);d.setUint32(22,b.length,true);d.setUint16(26,n.length,true);h.set(n,30);chunks.push(h,b);const ch=new Uint8Array(46+n.length),v=new DataView(ch.buffer);v.setUint32(0,0x02014b50,true);v.setUint16(4,20,true);v.setUint16(6,20,true);v.setUint16(8,0x800,true);v.setUint32(16,c,true);v.setUint32(20,b.length,true);v.setUint32(24,b.length,true);v.setUint16(28,n.length,true);v.setUint32(42,off,true);ch.set(n,46);central.push(ch);cs+=ch.length;off+=h.length+b.length;}
 const end=new Uint8Array(22),v=new DataView(end.buffer);v.setUint32(0,0x06054b50,true);v.setUint16(8,central.length,true);v.setUint16(10,central.length,true);v.setUint32(12,cs,true);v.setUint32(16,off,true);return new Blob([...chunks,...central,end],{type:'application/zip'});
}

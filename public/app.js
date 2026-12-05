'use strict';
const sys=(id,name,fam,slots)=>({id,name,fam,slots:slots.split(',').map(s=>({n:s.replace('?',''),opt:s.endsWith('?')}))});
const BUILTIN=[
sys('pl','Plastic: standard','Plastic','Bit Chip,Attack Ring,Weight Disk,Spin Gear,Blade Base,Support Part?'),
sys('pleg','Plastic: Engine Gear','Plastic','Bit Chip,Attack Ring,Weight Disk,Engine Gear,Blade Base,Support Part?'),
sys('hms','Hard Metal System (HMS)','HMS','Bit Protector,Attack Ring,Weight Disk?,Running Core'),
sys('mf','Metal: Fusion / Masters','Metal','Face Bolt,Energy Ring,Fusion Wheel,Spin Track,Performance Tip'),
sys('m4d','Metal: 4D (Metal Fury)','Metal','Face Bolt,Energy Ring,4D Fusion Wheel,Spin Track,Performance Tip'),
sys('mzg','Metal: Shogun Steel / Zero-G','Metal','Face Bolt,Element Wheel,Warrior Wheel,Spin Track,Performance Tip'),
sys('bs','Burst: single, dual, God','Burst','Energy Layer,Forge Disc,Disc Frame?,Driver'),
sys('bcz','Burst: Cho-Z / Turbo','Burst','Energy Layer,Level Chip?,Forge Disc,Disc Frame?,Driver'),
sys('bgt','Burst: GT / Rise','Burst','Gatinko Chip,Layer Weight?,Layer Base,Forge Disc,Disc Frame?,Driver'),
sys('bsk','Burst: Superking / Surge','Burst','Superking Chip,Ring,Chassis,Forge Disc?,Driver'),
sys('bdb','Burst: Dynamite Battle / BU','Burst','Core,Blade,Armor?,Forge Disc,Driver'),
sys('bqd','Burst: QuadDrive / QuadStrike','Burst','Energy Layer,Forge Disc,Driver,Armor Tip?'),
sys('bx','X: Basic and Unique (BX, UX)','X','Blade,Ratchet,Bit'),
sys('cx','X: Custom (CX)','X','Lock Chip,Main Blade,Assist Blade,Ratchet,Bit'),
sys('cxx','X: Custom Expand (CX)','X','Lock Chip,Metal Blade,Over Blade,Assist Blade,Ratchet,Bit')];
const FAMNAME={Plastic:'Plastic (original)',HMS:'HMS',Metal:'Metal Fight / Fusion',Burst:'Burst',X:'Beyblade X'};
const BRANDS=['Takara Tomy','Hasbro','Other / unofficial','Unknown'];
const CONDS=['New, sealed','Like new','Used','Worn','Damaged / for parts'];
const SPINS=['Right','Left','Dual','Unknown'];
const ACC=['Launcher','Ripcord / winder','Grip','Launcher attachment','Case / storage','Tool','Stickers','Other'];
const COLS=['parts','tops','gear','systems'];
const TABS=[['tops','Beyblades','Add Beyblade'],['parts','Parts','Add part'],['stadium','Stadiums','Add stadium'],['accessory','Accessories','Add accessory'],['systems','Systems','Add system']];
const data={parts:new Map,tops:new Map,gear:new Map,systems:new Map};
let tab='tops',ready=false;
const $=id=>document.getElementById(id);
function h(tag,props,...kids){const e=document.createElement(tag);for(const[k,v]of Object.entries(props||{})){if(k.startsWith('on'))e.addEventListener(k.slice(2),v);else if(k in e)e[k]=v;else e.setAttribute(k,v)}e.append(...kids.flat().filter(x=>x!=null&&x!==false));return e}
const all=c=>[...data[c].values()];
const systems=()=>BUILTIN.concat(all('systems'));
const sysOf=id=>systems().find(s=>s.id===id);
const fams=()=>[...new Set(systems().map(s=>s.fam))];
const famName=f=>FAMNAME[f]||f||'Any generation';
const slotsIn=f=>[...new Set(systems().filter(s=>s.fam===f).flatMap(s=>s.slots.map(x=>x.n)))];
const num=v=>v===''||v==null||!isFinite(v)?null:Number(v);
const money=v=>v==null?'not set':'$'+v.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
function used(partId,exceptTop){let n=0;for(const t of data.tops.values())if(t.id!==exceptTop)for(const v of Object.values(t.slots||{}))if(v===partId)n++;return n}
const spare=(p,except)=>p.qty-used(p.id,except);
/* A whole-top figure replaces the sum of its parts, so nothing is counted twice. */
function topSum(t,key){if(t[key]!=null)return t[key];let s=null;for(const v of Object.values(t.slots||{})){const p=data.parts.get(v);if(p&&p[key]!=null)s=(s||0)+p[key]}return s}
function total(key){let s=0;
 for(const p of data.parts.values()){let covered=0;for(const t of data.tops.values())if(t[key]!=null)covered+=Object.values(t.slots||{}).filter(v=>v===p.id).length;s+=(p[key]||0)*Math.max(0,p.qty-covered)}
 for(const t of data.tops.values())if(t[key]!=null)s+=t[key];
 for(const g of data.gear.values())s+=(g[key]||0)*g.qty;return s}
function unpriced(){let n=0;for(const p of data.parts.values()){if(p.value!=null)continue;let c=0;for(const t of data.tops.values())if(t.value!=null)c+=Object.values(t.slots||{}).filter(v=>v===p.id).length;n+=Math.max(0,p.qty-c)}for(const g of data.gear.values())if(g.value==null)n+=g.qty;return n}

function save(col,doc){data[col].set(doc.id,doc)}
function remove(col,id){data[col].delete(id)}
const snapshot=()=>Object.fromEntries(COLS.map(c=>[c,new Map(data[c])]));
const revert=s=>COLS.forEach(c=>data[c]=s[c]);
const payload=()=>Object.fromEntries(COLS.map(c=>[c,all(c)]));
let repo='',sha=null,saving=false;
async function api(path,opts){const r=await fetch(path,opts),j=await r.json().catch(()=>({}));if(!r.ok){if(r.status===401)signedOut();throw Object.assign(new Error(j.error||'Request failed'),{status:r.status})}return j}
const okId=x=>x&&typeof x.id==='string'&&/^[A-Za-z0-9_-]+$/.test(x.id)&&typeof x.name==='string';
const okQty=x=>Number.isInteger(x.qty)&&x.qty>0;
const check={parts:x=>okQty(x)&&x.fam&&x.slot,tops:x=>x.sys&&x.slots&&typeof x.slots==='object',gear:okQty,systems:x=>x.fam&&Array.isArray(x.slots)};
const valid=j=>!!j&&COLS.every(c=>Array.isArray(j[c])&&j[c].every(x=>okId(x)&&check[c](x)));
const fill=j=>COLS.forEach(c=>data[c]=new Map((j?j[c]:[]).map(x=>[x.id,x])));
async function load(){const want=repo;ready=false;fill(null);sha=null;render();if(!want)return;$('status').textContent='Loading '+want+'…';
 try{const r=await api('/api/data?repo='+encodeURIComponent(want));if(want!==repo)return;
  if(r.data!==null&&!valid(r.data)){$('status').textContent='beyblade-inventory.json in this repository is not readable by this app. Nothing will be written. Fix or rename the file, then choose Reload.';return}
  fill(r.data);sha=r.sha;ready=true;$('status').textContent=r.data===null?'No inventory file yet. It is created when you first save.':''}
 catch(e){if(want===repo)$('status').textContent=e.message}render()}
/* Writes the whole inventory as one commit. Rolls back the screen if GitHub refuses. */
async function commit(change,message){
 if(saving||!ready)return'Wait for the inventory to finish loading or saving.';
 const before=snapshot();saving=true;$('repo').disabled=$('reload').disabled=true;
 try{const m=await change();if(m){revert(before);return m}
  const r=await api('/api/data?repo='+encodeURIComponent(repo),{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({data:payload(),sha,message})});
  sha=r.sha;$('status').textContent='Saved to '+repo+'.';return''}
 catch(e){revert(before);if(e.status===409){await load();return'The file changed on GitHub, so this was not saved. The latest copy is loaded. Close this and make the change again.'}return'Not saved. '+e.message}
 finally{saving=false;$('repo').disabled=$('reload').disabled=false;render()}}

function render(){
 const gearN=k=>all('gear').filter(g=>g.kind===k).reduce((a,g)=>a+g.qty,0);
 const stats=[[data.tops.size,'built Beyblades'],[all('parts').reduce((a,p)=>a+Math.max(0,spare(p)),0),'spare parts'],[gearN('stadium'),'stadiums'],[gearN('accessory'),'accessories'],[money(total('value')),'estimated value'],[money(total('paid')),'paid'],[unpriced(),'items with no value']];
 $('sum').replaceChildren(...stats.map(([v,l])=>h('div',null,h('b',null,String(v)),h('span',null,l))));
 $('tabs').replaceChildren(...TABS.map(([k,l])=>h('button',{type:'button','aria-current':String(k===tab),onclick:()=>{tab=k;render()}},l)));
 const cur=$('fam').value;$('fam').replaceChildren(h('option',{value:''},'All generations'),...fams().map(f=>h('option',{value:f},famName(f))));$('fam').value=fams().includes(cur)?cur:'';
 const meta=TABS.find(t=>t[0]===tab);$('add').textContent=meta[2];$('add').disabled=!ready;$('restore').disabled=$('csv').disabled=$('backup').disabled=!ready;
 const q=$('q').value.trim().toLowerCase(),f=$('fam').value,hit=(...s)=>!q||s.join(' ').toLowerCase().includes(q);
 let items=[],cards=[];const byName=(a,b)=>a.name.localeCompare(b.name);
 const foot=(label,fn)=>h('footer',null,h('b',null,label),fn&&h('button',{type:'button',onclick:fn},'Edit'));
 const card=(title,sub,...rest)=>h('article',{className:'card'},h('div',null,h('h3',null,title),h('div',{className:'meta'},sub)),...rest);
 const join=(...a)=>a.filter(Boolean).join(' · ');
 const note=x=>x.notes&&h('div',{className:'meta'},x.notes);
 if(tab==='tops'){items=all('tops').sort(byName);cards=items.filter(t=>{const s=sysOf(t.sys),pn=Object.values(t.slots||{}).map(i=>data.parts.get(i)?.name||'');return(!f||s?.fam===f)&&hit(t.name,t.notes||'',s?.name||'',...pn)}).map(t=>{const s=sysOf(t.sys),names=s?s.slots.map(x=>x.n):Object.keys(t.slots||{});
  const missing=s?s.slots.filter(x=>!x.opt&&!t.slots[x.n]).length:0;
  return card(t.name,join(s?.name,t.brand,t.condition,t.spin&&t.spin!=='Unknown'&&t.spin+' spin'),h('ul',{className:'stack'},names.map(n=>{const v=t.slots[n],p=data.parts.get(v);return h('li',null,h('span',null,n),h('span',null,p?p.name:v==='__na'?'built into another part':'—'))})),missing?h('div',{className:'err'},missing+' required part'+(missing>1?'s':'')+' not listed'):null,note(t),foot('Value '+money(topSum(t,'value')),()=>editTop(t)))})}
 else if(tab==='parts'){items=all('parts').sort(byName);cards=items.filter(p=>(!f||p.fam===f)&&hit(p.name,p.slot,p.color||'',p.notes||'')).map(p=>{const inTops=all('tops').filter(t=>Object.values(t.slots||{}).includes(p.id)).map(t=>t.name);
  return card(p.name,join(famName(p.fam),p.slot,p.color,p.brand,p.condition),h('div',null,`Own ${p.qty}, ${spare(p)} spare`+(inTops.length?`. In: ${inTops.join(', ')}`:'')),note(p),foot('Value each '+money(p.value),()=>editPart(p)))})}
 else if(tab==='systems'){items=systems();cards=items.filter(s=>(!f||s.fam===f)&&hit(s.name,...s.slots.map(x=>x.n))).map(s=>card(s.name,famName(s.fam),h('ul',{className:'stack'},s.slots.map(x=>h('li',null,h('span',null,x.n),h('span',null,x.opt?'optional':'')))),data.systems.has(s.id)?foot('Your system',()=>editSystem(s)):foot('Built in')))}
 else{items=all('gear').filter(g=>g.kind===tab).sort(byName);cards=items.filter(g=>(!f||!g.fam||g.fam===f)&&hit(g.name,g.cat||'',g.notes||'')).map(g=>card(g.name,join(g.cat,famName(g.fam),g.brand,g.condition),h('div',null,'Own '+g.qty),note(g),foot('Value each '+money(g.value),()=>editGear(g.kind,g))))}
 if(!cards.length)cards=[h('div',{className:'empty'},!ready?'Loading…':items.length?'Nothing matches. Clear the search or choose All generations.':{tops:'No Beyblades yet. Choose Add Beyblade and name its parts as you go. They are added to Parts for you.',parts:'No parts yet. Add loose parts here, or add them while building a Beyblade.',stadium:'No stadiums yet.',accessory:'No launchers, grips or other accessories yet.'}[tab])];
 $('list').replaceChildren(...cards)}

const field=(label,el,wide)=>h('label',{className:wide?'wide':''},label,el);
const input=(id,value,extra)=>h('input',{id,value:value??'',...extra});
const select=(id,opts,value)=>{const e=h('select',{id},opts.map(o=>{const[v,l]=Array.isArray(o)?o:[o,o];return h('option',{value:v},l)}));if(value!=null)e.value=value;return e};
const cash=(id,v)=>input(id,v,{type:'number',min:'0',step:'0.01',inputMode:'decimal'});
const qtyIn=v=>input('fqty',v??1,{type:'number',min:'1',step:'1',required:true});
const notesIn=v=>h('textarea',{id:'fnotes',rows:2,value:v||''});
function openForm(title,body,onSave,onDelete){
 const err=h('p',{className:'err',role:'alert'}),ok=h('button',{className:'primary',type:'submit'},'Save');let armed=false,busy=false;
 const run=async(fn,verb)=>{if(busy)return;busy=true;ok.disabled=true;err.textContent='';const m=await commit(fn,verb+': '+($('fname')?.value.trim()||'item'));if(m)err.textContent=m;else $('dlg').close();busy=false;ok.disabled=false};
 const del=onDelete&&h('button',{type:'button',className:'del',onclick:e=>{if(!armed){armed=true;e.target.textContent='Confirm delete';return}run(onDelete,'Delete')}},'Delete');
 $('dlg').replaceChildren(h('form',{onsubmit:e=>{e.preventDefault();run(onSave,'Save')}},h('h2',null,title),...body,err,h('div',{className:'acts'},del,h('button',{type:'button',onclick:()=>$('dlg').close()},'Cancel'),ok)));
 $('dlg').showModal()}
const val=id=>$(id).value.trim();
const common=()=>({brand:val('fbrand'),condition:val('fcond'),paid:num(val('fpaid')),value:num(val('fvalue')),notes:val('fnotes')});
const commonFields=(x,each)=>[field('Brand',select('fbrand',BRANDS,x.brand)),field('Condition',select('fcond',CONDS,x.condition||'Used')),field('Paid'+each+' ($)',cash('fpaid',x.paid)),field('Estimated value'+each+' ($)',cash('fvalue',x.value)),field('Notes',notesIn(x.notes),true)];

function editPart(p){const x=p||{},locked=p&&used(p.id)>0;
 const fam=select('ffam',fams().map(f=>[f,famName(f)]),x.fam||$('fam').value||'X'),slot=select('fslot',[]);
 const fill=()=>{slot.replaceChildren(...slotsIn(fam.value).map(s=>h('option',{value:s},s)))};fill();if(x.slot)slot.value=x.slot;fam.onchange=fill;fam.disabled=slot.disabled=!!locked;
 openForm(p?'Edit part':'Add part',[locked&&h('p',{className:'hint'},'This part is in a Beyblade, so its generation and type are locked.'),h('div',{className:'f'},field('Name',input('fname',x.name,{required:true}),true),field('Generation',fam),field('Part type',slot),field('Color or variant',input('fcolor',x.color)),field('How many you own',qtyIn(x.qty)),...commonFields(x,' each'))],
 async()=>{const qty=Math.floor(Number(val('fqty'))),u=p?used(p.id):0;if(!val('fname'))return'Enter a name.';if(!(qty>=1))return'Quantity must be at least 1.';if(qty<u)return`${u} of these are in Beyblades. Take them out before lowering the quantity.`;
  save('parts',{...x,id:x.id||uid(),name:val('fname'),fam:fam.value,slot:slot.value,color:val('fcolor'),qty,...common()})},
 p&&(async()=>{if(used(p.id))return'This part is in a Beyblade. Remove it from that Beyblade first.';remove('parts',p.id)}))}

function editTop(t){const x=t||{slots:{}};
 const first=systems().find(s=>s.fam===$('fam').value)?.id||'bx';
 const sysSel=select('fsys',systems().map(s=>[s.id,s.name]),x.sys||first),box=h('div',{className:'f'});
 const draw=()=>{const s=sysOf(sysSel.value);box.replaceChildren(...s.slots.map((sl,i)=>{
  const opts=[['',sl.opt?'None (optional)':'Not listed']];for(const p of all('parts'))if(p.fam===s.fam&&p.slot===sl.n&&(spare(p,x.id)>0||x.slots[sl.n]===p.id))opts.push([p.id,p.name+(p.color?' ('+p.color+')':'')]);
  opts.push(['__new','Type a new part…'],['__na','Built into another part']);
  const cur=x.sys===s.id||!x.sys?x.slots[sl.n]||'':'';const sel=select('slot'+i,opts,cur);
  const nw=input('new'+i,'',{placeholder:'Name of new '+sl.n,hidden:true,'aria-label':'Name of new '+sl.n});sel.onchange=()=>{nw.hidden=sel.value!=='__new';if(!nw.hidden)nw.focus()};
  return h('label',null,sl.n,sel,nw)}))};
 sysSel.onchange=draw;draw();
 openForm(t?'Edit Beyblade':'Add Beyblade',[h('div',{className:'f'},field('Name',input('fname',x.name,{required:true}),true),field('System',sysSel),field('Spin direction',select('fspin',SPINS,x.spin||'Right'))),h('h3',null,'Parts'),h('p',{className:'hint'},'Only spare parts are listed. A typed name uses a matching spare, or adds one to Parts.'),box,
  h('p',{className:'hint'},'Leave paid and value empty to add up the parts. Fill them in to price the whole top instead.'),h('div',{className:'f'},...commonFields(x,' for whole top'))],
 async()=>{const s=sysOf(sysSel.value);if(!val('fname'))return'Enter a name.';
  const picks=s.slots.map((sl,i)=>({sl,v:$('slot'+i).value,name:$('new'+i).value.trim()}));
  const blank=picks.find(p=>p.v==='__new'&&!p.name);if(blank)return`Enter a name for the new ${blank.sl.n}, or choose another option.`;
  const slots={},c=common();
  for(const{sl,v,name}of picks){if(v==='__new'){
     const same=all('parts').filter(p=>p.fam===s.fam&&p.slot===sl.n&&p.name.toLowerCase()===name.toLowerCase()&&(p.brand===c.brand));
     let p=same.find(p=>spare(p,x.id)>0);
     if(!p){p=same[0]?{...same[0],qty:same[0].qty+1}:{id:uid(),name,fam:s.fam,slot:sl.n,color:'',qty:1,brand:c.brand,condition:c.condition,paid:null,value:null,notes:''};save('parts',p)}
     slots[sl.n]=p.id}
   else if(v)slots[sl.n]=v}
  for(const v of Object.values(slots)){const p=data.parts.get(v);if(v!=='__na'&&(!p||spare(p,x.id)<1))return'A chosen part is no longer spare. Pick another.'}
  x.id=x.id||uid();
  save('tops',{id:x.id,name:val('fname'),sys:s.id,spin:val('fspin'),slots,...c})},
 t&&(async()=>{remove('tops',t.id)}));
 if(t)$('dlg').querySelector('h2').after(h('p',{className:'hint'},'Deleting a Beyblade takes it apart. Its parts stay in Parts as spares.'))}

function editGear(kind,g){const x=g||{},st=kind==='stadium';
 openForm((g?'Edit ':'Add ')+kind,[h('div',{className:'f'},field('Name',input('fname',x.name,{required:true}),true),field(st?'Type or size':'Category',st?input('fcat',x.cat):select('fcat',ACC,x.cat)),field('Generation',select('ffam',[['','Any generation'],...fams().map(f=>[f,famName(f)])],x.fam??$('fam').value)),field('How many you own',qtyIn(x.qty)),...commonFields(x,' each'))],
 async()=>{const qty=Math.floor(Number(val('fqty')));if(!val('fname'))return'Enter a name.';if(!(qty>=1))return'Quantity must be at least 1.';save('gear',{id:x.id||uid(),kind,name:val('fname'),cat:val('fcat'),fam:val('ffam'),qty,...common()})},
 g&&(async()=>{remove('gear',g.id)}))}

function editSystem(s){const x=s||{},inUse=s&&(all('tops').some(t=>t.sys===s.id));
 const list=h('datalist',{id:'famlist'},fams().map(f=>h('option',{value:f})));
 openForm(s?'Edit system':'Add system',[h('p',{className:'hint'},'For new releases or layouts that are not built in. Use an existing generation code (Plastic, HMS, Metal, Burst, X) to share spare parts with it, or type a new one.'),list,h('div',{className:'f'},field('System name',input('fname',x.name,{required:true,disabled:!!inUse}),true),field('Generation',input('ffam',x.fam,{required:true,list:'famlist',disabled:!!inUse}),true),field('Part types, one per line, top to bottom. End optional ones with ?',h('textarea',{id:'fslots',rows:6,disabled:!!inUse,value:(x.slots||[]).map(a=>a.n+(a.opt?'?':'')).join('\n')}),true)),inUse&&h('p',{className:'hint'},'Beyblades use this system, so it cannot be changed.')],
 async()=>{if(inUse)return'';const slots=val('fslots').split('\n').map(a=>a.trim()).filter(Boolean).map(a=>({n:a.replace(/\?+$/,'').trim(),opt:a.endsWith('?')})).filter(a=>a.n);
  if(!val('fname')||!val('ffam')||!slots.length)return'Enter a name, a generation and at least one part type.';if(new Set(slots.map(a=>a.n)).size<slots.length)return'Each part type needs a different name.';
  save('systems',{id:x.id||uid(),name:val('fname'),fam:val('ffam'),slots})},
 s&&(async()=>{if(inUse)return'Beyblades use this system. Change or delete them first.';remove('systems',s.id)}))}

$('add').onclick=()=>({tops:()=>editTop(),parts:()=>editPart(),stadium:()=>editGear('stadium'),accessory:()=>editGear('accessory'),systems:()=>editSystem()})[tab]();
$('q').oninput=$('fam').onchange=render;

const cell=v=>{let s=String(v??'');if(/^[=+\-@\t\r]/.test(s))s="'"+s;return'"'+s.replace(/"/g,'""')+'"'};
function csvText(){const rows=[['Record','Name','Generation','Type or system','Quantity','Spare','Brand','Condition','Paid each','Value each','Parts','Notes']];
 for(const t of all('tops')){const s=sysOf(t.sys);rows.push(['Beyblade (built from Parts rows)',t.name,famName(s?.fam),s?.name,1,'',t.brand,t.condition,t.paid,t.value,Object.entries(t.slots).map(([k,v])=>k+': '+(data.parts.get(v)?.name||'built in')).join('; '),t.notes])}
 for(const p of all('parts'))rows.push(['Part',p.name,famName(p.fam),p.slot,p.qty,spare(p),p.brand,p.condition,p.paid,p.value,'',p.notes]);
 for(const g of all('gear'))rows.push([g.kind,g.name,famName(g.fam),g.cat,g.qty,'',g.brand,g.condition,g.paid,g.value,'',g.notes]);
 return rows.map(r=>r.map(cell).join(',')).join('\r\n')}
function offer(filename,text,type){const url=URL.createObjectURL(new Blob([text],{type}));h('a',{href:url,download:filename}).click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
$('csv').onclick=()=>offer('beyblade-inventory.csv',csvText(),'text/csv');
$('backup').onclick=()=>offer('beyblade-backup.json',JSON.stringify(payload(),null,1),'application/json');
$('restore').onclick=()=>$('file').click();
$('file').onchange=async e=>{const file=e.target.files[0];e.target.value='';if(!file)return;
 let j;try{j=JSON.parse(await file.text())}catch{j=null}
 if(!valid(j)){$('status').textContent='That file is not a backup from this page.';return}
 let n=0;const m=await commit(()=>{for(const c of COLS)for(const x of j[c]){save(c,x);n++}},'Restore backup');
 $('status').textContent=m||`Restored ${n} records. Records not in the backup were left as they were.`};

function signedOut(){ready=false;fill(null);if($('dlg').open)$('dlg').close();$('app').hidden=$('logout').hidden=$('csv').hidden=$('backup').hidden=$('restore').hidden=true;$('signin').hidden=false;$('status').textContent=''}
function pickRepo(repos){repo=$('repo').value;try{localStorage.setItem('bey-repo',repo)}catch{}
 $('warn').textContent=repos.find(r=>r.name===repo&&!r.private)?'This repository is public. Anyone can see your inventory and values.':'';load()}
$('logout').onclick=async()=>{await fetch('/api/logout',{method:'POST'});signedOut()};
$('reload').onclick=()=>load();
(async()=>{$('restore').hidden=true;render();
 try{const me=await api('/api/me'),{repos}=await api('/api/repos');
  $('app').hidden=$('logout').hidden=$('csv').hidden=$('backup').hidden=$('restore').hidden=false;
  $('manage').href=me.installUrl;
  let last='';try{last=localStorage.getItem('bey-repo')||''}catch{}
  $('repo').replaceChildren(h('option',{value:''},'Choose a repository'),...repos.map(r=>h('option',{value:r.name},r.name+(r.private?'':' (public)'))));
  $('repo').value=repos.some(r=>r.name===last)?last:'';$('repo').onchange=()=>pickRepo(repos);
  $('status').textContent=repos.length?'Signed in as '+me.login+'. Choose a repository.':'No repositories yet. Choose Add or remove repositories, then reload this page.';
  if($('repo').value)pickRepo(repos)}
 catch(e){signedOut();if(e.status!==401)$('status').textContent=e.message}
})();

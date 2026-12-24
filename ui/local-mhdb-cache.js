/* Per-device MHDB API cache. No bundled API responses; no saved-build storage access. */
(function(root){
'use strict';
const KEYS=['skills','armor','decorations','charms','sets','weapons','monsters'];
const WEAPON_KINDS=['great-sword','long-sword','sword-shield','dual-blades','hammer','hunting-horn','lance','gunlance','switch-axe','charge-blade','insect-glaive','light-bowgun','heavy-bowgun','bow'];
const DB_NAME='mhwilds-api-cache-v1';
// Verified Japanese API snapshots. The import timestamp is not a game build number.
const MONSTER_IMPORT = Object.freeze({
  version:"2026-12-18T19:25:53+00:00",
  newData:"4045fefa7e980201b728a55320dac593649617e54f3257302f7d689b92d0f837",
  oldData:"79164119a120437ac66dfac78ce4eee6a2190b40bbb52ebc1de0d840f058fb1a",
  oldMonsters:"14c26e508b7cae8a692869756aa7920c1ecd0cdd742d14b1ed1efbeb5a547952"
});
const LARGE_ROSTER = new Map([
  [1,-2003468672,"ゾ・シア"],
  [2,-1916429696,"護竜ドシャグマ"],
  [3,-1547364608,"レ・ダウ"],
  [4,-1528962176,"ラバラ・バリナ"],
  [5,-1440201088,"ババコンガ"],
  [6,-1363370496,"ネルスキュラ"],
  [7,-758250816,"ゴア・マガラ"],
  [8,-535078400,"グラビモス"],
  [9,-283654400,"護竜アルシュベルド"],
  [10,-34937520,"ケマトリス"],
  [11,15,"ドシャグマ"],
  [12,16,"バーラハーラ"],
  [13,26,"リオレイア"],
  [14,33,"チャタカブラ"],
  [15,32634,"タマミツネ"],
  [16,107194928,"護竜アンジャナフ亜種"],
  [17,222933952,"ヒラバミ"],
  [18,402056736,"イャンクック"],
  [19,567628288,"ププロポル"],
  [20,746996864,"アルシュベルド"],
  [21,777460864,"アジャラカン"],
  [22,1049705664,"ゲリョス"],
  [23,1401863296,"シーウー"],
  [24,1411933184,"護竜リオレウス"],
  [25,1467998976,"ウズ・トゥナ"],
  [26,1553456768,"ジン・ダハド"],
  [27,1657778432,"ヌ・エグドラ"],
  [28,1663995904,"護竜オドガロン亜種"],
  [29,1965232896,"リオレウス"],
  [30,2129596800,"ドドブランゴ"],
  [31,-1083842944,"ラギアクルス"],
  [32,25,"セルレギオス"],
  [33,21849,"オメガ・プラネテス"],
  [34,13052,"ゴグマジオス"]
].map(([id,gameId,name])=>[gameId,{id,name}]));

// The owner identified these indistinguishable records individually for the pinned pair.
const OWNER_PART_PAIRS = new Map([
  [-1547364608, [[2583,3307],[2584,3308]]],
  [13052, [[2718,3459],[2719,3460],[2720,3461],[2721,3462],[2722,3463],[2723,3464]]]
]);

function check(ok,reason){if(!ok)throw Error(reason);}
function validateData(data){
  check(data&&typeof data==='object','CACHE_SCHEMA');
  for(const key of KEYS){
    const rows=data[key];check(Array.isArray(rows)&&(key==='monsters'||rows.length>0),'CACHE_DATASET:'+key);
    const ids=new Set();for(const row of rows){check(row&&Number.isInteger(row.id)&&row.id>0&&!ids.has(row.id),'CACHE_ID:'+key);ids.add(row.id);}
  }
  check(WEAPON_KINDS.every(k=>data.weapons.some(w=>w.kind===k)),'CACHE_WEAPON_KINDS');
  check(data.weapons.every(w=>WEAPON_KINDS.includes(w.kind)&&typeof w.name==='string'&&Number.isFinite(w.damage?.raw)),'CACHE_WEAPON_SCHEMA');
  check(data.armor.every(a=>['head','chest','arms','waist','legs'].includes(a.kind)&&typeof a.name==='string'),'CACHE_ARMOR_SCHEMA');
  const skills=new Map(data.skills.map(s=>[s.id,s]));
  for(const charm of data.charms)check(Array.isArray(charm.ranks),'CACHE_CHARM_RANKS');
  for(const row of [...data.weapons,...data.armor,...data.decorations,...data.charms.flatMap(c=>c.ranks)]){
    check(Array.isArray(row.skills),'CACHE_SKILL_ARRAY');
    for(const rank of row.skills){const canonical=skills.get(rank.skill?.id);check(canonical&&Number.isInteger(rank.level)&&rank.level>0&&typeof canonical.name==='string'&&rank.skill.name===canonical.name,'CACHE_SKILL_REFERENCE');}}
  return Object.fromEntries(KEYS.map(k=>[k,data[k].length]));
}
function identity(row){return JSON.stringify([row.gameId??null,row.kind??null,row.name??null]);}
function validateApiMonsters(monsters){
  const gameIds=new Set(),partIds=new Set();
  for(const monster of monsters){
    check(Number.isSafeInteger(monster.gameId)&&!gameIds.has(monster.gameId)&&
      ['large','small'].includes(monster.kind)&&typeof monster.name==='string'&&monster.name.trim()&&
      Array.isArray(monster.parts),'CACHE_MONSTER_SCHEMA:'+monster.id);
    gameIds.add(monster.gameId);
    for(const part of monster.parts){
      check(part&&Number.isSafeInteger(part.id)&&part.id>0&&!partIds.has(part.id)&&
        typeof part.kind==='string'&&part.kind.trim(),'CACHE_MONSTER_PART_SCHEMA:'+monster.id);
      partIds.add(part.id);
    }
  }
}
function canonicalRecord(value){
  if(Array.isArray(value))return value.map(canonicalRecord);
  if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(key=>[key,canonicalRecord(value[key])]));
  return value;
}
const byId=rows=>[...rows].sort((a,b)=>a.id-b.id);
const orderedMonsters=rows=>byId(rows).map(row=>({...row,parts:byId(row.parts)}));
const oldMonsterScope=rows=>orderedMonsters(rows).map(({id,gameId,name,kind,parts})=>({id,gameId,name,kind,parts}));
const orderedData=data=>Object.fromEntries(Object.entries(data).map(([key,rows])=>[key,key==='monsters'?orderedMonsters(rows):byId(rows)]));
const canonicalHash=value=>hash(canonicalRecord(value));
const equalsCanonical=(a,b)=>JSON.stringify(canonicalRecord(a))===JSON.stringify(canonicalRecord(b));

async function prepareApiData(data,version){
  const seenIds=new Set(),seenGameIds=new Set(),monsters=[];
  let missingKind=false;
  for(const row of data.monsters){
    const id=row?.id,gameId=row?.gameId,expected=LARGE_ROSTER.get(gameId);
    check(Number.isSafeInteger(id)&&id>0&&Number.isSafeInteger(gameId)&&!seenIds.has(id)&&!seenGameIds.has(gameId),'CACHE_MONSTER_SCHEMA:'+id);
    seenIds.add(id);seenGameIds.add(gameId);
    if(row.kind==='small'){
      check(!expected&&![...LARGE_ROSTER.values()].some(x=>x.id===id),'CACHE_MONSTER_KIND_CONFLICT:'+id);
      continue;
    }
    check(expected?.id===id&&expected.name===row.name,'CACHE_MONSTER_ROSTER:'+id);
    check(!Object.hasOwn(row,'kind')||row.kind==='large','CACHE_MONSTER_KIND_CONFLICT:'+id);
    if(!Object.hasOwn(row,'kind'))missingKind=true;
    monsters.push({...row,kind:'large'});
  }
  check(monsters.length===LARGE_ROSTER.size,'CACHE_MONSTER_ROSTER_COUNT');
  validateApiMonsters(monsters);
  for(const row of monsters){
    check(row.parts.length>0&&row.parts.every(part=>part.monster?.id===row.id),'CACHE_MONSTER_PART_PARENT:'+row.id);
  }
  const result={...data,monsters};
  check((!missingKind&&version!==MONSTER_IMPORT.version)||await isPinnedImport(result,version),'CACHE_MONSTER_SOURCE_UNVERIFIED');
  return result;
}
async function isPinnedImport(data,version){
  return version===MONSTER_IMPORT.version&&await canonicalHash(orderedData(data))===MONSTER_IMPORT.newData;
}
async function isPinnedLegacy(pack){
  if(!pack?.data.monsters.every(row=>Array.isArray(row.parts)))return false;
  return await canonicalHash(oldMonsterScope(pack.data.monsters))===MONSTER_IMPORT.oldMonsters;
}
async function hasVerifiedOldSnapshot(pack){
  try{
    await verify(pack);
    const data=Object.fromEntries(KEYS.map(key=>[key,pack.data[key]]));
    return pack.apiVersion===null&&await canonicalHash(orderedData(data))===MONSTER_IMPORT.oldData;
  }catch{return false;}
}
function partIdentity(part){
  const {id,monster,...fields}=part;
  return JSON.stringify(canonicalRecord(fields));
}
function identityIndex(parts){
  const index=new Map();
  for(const part of parts){
    const key=partIdentity(part);
    const matches=index.get(key)??[];
    matches.push(part.id);
    index.set(key,matches);
  }
  return index;
}
async function monsterRekeyBridge(pack,source){
  if(!pack||!source||!await isPinnedLegacy(source)||!await isPinnedImport(pack.data,pack.apiVersion))return null;
  const targets={}, ownerTargets={};
  const ownerSource=await hasVerifiedOldSnapshot(source);
  for(const old of source.data.monsters){
    const row=pack.data.monsters.find(m=>m.id===old.id);
    const before=identityIndex(old.parts),after=identityIndex(row.parts);
    targets[old.id]=Object.fromEntries([...before].flatMap(([key,ids])=>{
      const next=after.get(key);
      return ids.length===1&&next?.length===1?[[ids[0],String(next[0])]]:[];
    }));
    const specified=ownerSource&&old.gameId===row.gameId?OWNER_PART_PAIRS.get(old.gameId):null;
    if(!specified)continue;
    const used=new Set(Object.values(targets[old.id]));
    const claimed=new Set(), explicit={};
    for(const [oldId,newId] of specified){
      const original=old.parts.find(part=>part.id===oldId), replacement=row.parts.find(part=>part.id===newId);
      if(!original||!replacement||partIdentity(original)!==partIdentity(replacement)||
         Object.hasOwn(targets[old.id],oldId)||Object.hasOwn(explicit,oldId)||used.has(String(newId))||claimed.has(newId))return null;
      explicit[oldId]=String(newId);
      claimed.add(newId);
    }
    ownerTargets[old.id]=explicit;
    Object.assign(targets[old.id],explicit);
  }
  return {sourceHash:source.sha256,targetHash:pack.sha256,targets,ownerTargets};
}
function assertCompatible(oldData,next,{preserveMonsterParts=false,allowMonsterRekey=false}={}){
  if(!oldData?.weapons?.length)return;
  for(const key of KEYS){
    const map=new Map(next[key].map(x=>[x.id,x]));
    for(const old of oldData[key]||[]){const row=map.get(old.id);check(row,'CACHE_MISSING_ID:'+key+':'+old.id);check(identity(row)===identity(old),'CACHE_IDENTITY:'+key+':'+old.id);
      if(key==='monsters'&&preserveMonsterParts&&!allowMonsterRekey){
        // MHDB can recreate its part IDs. Preserve the previous part data for
        // each ID; a changed record needs upstream identity evidence.
        const parts=new Map(row.parts.map(part=>[part.id,part]));
        for(const part of old.parts||[]){
          const candidate=parts.get(part.id);
          check(candidate&&equalsCanonical(candidate,part),'CACHE_MONSTER_PART_IDENTITY:'+old.id+':'+part.id);
        }
      }
      if(key==='charms')for(const rank of old.ranks||[]){const r=row.ranks?.find(x=>x.id===rank.id);check(r&&r.name===rank.name,'CACHE_IDENTITY:charm-rank:'+rank.id);}
    }
  }
}
async function hash(data){
  check(root.crypto?.subtle,'CACHE_CRYPTO_UNAVAILABLE');
  const bytes=new TextEncoder().encode(JSON.stringify(data));
  return [...new Uint8Array(await root.crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');
}
function validVersion(v){return typeof v==='string'&&/^\d{4}-\d\d-\d\dT/.test(v)&&Number.isFinite(Date.parse(v));}
async function create(data,apiVersion,{legacy=false,savedAt=new Date().toISOString()}={}){
  check(validVersion(apiVersion)||(legacy&&apiVersion===null),'CACHE_VERSION');
  const counts=validateData(data),copy=JSON.parse(JSON.stringify(data));
  return {schemaVersion:1,locale:'ja',adapterVersion:'api-artia-v1',apiVersion,legacy,savedAt,counts,sha256:await hash(copy),data:copy};
}
async function verify(pack){
  check(pack?.schemaVersion===1&&pack.locale==='ja'&&pack.adapterVersion==='api-artia-v1','CACHE_SCHEMA');
  check(validVersion(pack.apiVersion)||(pack.legacy===true&&pack.apiVersion===null),'CACHE_VERSION');
  check(Number.isFinite(Date.parse(pack.savedAt)),'CACHE_CAPTURE_DATE');
  const counts=validateData(pack.data);
  check(KEYS.every(k=>counts[k]===pack.counts?.[k]),'CACHE_COUNT');
  check(pack.sha256===await hash(pack.data),'CACHE_HASH');return pack;
}
function open(){return new Promise((resolve,reject)=>{
  if(!root.indexedDB)return reject(Error('CACHE_IDB_UNAVAILABLE'));
  let settled=false,request;const finish=(error,db)=>{if(settled){db?.close();return;}settled=true;clearTimeout(timer);error?reject(error):resolve(db);};
  const timer=setTimeout(()=>finish(Error('CACHE_IDB_TIMEOUT')),5000);
  try{request=root.indexedDB.open(DB_NAME,1);}catch(e){finish(e);return;}
  request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains('snapshots'))request.result.createObjectStore('snapshots');};
  request.onsuccess=()=>finish(null,request.result);request.onerror=()=>finish(request.error||Error('CACHE_IDB_OPEN'));request.onblocked=()=>finish(Error('CACHE_IDB_BLOCKED'));
});}
async function transact(mode,action){
  const db=await open();try{return await new Promise((resolve,reject)=>{
    const tx=db.transaction('snapshots',mode),store=tx.objectStore('snapshots');let value,error;
    tx.oncomplete=()=>resolve(value);tx.onabort=()=>reject(error||tx.error||Error('CACHE_TRANSACTION_ABORTED'));tx.onerror=()=>{};
    const run=fn=>{try{fn();}catch(e){error=e;tx.abort();}};
    run(()=>action(store,x=>{value=x;},run));
  });}finally{db.close();}
}
async function read(){return transact('readonly',(s,done)=>{const a=s.get('active'),p=s.get('previous');p.onsuccess=()=>done({active:a.result||null,previous:p.result||null});});}
async function replacePair(before,after){
  return transact('readwrite',(s,done,run)=>{const a=s.get('active'),p=s.get('previous');p.onsuccess=()=>run(()=>{
    check(JSON.stringify({active:a.result||null,previous:p.result||null})===JSON.stringify(before),'CACHE_CHANGED_IN_OTHER_TAB');
    if(JSON.stringify(before)!==JSON.stringify(after))for(const key of ['active','previous'])after[key]?s.put(after[key],key):s.delete(key);
    done(after);
  });});
}
async function verifiedOrNull(pack){try{return pack?await verify(pack):null;}catch{return null;}}
async function commitUpdate(pack,{currentApiData=null}={}){
  await verify(pack);
  // Require known affinity for new data without changing how archived generations are read.
  check(pack.data.weapons.every(weapon=>Number.isFinite(weapon.affinity)&&
    Object.values(weapon.artiaFixedVariants??{}).every(variant=>
      variant?.affinityKnown!==false&&Number.isFinite(variant?.affinity))),'CACHE_WEAPON_SCHEMA');
  const preserveMonsterParts=currentApiData!==null;
  const before=await read(),old=await verifiedOrNull(before.active),previous=await verifiedOrNull(before.previous);
  const base=old||previous;
  let bridge=null,allowMonsterRekey=false;
  if(preserveMonsterParts){
    validateApiMonsters(pack.data.monsters);
    bridge=await monsterRekeyBridge(pack,base);
    allowMonsterRekey=!!bridge;
    const liveSource=allowMonsterRekey&&currentApiData.monsters.every(row=>Array.isArray(row.parts))&&
      await canonicalHash(oldMonsterScope(currentApiData.monsters))===MONSTER_IMPORT.oldMonsters;
    assertCompatible(currentApiData,pack.data,{preserveMonsterParts,allowMonsterRekey:liveSource});
  }
  if(base){check(!base.apiVersion||!pack.apiVersion||Date.parse(pack.apiVersion)>=Date.parse(base.apiVersion),'CACHE_VERSION_DOWNGRADE');
    assertCompatible(base.data,pack.data,{preserveMonsterParts,allowMonsterRekey});}
  if(old?.sha256===pack.sha256&&old.apiVersion===pack.apiVersion){
    await replacePair(before,before);
    return {pack:old,before,after:before,changed:false,monsterRekey:await monsterRekeyBridge(pack,previous)};
  }
  // Retain the verified legacy package as a whole, including ambiguous parts.
  const retainOld=preserveMonsterParts&&previous&&await isPinnedLegacy(previous)&&!allowMonsterRekey;
  const after={active:pack,previous:retainOld?previous:base};
  await replacePair(before,after);
  return {pack,before,after,changed:true,monsterRekey:bridge};
}
async function rollbackUpdate(expected=null){
  const before=await read();check(before.previous,'CACHE_NO_PREVIOUS');
  if(expected)check(before.active?.sha256===expected.active?.sha256&&before.previous.sha256===expected.previous?.sha256,'CACHE_CHANGED_IN_OTHER_TAB');
  const previous=await verify(before.previous),active=await verify(before.active);
  assertCompatible(active.data,previous.data);
  const after={active:previous,previous:active};await replacePair(before,after);return {pack:previous,before,after,changed:true};
}
// A corrupt active is never a compatibility authority. Preserve the validated
// previous generation and compare both stored records before promoting it.
async function rescuePrevious(){
  const before=await read();check(!await verifiedOrNull(before.active),'CACHE_ACTIVE_VALID');
  const pack=await verify(before.previous),after={active:pack,previous:pack};
  await replacePair(before,after);return {pack,before,after,changed:true};
}
async function undo(receipt){if(receipt?.changed)await replacePair(receipt.after,receipt.before);}
async function commit(pack){return (await commitUpdate(pack)).pack;}
async function rollback(){return (await rollbackUpdate()).pack;}
// Read the one historical browser-persistence format without creating/upgrading it.
function readLegacyCache(){return new Promise((resolve,reject)=>{
  if(!root.indexedDB)return resolve(null);
  let settled=false,missing=false,db=null;
  const finish=(error,value)=>{if(settled)return;settled=true;clearTimeout(timer);db?.close();error?reject(error):resolve(value);};
  const timer=setTimeout(()=>finish(Error('LEGACY_CACHE_TIMEOUT')),5000);
  let request;try{request=root.indexedDB.open('mhwilds-db-cache-v1',1);}catch(error){finish(error);return;}
  request.onupgradeneeded=()=>{missing=true;request.transaction.abort();};
  request.onerror=()=>finish(missing?null:request.error, null);
  request.onblocked=()=>finish(Error('LEGACY_CACHE_BLOCKED'));
  request.onsuccess=()=>{
    db=request.result;if(settled){db.close();return;}
    if(!db.objectStoreNames.contains('records')){finish(Error('LEGACY_CACHE_STORE'));return;}
    try{
      const tx=db.transaction('records','readonly'),get=tx.objectStore('records').get('data');let record;
      get.onsuccess=()=>{record=get.result;};
      tx.oncomplete=()=>{if(record==null){finish(null,null);return;}if(record.schemaVersion!==1||!record.pack||typeof record.pack!=='object'){finish(Error('LEGACY_CACHE_SCHEMA'));return;}finish(null,record.pack);};
      tx.onabort=()=>finish(tx.error||Error('LEGACY_CACHE_READ'));tx.onerror=()=>{};
    }catch(error){finish(error);}
  };
});}
async function commitLegacy(pack,{allowUnreadableMemory=false}={}){
  await verify(pack);let before;
  try{before=await read();}catch(error){
    // Historical localStorage was usable without IndexedDB. This is explicitly
    // memory-only with unknown current state, never permission to replace it.
    if(!allowUnreadableMemory||!(error?.message==='CACHE_IDB_UNAVAILABLE'||['SecurityError','VersionError'].includes(error?.name)))throw error;
    return {pack,changed:false,legacyInstalled:false,currentCacheUnknown:true,migrationNotPersisted:true};
  }
  const active=await verifiedOrNull(before.active),previous=await verifiedOrNull(before.previous);
  // Valid current generations always win, including if an earlier adoption failed.
  if(active||previous)return {pack:active||previous,before,after:before,changed:false,legacyInstalled:false};
  const after={active:pack,previous:before.previous||before.active||null};
  try{await replacePair(before,after);}catch(error){
    // Quota is reported only after the transaction aborts. Do not use this path
    // for CAS conflict, timeout or any uncertain write; reread both generations.
    if(error?.name!=='QuotaExceededError')throw error;
    const current=await read(),latest=await verifiedOrNull(current.active)||await verifiedOrNull(current.previous);
    return {pack:latest||pack,before:current,after:current,changed:false,legacyInstalled:false,migrationNotPersisted:!latest};
  }
  return {pack,before,after,changed:true,legacyInstalled:true};
}
async function clear(){return transact('readwrite',(s)=>s.clear());}
const api={KEYS,WEAPON_KINDS,DB_NAME,validateData,assertCompatible,prepareApiData,monsterRekeyBridge,hasVerifiedOldSnapshot,create,verify,read,commit,rollback,commitUpdate,rollbackUpdate,rescuePrevious,undo,clear,readLegacyCache,commitLegacy};
if(typeof module==='object'&&module.exports)module.exports=api;else root.MHWLocalDBCache=api;
})(typeof globalThis==='object'?globalThis:this);

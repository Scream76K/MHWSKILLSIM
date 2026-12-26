(function(root){
  'use strict';
  const format='mhws-equipment-share';
  const armorKeys=['head','chest','arms','waist','legs'];
  const slotKey=/^(?:w[0-2]|(?:head|chest|arms|waist|legs)[0-2]|c[0-2]|cw0)$/;
  const sizeLimit=32768;
  const partsValues={
    magazineAmmo:['normal','pierce','spread','element'],
    powderAmmo:['normal','pierce','spread','element'],
    modePart:['rapid','special','normal1','normal2','ignition1','ignition2','recovery','rapidRecovery','specialRecovery',
      'mag:normal','mag:pierce','mag:spread','mag:element','powder:normal','powder:pierce','powder:spread','powder:element'],
    specialShot:['counter','grenade'],specialPrimary:['machine','piercing'],lightSpecial:['blast','adhesive']
  };
  const artiaKeys=['production','element','baseStage','sameElementPartCount','restores','seriesSkill','groupSkill','attributeProductionBonus'];
  const restoration=value=>value==='none'||typeof value==='string'&&/^(?:(?:atk|aff|elem|sharp):(I|II|III|EX)|capacity:(I|EX))$/.test(value);
  function check(value,reason){
    if(!value)throw new Error('SHARE_'+reason);
  }
  const object=value=>value!==null&&typeof value==='object'&&Object.getPrototypeOf(value)===Object.prototype;
  const id=value=>typeof value==='string'&&/^-?\d{1,16}$/.test(value);
  const text=value=>typeof value==='string'&&value.length>0&&value.length<=100;
  const int=(value,max,min=0)=>Number.isInteger(value)&&value>=min&&value<=max;
  const stable=(group,row)=>Number.isSafeInteger(row?.gameId)&&
    (group!=='weapons'||Number(row.gameId)!==0||!row.artiaVariants)?String(row.gameId):null;

  function shape(value,allowed,required=allowed){
    check(object(value)&&Object.keys(value).every(key=>allowed.includes(key))&&required.every(key=>Object.hasOwn(value,key)),'SHAPE');
  }
  function ref(value){
    if(value===null)return;
    shape(value,['id','gameId'],['id']);
    check(id(value.id)&&(!Object.hasOwn(value,'gameId')||id(value.gameId)),'ID');
  }
  function array(value,max){
    check(Array.isArray(value)&&value.length<=max,'RANGE');
  }

  function validate(input,catalog){
    shape(input,['format','schemaVersion','source','equipment']);
    check(input.format===format&&input.schemaVersion===1,'FORMAT');
    const {source,equipment:e}=input;
    shape(source,['release','mhdbVersion','adoptedDbFingerprint']);
    check(text(source.release)&&text(source.mhdbVersion)&&
      typeof source.adoptedDbFingerprint==='string'&&/^[a-f0-9]{64}$/.test(source.adoptedDbFingerprint),'SOURCE');
    shape(e,['weaponId','weaponKind','armor','decos','charm','artia','bowgunParts'],
      ['weaponId','weaponKind','armor','decos','charm']);
    ref(e.weaponId);
    check(catalog.weaponKinds.includes(e.weaponKind),'WEAPON_KIND');
    shape(e.armor,armorKeys);
    Object.values(e.armor).forEach(ref);
    check(object(e.decos)&&Object.keys(e.decos).every(key=>slotKey.test(key)),'SLOT');
    Object.values(e.decos).forEach(value=>{check(value!==null,'SLOT');ref(value);});
    shape(e.charm,['skills','slots','weaponSlots']);
    array(e.charm.skills,3);
    array(e.charm.slots,3);
    array(e.charm.weaponSlots,1);
    check(e.charm.slots.every(lv=>int(lv,3))&&e.charm.weaponSlots.every(lv=>lv===1),'CHARM_SLOTS');
    for(const skill of e.charm.skills){
      shape(skill,['skill','level']);
      check(skill.skill!==null&&int(skill.level,99,1),'SKILL_LEVEL');
      ref(skill.skill);
    }
    check(new Set(e.charm.skills.map(entry=>entry.skill.id)).size===e.charm.skills.length,'SKILL_DUPLICATE');
    if(Object.hasOwn(e,'bowgunParts')){
      shape(e.bowgunParts,Object.keys(partsValues),[]);
      check(['light-bowgun','heavy-bowgun'].includes(e.weaponKind)&&
        Object.entries(e.bowgunParts).every(([key,value])=>partsValues[key].includes(value))&&
        !(e.bowgunParts.magazineAmmo&&e.bowgunParts.powderAmmo),'PARTS');
    }
    if(Object.hasOwn(e,'artia')){
      shape(e.artia,artiaKeys,['production','element','sameElementPartCount','restores']);
      const a=e.artia;
      array(a.restores,5);
      check(['attack','affinity','element'].includes(a.production)&&
        ['fire','water','ice','thunder','dragon','poison','paralysis','sleep','blast'].includes(a.element)&&
        int(a.sameElementPartCount,3)&&a.restores.length===5&&a.restores.every(restoration)&&
        (!Object.hasOwn(a,'baseStage')||['I','II'].includes(a.baseStage))&&
        (!Object.hasOwn(a,'attributeProductionBonus')||typeof a.attributeProductionBonus==='number'&&Number.isFinite(a.attributeProductionBonus)&&a.attributeProductionBonus>=0&&a.attributeProductionBonus<=1000),'ARTIA');
      ref(a.seriesSkill??null);
      ref(a.groupSkill??null);
    }
  }

  function serializeEquipmentShare(snapshot,source,catalog){
    const find=(group,value)=>catalog.records[group].find(row=>String(row.id)===String(value));
    const makeRef=(group,row)=>{
      check(row,'UNRESOLVED_EXPORT');
      const gameId=stable(group,row);
      return {id:String(row.id),...(gameId===null?{}:{gameId})};
    };
    const lookup=(group,value)=>value==null||value===''?null:makeRef(group,find(group,value));
    const weapon=find('weapons',snapshot.weaponId);
    const charm=snapshot.charmCustom||{};
    const equipment={
      weaponId:lookup('weapons',snapshot.weaponId),weaponKind:snapshot.weaponKind,
      armor:Object.fromEntries(armorKeys.map(key=>[key,lookup('armor',snapshot.armor?.[key])])),
      decos:Object.fromEntries(Object.entries(snapshot.decos||{}).filter(([key,value])=>slotKey.test(key)&&value)
        .map(([key,value])=>[key,lookup('decorations',value)])),
      charm:{
        skills:(charm.skills||[]).filter(skill=>skill.name).map(skill=>{
          const name=catalog.skillName?.(skill.name)??skill.name;
          const matches=catalog.records.skills.filter(row=>row.name===name);
          check(matches.length===1,'UNRESOLVED_EXPORT');
          return {skill:makeRef('skills',matches[0]),level:Number(skill.level)};
        }),
        slots:[...(charm.slots||[])],weaponSlots:[...(charm.weaponSlots||[])]
      }
    };
    if(snapshot.bowgunParts)equipment.bowgunParts=Object.fromEntries(Object.keys(partsValues)
      .filter(key=>Object.hasOwn(snapshot.bowgunParts,key)).map(key=>[key,snapshot.bowgunParts[key]]));
    if(weapon&&catalog.isArtia(weapon)){
      const a=snapshot.artia;
      equipment.artia={
        production:a.production,element:a.element,sameElementPartCount:a.sameElementPartCount,restores:[...a.restores],
        ...(a.baseStage?{baseStage:a.baseStage}:{}),
        seriesSkill:lookup('skills',a.seriesSkill),groupSkill:lookup('skills',a.groupSkill)
      };
      if(String(a.attributeProductionBonusWeaponId)===String(weapon.id)&&a.attributeProductionBonus!=null){
        equipment.artia.attributeProductionBonus=Number(a.attributeProductionBonus);
      }
    }
    const input={format,schemaVersion:1,source:{release:source.release,mhdbVersion:source.mhdbVersion,
      adoptedDbFingerprint:source.adoptedDbFingerprint},equipment};
    const result=JSON.stringify(input,null,2);
    check(prepareEquipmentShare(result,catalog).missing.length===0,'UNRESOLVED_EXPORT');
    return result;
  }

  function prepareEquipmentShare(raw,catalog){
    check(typeof raw==='string'&&raw.length<=sizeLimit,'SIZE');
    let input;
    try{input=JSON.parse(raw);}catch{throw new Error('SHARE_JSON');}
    validate(input,catalog);
    const {equipment:e,source}=input;
    const sameDb=source.adoptedDbFingerprint===catalog.source.adoptedDbFingerprint;
    const missing=[];
    const omit=(path,id,reason)=>{missing.push({path,id,reason});return null;};
    function resolve(group,value,path,scope=()=>true){
      if(value===null)return null;
      const rows=catalog.records[group];
      // MHDB record IDs span all weapon kinds; game IDs are scoped by kind.
      const byId=rows.filter(row=>String(row.id)===value.id);
      if(byId.length>1||byId.length===1&&
         (!scope(byId[0])||value.gameId!==undefined&&stable(group,byId[0])!==value.gameId)){
        return omit(path,value.id,'IDENTITY_CONFLICT');
      }
      const byStable=value.gameId===undefined?[]:rows.filter(row=>scope(row)&&stable(group,row)===value.gameId);
      if(byStable.length>1)return omit(path,value.id,'IDENTITY_CONFLICT');
      if(sameDb&&byId.length===1)return byId[0];
      if(!sameDb&&byStable.length===1)return byStable[0];
      return omit(path,value.id,'IDENTITY_UNRESOLVED');
    }
    const weaponById=e.weaponId&&catalog.records.weapons.find(row=>String(row.id)===e.weaponId.id);
    if(sameDb&&weaponById)check(catalog.kind(weaponById)===e.weaponKind,'WEAPON_KIND');
    const weapon=resolve('weapons',e.weaponId,'weaponId',row=>catalog.kind(row)===e.weaponKind);
    if(!weapon&&e.weaponId===null)omit('weaponId',null,'WEAPON_UNSELECTED');
    const armor={};
    for(const key of armorKeys){
      const value=e.armor[key];
      const row=resolve('armor',value,'armor.'+key);
      if(row)check(row.kind===key,'ARMOR_KIND');
      armor[key]=row;
    }
    const charm={slots:e.charm.slots.slice(),weaponSlots:e.charm.weaponSlots.slice(),skills:[]};
    for(const [position,entry] of e.charm.skills.entries()){
      const skill=resolve('skills',entry.skill,'charm.skills.'+position);
      if(!skill)continue;
      const type=catalog.skillType(skill);
      check((type==='armor'||type==='weapon')&&skill.ranks?.some(rank=>Number(rank.level)===entry.level),'SKILL_LEVEL');
      charm.skills.push({name:skill.name,level:entry.level,type});
    }
    check(catalog.validCharm(charm),'CHARM_SLOTS');
    const slots=catalog.slots(weapon,armor,charm);
    const decos={};
    for(const [key,value] of Object.entries(e.decos)){
      const path='decos.'+key;
      const deco=resolve('decorations',value,path);
      if(!deco)continue;
      const slot=slots.find(slot=>slot.key===key);
      if(!slot&&((!weapon&&key.startsWith('w'))||armorKeys.some(part=>key.startsWith(part)&&!armor[part]&&e.armor[part]))){
        omit(path,value.id,'OWNER_UNRESOLVED');
        continue;
      }
      check(slot&&catalog.validDecoration(deco,slot),'SLOT_FIT');
      decos[key]=String(deco.id);
    }
    const snapshot={weaponId:weapon?String(weapon.id):null,weaponKind:e.weaponKind,
      armor:Object.fromEntries(armorKeys.map(key=>[key,armor[key]?String(armor[key].id):null])),
      charmCustom:{...charm,weaponSlot:charm.weaponSlots.length>0},decos};
    if(e.bowgunParts){
      if(weapon){
        snapshot.bowgunParts={...e.bowgunParts,weaponId:String(weapon.id)};
        check(catalog.validParts(snapshot.bowgunParts,weapon),'PARTS');
      }else omit('bowgunParts',null,'OWNER_UNRESOLVED');
    }
    if(e.artia){
      const a=e.artia;
      if(weapon){
        check(catalog.isArtia(weapon),'ARTIA');
        const series=resolve('skills',a.seriesSkill??null,'artia.seriesSkill');
        const group=resolve('skills',a.groupSkill??null,'artia.groupSkill');
        check((!series||series.kind==='set')&&(!group||group.kind==='group'),'ARTIA_SKILL');
        snapshot.artia={...a,seriesSkill:series?String(series.id):'',groupSkill:group?String(group.id):''};
        if(a.attributeProductionBonus!=null)snapshot.artia.attributeProductionBonusWeaponId=String(weapon.id);
        check(!catalog.validArtia||catalog.validArtia(snapshot.artia,weapon),'ARTIA');
      }else omit('artia',null,'OWNER_UNRESOLVED');
    }
    return {snapshot,missing,source};
  }
  const batchFormat='mhws-equipment-builds';
  const batchSizeLimit=2000000;
  const batchCountLimit=1000;
  const validBuildName=name=>typeof name==='string'&&name===name.trim()&&name.length>0&&name.length<=300&&
    !['__proto__','prototype','constructor'].includes(name);
  function prepareEquipmentBatch(raw,catalog){
    check(typeof raw==='string'&&raw.length<=batchSizeLimit&&
      new TextEncoder().encode(raw).length<=batchSizeLimit,'SIZE');
    let parsed;
    try{parsed=JSON.parse(raw);}catch{throw Error('SHARE_JSON');}
    shape(parsed,['format','schemaVersion','source','builds']);
    check(parsed.format===batchFormat&&parsed.schemaVersion===1,'FORMAT');
    array(parsed.builds,batchCountLimit);
    check(parsed.builds.length>0,'RANGE');
    const names=new Set();
    return parsed.builds.map(entry=>{
      shape(entry,['name','equipment']);
      const {name,equipment}=entry;
      check(validBuildName(name)&&!names.has(name),'BUILD_NAME');
      names.add(name);
      return {name,...prepareEquipmentShare(JSON.stringify({format,schemaVersion:1,
        source:parsed.source,equipment}),catalog)};
    });
  }

  function serializeEquipmentBatch(entries,catalog,normalize=snapshot=>snapshot){
    check(entries.length<=batchCountLimit,'BUILD_LIMIT');
    const source=catalog.source;
    const builds=entries.map(([name,snapshot])=>{
      try{
        check(validBuildName(name),'BUILD_NAME');
        const equipment=JSON.parse(serializeEquipmentShare(normalize(snapshot),source,catalog)).equipment;
        return {name,equipment};
      }catch(cause){
        throw Object.assign(new Error('SHARE_BUILD_EXPORT',{cause}),{buildName:name});
      }
    });
    const raw=JSON.stringify({format:batchFormat,schemaVersion:1,source,builds});
    prepareEquipmentBatch(raw,catalog);
    return raw;
  }
  const api={serializeEquipmentShare,prepareEquipmentShare,serializeEquipmentBatch,prepareEquipmentBatch,batchFormat,batchSizeLimit,batchCountLimit};
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.MHWEquipmentShare=api;
})(globalThis);

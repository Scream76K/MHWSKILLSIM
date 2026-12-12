(function(root){
 'use strict';
 // The published attenuation is for each hit total. Distribute it proportionally
 // across physical and elemental channels for the owner-approved comparison.
 const fixedHbgComparison=Object.freeze({
  id:'HBG_ELEMENT_FIXED_SIX_CONTACT_MAGAZINE',
  status:'OWNER_APPROVED_PROVISIONAL',
  scope:'HBG_ELEMENT_FIXED_SIX_CONTACT_MAGAZINE',
  source:'https://gigankuzu.com/wildsheavy/',
  multipliers:Object.freeze([1,1,.95,.90,.75,.75])
 });
 const fixedLbgComparison=Object.freeze({
  ...fixedHbgComparison,
  id:'LBG_ELEMENT_FIXED_SIX_CONTACT_MAGAZINE',
  scope:'LBG_ELEMENT_FIXED_SIX_CONTACT_MAGAZINE',
  attenuationSource:fixedHbgComparison.source,
  source:'https://macarongamemo.com/entry/mhwilds-bowgun-bullets'
 });
 const fixedDragon=Object.freeze({
  id:'DRAGON_NORMAL_SIX_SAME_PART',scope:'DRAGON_NORMAL_SIX_SAME_PART',
  status:'OWNER_APPROVED_PROVISIONAL',source:'https://kuroyonhon.com/mhwilds/memo/21.php',
  rapidProjectiles:2,rapidModifier:0.70,rapidSource:'https://kuroyonhon.com/mhwilds/memo/14.php',rapidApproval:'KAN-40 #11440, owner 2026-12-12',approval:'KAN-44 #11374',multipliers:Object.freeze([1,1,1,1,1,1])
 });
 function fixedComparison(weaponKind,elementType){
  if(elementType==='dragon')return fixedDragon;
  return weaponKind==='light-bowgun'?fixedLbgComparison:fixedHbgComparison;
 }
 const valid=(n,min,max)=>{if(typeof n!=='number'||!Number.isFinite(n)||n<min||n>max)throw Error('HBG_ELEMENT:INVALID_INPUT');return n;};
 function firstHit(o,engine){
  if(!engine||typeof engine.get!=='function')throw Error('HBG_ELEMENT:TECHNIQUE_DB_REQUIRED');
  const weaponKind=o?.weaponKind??'heavy-bowgun',id=({'heavy-bowgun':'HBG_ELEMENT_FIRST_HIT_REFERENCE','light-bowgun':'LBG_ELEMENT_FIRST_HIT_REFERENCE'})[weaponKind];
  if(!id)throw Error('BOWGUN_ELEMENT:WEAPON_UNSUPPORTED');
  const record=engine.get(weaponKind,id),rule=record?.specialSourceValues;
  if(weaponKind==='light-bowgun'&&record?.adoptionStatus!=='OWNER_APPROVED_PROVISIONAL')throw Error('LBG_ELEMENT:ADOPTION_REQUIRED');
  if(rule?.status!=='SOURCE_CONFIRMED'||rule.scope!=='FIRST_HIT_ONLY_NOT_WHOLE_SHOT')throw Error('HBG_ELEMENT:SOURCE_UNRESOLVED');
  if(!o||!Number.isInteger(o.ammoLevel)||!Object.hasOwn(rule.ammo,o.ammoLevel)||!Object.hasOwn(rule.physicalRange,o.range))throw Error('HBG_ELEMENT:STATE_UNRESOLVED');
  const dragon=o.elementType==='dragon',lightGogma=dragon&&weaponKind==='light-bowgun'&&o.gogmaDragon===true&&o.shotMode==='RAPID';
  // The original motion tables list one Dragon shot coefficient (not the four-element rapid coefficient).
  // Lv2 Gogma uses that estimate until a version-matched recording confirms the attribute value.
  const fixedDragonShot=dragon&&o.contactModelId===fixedDragon.id&&(o.shotMode==='NORMAL'||weaponKind==='light-bowgun'&&o.shotMode==='RAPID')&&o.ammoLevel===1;
  const dragonRule=fixedDragonShot?{...rule.dragonAmmo,weaponKind,approval:o.shotMode==='RAPID'?fixedDragon.rapidApproval:fixedDragon.approval,motionSource:o.shotMode==='RAPID'?fixedDragon.rapidSource:rule.dragonAmmo.normalComparisonSource,scope:fixedDragon.scope,motionTechniqueId:weaponKind==='light-bowgun'?'LBG_DRAGON_AMMO':'HBG_DRAGON_AMMO'}:lightGogma?{status:'SOURCE_BACKED_PROVISIONAL',level:2,displayedElement:440,motionTechniqueId:'LBG_DRAGON_AMMO',scope:'GOGMA_LBG_DRAGON_RAPID_FIRST_CONTACT_PER_PROJECTILE',sourceVersion:'UNVERIFIED',motionSource:'https://kuroyonhon.com/mhwilds/memo/14.php',source:'https://kuroyonhon.com/mhwilds/memo/21.php'}:dragon?rule.dragonAmmo:null;
  if(dragon&&(!fixedDragonShot&&!lightGogma&&(weaponKind!=='heavy-bowgun'||dragonRule?.status!=='OWNER_APPROVED_PROVISIONAL')||o.ammoLevel!==dragonRule.level||o.range!=='CRITICAL'))throw Error('HBG_DRAGON:SCOPE_UNSUPPORTED');
  const attack=valid(o.attack,0,10000),affinity=valid(o.affinity,-100,100),criticalMultiplier=valid(o.criticalMultiplier,1,2),hz=valid(o.physicalHitzone,0,100),ehz=valid(o.elementalHitzone,0,100),multiplier=valid(o.elementMultiplier,1,10),flat=valid(o.elementFlat,0,10000),ammo=dragon?{physicalMv:engine.get(weaponKind,dragonRule.motionTechniqueId)?.variableHitSource?.mvPerHit,displayedElement:dragonRule.displayedElement}:rule.ammo[o.ammoLevel];
  const mv=valid(ammo.physicalMv,0,100),base=valid(ammo.displayedElement,0,10000),range=valid(rule.physicalRange[o.range],0,1),criticalExpectation=affinity>=0?1+affinity/100*(criticalMultiplier-1):1+affinity/100*.25;
  const rapid=o.shotMode==='RAPID';if(rapid&&(weaponKind!=='light-bowgun'||rule.rapidElement?.status!=='SOURCE_BACKED_PROVISIONAL'))throw Error('LBG_ELEMENT:RAPID_RULE_REQUIRED');
  const dragonShotModifier=fixedDragonShot?(rapid?fixedDragon.rapidModifier:valid(rule.dragonAmmo.normalComparisonModifiers?.[weaponKind],0,1)):null;
  const physicalModifier=valid(dragonShotModifier??(rapid?(lightGogma?0.7:rule.rapidElement.physical):rule.weaponModifiers?.physical??1),0,1),elementModifier=valid(dragonShotModifier??(rapid?(lightGogma?0.7:rule.rapidElement.element):rule.weaponModifiers?.element??1),0,1);
  const physicalAttackAdd=o.range==='CRITICAL'?valid(o.criticalRangeAttackAdd??0,0,100):0;
  const hitAttackAdd=valid(o.hitAttackAdd??0,0,7);
  const shotAttackAdd=valid(o.shotAttackAdd??0,0,100);
  const physical=(attack+physicalAttackAdd+shotAttackAdd+hitAttackAdd)*mv/100*hz/100*range*criticalExpectation*physicalModifier;
  const attackDependentElement=attack/100*base/10*multiplier*ehz/100*elementModifier,flatElement=flat/10*ehz/100,elementCriticalMultiplier=valid(o.elementCriticalMultiplier??1,1,2),elementCriticalExpectation=1+Math.max(0,affinity)/100*(elementCriticalMultiplier-1),elementCapRule=rule.elementCapRule,elementCap=elementCapRule?attack/100*base/10*elementModifier*valid(elementCapRule.multiplier,1,10):Infinity,uncappedElement=attackDependentElement+flatElement,element=Math.min(uncappedElement,elementCap*ehz/100)*elementCriticalExpectation;
  return {status:'SOURCE_REFERENCE',weaponKind,physicalModifier,elementModifier,adoptionStatus:dragon?dragonRule.status:record.adoptionStatus??'SOURCE_CONFIRMED',sourceVersion:dragon?dragonRule.sourceVersion:record.sourceVersion??record.baselineGameVersion,scope:dragon?dragonRule.scope:rule.scope,dragonAmmoEvidence:dragonRule,elementCap,uncappedElement,elementCapRule,physicalAttackAdd,shotAttackAdd,hitAttackAdd,physical,element,total:physical+element,attackDependentElement,flatElement,ammoLevel:o.ammoLevel,range:o.range,physicalMv:mv,displayedElement:base,criticalExpectation,damageIncluded:false,elementCriticalIncluded:elementCriticalMultiplier>1,elementCriticalMultiplier,elementCriticalExpectation,rounding:'UNROUNDED_REFERENCE',liveGameVerification:'PENDING',evidenceRefs:[...record.evidenceRefs],formula:'(attack/100*displayedElement*multiplier*elementModifier+flat)/10*elementalHitzone/100'};
 }
 function contactSequence(o,engine){
  if(!['heavy-bowgun','light-bowgun'].includes(o?.weaponKind))throw Error('HBG_ELEMENT:CONTACT_WEAPON_UNSUPPORTED');
  if(o.elementType==='dragon'&&o.contactModelId!==fixedDragon.id&&o.contacts?.length!==1)throw Error('HBG_DRAGON:ONE_CONTACT_REQUIRED');
  const fixedModel=fixedComparison(o.weaponKind,o.elementType);
  const fixed=o.contactModelId===fixedModel.id;
  if(o.contactModelId&&!fixed)throw Error('BOWGUN_ELEMENT:CONTACT_MODEL_UNSUPPORTED');
  if(fixed&&((o.shotMode!=='NORMAL'&&(o.weaponKind!=='light-bowgun'||o.shotMode!=='RAPID'))||o.range!=='CRITICAL'||
    (o.elementType==='dragon'?(o.ammoLevel!==1):!['fire','water','thunder','ice'].includes(o.elementType))||!Array.isArray(o.contacts)||o.contacts.length!==fixedModel.multipliers.length||
    o.contacts.some(c=>c?.range!=='CRITICAL'||c.targetId!==o.contacts[0].targetId||c.partId!==o.contacts[0].partId)))
   throw Error('HBG_ELEMENT:FIXED_COMPARISON_SCOPE_UNSUPPORTED');
  if(fixed&&o.elementType==='dragon'&&o.contacts.some(c=>c.physicalHitzone!==o.contacts[0].physicalHitzone||c.elementalHitzone!==o.contacts[0].elementalHitzone))
   throw Error('HBG_ELEMENT:FIXED_COMPARISON_SCOPE_UNSUPPORTED');
  const model=fixed?fixedModel:engine?.get(o.weaponKind,o.weaponKind==='light-bowgun'?'LBG_ELEMENT_FIRST_HIT_REFERENCE':'HBG_ELEMENT_FIRST_HIT_REFERENCE')?.specialSourceValues?.contactModel;
  if(!['OWNER_APPROVED_PROVISIONAL','SOURCE_BACKED_PROVISIONAL'].includes(model?.status))throw Error('HBG_ELEMENT:CONTACT_MODEL_REQUIRED');
  if(!Array.isArray(o.contacts)||o.contacts.length<1||o.contacts.length>(fixed?model.multipliers:model.physicalMultipliers).length)throw Error('HBG_ELEMENT:CONTACT_COUNT_UNSUPPORTED');
  const contacts=o.contacts.map((c,i)=>{
   if(c?.ordinal!==i+1||typeof c.targetId!=='string'||!c.targetId||typeof c.partId!=='string'||!c.partId)throw Error('HBG_ELEMENT:CONTACT_IDENTITY_REQUIRED');
   if(model.rangeScope==='CRITICAL_ONLY'&&c.range!=='CRITICAL')throw Error('LBG_ELEMENT:CONTACT_RANGE_UNSUPPORTED');
   const hit=firstHit({...o,hitAttackAdd:c.hitAttackAdd??o.hitAttackAdd,affinity:c.resolvedAffinity??o.affinity,range:c.range,physicalHitzone:c.physicalHitzone,elementalHitzone:c.elementalHitzone},engine);
   const physicalMultiplier=fixed?model.multipliers[i]:model.physicalMultipliers[i];
   const elementMultiplier=fixed?model.multipliers[i]:1;
   const physical=hit.physical*physicalMultiplier,element=hit.element*elementMultiplier;
   return {...hit,ordinal:i+1,targetId:c.targetId,partId:c.partId,physicalMultiplier,
    contactElementMultiplier:elementMultiplier,physical,element,total:physical+element};
  });
  return {status:model.status,scope:!fixed&&o.elementType==='dragon'?(contacts[0]?.scope==='GOGMA_LBG_DRAGON_RAPID_FIRST_CONTACT_PER_PROJECTILE'?contacts[0].scope:'HBG_DRAGON_ONE_CONTACT_CRITICAL_ONLY'):model.scope,model,contacts,physical:contacts.reduce((s,h)=>s+h.physical,0),element:contacts.reduce((s,h)=>s+h.element,0),total:contacts.reduce((s,h)=>s+h.total,0),rounding:'UNROUNDED_REFERENCE',liveGameVerification:'PENDING'};
 }
 function rapidTrigger(o,engine){
  const rule=engine?.get('light-bowgun','LBG_ELEMENT_FIRST_HIT_REFERENCE')?.specialSourceValues?.rapidElement;
  if(rule?.status!=='SOURCE_BACKED_PROVISIONAL'||rule.projectiles!==2||o.shotMode!=='RAPID'||o.weaponKind!=='light-bowgun')throw Error('LBG_ELEMENT:RAPID_RULE_REQUIRED');
  if(![0,1].includes(o.rapidUp))throw Error('LBG_ELEMENT:RAPID_SKILL_INVALID');
  const multiplier=o.rapidUp?valid(rule.rapidUp,1,2):1;
  // The original firing table lists Dragon as 1→1 projectile in rapid
  // mode. The Artia table's 1(2) describes magazine size, not a trigger.
  const projectileCount=o.elementType==='dragon'&&o.contactModelId===fixedDragon.id?fixedDragon.rapidProjectiles:o.elementType==='dragon'&&o.gogmaDragon===true?1:rule.projectiles;
  const projectiles=Array.from({length:projectileCount},(_,i)=>{const r=o.contacts?contactSequence(o,engine):firstHit(o,engine);return {...r,projectileOrdinal:i+1,physical:r.physical*multiplier,element:r.element*multiplier,total:r.total*multiplier};});
  return {status:rule.status,scope:o.contactModelId||o.elementType==='dragon'?projectiles[0].scope:rule.scope,rule,projectiles,rapidSkillMultiplier:multiplier,physical:projectiles.reduce((s,p)=>s+p.physical,0),element:projectiles.reduce((s,p)=>s+p.element,0),total:projectiles.reduce((s,p)=>s+p.total,0),rounding:'UNROUNDED_REFERENCE',liveGameVerification:'PENDING'};
 }
 const api=Object.freeze({firstHit,contactSequence,rapidTrigger,fixedHbgComparison,fixedComparison});if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.BowgunElementReference=api;
})(typeof window!=='undefined'?window:globalThis);

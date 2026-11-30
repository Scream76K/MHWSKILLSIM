/* Optional inputs for the current custom route only. Existing fields supply
 * allowed choices. Legacy CB overrides remain readable; the old editor and presets remain
 * independent. The evaluator still owns every validity/weapon-ability check. */
(function(){
 const $=id=>document.getElementById(id);
 const field=(key,label,source,read=value=>value)=>({key,label,source,read});
 const number=value=>Number(value);
 const toggle=value=>value==='1';
 const byKind={
  'long-sword':['longSwordState',field('spiritGauge','練気ゲージ','comboLSSpiritGauge')],
  'dual-blades':['dualBladesState',field('demonMode','鬼人化','comboDBDemonMode',toggle),field('requiresDemonGauge','鬼人ゲージ','comboDBDemonGauge',toggle)],
  'hunting-horn':['huntingHornState',field('melodyState','演奏バフ','comboHHMelody')],
  'insect-glaive':['insectGlaiveState',field('extractState','エキス状態','comboIGExtract')],
  'light-bowgun':['lightBowgunState',field('ammoType','弾種','comboLBGAmmoType'),field('ammoLevel','弾Lv','comboLBGAmmoLevel',number),field('shotMode','射撃モード','comboLBGMode'),field('normalModeLevel','通常モード強化','comboLBGNormalMode',number),field('rapidMagazine','速射用弾倉','comboLBGRapidMagazine'),field('elementPowder','属性弾強化火薬','comboLBGElementPowder'),field('normalPowder','通常弾強化火薬','comboLBGNormalPowder'),field('specialMagazine','特殊弾倉','comboLBGSpecialMagazine')],
  'heavy-bowgun':['hbgState',field('elementType','弾種','powerHbgElementType',value=>value==='NORMAL'?null:value),field('ammoLevel','弾Lv','powerHbgAmmoLevel',number),field('normalModeLevel','通常モード強化','powerHbgNormalMode',number)],
  'bow':['bowState',field('coating','ビン','powerBowCoating')],
  'switch-axe':['switchAxeState',field('mode','開始モード','comboSAMode'),field('awakened','高出力状態','comboSAAwakened',toggle),field('axeBoosted','斧強化','comboSAAxeBoosted',toggle)],
  'charge-blade':['chargeBladeState',field('mode','開始形態','comboCBMode'),field('previousAction','開始時の直前行動','comboCBPreviousAction'),field('swordBoosted','剣強化','comboCBSword',toggle),field('shieldBoosted','盾強化','comboCBShield',toggle),field('axeBoosted','斧強化','comboCBAxe',toggle),field('normalPhials','通常ビン残数','comboCBNormalPhials',number),field('enhancedPhials','強化ビン残数','comboCBEnhancedPhials',number),field('enhancedPhial','ビン強化','comboCBEnhancedPhial',toggle)],
 };
 const panel=document.createElement('details');
 panel.id='customWeaponSettings';panel.className='comparison-setting-fold';panel.hidden=true;
 panel.innerHTML='<summary>武器の設定</summary><p class="small">「コンボを自分で組む」の開始条件です。標準コンボには使いません。保存ビルド比較では、現在の武器設定を使います。対応外の組み合わせは計算結果に理由を表示します。</p>';
 const groups=new Map(), overrides=new WeakSet();
 const cbStockKeys=new Set(['normalPhials','enhancedPhials','enhancedPhial']);
 const controlId=field=>'customWeapon'+field.key[0].toUpperCase()+field.key.slice(1)+'_'+field.source;
 for(const [kind,[state,...fields]] of Object.entries(byKind)){
  const group=document.createElement('div');group.hidden=true;group.dataset.weaponKind=kind;
  for(const config of fields){
   const source=$(config.source);if(!source)continue;
   const control=source.cloneNode(true);control.id=kind==='long-sword'?'customWeaponSpiritGauge':controlId(config);
   for(const a of [...control.attributes])if(a.name.startsWith('on')||a.name==='hidden'||a.name.startsWith('aria-')||a.name==='disabled'||a.name==='name')control.removeAttribute(a.name);
   if(kind==='insect-glaive'&&config.key==='extractState'&&!control.querySelector('[value=RED_ONLY]'))control.add(new Option('赤エキスのみ','RED_ONLY'));
   if(kind==='heavy-bowgun'&&config.key==='elementType')control.add(new Option('通常弾','NORMAL'),1);
   if(control.tagName==='SELECT')for(const option of [...control.options])if(option.value==='')option.remove();
   if(config.key==='previousAction'&&kind==='charge-blade')control.querySelector('[value=GUARD]').textContent='ガード直後';
   if(control.tagName==='INPUT'){control.placeholder='';control.inputMode=config.key==='ammoLevel'?'numeric':'decimal';}
   if(kind==='heavy-bowgun'&&config.key==='ammoLevel')for(const option of [...control.options].slice(1))option.textContent='Lv'+option.value;
   control.dataset.weaponField=config.key;
   const label=document.createElement('label');label.htmlFor=control.id;label.textContent=config.label;
   const item=document.createElement('div');item.append(label,control);group.append(item);
  }
  if(kind==='charge-blade'){
   const stock=document.createElement('p');stock.className='small';stock.dataset.cbSaedStock='';stock.hidden=true;group.append(stock);
  }
  groups.set(kind,group);
 }
 const detail=$('comparisonOptionalConditions'),summary=panel.querySelector('summary');
 // Keep legacy form state for older saves / calculation adapters, not as a second user form.
 const legacy=$('consumerCBConditions'),legacyCard=$('legacyComboCard');
 if(legacy&&legacyCard)legacyCard.append(legacy);
 detail.append(panel);
 detail.addEventListener('toggle',()=>{if(detail.open&&active==='charge-blade')panel.open=true;});
 let active;
 function sync(kind){
  if(kind===active){refresh();return;}
  active=kind;panel.hidden=!groups.has(kind);
  for(const group of groups.values())group.remove();
  const group=groups.get(kind);if(group){group.hidden=false;panel.append(group);}
  summary.textContent=kind==='charge-blade'?'チャージアックスの設定':'武器の設定';
  panel.open=detail.open&&kind==='charge-blade';refresh();
 }
 let invalidLoadedChargeBlade={};
 function chargeBladeError(invalid=invalidLoadedChargeBlade){
  const names=byKind['charge-blade'].slice(1).filter(f=>Object.hasOwn(invalid,f.key)).map(f=>f.label);
  if(Object.hasOwn(invalid,'phialType'))names.push('ビン種');
  return names.length?'保存したチャージアックスの設定値が無効です（'+names.join('、')+'）。詳細設定で指定し直してください。':undefined;
 }
 const missing=value=>value==null||value==='';
 const fallback={
  'long-sword':{spiritGauge:'RED'},
  'dual-blades':{demonMode:true,requiresDemonGauge:true},
  'hunting-horn':{melodyState:'NONE'},
  'insect-glaive':{extractState:'TRIPLE_EXTRACT'},
  'light-bowgun':{ammoType:'NORMAL',shotMode:'NORMAL',normalModeLevel:0,rapidMagazine:'NONE',elementPowder:'NONE',normalPowder:'NONE',specialMagazine:'NONE'},
  'heavy-bowgun':{ammoType:'NORMAL',normalModeLevel:0},
  'bow':{coating:'NONE'},
  'switch-axe':{mode:'SWORD',awakened:true,axeBoosted:true}
 };
 function presentation(kind,conditions,moves){
  const [state]=byKind[kind],out={...(fallback[kind]||{})};
  const rows=moves??(typeof comboEditorMoves==='function'?comboEditorMoves():[]);
  const ids=rows.map(row=>String(resolveAdoptedLegacyComboId(kind,row.techniqueId)||'').replace(/^canonical:/,''));
  const id=ids[0];
  let weapon=selectedWeapon();
  try{weapon=realPipelineWeapon(weapon)||weapon;}catch{}
  const saed=kind==='charge-blade'&&ids.length===1&&['CB_SAED','CB_SAED_AED_DERIVED'].includes(id);
  let cbSaedStock=null;
  if(kind==='charge-blade'){
   const stock=!saed||weapon?.phial!=='element'?0:validCombatSkillLevel(calcState.total||{},['砲弾装填'],2)>=2?5:3;
   if(saed&&weapon?.phial==='element')cbSaedStock={normal:5-stock,enhanced:stock};
   const predecessor=window.MHCBDischargeResourceRules?.predecessors[id]?.find(x=>!['CHARGE','GUARD','SHIELD_THRUST'].includes(x));
   Object.assign(out,{mode:'AXE',previousAction:saed?(id==='CB_SAED'?'GUARD':'CB_AED'):predecessor||'AXE_NEUTRAL',
    swordBoosted:false,shieldBoosted:true,axeBoosted:true,normalPhials:5-stock,enhancedPhials:stock,enhancedPhial:stock>0});
  }
  if(kind==='light-bowgun'||kind==='heavy-bowgun')
   out.ammoLevel=Math.max(1,...(weapon?.ammo||[]).filter(a=>a.kind==='normal'&&a.capacity>0).map(a=>a.level));
  if(kind==='bow'&&!ids.length)out.coating=consumerFixedWeaponConditions(kind,conditions).bowState?.coating||'NONE';
  const rule=ids.length?TechniqueDBEngine.get(kind,id)?.stateRequirement:null;
  if(kind==='switch-axe'&&ids.length){
   const opening=TechniqueDBEngine.get(kind,id)?.modeContract?.startMode??rule?.mode;
   if(['AXE','SWORD'].includes(opening))out.mode=opening;
   if(saAxeSlashIds.includes(id))out.mode='AXE';
   const awake=TechniqueDBEngine.eventModels?.saAwakened?.techniqueIds||[];
   out.awakened=ids.every(x=>awake.includes(x));
   // Adopted bare-axe comparison routes retain their measured opening.
   out.axeBoosted=ids.length===1&&id==='SA_AXE_POWER_SLAM';
  }
  if(kind==='hunting-horn'&&ids.some(id=>['HH_SLAM','HH_RIGHT_SWING','HH_BACKWARD_ATTACK'].includes(id)))out.melodyState='NONE';
  const inferred={...conditions,[state]:{...conditions[state]}};
  if(kind==='insect-glaive'&&ids.length===1){
   const extract=igSingleOpeningExtract('canonical:'+id);
   if(extract)out.extractState=extract;
  }
  if(ids.length&&ids.every(Boolean))
   consumerExplicitOpeningState(kind,ids,inferred,combatMonsterTarget(currentMonsterTarget()),{mixedBow:kind==='bow'&&adoptedBowMixedIds(ids),
    swordVertical:kind==='switch-axe'&&ids.length===1&&saSingleOpeningId('canonical:'+id),
    singleGlaiveOpening:kind==='insect-glaive'&&ids.length===1&&!!igSingleOpeningExtract('canonical:'+id)});
  const automatic=inferred[state]||{};
  for(const [key,value] of Object.entries(inferred[state]||{}))if(!missing(value))out[key]=value;
  return {out,saed,cbSaedStock,weapon,automatic,hasMoves:ids.length>0,ballistic:ids.every(x=>/^(LBG|HBG)_NORMAL_(AMMO|RAPID)_/.test(x))};
 }
 function show(control,value){
  if(control.tagName==='SELECT'&&value==null&&control.dataset.weaponField==='elementType')value='NORMAL';
  const display=typeof value==='boolean'?(value?'1':'0'):String(value??'');
  if(control.tagName!=='SELECT'||[...control.options].some(o=>o.value===display))control.value=display;
 }
 function refresh(){
  if(!active||!groups.has(active))return;
  render(active,compareStep5Snapshot());
 }
 function render(kind,conditions,moves){
  const resolved=presentation(kind,conditions,moves),{out,saed,cbSaedStock}=resolved;
  const group=groups.get(kind),stock=group.querySelector('[data-cb-saed-stock]');
  if(stock){
   stock.hidden=!cbSaedStock;
   stock.textContent=cbSaedStock?'計算に使うビン：通常ビン'+cbSaedStock.normal+'本・強化ビン'+cbSaedStock.enhanced+'本（自動）':'';
  }
  for(const f of byKind[kind].slice(1)){
   const input=groups.get(kind).querySelector('[data-weapon-field="'+f.key+'"]');
   if(input&&kind==='charge-blade'&&cbStockKeys.has(f.key))input.parentElement.hidden=saed;
   if(input&&!overrides.has(input))show(input,out[f.key]);
  }
  return resolved;
 }
 function prepare(kind,conditions,{snapshot=false,moves}={}){
  const group=groups.get(kind);
  if(!group)return {conditions,fields:[]};
  const [state,...config]=byKind[kind],entries={},fields=[];
  const existing=conditions[state];
  const savedError=kind==='charge-blade'&&!snapshot&&chargeBladeError();
  if(savedError)return {conditions,fields,error:savedError};
  if(existing!=null&&(typeof existing!=='object'||Array.isArray(existing)))return {conditions,fields:[]};
  const {saed,weapon,automatic,hasMoves,ballistic}=render(kind,conditions,moves);
  const applyDefaults=hasMoves&&(!snapshot||saed)&&(saed||['long-sword','dual-blades'].includes(kind)||ballistic&&['light-bowgun','heavy-bowgun'].includes(kind));
  for(const f of config){
   const input=group.querySelector('[data-weapon-field="'+f.key+'"]');
   if(!input)continue;
   const edited=overrides.has(input);
   if(edited&&!input.validity.valid)return {conditions,fields:[],error:f.label+'を入力範囲内で指定してください。'};
   if(!edited&&(!applyDefaults||!missing(automatic[f.key])))continue;
   if(input.value==='')continue;
   const value=f.read(input.value);
   entries[f.key]=value;
   if(kind==='heavy-bowgun'&&f.key==='elementType')entries.ammoType=value===null?'NORMAL':'ELEMENT';
   if(edited||saed)fields.push({state,key:f.key,value,label:f.label+'：'+(input.selectedOptions?.[0]?.textContent||input.value)});
  }
  // The split/bonus is owned by the existing five-phial SAED reference.
  // Derive the weapon's phial type, never make an impact weapon elemental.
  if(saed&&missing(existing?.phialType)){
   const phial=weapon?.phial;
   if(phial==='element'||phial==='impact')entries.phialType=phial==='element'?'POWER_ELEMENT':'IMPACT';
  }
  if(!Object.keys(entries).length)return {conditions,fields:[]};
  return {conditions:{...conditions,[state]:{...existing,...entries}},fields,saed};
 }
 function captureChargeBlade(){
  const {fields,conditions,saed}=prepare('charge-blade',compareStep5Snapshot(),{snapshot:true});
  const phialType=conditions.chargeBladeState?.phialType;
  const saved={...Object.fromEntries(fields.map(({key,value})=>[key,value])),
   ...(saed&&fields.length&&['POWER_ELEMENT','IMPACT'].includes(phialType)?{phialType}:{}),...invalidLoadedChargeBlade};
  return Object.keys(saved).length?saved:undefined;
 }
 function savedChargeBlade(saved){
  const entries={},invalid={};
  if(!saved||typeof saved!=='object'||Array.isArray(saved))return {entries,invalid};
  if(Object.hasOwn(saved,'phialType')){
   if(['POWER_ELEMENT','IMPACT'].includes(saved.phialType))entries.phialType=saved.phialType;
   else invalid.phialType=saved.phialType;
  }
  for(const f of byKind['charge-blade'].slice(1)){
   if(!Object.hasOwn(saved,f.key))continue;
   const value=saved[f.key];
   if(f.read===toggle){
    if(typeof value==='boolean')entries[f.key]=value;
   }else if(typeof value==='string'&&f.read!==number&&f.read!==toggle&&[...$(f.source).options].some(o=>o.value!==''&&o.value===value)){
    entries[f.key]=value;
   }else if(typeof value==='number'&&Number.isFinite(value)){
    const input=$(f.source).cloneNode();
    input.value=String(value);
    if(input.value!==''&&input.validity.valid)entries[f.key]=value;
   }
   if(!Object.hasOwn(entries,f.key))invalid[f.key]=value;
  }
  return {entries,invalid,error:chargeBladeError(invalid)};
 }
 function restoreChargeBlade(saved){
  const {entries,invalid}=savedChargeBlade(saved);
  invalidLoadedChargeBlade=invalid;
  const group=groups.get('charge-blade');
  for(const input of group?.querySelectorAll('[data-weapon-field]')||[]){
   const value=entries[input.dataset.weaponField];
   overrides.delete(input);
   if(value!==undefined){show(input,value);overrides.add(input);}
  }
  refresh();
 }
 function edited(event){
  const input=event.target;
  if(!input.dataset.weaponField)return;
  if(input.value===''){overrides.delete(input);if(event.type==='change')refresh();}
  else overrides.add(input);
  if(input.id==='customWeaponExtractState_comboIGExtract'&&input.value&&descendingEditor()){
   $('comboIGExtract').value=input.value;
   $('comboIGExtract').dispatchEvent(new Event('change',{bubbles:true}));
  }
  if(groups.get('charge-blade')?.contains(input)&&input.validity?.valid)
   delete invalidLoadedChargeBlade[input.dataset.weaponField];
  clearCurrentCustomResult();
 }
 $('combo').addEventListener('change',refresh);
 $('addCombo').addEventListener('click',refresh);
 $('comboPreset').addEventListener('change',refresh);
 panel.addEventListener('toggle',()=>{if(panel.open)refresh();});
 panel.addEventListener('focusout',event=>{if(event.target.dataset.weaponField&&event.target.value==='')refresh();});
 panel.addEventListener('input',edited);
 panel.addEventListener('change',edited);
 window.MHCustomWeaponSettings=Object.freeze({sync,prepare,captureChargeBlade,restoreChargeBlade,savedChargeBlade,chargeBladeError});
 sync(comboKind());
})();

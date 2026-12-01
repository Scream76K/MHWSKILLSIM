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
  'light-bowgun':['lightBowgunState',field('ammoType','弾種','comboLBGAmmoType'),field('ammoLevel','弾レベル','comboLBGAmmoLevel',number),
    field('normalModeLevel','ボウガンカスタム','comboLBGNormalMode',number),field('rapidMagazine','速射用弾倉','comboLBGRapidMagazine'),field('elementPowder','属性弾強化火薬','comboLBGElementPowder'),field('normalPowder','通常弾強化火薬','comboLBGNormalPowder'),field('specialMagazine','特殊弾倉','comboLBGSpecialMagazine'),
    field('loadedRounds','装填数','comboLBGLoadedRounds',number),field('shotMode','射撃モード','comboLBGMode'),field('range','距離','comboLBGRange'),field('shotOrdinal','射撃順','comboLBGShotOrdinal',number),field('fullMagazine','装填開始','comboLBGFullMagazine',value=>value==='YES')],
  'heavy-bowgun':['hbgState',field('ammoType','弾種','powerHbgElementType'),field('ammoLevel','弾レベル','powerHbgAmmoLevel',number),field('normalModeLevel','ボウガンカスタム','powerHbgNormalMode',number),
    field('magazineCapacity','装填数','powerHbgCapacity',number),field('range','距離','powerHbgRange'),field('shotOrdinal','射撃順','powerHbgShotOrdinal',number),field('fullMagazine','装填開始','powerHbgFullMagazine',value=>value==='YES')],
  'bow':['bowState',field('coating','ビン','powerBowCoating'),field('range','距離','powerBowRange'),field('startShot','開始射順','powerBowStartShot',number)],
  'switch-axe':['switchAxeState',field('mode','開始モード','comboSAMode'),field('awakened','高出力状態','comboSAAwakened',toggle),field('axeBoosted','斧強化','comboSAAxeBoosted',toggle)],
  'charge-blade':['chargeBladeState',field('mode','開始形態','comboCBMode'),field('previousAction','開始時の直前行動','comboCBPreviousAction'),field('swordBoosted','剣強化','comboCBSword',toggle),field('shieldBoosted','盾強化','comboCBShield',toggle),field('axeBoosted','斧強化','comboCBAxe',toggle),field('normalPhials','通常ビン残数','comboCBNormalPhials',number),field('enhancedPhials','強化ビン残数','comboCBEnhancedPhials',number),field('enhancedPhial','ビン強化','comboCBEnhancedPhial',toggle)],
 };
 const panel=document.createElement('details');
 panel.id='customWeaponSettings';panel.className='comparison-setting-fold';panel.hidden=true;
 panel.innerHTML='<summary>武器の設定</summary><p class="small">「コンボを自分で組む」の開始条件です。標準コンボには使いません。保存ビルド比較では、現在の武器設定を使います。対応外の組み合わせは計算結果に理由を表示します。</p>';
 const groups=new Map(), overrides=new WeakSet();
 const ammoNames={normal:'通常弾',pierce:'貫通弾',spread:'散弾',flaming:'火炎弾',water:'水冷弾',thunder:'電撃弾',ice:'氷結弾',dragon:'滅龍弾',sticky:'徹甲榴弾',slicing:'斬裂弾',cluster:'拡散弾',poison:'毒弾',paralysis:'麻痺弾',sleep:'睡眠弾',exhaust:'減気弾',demon:'鬼人弾',armor:'硬化弾',recover:'回復弾',tranq:'捕獲用麻酔弾'};
 const hbgElements={flaming:'fire',water:'water',thunder:'thunder',ice:'ice',dragon:'dragon'};
 const bowgunRows=w=>(w?.ammo||[]).filter(a=>Object.hasOwn(ammoNames,a.kind)&&Number.isInteger(a.level)&&a.level>0&&a.level<=3&&(a.capacity==null||Number.isInteger(a.capacity)&&a.capacity>0));
 const hbgDefaultOnly=new Set(['magazineCapacity','range','shotOrdinal','fullMagazine']);
 const lbgDefaultOnly=new Set(['loadedRounds','range','shotOrdinal','fullMagazine']);
 const bowgunKind=k=>k==='heavy-bowgun'||k==='light-bowgun';
 const ammoField=(kind,key)=>groups.get(kind)?.querySelector('[data-weapon-field="'+key+'"]');
 const ammoNotice=kind=>groups.get(kind)?.querySelector('[data-ammo-notice]');
 const spreadNotice='散弾は装填できますが、散弾の火力計算は未対応です。';
 const lbgAmmoCode=k=>(hbgElements[k]||k).toUpperCase();
 const lbgNative=k=>Object.keys(ammoNames).find(a=>lbgAmmoCode(a)===k);
 const lbgPowderKey=k=>k==='normal'?'normalPowder':Object.hasOwn(hbgElements,k)?'elementPowder':null;
 function updateLbgRoundControl(){
  const rounds=ammoField('light-bowgun','loadedRounds'),full=ammoField('light-bowgun','fullMagazine');
  if(rounds&&full)rounds.parentElement.hidden=full.value!=='NO';
 }

 const cbStockKeys=new Set(['normalPhials','enhancedPhials','enhancedPhial']);
 const bowgunCustomKeys=new Set(['normalModeLevel','rapidMagazine','elementPowder','normalPowder','specialMagazine']);
 // These extra magazines are exposed only for weapons with source data.
 const magazineCatalog={763:['normal','pierce','spread','element'],1094:['spread']};
 const partSpec={
  'light-bowgun':{magazineAmmo:['normal','pierce','spread','element'],powderAmmo:['normal','element'],modePart:['rapid','special']},
  'heavy-bowgun':{magazineAmmo:['normal','pierce','spread','element'],powderAmmo:['spread'],modePart:['normal1','normal2','ignition2'],specialShot:['counter','grenade']}
 };
 function validParts(parts,w){
  if(parts==null)return true;
  const spec=partSpec[canonicalWeaponKind(w)];
  return !!spec&&parts&&typeof parts==='object'&&!Array.isArray(parts)&&String(parts.weaponId)===String(w.id)&&
   Object.keys(parts).every(k=>k==='weaponId'||spec[k]?.includes(parts[k]))&&
   (!parts.magazineAmmo||magazineCatalog[w.id]?.includes(parts.magazineAmmo))&&
   !(parts.magazineAmmo&&parts.powderAmmo)&&
   (canonicalWeaponKind(w)!=='heavy-bowgun'||(!parts.powderAmmo&&!parts.specialShot)||[1094,1157].includes(Number(w.id)));
 }
 function equipped(w){
  const p=build.bowgunParts;
  return p&&validParts(p,w)&&Object.keys(p).length>1?p:undefined;
 }
 function powderMatches(parts,ammo){return parts?.powderAmmo===ammo||parts?.powderAmmo==='element'&&Object.hasOwn(hbgElements,ammo)&&ammo!=='dragon';}
 function project(w,parts,mode){
  if(!parts||!Array.isArray(w?.ammo)||!parts.magazineAmmo&&parts.modePart!=='rapid')return w;
  return {...w,ammo:w.ammo.map(a=>{
   if(!Number.isInteger(a.capacity)||a.capacity<=0)return a;
   const base=parts.magazineAmmo===a.kind||parts.magazineAmmo==='element'&&Object.hasOwn(hbgElements,a.kind)?1:0;
   const rapid=parts.modePart==='rapid'&&mode==='RAPID'&&a.rapid===true?1:0;
   return base+rapid?{...a,capacity:a.capacity+base+rapid}:a;
  })};
 }
 const specialLabels={counter:'竜熱相殺弾',grenade:'竜熱擲弾'};
 function specialShotError(kind,moves){
  const p=kind==='heavy-bowgun'?equipped(selectedWeapon()):null;
  if(!p?.specialShot)return null;
  for(const m of moves||[]){
   const id=String(m.techniqueId||m.canonicalTechniqueId||'').replace(/^canonical:/,'');
   const shot=id==='HBG_IGNITION_COUNTER'?'counter':id==='HBG_IGNITION_GRENADE'?'grenade':null;
   if(shot&&shot!==p.specialShot)return '③ 武器登録で設定した特殊弾は'+specialLabels[p.specialShot]+'です。コンボの技を揃えてください。';
  }
  return null;
 }
 function syncSpecialRows(w=selectedWeapon()){
  const shot=equipped(w)?.specialShot;
  for(const control of document.querySelectorAll('#combo [data-ignition-profile]')){
   const label=control.closest('label');if(label)label.style.display=shot?'none':'';
  }
 }
 function applyPartsConditions(kind,conditions){
  const p=equipped(selectedWeapon());if(!p||!bowgunKind(kind))return conditions;
  const key=kind==='light-bowgun'?'lightBowgunState':'hbgState',state={...conditions[key]};
  if(kind==='light-bowgun'){
   state.normalPowder=p.powderAmmo==='normal'?'LEVEL_PLUS_ONE':'NONE';
   state.elementPowder=p.powderAmmo==='element'?'LEVEL_PLUS_ONE':'NONE';
   state.rapidMagazine=p.modePart==='rapid'?'EQUIPPED':'NONE';
   state.specialMagazine=p.modePart==='special'?'EQUIPPED':'NONE';
  }else state.normalModeLevel=p.modePart==='normal2'?2:p.modePart==='normal1'?1:0;
  return {...conditions,[key]:state};
 }
 const loadout=document.createElement('details');loadout.id='bowgunLoadout';loadout.className='comparison-setting-fold';loadout.hidden=true;
 loadout.innerHTML='<summary>ボウガンカスタム</summary><div id="bowgunPartFields"></div><p class="small">パーツは装備と一緒に保存されます。一部の組み合わせやデフォルトコンボへの効果は未対応です。</p>';
 $('weaponSlotPreview').after(loadout);
 function renderLoadout(w=selectedWeapon()){
  const k=canonicalWeaponKind(w),spec=partSpec[k],fields=loadout.querySelector('#bowgunPartFields');
  loadout.hidden=!spec;if(!spec){fields.replaceChildren();return;}
  const p=equipped(w)||{},id=String(w.id);
  if(fields.dataset.id!==id){fields.replaceChildren();fields.dataset.id=id;loadout.open=false;}
  const add=(key,elId,title,items)=>{
   let control=fields.querySelector('#'+elId);
   if(!items.length){control?.parentElement.remove();return;}
   if(!control){
    const wrap=document.createElement('div'),label=document.createElement('label');control=document.createElement('select');
    label.htmlFor=elId;label.textContent=title;control.id=elId;control.dataset.partKey=key;wrap.append(label,control);fields.append(wrap);
   }
   control.replaceChildren(new Option('なし',''),...items.map(([v,label])=>new Option(label,v)));control.value=p[key]||'';
  };
  const magazines=(magazineCatalog[w.id]||[]).filter(key=>(w.ammo||[]).some(a=>a.kind===key||key==='element'&&Object.hasOwn(hbgElements,a.kind)));
  add('magazineAmmo','bowgunAddedMagazine','追加弾倉',magazines.map(key=>[key,(ammoNames[key]||'属性弾')+'追加弾倉']));
  const powders=k==='light-bowgun'?spec.powderAmmo:Number(w.id)===1157?['spread']:[];
  add('powderAmmo','bowgunAmmoPowder','強化火薬',powders.map(key=>[key,(ammoNames[key]||'属性弾')+'強化火薬']));
  add('modePart','bowgunModePart','増強パーツ',k==='light-bowgun'?[['rapid','速射専用追加弾倉'],['special','特殊弾専用追加弾倉']]:
   [['normal1','通常モード特化型Ⅰ'],['normal2','通常モード特化型Ⅱ'],['ignition2','竜熱モード特化型Ⅱ']]);
  add('specialShot','bowgunSpecialShot','特殊弾',k!=='heavy-bowgun'?[]:Number(w.id)===1094?[['counter','竜熱相殺弾']]:Number(w.id)===1157?[['grenade','竜熱擲弾']]:[]);
 }
 loadout.addEventListener('change',event=>{
  const key=event.target.dataset.partKey,w=selectedWeapon();if(!key||!w)return;
  const parts={weaponId:String(w.id),...equipped(w)};
  if(event.target.value)parts[key]=event.target.value;else delete parts[key];
  if(key==='magazineAmmo'&&parts.magazineAmmo)delete parts.powderAmmo;
  if(key==='powderAmmo'&&parts.powderAmmo)delete parts.magazineAmmo;
  if(!validParts(parts,w))return;
  if(Object.keys(parts).length>1)build.bowgunParts=parts;else delete build.bowgunParts;
  if(bowgunKind(active)){
   overrides.delete(ammoField(active,'ammoLevel'));
   overrides.delete(ammoField(active,active==='light-bowgun'?'loadedRounds':'magazineCapacity'));
  }
  renderLoadout(w);refresh();calcBuild();invalidateComboResults('ボウガンカスタムが変わりました。');
 });
 window.MHBowgunLoadout=Object.freeze({validParts,equipped,project,applyPartsConditions,renderLoadout,specialShotError,syncSpecialRows});
 const controlId=field=>'customWeapon'+field.key[0].toUpperCase()+field.key.slice(1)+'_'+field.source;
 for(const [kind,[state,...fields]] of Object.entries(byKind)){
  const group=document.createElement('div');group.hidden=true;group.dataset.weaponKind=kind;
  for(const config of fields){
   if(bowgunKind(kind)&&bowgunCustomKeys.has(config.key))continue;
   const source=$(config.source);if(!source)continue;
   const control=kind==='light-bowgun'&&config.key==='ammoLevel'?document.createElement('select'):source.cloneNode(true);control.id=kind==='long-sword'?'customWeaponSpiritGauge':controlId(config);
   for(const a of [...control.attributes])if(a.name.startsWith('on')||a.name==='hidden'||a.name.startsWith('aria-')||a.name==='disabled'||a.name==='name')control.removeAttribute(a.name);
   if(kind==='insect-glaive'&&config.key==='extractState'&&!control.querySelector('[value=RED_ONLY]'))control.add(new Option('赤エキスのみ','RED_ONLY'));
   if(control.tagName==='SELECT')for(const option of [...control.options])if(option.value==='')option.remove();
   if(config.key==='previousAction'&&kind==='charge-blade')control.querySelector('[value=GUARD]').textContent='ガード直後';
   if(control.tagName==='INPUT'){control.placeholder='';control.inputMode=['ammoLevel','magazineCapacity','loadedRounds','shotOrdinal'].includes(config.key)?'numeric':'decimal';}
   if(kind==='light-bowgun'){
    if(config.key==='shotMode')control.replaceChildren(new Option('通常射撃','NORMAL'),new Option('速射','RAPID'));
    if(config.key==='fullMagazine')control.replaceChildren(new Option('満装填','YES'),new Option('部分装填','NO'));
   }
   control.dataset.weaponField=config.key;
   const label=document.createElement('label');label.htmlFor=control.id;
   label.textContent=config.key==='magazineCapacity'?'最大装填数':config.key==='loadedRounds'?'開始時の残弾数':config.label;
   if(bowgunKind(kind)&&config.key==='ammoLevel')control.disabled=true;
   if(kind==='heavy-bowgun'&&config.key==='magazineCapacity')control.readOnly=true;
   const item=document.createElement('div');item.append(label,control);group.append(item);
  }
  if(kind==='charge-blade'){
   const stock=document.createElement('p');stock.className='small';stock.dataset.cbSaedStock='';stock.hidden=true;group.append(stock);
  }
  if(bowgunKind(kind)){
   const notice=document.createElement('p');notice.className='small';notice.dataset.ammoNotice='';notice.setAttribute('role','status');group.append(notice);
  }
  groups.set(kind,group);
 }
 const summary=panel.querySelector('summary'),description=panel.querySelector('p');
 const rawGroups=new Map(),legacyRoutes=$('consumerWeaponConditions');
 for(const [kind,id] of [['lance','comboLANStatePanel'],['gunlance','comboGLStatePanel']]){
   const group=document.createElement('div'),source=$(id);
   if(source){group.dataset.weaponKind=kind;rawGroups.set(kind,source);groups.set(kind,group);}
 }
 const originalHelp=description.textContent;
 $('consumerCustomCombo').before(panel);
 let active;
 function sync(kind){
  renderLoadout();
  if(kind===active){refresh();return;}
  active=kind;panel.hidden=!groups.has(kind);
  // The existing restore code finds these original controls by ID for any
  // weapon. Keep them in the document even when their public group is inactive.
  for(const [key,group] of groups){
   if(rawGroups.has(key))legacyRoutes.append(rawGroups.get(key));
   group.remove();
  }
  const group=groups.get(kind);if(group){
   if(rawGroups.has(kind))group.append(rawGroups.get(kind));
   group.hidden=false;panel.append(group);
  }
  summary.textContent=kind==='charge-blade'?'チャージアックスの設定':kind==='heavy-bowgun'?'ヘビィボウガンの設定':kind==='light-bowgun'?'ライトボウガンの設定':'武器の設定';
  description.textContent=bowgunKind(kind)?'弾のLvと最大装填数は③ 武器登録から決まります。デフォルトのコンボは自動設定です。':originalHelp;
  panel.open=false;refresh();
 }
 let invalidLoadedChargeBlade={};
 function chargeBladeError(invalid=invalidLoadedChargeBlade){
  const names=byKind['charge-blade'].slice(1).filter(f=>Object.hasOwn(invalid,f.key)).map(f=>f.label);
  if(Object.hasOwn(invalid,'phialType'))names.push('ビン種');
  return names.length?'保存したチャージアックスの設定値が無効です（'+names.join('、')+'）。武器の設定で指定し直してください。':undefined;
 }
 const missing=value=>value==null||value==='';
 const fallback={
  'long-sword':{spiritGauge:'RED'},
  'dual-blades':{demonMode:true,requiresDemonGauge:true},
  'hunting-horn':{melodyState:'NONE'},
  'insect-glaive':{extractState:'TRIPLE_EXTRACT'},
  'light-bowgun':{ammoType:'NORMAL',shotMode:'NORMAL',normalModeLevel:0,rapidMagazine:'NONE',elementPowder:'NONE',normalPowder:'NONE',specialMagazine:'NONE',range:'CRITICAL',shotOrdinal:1,fullMagazine:true},
  'heavy-bowgun':{normalModeLevel:0,range:'CRITICAL',shotOrdinal:1,fullMagazine:true},
  'bow':{coating:'NONE',range:'CRITICAL',startShot:1},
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
   const display=typeof value==='boolean'?(value?'1':'0'):String(value??'');
  if(control.tagName!=='SELECT'||[...control.options].some(o=>o.value===display))control.value=display;
 }
 function refreshAmmoChoices(kind,resetLevel=false){
  const light=kind==='light-bowgun',typeCode=light?lbgAmmoCode:key=>key;
  const ammo=ammoField(kind,'ammoType'),level=ammoField(kind,'ammoLevel'),capacity=ammoField(kind,light?'loadedRounds':'magazineCapacity');
  const w=selectedWeapon(),parts=equipped(w);let resolved=w;
  const mode=light?ammoField(kind,'shotMode')?.value:null;
  try{resolved=realPipelineWeapon(w,mode?{shotMode:mode}:undefined)||w;}catch{}
  const rows=bowgunRows(resolved),names=[...new Set(rows.map(a=>a.kind))],previous=ammo.value;
  // Comparison swaps in snapshots temporarily. Preserve current explicit settings.
  if(p0DamageSuspend&&byKind[kind].slice(1).some(f=>overrides.has(ammoField(kind,f.key)))){
   queueMicrotask(()=>{if(active===kind)refresh();});return;
  }
  const state=compareStep5Snapshot()[light?'lightBowgunState':'hbgState'];
  const inferred=light?lbgNative(state?.ammoType):Object.entries(hbgElements).find(([,v])=>state?.elementType===v)?.[0];
  const type=names.find(k=>overrides.has(ammo)&&typeCode(k)===previous)??(names.includes(inferred)?inferred:names.includes('normal')?'normal':names[0]);
  if(!type||typeCode(type)!==previous){overrides.delete(level);overrides.delete(capacity);}
  if(overrides.has(ammo)&&!names.some(k=>typeCode(k)===previous))overrides.delete(ammo);
  ammo.replaceChildren(...names.map(k=>new Option(ammoNames[k],typeCode(k))));
  if(!names.length)ammo.add(new Option('使用できる弾がありません',''));
  ammo.value=type?typeCode(type):'';ammo.disabled=!names.length;
  const nativeRows=rows.filter(a=>a.kind===type);
  const boost=powderMatches(parts,type);
  const effective=a=>Math.min(a.level+(boost?1:0),3);
  const levels=[...new Set(nativeRows.map(effective))].sort((a,b)=>b-a);
  const priorLevel=Number(level.value),resolvedLevel=!resetLevel&&overrides.has(level)&&levels.includes(priorLevel)?priorLevel:
    !resetLevel&&levels.includes(state?.ammoLevel)?state.ammoLevel:levels[0];
  if(overrides.has(level)&&!levels.includes(priorLevel))overrides.delete(level);
  level.replaceChildren(...levels.map(n=>new Option('Lv'+n,String(n))));
  level.disabled=true;level.value=String(resolvedLevel??'');
  const applicable=nativeRows.filter(a=>effective(a)===resolvedLevel);
  const capacities=[...new Set(applicable.map(a=>a.capacity))],max=capacities.length===1?capacities[0]:null;
  if(!overrides.has(capacity))capacity.value=String(max??'');
  if(light){
   if(max!=null)capacity.max=String(max);else capacity.removeAttribute('max');
   const mode=ammoField(kind,'shotMode'),rapid=mode.querySelector('[value=RAPID]');
   rapid.disabled=!applicable.length||!applicable.every(a=>a.rapid===true);
   if(rapid.disabled&&mode.value==='RAPID'){mode.value='NORMAL';overrides.delete(mode);}
  }
  ammoNotice(kind).textContent=type==='spread'?spreadNotice:'';
 }
 function refresh(){
  if(!active||!byKind[active])return;
  if(bowgunKind(active))refreshAmmoChoices(active);
  render(active,compareStep5Snapshot());
  if(active==='heavy-bowgun')syncSpecialRows();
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
   if(input&&bowgunKind(kind)){
    if(['ammoType','ammoLevel','magazineCapacity','loadedRounds'].includes(f.key))continue;
    if(f.key==='fullMagazine'){if(!overrides.has(input))input.value=out.fullMagazine===false?'NO':'YES';continue;}
    if(f.key==='shotMode'&&!overrides.has(input)){
     input.value=out.shotMode==='RAPID'&&!input.querySelector('[value=RAPID]').disabled?'RAPID':'NORMAL';continue;
    }
   }
   if(input&&!overrides.has(input))show(input,out[f.key]);
  }
  if(kind==='light-bowgun')updateLbgRoundControl();
  return resolved;
 }
 function prepare(kind,conditions,{snapshot=false,moves}={}){
  const group=groups.get(kind);
  if(!group||!byKind[kind])return {conditions,fields:[]};
  const [state,...config]=byKind[kind],entries={},fields=[];
  if(bowgunKind(kind))conditions=applyPartsConditions(kind,conditions);
  if(kind==='heavy-bowgun'){
   const rows=moves??comboEditorMoves(),error=specialShotError(kind,rows);
   if(error)return {conditions,fields,error};
   if(equipped(selectedWeapon())?.specialShot&&rows.some(row=>/^HBG_IGNITION_/.test(String(row.techniqueId||'').replace(/^canonical:/,''))))return {conditions,fields:[]};
  }
  const existing=conditions[state];
  const savedError=kind==='charge-blade'&&!snapshot&&chargeBladeError();
  if(savedError)return {conditions,fields,error:savedError};
  if(existing!=null&&(typeof existing!=='object'||Array.isArray(existing)))return {conditions,fields:[]};
  const {saed,weapon,automatic,hasMoves,ballistic}=render(kind,conditions,moves);
  const chosenHbg=kind==='heavy-bowgun'&&overrides.has(ammoField(kind,'ammoType'))?ammoField(kind,'ammoType').value:null;
  if(chosenHbg&&hasMoves){
   const name=ammoNames[chosenHbg],level=Number(ammoField(kind,'ammoLevel').value);
   if(!bowgunRows(weapon).some(a=>a.kind===chosenHbg&&Math.min(a.level+(powderMatches(equipped(selectedWeapon()),chosenHbg)?1:0),3)===level))
    return {conditions,fields,error:'この武器は'+name+' Lv'+level+'を装填できません。'};
   if(chosenHbg==='spread')return {conditions,fields,error:spreadNotice};
   const ids=(moves??comboEditorMoves()).map(row=>String(resolveAdoptedLegacyComboId(kind,row.techniqueId)||'').replace(/^canonical:/,''));
   const expected=hbgElements[chosenHbg]?'HBG_ELEMENT_FIRST_HIT_REFERENCE':(chosenHbg==='normal'||chosenHbg==='pierce'||chosenHbg==='sticky')?'HBG_'+chosenHbg.toUpperCase()+'_AMMO_'+level:null;
   if(!expected)return {conditions,fields,error:name+'の火力計算は未対応です。'};
   if(!ids.every(id=>id===expected))return {conditions,fields,error:'選択した弾種・弾レベルと、コンボの技を揃えてください。'};
  }
  const chosenLbg=kind==='light-bowgun'&&overrides.has(ammoField(kind,'ammoType'))?lbgNative(ammoField(kind,'ammoType').value):null;
  if(chosenLbg&&hasMoves){
   const name=ammoNames[chosenLbg],level=Number(ammoField(kind,'ammoLevel').value),powder=lbgPowderKey(chosenLbg);
   const added=powder&&existing?.[powder]==='LEVEL_PLUS_ONE'?1:0;
   if(!bowgunRows(weapon).some(a=>a.kind===chosenLbg&&Math.min(a.level+added,3)===level))
    return {conditions,fields,error:'この武器は'+name+' Lv'+level+'を装填できません。'};
   if(chosenLbg==='spread')return {conditions,fields,error:spreadNotice};
  }
  const applyDefaults=hasMoves&&(!snapshot||saed)&&(saed||['long-sword','dual-blades'].includes(kind)||ballistic&&['light-bowgun','heavy-bowgun'].includes(kind));
  for(const f of config){
   const input=group.querySelector('[data-weapon-field="'+f.key+'"]');
   if(!input)continue;
   const edited=overrides.has(input);
   if(edited&&!input.validity.valid)return {conditions,fields:[],error:f.label+'を入力範囲内で指定してください。'};
   if(kind==='heavy-bowgun'){
    if(f.key==='ammoType'){
     if(chosenHbg==='normal'){entries.ammoType='NORMAL';entries.elementType=null;}
     else if(hbgElements[chosenHbg]){entries.ammoType='ELEMENT';entries.elementType=hbgElements[chosenHbg];}
     else if(!chosenHbg&&applyDefaults&&ballistic)entries.ammoType='NORMAL';
     if(chosenHbg)fields.push({state,key:f.key,value:chosenHbg,label:'弾種：'+ammoNames[chosenHbg]});
     continue;
    }
    if(!edited&&hbgDefaultOnly.has(f.key)&&!chosenHbg)continue;
   }
   if(kind==='light-bowgun'&&lbgDefaultOnly.has(f.key)&&!edited)continue;
   if(!edited&&(!applyDefaults||!missing(automatic[f.key]))&&!(chosenHbg&&['ammoLevel','magazineCapacity','shotOrdinal','fullMagazine','range','normalModeLevel'].includes(f.key))&&!(chosenLbg&&f.key==='ammoLevel'))continue;
   if(input.value==='')continue;
   const value=f.read(input.value);
   entries[f.key]=value;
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
  if(bowgunKind(active)&&['ammoType','shotMode'].includes(input.dataset.weaponField)){
   const resetLevel=input.dataset.weaponField!=='ammoLevel';
   overrides.delete(ammoField(active,active==='light-bowgun'?'loadedRounds':'magazineCapacity'));
   if(resetLevel)overrides.delete(ammoField(active,'ammoLevel'));
   refreshAmmoChoices(active,resetLevel);
  }
  if(active==='light-bowgun'&&input.dataset.weaponField==='fullMagazine'){
   if(input.value==='YES'){overrides.delete(ammoField(active,'loadedRounds'));refreshAmmoChoices(active);}
   updateLbgRoundControl();
  }
  if(input.id==='customWeaponExtractState_comboIGExtract'&&input.value&&descendingEditor()){
   $('comboIGExtract').value=input.value;
   $('comboIGExtract').dispatchEvent(new Event('change',{bubbles:true}));
  }
  if(groups.get('charge-blade')?.contains(input)&&input.validity?.valid)
   delete invalidLoadedChargeBlade[input.dataset.weaponField];
  if(bowgunKind(active))invalidateComboResults('武器の設定が変わりました。');
  else clearCurrentCustomResult();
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

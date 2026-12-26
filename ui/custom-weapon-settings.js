/* Optional inputs for the current custom route only. Existing fields supply
 * allowed choices. Legacy CB overrides remain readable; the old editor and presets remain
 * independent. The evaluator still owns every validity/weapon-ability check. */
(function(){
 const $=id=>document.getElementById(id);
 const field=(key,label,source,read=value=>value)=>({key,label,source,read});
 const number=value=>Number(value);
 const toggle=value=>value==='1';
 const byKind={
  'lance':['lanceState',field('counter','カウンター','comboLANCounter')],
  'gunlance':['gunlanceState',field('shellingType','砲撃タイプ','comboGLType'),field('shellingPower','砲撃力','comboGLPower'),
    field('loadedRounds','装填数','comboGLLoaded',number),field('chargedRounds','溜め砲撃の消費数','comboGLCharged',number),
    field('fireHitzone','火肉質','comboGLFireHz',number),field('stakeLoaded','竜杭装填','comboGLStake',value=>value==='YES')],
  'long-sword':['longSwordState',field('spiritGauge','練気ゲージ','comboLSSpiritGauge')],
  'dual-blades':['dualBladesState',field('demonMode','鬼人化','comboDBDemonMode',toggle),field('requiresDemonGauge','鬼人ゲージ','comboDBDemonGauge',toggle)],
  'hunting-horn':['huntingHornState',field('melodyState','演奏バフ','comboHHMelody')],
  'insect-glaive':['insectGlaiveState',field('extractState','エキス状態','comboIGExtract')],
  'light-bowgun':['lightBowgunState',field('ammoType','弾種','comboLBGAmmoType'),field('ammoLevel','弾レベル','comboLBGAmmoLevel',number),
    field('contactCount','1発あたりの命中数（同じ部位）','comboLBGContactCount',number),
    field('normalModeLevel','ボウガンカスタム','comboLBGNormalMode',number),field('rapidMagazine','速射用弾倉','comboLBGRapidMagazine'),field('elementPowder','属性弾強化火薬','comboLBGElementPowder'),field('normalPowder','通常弾強化火薬','comboLBGNormalPowder'),field('specialMagazine','特殊弾倉','comboLBGSpecialMagazine'),
    field('loadedRounds','装填数','comboLBGLoadedRounds',number),field('shotMode','射撃モード','comboLBGMode'),field('range','距離','comboLBGRange'),field('shotOrdinal','射撃順','comboLBGShotOrdinal',number),field('fullMagazine','装填開始','comboLBGFullMagazine',value=>value==='YES')],
  'heavy-bowgun':['hbgState',field('ammoType','弾種','powerHbgElementType'),field('ammoLevel','弾レベル','powerHbgAmmoLevel',number),
    field('normalModeLevel','ボウガンカスタム','powerHbgNormalMode',number),
    field('magazineCapacity','装填数','powerHbgCapacity',number),
    field('contactCount','1発あたりの命中数（同じ部位）','powerHbgContactCount',number),field('range','距離','powerHbgRange'),field('shotOrdinal','射撃順','powerHbgShotOrdinal',number),field('fullMagazine','装填開始','powerHbgFullMagazine',value=>value==='YES')],
  'bow':['bowState',field('coating','ビン','powerBowCoating'),field('range','距離','powerBowRange'),field('startShot','開始射順','powerBowStartShot',number)],
  'switch-axe':['switchAxeState',field('mode','開始モード','comboSAMode'),field('awakened','高出力状態','comboSAAwakened',toggle),field('axeBoosted','斧強化','comboSAAxeBoosted',toggle)],
  'charge-blade':['chargeBladeState',field('mode','開始形態','comboCBMode'),field('previousAction','開始時の直前行動','comboCBPreviousAction'),field('swordBoosted','剣強化','comboCBSword',toggle),field('shieldBoosted','盾強化','comboCBShield',toggle),field('axeBoosted','斧強化','comboCBAxe',toggle),field('normalPhials','通常ビン残数','comboCBNormalPhials',number),field('enhancedPhials','強化ビン残数','comboCBEnhancedPhials',number),field('enhancedPhial','ビン強化','comboCBEnhancedPhial',toggle)],
 };
 const panel=document.createElement('details');
 panel.id='customWeaponSettings';panel.className='comparison-setting-fold';panel.hidden=true;
 panel.innerHTML='<summary>武器の設定</summary><p class="small">計算対象の武器の開始条件です。対応外の組み合わせは計算結果に理由を表示します。</p>';
 const groups=new Map(), overrides=new WeakSet();
 const ammoNames={normal:'通常弾',pierce:'貫通弾',spread:'散弾',flaming:'火炎弾',water:'水冷弾',thunder:'電撃弾',freeze:'氷結弾',dragon:'滅龍弾',sticky:'徹甲榴弾',slicing:'斬裂弾',cluster:'拡散弾',poison:'毒弾',paralysis:'麻痺弾',sleep:'睡眠弾',exhaust:'減気弾',demon:'鬼人弾',armor:'硬化弾',recover:'回復弾',tranq:'捕獲用麻酔弾'};
 const hbgElements={flaming:'fire',water:'water',thunder:'thunder',freeze:'ice',dragon:'dragon'};
 const elementAmmo=new Set(Object.keys(hbgElements));
 const lbgElementId='LBG_ELEMENT_FIRST_HIT_REFERENCE',hbgElementId='HBG_ELEMENT_FIRST_HIT_REFERENCE';
 const bowgunRows=w=>(w?.ammo||[]).filter(a=>Object.hasOwn(ammoNames,a.kind)&&((Number.isInteger(a.level)&&a.level>0&&a.level<=3)||a.completionEvidence?.levelUnconfirmed===true)&&(a.capacity==null||Number.isInteger(a.capacity)&&a.capacity>0));
 const hbgDefaultOnly=new Set(['magazineCapacity','range','shotOrdinal','fullMagazine']);
 const lbgDefaultOnly=new Set(['loadedRounds','range','shotOrdinal','fullMagazine']);
 const bowgunKind=k=>k==='heavy-bowgun'||k==='light-bowgun';
 const ammoField=(kind,key)=>groups.get(kind)?.querySelector('[data-weapon-field="'+key+'"]');
 const ammoNotice=kind=>groups.get(kind)?.querySelector('[data-ammo-notice]');
 const spreadNotice='散弾は装填できますが、散弾の火力計算は未対応です。';
 const lbgAmmoCode=k=>(hbgElements[k]||k).toUpperCase();
 const lbgNative=k=>Object.keys(ammoNames).find(a=>lbgAmmoCode(a)===k);
 function updateLbgRoundControl(){
  const rounds=ammoField('light-bowgun','loadedRounds'),full=ammoField('light-bowgun','fullMagazine');
  if(rounds&&full)rounds.parentElement.hidden=defaultComboSelected()||full.value!=='NO';
 }

 const cbStockKeys=new Set(['normalPhials','enhancedPhials','enhancedPhial']);
 const bowgunCustomKeys=new Set(['normalModeLevel','rapidMagazine','elementPowder','normalPowder','specialMagazine']);
 // Game data: dtlnor/MHWs-in-json @ 25e07c3ae9e6eaee8adb2a38296af7c1012b3891; CP and CI definitions, joined by kind + gameId.
 const partPatterns={"0":["mag:normal","mag:pierce","mag:spread","mag:element"],"1":["mag:normal","mag:pierce","mag:spread","mag:element"],"2":["powder:normal","powder:pierce","powder:spread","powder:element"],"3":["powder:normal","powder:pierce","powder:spread","powder:element"],"4":["mag:normal","mag:pierce","mag:spread","rapid","special"],"5":["mag:normal","mag:pierce","mag:spread","rapid","special"],"6":["mag:normal","mag:pierce","mag:spread","rapid","special"],"7":["mag:element","rapidRecovery","specialRecovery"],"8":["mag:element","rapidRecovery","specialRecovery"],"9":["mag:element","rapidRecovery","specialRecovery"],"11":["mag:normal","mag:pierce","mag:spread","mag:element"],"12":["mag:normal","mag:pierce","mag:spread","mag:element"],"14":["powder:normal","powder:pierce","powder:spread","powder:element"],"15":["powder:normal","powder:pierce","powder:spread","powder:element"],"17":["mag:normal","mag:pierce","mag:spread","normal","recovery"],"18":["mag:normal","mag:pierce","mag:spread","normal","recovery"],"19":["mag:normal","mag:pierce","mag:spread","normal","recovery"],"20":["mag:normal","mag:pierce","mag:spread","ignition","recovery"],"21":["mag:normal","mag:pierce","mag:spread","ignition","recovery"],"22":["mag:normal","mag:pierce","mag:spread","ignition","recovery"],"23":["mag:element","normal","recovery"],"24":["mag:element","normal","recovery"],"25":["mag:element","normal","recovery"],"26":["mag:element","ignition","recovery"],"27":["mag:element","ignition","recovery"],"28":["mag:element","ignition","recovery"],"31":["mag:normal","mag:pierce","mag:spread","mag:element"],"32":["mag:normal","mag:pierce","mag:spread","mag:element"],"33":["powder:normal","powder:pierce","powder:spread","powder:element"],"34":["powder:normal","powder:pierce","powder:spread","powder:element"],"35":["mag:normal","mag:pierce","mag:spread","rapid","special"],"36":["mag:normal","mag:pierce","mag:spread","rapid","special"],"37":["mag:normal","mag:pierce","mag:spread","mag:element"],"38":["mag:normal","mag:pierce","mag:spread","mag:element"],"39":["powder:normal","powder:pierce","powder:spread","powder:element"],"40":["powder:normal","powder:pierce","powder:spread","powder:element"],"41":["mag:normal","mag:pierce","mag:spread","normal","recovery"],"42":["mag:normal","mag:pierce","mag:spread","normal","recovery"],"43":["mag:normal","mag:pierce","mag:spread","ignition","recovery"],"44":["mag:normal","mag:pierce","mag:spread","ignition","recovery"]};
 const weaponPartPatterns={'heavy-bowgun':{"1":[11,17],"2":[11,17],"3":[11,17],"4":[11,17],"5":[11,17],"6":[14,24,1],"7":[14,24,1],"8":[14,24,1],"9":[14,24,1],"10":[39,21,2],"11":[39,21,2],"12":[39,21,2],"13":[12,26],"14":[12,26],"15":[12,26],"16":[12,26],"17":[37,41],"18":[37,41],"19":[37,41],"20":[37,41],"21":[37,19],"22":[37,19],"23":[37,19],"24":[37,19],"25":[38,42,1],"26":[38,42,1],"27":[38,42,1],"28":[15,26],"29":[15,26],"30":[39,18,1],"31":[39,18,1],"32":[39,18,1],"33":[39,18,1],"34":[38,22],"35":[38,22],"36":[38,22],"37":[38,22],"38":[38,22],"39":[12,17],"40":[12,17],"41":[12,17],"42":[40,21,2],"43":[40,21,2],"44":[40,21,2],"45":[14,24,1],"46":[14,24,1],"47":[14,24,1],"48":[15,26],"49":[15,26],"50":[38,24,1],"51":[38,24,1],"52":[40,21,2],"53":[40,21,2],"54":[37,18,1],"55":[37,18,1],"56":[11,20],"57":[11,20],"58":[11,20],"59":[38,22],"60":[15,22,2],"61":[15,22,2],"62":[15,22,2],"63":[12,21,2],"64":[12,21,2],"67":[11,17],"68":[14,24,1],"69":[38,22],"70":[37,26,2],"71":[37,26,2],"75":[12,28],"76":[12,28],"80":[15,22,2],"81":[15,22,2],"82":[15,22,2],"93":[11,18]},'light-bowgun':{"1":[0,4],"2":[0,4],"3":[0,4],"4":[0,4],"5":[0,4],"6":[1,7],"7":[1,7],"8":[1,7],"9":[1,8],"10":[1,8],"11":[1,8],"12":[1,8],"13":[1,8],"14":[1,8],"15":[32,7],"16":[32,7],"17":[0,6],"18":[0,6],"19":[0,6],"20":[1,6],"21":[1,6],"22":[1,6],"23":[31,35],"24":[31,35],"25":[31,35],"26":[31,35],"27":[0,6],"28":[0,6],"29":[3,8],"30":[3,8],"31":[3,8],"32":[33,5],"33":[33,5],"34":[33,9],"35":[33,9],"36":[33,9],"37":[1,6],"38":[1,6],"39":[33,35],"40":[33,35],"41":[33,35],"42":[32,5],"43":[32,5],"44":[32,5],"45":[32,5],"46":[32,5],"47":[3,5],"48":[3,5],"49":[1,5],"50":[1,5],"51":[1,5],"52":[34,8],"53":[34,8],"54":[34,8],"55":[32,36],"56":[32,36],"57":[32,36],"58":[3,5],"59":[3,5],"60":[3,5],"61":[3,5],"62":[32,8],"63":[32,8],"64":[32,8],"65":[1,8],"66":[3,5],"67":[3,5],"68":[3,5],"69":[32,8],"70":[32,8],"73":[0,4],"74":[0,6],"75":[1,8],"76":[35,7],"77":[35,7],"81":[5,7],"82":[5,7],"86":[3,5],"87":[3,5],"88":[3,5],"95":[2,7]}};
 const basicParts=['normal','pierce','spread','element'];
 const upperValue=p=>p.magazineAmmo?'mag:'+p.magazineAmmo:p.powderAmmo?'powder:'+p.powderAmmo:'';
 const legacyMode=['rapid','special','normal1','normal2','ignition2'];
 function partChoices(w){
  const spec=weaponPartPatterns[canonicalWeaponKind(w)]?.[w?.gameId];
  if(!spec)return [[],[]];
  return [partPatterns[spec[0]],partPatterns[spec[1]].map(x=>x==='normal'?(spec[2]===1?'normal2':'normal1'):x==='ignition'?(spec[2]===2?'ignition2':'ignition1'):x)];
 }
 function validParts(parts,w){
  if(parts==null)return true;
  const k=canonicalWeaponKind(w);
  if(!bowgunKind(k)||!parts||typeof parts!=='object'||Array.isArray(parts)||String(parts.weaponId)!==String(w.id))return false;
  const [upper,lower]=partChoices(w);
  const valid={magazineAmmo:basicParts,powderAmmo:basicParts,modePart:[...lower,...legacyMode],...(k==='heavy-bowgun'?
   {specialShot:['counter','grenade'],specialPrimary:['machine','piercing']}:{lightSpecial:['blast','adhesive']})};
  if(!Object.keys(parts).every(key=>key==='weaponId'||Object.hasOwn(valid,key)&&valid[key].includes(parts[key])))return false;
  // Older saved builds kept the previous permissive choices. Read them, but do not offer them on new builds.
  const legacyUpper=k==='light-bowgun'?['powder:normal','powder:element',...(Number(w.id)===763?basicParts.map(x=>'mag:'+x):[])]:
   Number(w.id)===1157?['powder:spread']:Number(w.id)===1094?['mag:spread']:[];
  return !(parts.magazineAmmo&&parts.powderAmmo)&&(!upperValue(parts)||upper.includes(upperValue(parts))||legacyUpper.includes(upperValue(parts)));
 }
 function equipped(w,p=build.bowgunParts){
  if(!w||!validParts(p,w))return undefined;
  const [upper,lower]=partChoices(w);
  if(!upper.length&&!lower.length)return p&&Object.keys(p).length>1?p:undefined;
  const result={weaponId:String(w.id),...p};
  if(!upperValue(result)&&upper.length){
   const [group,ammo]=upper[0].split(':');
   if(group==='mag')result.magazineAmmo=ammo;
   if(group==='powder')result.powderAmmo=ammo;
  }
  if(!result.modePart&&lower.length)result.modePart=lower[0];
  for(const key of Object.keys(specialOptions)){
   const choices=specialPartChoices(w,key);
   if(!result[key]&&choices.length)result[key]=choices[0][0];
  }
  return result;
 }
 function powderMatches(parts,ammo){return parts?.powderAmmo===ammo||parts?.powderAmmo==='element'&&Object.hasOwn(hbgElements,ammo)&&ammo!=='dragon';}
 function ammoWithEffectiveLevel(a,parts){
  if(a.completionEvidence?.levelUnconfirmed)return null;
  return a.effectiveLevel??Math.min(a.level+(powderMatches(parts,a.kind)&&a.completionEvidence?.powder!=='LEVEL_PLUS_ONE'?1:0),3);
 }
 function ammoEntries(w,parts,kind,level){
  return bowgunRows(w).filter(a=>a.kind===kind&&(level==null||ammoWithEffectiveLevel(a,parts)===level));
 }
 function project(w,parts,mode){
  if(!parts||!Array.isArray(w?.ammo))return w;
  return {...w,ammo:w.ammo.map(a=>{
   if(!Number.isInteger(a.capacity)||a.capacity<=0){
    const effectiveLevel=ammoWithEffectiveLevel(a,parts);
    return elementAmmo.has(a.kind)&&effectiveLevel!==a.level?{...a,effectiveLevel}:a;
   }
   const fits=key=>key===a.kind||key==='element'&&Object.hasOwn(hbgElements,a.kind);
   const base=Number(fits(parts.magazineAmmo))+Number(!!parts.modePart&&parts.modePart.startsWith('mag:')&&fits(parts.modePart.slice(4)));
   const rapid=parts.modePart==='rapid'&&mode==='RAPID'&&a.rapid===true?1:0;
   // Preserve the native row (including rapid capability and original level).
   // Only the observed level changes; capacity is a separate part effect.
   const effectiveLevel=ammoWithEffectiveLevel(a,parts);
   if(w.id===792&&w.gameId===32&&a.kind==='pierce'&&a.level===1&&a.capacity===5&&
      ['normal','pierce'].includes(parts.powderAmmo)&&parts.modePart==='rapid'&&parts.lightSpecial==='adhesive'&&base===0&&mode==='NORMAL')
    return {...a,effectiveLevel,measuredNormalPierce:{powder:parts.powderAmmo,scope:'RATH_I_FRONT_NEAR_SINGLE_NORMAL'}};
   if(w.id===792&&w.gameId===32&&a.kind==='pierce'&&a.rapid===true&&a.level===1&&a.capacity===5&&
      parts.powderAmmo==='pierce'&&parts.modePart==='rapid'&&parts.lightSpecial==='adhesive'&&base===0&&mode==='RAPID')
    return {...a,effectiveLevel,capacity:6,measuredRapidPierce:true};
   if((a.kind==='normal'||elementAmmo.has(a.kind))&&effectiveLevel!==a.level)return {...a,effectiveLevel,capacity:a.capacity+base+rapid};
   return base+rapid?{...a,capacity:a.capacity+base+rapid}:a;
  })};
 }
 const specialOptions={
  lightSpecial:[['blast','起爆竜弾'],['adhesive','圧着竜弾']],
  specialPrimary:[['machine','竜熱機関竜弾'],['piercing','竜熱穿甲弾']],
  specialShot:[['counter','竜熱相殺弾'],['grenade','竜熱擲弾']]
 };
 function specialPartChoices(w,key){
  const kind=canonicalWeaponKind(w);
  if(!weaponPartPatterns[kind]?.[w?.gameId])return [];
  if(kind==='light-bowgun')return key==='lightSpecial'?specialOptions[key]:[];
  if(key==='lightSpecial')return [];
  return Number(w.id)===1157&&w.gameId===80?[...specialOptions[key]].reverse():specialOptions[key];
 }
 const specialLabels=Object.fromEntries(Object.values(specialOptions).flat());
 const specialMoves={HBG_IGNITION_COUNTER:['specialShot','counter'],HBG_IGNITION_GRENADE:['specialShot','grenade'],
  HBG_IGNITION_MACHINE:['specialPrimary','machine'],LBG_WYVERN_BLAST:['lightSpecial','blast'],'action:special-lbg-blast':['lightSpecial','blast'],
  'action:special-lbg-adhesive':['lightSpecial','adhesive'],'action:special-hbg-piercing':['specialPrimary','piercing']};
 const specialMove=id=>specialMoves[String(id||'').replace(/^canonical:/,'')];
 function confirmedSpecial(w,key,parts=build.bowgunParts){
  const part=equipped(w,parts)?.[key];
  if(part)return part;
  // The pinned ignition reference confirms these defaults for Hope Cannon I only.
  if(canonicalWeaponKind(w)==='heavy-bowgun'&&w.id===464&&w.gameId===1)
   return {specialPrimary:'machine',specialShot:'counter'}[key];
 }
 // A missing record cannot prove that a different special was equipped.
 function specialNotEquipped(move,w,parts){
  const route=specialMove(move.techniqueId);
  if(!route||!w||!validParts(parts,w))return false;
  const [slot,required]=route;
  if(canonicalWeaponKind(w)!==(slot==='lightSpecial'?'light-bowgun':'heavy-bowgun'))return false;
  const actual=confirmedSpecial(w,slot,parts);
  return actual!==required&&specialOptions[slot].some(([value])=>value===actual);
 }
 function specialPickerAllows(id,w=selectedWeapon(),parts=build.bowgunParts){
  const route=specialMove(id);
  return !route||confirmedSpecial(w,route[0],parts)===route[1];
 }
 function syncSpecialComboOptions(){
  for(const select of document.querySelectorAll('#combo .cmove')){
   for(const o of select.options)if(specialMove(o.value))o.hidden=o.value!==select.value&&!specialPickerAllows(o.value);
  }
 }
 function specialShotError(kind,moves,w=selectedWeapon(),parts=build.bowgunParts){
  const p=bowgunKind(kind)?equipped(w,parts):null;
  for(const m of moves||[]){
   const id=m.techniqueId||m.canonicalTechniqueId,route=specialMove(id);
   if(!route)continue;
   if(p?.[route[0]]&&p[route[0]]!==route[1])return '③ 武器登録で設定した特殊弾は'+specialLabels[p[route[0]]]+'です。コンボの技を揃えてください。';
   if(String(id).startsWith('action:special-')){
    if(!specialPickerAllows(id,w,parts))return '③ 武器登録でコンボに使う特殊弾を設定してください。';
    return specialLabels[route[1]]+'の火力計算は未対応です。';
   }
   if(kind==='heavy-bowgun'&&w?.id===464&&w.gameId===1&&route[1]==='counter'&&
      moves.length===1&&m.ignitionProfile==='HOPE_BASE_COUNTER_30_NO_OFFSET'&&(m.count??1)===1&&(m.repeat??1)===1&&
      p?.magazineAmmo==='normal'&&!p.powderAmmo&&p.modePart==='mag:normal'&&
      p.specialPrimary==='machine'&&p.specialShot==='counter')
    return 'この比較基準での竜熱相殺弾の威力は未確認です。';
   // Historical Hope profile only: its two default parts are now explicit in the UI.
   if(window.MHWRealOneHitBrowserAdapter?.hasMachineComparisonModel&&kind==='heavy-bowgun'&&
      w?.id===464&&w.gameId===1&&String(id).replace(/^canonical:/,'')==='HBG_IGNITION_MACHINE'&&
      moves.length===1&&m.ignitionProfile==='HOPE_BASE_FULL_40'&&(m.count??1)===1&&(m.repeat??1)===1&&
      p?.magazineAmmo==='normal'&&!p.powderAmmo&&p.modePart==='mag:normal'&&
      p.specialPrimary==='machine'&&p.specialShot==='counter')continue;
   if(kind==='heavy-bowgun'&&(p?.magazineAmmo||p?.powderAmmo||p?.modePart))
    return 'この特殊射撃の参考計算は、強化パーツ未変更の条件に限ります。';
  }
  return null;
 }
 function syncSpecialRows(w=selectedWeapon()){
  const p=equipped(w);
  for(const control of document.querySelectorAll('#combo [data-ignition-profile]')){
   const label=control.closest('label'),route=specialMove(label?.dataset.move);
   if(label)label.style.display=route&&p?.[route[0]]&&p[route[0]]!==route[1]?'none':'';
  }
 }
 function applyPartsConditions(kind,conditions,w=selectedWeapon(),parts=build.bowgunParts){
  const p=equipped(w,parts);if(!p||!bowgunKind(kind))return conditions;
  const key=kind==='light-bowgun'?'lightBowgunState':'hbgState',state={...conditions[key]};
  if(kind==='light-bowgun'){
   state.normalPowder=p.powderAmmo==='normal'?'LEVEL_PLUS_ONE':'NONE';
   state.elementPowder=p.powderAmmo==='element'?'LEVEL_PLUS_ONE':'NONE';
   state.rapidMagazine=p.modePart==='rapid'?'EQUIPPED':'NONE';
   state.specialMagazine=p.modePart==='special'?'EQUIPPED':'NONE';
  }else if(p.modePart)state.normalModeLevel=p.modePart==='normal2'?2:p.modePart==='normal1'?1:0;
  else if(!conditions[key])return conditions;
  return {...conditions,[key]:state};
 }
 const loadout=document.createElement('details');loadout.id='bowgunLoadout';loadout.className='comparison-setting-fold';loadout.hidden=true;
 loadout.innerHTML='<summary>ボウガンカスタム</summary><div id="bowgunPartFields"></div><p class="small"><span id="bowgunLegacyParts"></span>パーツは装備と一緒に保存されます。特殊弾・回復強化など、一部の効果は火力計算に反映されません。</p>';
 $('weaponSlotPreview').after(loadout);
 function renderLoadout(w=selectedWeapon()){
  const k=canonicalWeaponKind(w),spec=bowgunKind(k),fields=loadout.querySelector('#bowgunPartFields');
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
   control.replaceChildren(...items.map(([v,label])=>new Option(label,v)));control.value=p[key]||'';
  };
  const [upper,lower]=partChoices(w);
  const labels={normal1:'通常モード特化型Ⅰ',normal2:'通常モード特化型Ⅱ',ignition1:'竜熱モード特化型Ⅰ',ignition2:'竜熱モード特化型Ⅱ',
   recovery:'竜熱回復強化パーツ',rapidRecovery:'速射効率強化パーツ',specialRecovery:'特殊弾回復強化パーツ',
   rapid:'速射専用追加弾倉',special:'特殊弾専用追加弾倉'};
  const ammoLabel=(key,suffix)=>(ammoNames[key]||'属性弾')+suffix;
  const format=(v)=>v.startsWith('mag:')?ammoLabel(v.slice(4),'追加弾倉'):labels[v];
  const options=(keys,prefix,suffix)=>keys.filter(x=>x.startsWith(prefix)).map(x=>x.slice(prefix.length))
   .map(x=>[x,ammoLabel(x,suffix)]);
  const notes=[];
  const upperPart=upperValue(p);
  if(upperPart&&!upper.includes(upperPart)){
   const name=p.magazineAmmo?ammoLabel(p.magazineAmmo,'追加弾倉'):ammoLabel(p.powderAmmo,'強化火薬');
   notes.push('① '+name);
  }
  if(p.modePart&&!lower.includes(p.modePart))notes.push('② '+format(p.modePart));
  $('bowgunLegacyParts').textContent=notes.length?'旧設定（適用中）：'+notes.join('、')+'。 ':'';
  add('magazineAmmo','bowgunAddedMagazine','強化パーツ①',options(upper,'mag:','追加弾倉'));
  add('powderAmmo','bowgunAmmoPowder','強化パーツ①',options(upper,'powder:','強化火薬'));
  const installedModeLabels={normal1:'増強パーツ・通常モード',normal2:'増強パーツ・通常モード',ignition1:'増強パーツ・竜熱モード',ignition2:'増強パーツ・竜熱モード'};
  add('modePart','bowgunModePart','強化パーツ②',lower.map(x=>[x,installedModeLabels[x]??format(x)]));
  // Photographed Hellshafen selector order. Keep the stored values and all other weapons' ordering.
  add('specialPrimary','bowgunSpecialPrimary','特殊弾①',specialPartChoices(w,'specialPrimary'));
  add('specialShot','bowgunSpecialShot','特殊弾②',specialPartChoices(w,'specialShot'));
  add('lightSpecial','bowgunLightSpecial','特殊弾',specialPartChoices(w,'lightSpecial'));
 }
 loadout.addEventListener('change',event=>{
  const key=event.target.dataset.partKey,w=selectedWeapon();if(!key||!w)return;
  const parts={weaponId:String(w.id),...equipped(w)};
  if(event.target.value)parts[key]=event.target.value;else delete parts[key];
  if(key==='magazineAmmo'&&parts.magazineAmmo)delete parts.powderAmmo;
  if(key==='powderAmmo'&&parts.powderAmmo)delete parts.magazineAmmo;
  if(!validParts(parts,w))return;
  if(Object.keys(parts).length>1)build.bowgunParts=parts;else delete build.bowgunParts;
  revalidateCurrentRapidMode();
  syncSpecialRows(w);
  if(!comparison&&bowgunKind(active)){
   overrides.delete(ammoField(active,'ammoLevel'));
   overrides.delete(ammoField(active,active==='light-bowgun'?'loadedRounds':'magazineCapacity'));
  }
  renderLoadout(w);refresh();renderComboForWeapon();calcBuild();invalidateComboResults('ボウガンカスタムが変わりました。');
 });
 window.MHBowgunLoadout=Object.freeze({validParts,equipped,project,applyPartsConditions,renderLoadout,specialShotError,syncSpecialRows,specialMove,specialNotEquipped,specialPickerAllows,syncSpecialComboOptions});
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
   if(control.tagName==='INPUT'){control.placeholder='';control.inputMode=['ammoLevel','magazineCapacity','loadedRounds','shotOrdinal','contactCount'].includes(config.key)?'numeric':'decimal';}
   if(kind==='light-bowgun'){
    if(config.key==='shotMode')control.replaceChildren(new Option('自動に戻す',''),new Option('通常射撃','NORMAL'),new Option('速射','RAPID'));
    if(config.key==='fullMagazine')control.replaceChildren(new Option('満装填','YES'),new Option('部分装填','NO'));
   }
   control.dataset.weaponField=config.key;
   const label=document.createElement('label');label.htmlFor=control.id;
   label.textContent=config.key==='magazineCapacity'?'最大装填数':config.key==='loadedRounds'?'開始時の残弾数':config.label;
   if(bowgunKind(kind)&&config.key==='ammoLevel')control.disabled=true;
   if(kind==='heavy-bowgun'&&config.key==='magazineCapacity')control.readOnly=true;
   const item=document.createElement('div');
   if(kind==='light-bowgun'&&config.key==='shotMode')item.hidden=true;
   if(bowgunKind(kind)&&config.key==='ammoType'){
    const category=document.createElement('select');category.id=control.id+'Category';category.dataset.ammoCategory='';
    const attribute=document.createElement('select');attribute.id=control.id+'Attribute';attribute.dataset.ammoAttribute='';
    const attrLabel=document.createElement('label');attrLabel.htmlFor=attribute.id;attrLabel.textContent='属性';
    const attrRow=document.createElement('div');attrRow.append(attrLabel,attribute);attrRow.hidden=true;
    control.hidden=true;label.htmlFor=category.id;
    item.append(label,category,attrRow,control);
   }else item.append(label,control);
   group.append(item);
  }
  if(kind==='charge-blade'){
   const stock=document.createElement('p');stock.className='small';stock.dataset.cbSaedStock='';stock.hidden=true;group.append(stock);
  }
  if(bowgunKind(kind)){
   const opening=document.createElement('p');opening.className='small';opening.dataset.standardOpening='';
   opening.textContent='標準比較の1発平均は、満装填の1発目から計算します。';
   group.append(opening);
   const notice=document.createElement('p');notice.className='small';notice.dataset.ammoNotice='';notice.setAttribute('role','status');group.append(notice);
  }
  groups.set(kind,group);
 }
 const summary=panel.querySelector('summary'),description=panel.querySelector('p');
 const legacyRoutes=$('consumerWeaponConditions');
 const rawGroups=new Map([['lance',$('comboLANStatePanel')],['gunlance',$('comboGLStatePanel')]].filter(([,source])=>source));
 const originalHelp=description.textContent;
 $('consumerCustomCombo').before(panel);
 let active,comparison=null,editorValues=null;
 const settingControls=()=>[...groups.values()].flatMap(group=>[...group.querySelectorAll('[data-weapon-field]')]);
 function sync(kind,context=comparison){
  renderLoadout();
  const changedScope=Boolean(comparison)!==Boolean(context);
  if(comparison?.kind!==context?.kind||Boolean(comparison)!==Boolean(context)){
   if(!comparison)editorValues=settingControls().map(input=>({input,value:input.value,edited:overrides.has(input),
    options:input.tagName==='SELECT'?Array.from(input.options,option=>option.cloneNode(true)):null}));
   for(const input of settingControls())overrides.delete(input);
   if(!context&&editorValues){
    for(const {input,value,edited,options} of editorValues){
     if(options)input.replaceChildren(...options);
     input.value=value;if(edited)overrides.add(input);
    }
    editorValues=null;
   }
  }
  comparison=context;
  if(comparison)kind=comparison.kind;
  const shot=ammoField('light-bowgun','shotMode');if(shot)shot.parentElement.hidden=!comparison;
  if(kind===active&&!changedScope){refresh();return;}
  active=kind;panel.hidden=!groups.has(kind);
  // The existing restore code finds these original controls by ID for any
  // weapon. Keep them in the document even when their public group is inactive.
  for(const source of rawGroups.values())legacyRoutes.append(source);
  for(const group of groups.values())group.remove();
  const group=context?groups.get(kind):rawGroups.get(kind)||groups.get(kind);
  if(group){group.hidden=false;panel.append(group);}
  summary.textContent=(JP_KIND[kind]||'武器')+'の設定';
  description.textContent=bowgunKind(kind)?'弾と装填数は対象装備から決まります。属性弾は、対応する射撃をコンボに1回指定すると参考計算できます。':
   comparison?'比較対象に共通の開始条件です。':originalHelp;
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
  'light-bowgun':{ammoType:'NORMAL',shotMode:'NORMAL',contactCount:1,normalModeLevel:0,rapidMagazine:'NONE',elementPowder:'NONE',normalPowder:'NONE',specialMagazine:'NONE',range:'CRITICAL',shotOrdinal:1,fullMagazine:true},
  'heavy-bowgun':{contactCount:1,normalModeLevel:0,range:'CRITICAL',shotOrdinal:1,fullMagazine:true},
  'bow':{coating:'NONE',range:'CRITICAL',startShot:1},
  'switch-axe':{mode:'SWORD',awakened:true,axeBoosted:true}
 };
 function presentation(kind,conditions,moves,{equipment=build,calculation=calcState,target=combatMonsterTarget(currentMonsterTarget())}={}){
  const [state]=byKind[kind],out={...(fallback[kind]||{})};
  const rows=moves??(typeof comboEditorMoves==='function'?comboEditorMoves():[]);
  const ids=rows.map(row=>String(resolveAdoptedLegacyComboId(kind,row.techniqueId)||'').replace(/^canonical:/,''));
  const id=ids[0];
  let weapon=equipment===build?selectedWeapon():equipment.weapon;
  try{weapon=realPipelineWeapon(weapon,undefined,equipment)||weapon;}catch{}
  const saed=kind==='charge-blade'&&ids.length===1&&['CB_SAED','CB_SAED_AED_DERIVED'].includes(id);
  let cbSaedStock=null;
  if(kind==='charge-blade'){
   const stock=!saed||weapon?.phial!=='element'?0:validCombatSkillLevel(calculation.total||{},['砲弾装填'],2)>=2?5:3;
   if(saed&&weapon?.phial==='element')cbSaedStock={normal:5-stock,enhanced:stock};
   const predecessor=window.MHCBDischargeResourceRules?.predecessors[id]?.find(x=>!['CHARGE','GUARD','SHIELD_THRUST'].includes(x));
   Object.assign(out,{mode:'AXE',previousAction:saed?(id==='CB_SAED'?'GUARD':'CB_AED'):predecessor||'AXE_NEUTRAL',
    swordBoosted:false,shieldBoosted:true,axeBoosted:true,normalPhials:5-stock,enhancedPhials:stock,enhancedPhial:stock>0});
  }
  if(kind==='light-bowgun'||kind==='heavy-bowgun')
   out.ammoLevel=Math.max(1,...(weapon?.ammo||[]).filter(a=>a.kind==='normal'&&a.capacity>0).map(a=>a.level));
  if(kind==='bow'&&!ids.length)out.coating=consumerFixedWeaponConditions(kind,conditions,{equipment,weapon:equipment.weapon,state:calculation}).bowState?.coating||'NONE';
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
   consumerExplicitOpeningState(kind,ids,inferred,target,{mixedBow:kind==='bow'&&adoptedBowMixedIds(ids),
    swordVertical:kind==='switch-axe'&&ids.length===1&&saSingleOpeningId('canonical:'+id),
    equipment,sourceWeapon:equipment.weapon,calculation,singleGlaiveOpening:kind==='insect-glaive'&&ids.length===1&&!!igSingleOpeningExtract('canonical:'+id)});
  const automatic=inferred[state]||{};
  for(const [key,value] of Object.entries(inferred[state]||{}))if(!missing(value))out[key]=value;
  const actionShot=rows.length&&rows.every(row=>row.techniqueId==='action:bowgun-rapid')?'RAPID':
   rows.length&&rows.every(row=>row.techniqueId==='action:bowgun-normal')?'NORMAL':null;
  return {out,saed,cbSaedStock,weapon,automatic,actionShot,hasMoves:ids.length>0,ballistic:ids.every(x=>/^(LBG|HBG)_NORMAL_(AMMO|RAPID)_/.test(x))};
 }
 function show(control,value){
   const display=typeof value==='boolean'?(value?'1':'0'):String(value??'');
  if(control.tagName!=='SELECT'||[...control.options].some(o=>o.value===display))control.value=display;
 }
 function defaultComboSelected(){
  return (comparison?savedCombatComboMode():currentComboMode())==='standard';
 }
 function nativeLightStandard(equipment){
  const w=equipment.weapon;
  if(!w)return null;
  try{return window.LBGStandardBallistic?.select(realPipelineWeapon(w,{nativeStandard:true},equipment));}catch{return null;}
 }
 function projectedAmmoRows(equipment,mode){
  const w=equipment.weapon,parts=equipped(w,equipment.bowgunParts??null);
  let resolved=w;
  try{resolved=realPipelineWeapon(w,mode?{shotMode:mode}:undefined,equipment)||w;}catch{}
  return bowgunRows(resolved).map(row=>({...row,effectiveLevel:ammoWithEffectiveLevel(row,parts)}));
 }
 function rowAmmoOptions(kind,equipment,shotMode=null){
  let weapon;
  try{weapon=realPipelineWeapon(equipment.weapon,shotMode?{shotMode}:undefined,equipment);}
  catch{weapon=comparisonLoadableWeapon(equipment,shotMode);}
  const parts=equipped(equipment.weapon,equipment.bowgunParts??null);
  const rows=bowgunRows(weapon).map(row=>({...row,effectiveLevel:ammoWithEffectiveLevel(row,parts)}));
  const unloadable=(weapon?.ammo||[]).filter(row=>row.capacity===0).map(row=>row.kind);
  const options=[...new Set(rows.map(row=>row.kind))].map(type=>{
   const matching=rows.filter(row=>row.kind===type);
   const levels=[...new Set(matching.map(row=>row.effectiveLevel))];
   const row=matching.length===1?matching[0]:null;
   return {type,label:ammoNames[type],levelUnconfirmed:row?.completionEvidence?.levelUnconfirmed===true,level:levels.length===1?levels[0]:null,capacity:row?.capacity??null,rapid:row?.rapid===true,
    nativeLevel:row&&!row.completionEvidence?row.level:null,
    ...(kind==='heavy-bowgun'&&type==='thunder'&&row?.level===1&&row.effectiveLevel===2&&parts?.powderAmmo==='element'?{elementPowderRaised:true}:{})};
  });
  const native=kind==='light-bowgun'?nativeLightStandard(equipment):null;
  const defaultType=native?lbgNative(native.ammoType):kind==='heavy-bowgun'?'normal':null;
  return {options,defaultType:options.some(option=>option.type===defaultType)?defaultType:null,unloadable};
 }
 function clearCurrentAmmoOpening(kind){
  for(const key of ['loadedRounds','magazineCapacity','shotOrdinal','fullMagazine']){
   const input=ammoField(kind,key);
   if(!input)continue;
   const value=key==='fullMagazine'?'YES':key==='shotOrdinal'?'1':'';
   if(comparison){
    // While comparing, the visible fields and their overrides belong to saved builds.
    const editor=editorValues?.find(entry=>entry.input===input);
    if(editor){editor.value=value;editor.edited=false;}
    continue;
   }
   overrides.delete(input);
   input.value=value;
  }
 }
 function withRowAmmo(kind,choice,evaluate){
  if(!choice?.type)return evaluate();
  const light=kind==='light-bowgun';
  const controls=[
   [ammoField(kind,'ammoType'),light?lbgAmmoCode(choice.type):choice.type],
   [ammoField(kind,'ammoLevel'),String(choice.level??'')],
   ...(light&&choice.explicitShotMode?[[ammoField(kind,'shotMode'),choice.explicitShotMode]]:[]),
  ];
  const saved=controls.map(([input,value])=>{
   const old={input,value:input.value,edited:overrides.has(input),added:null};
   if(![...input.options].some(option=>option.value===value)){
    old.added=new Option(value,value);input.add(old.added);
   }
   input.value=value;
   overrides.add(input);
   return old;
  });
  try{return evaluate();}
  finally{
   for(const {input,value,edited,added} of saved){
    added?.remove();input.value=value;
    if(!edited)overrides.delete(input);
   }
  }
 }
 function refreshAmmoChoices(kind,resetLevel=false){
  const light=kind==='light-bowgun',typeCode=light?lbgAmmoCode:key=>key;
  const ammo=ammoField(kind,'ammoType'),level=ammoField(kind,'ammoLevel'),capacity=ammoField(kind,light?'loadedRounds':'magazineCapacity');
  const mode=light?ammoField(kind,'shotMode')?.value:null;
  const targets=comparison?comparison.jobs.map(job=>job.equipment).filter(Boolean):[{...build,weapon:selectedWeapon()}];
  const nativeDefaults=light&&defaultComboSelected()?targets.map(nativeLightStandard):[];
  const first=nativeDefaults[0];
  const nativeDefault=first?.ammoType&&nativeDefaults.every(a=>a?.ammoType===first.ammoType&&a.ammoLevel===first.ammoLevel)?first:null;
  const projected=targets.map(equipment=>projectedAmmoRows(equipment,mode));
  const rows=(projected[0]||[]).filter(row=>projected.every(list=>list.some(a=>a.kind===row.kind&&a.effectiveLevel===row.effectiveLevel)));
  const editor=comparisonWeaponAmmoEditor(kind),choice=editor?.ammo?.choice;
  const names=[...new Set(rows.map(a=>a.kind))],previous=ammo.value;
  // Comparison swaps in snapshots temporarily. Preserve current explicit settings.
  if(p0DamageSuspend&&byKind[kind].slice(1).some(f=>overrides.has(ammoField(kind,f.key)))){
   queueMicrotask(()=>{if(active===kind)refresh();});return;
  }
  const state=comparison?null:compareStep5Snapshot()[light?'lightBowgunState':'hbgState'];
  const inferred=light?lbgNative(nativeDefault?.ammoType??state?.ammoType):Object.entries(hbgElements).find(([,v])=>state?.elementType===v)?.[0];
  const type=editor?choice?.type:names.find(k=>overrides.has(ammo)&&typeCode(k)===previous)??(names.includes(inferred)?inferred:names.includes('normal')?'normal':names[0]);
  if(!type||typeCode(type)!==previous){
   overrides.delete(level);
   // Saved light builds share a user-entered starting round count.
   // Refreshing the displayed ammo must not turn that input into a capacity default.
   if(!light||!comparison)overrides.delete(capacity);
  }
  if(editor||!names.some(k=>typeCode(k)===previous))overrides.delete(ammo);
  ammo.replaceChildren(...names.map(k=>new Option(ammoNames[k],typeCode(k))));
  if(!names.length||!type)ammo.add(new Option(names.length?'弾を選択':'使用できる弾がありません',''));
  ammo.value=type?typeCode(type):'';ammo.disabled=!names.length;
  const category=groups.get(kind).querySelector('[data-ammo-category]'),attribute=groups.get(kind).querySelector('[data-ammo-attribute]');
  const elements=[...elementAmmo].filter(k=>names.includes(k));
  category.replaceChildren(...names.filter(k=>!elementAmmo.has(k)).map(k=>new Option(ammoNames[k],typeCode(k))));
  if(elements.length)category.add(new Option('属性弾','ELEMENTAL'));
  if(!names.length||!type)category.add(new Option(names.length?'弾を選択':'使用できる弾がありません',''));
  category.parentElement.hidden=Boolean(comparison)&&!editor;
  level.parentElement.hidden=Boolean(comparison)&&!editor;
  category.value=elementAmmo.has(type)?'ELEMENTAL':ammo.value;category.disabled=ammo.disabled;
  const attributeLabels={flaming:'火（火炎弾）',water:'水（水冷弾）',thunder:'雷（電撃弾）',freeze:'氷（氷結弾）',dragon:'龍（滅龍弾）'};
  attribute.replaceChildren(...elements.map(k=>new Option(attributeLabels[k],typeCode(k))));
  if(elementAmmo.has(type))attribute.value=ammo.value;
  attribute.parentElement.hidden=category.parentElement.hidden||category.value!=='ELEMENTAL';
  const nativeRows=rows.filter(a=>a.kind===type);
  const standardLevel=type&&typeCode(type)===nativeDefault?.ammoType?nativeDefault.ammoLevel:null;
  const levels=[...new Set([...nativeRows.map(a=>a.effectiveLevel),...[standardLevel,choice?.level].filter(Number.isInteger)])].sort((a,b)=>b-a);
  const priorLevel=Number(level.value),resolvedLevel=choice?.level??(
    !resetLevel&&overrides.has(level)&&levels.includes(priorLevel)?priorLevel:
    standardLevel??(!resetLevel&&levels.includes(state?.ammoLevel)?state.ammoLevel:levels[0]));
  if(overrides.has(level)&&!levels.includes(priorLevel))overrides.delete(level);
  level.replaceChildren(...levels.map(n=>new Option('Lv'+n,String(n))));
  level.disabled=Boolean(editor)||!comparison||levels.length<2;level.value=String(resolvedLevel??'');
  const applicable=projected.flatMap(list=>list.filter(a=>a.kind===type&&a.effectiveLevel===resolvedLevel));
  const capacities=[...new Set(applicable.map(a=>a.capacity))],max=choice?choice.capacity:capacities.length===1?capacities[0]:null;
  if(!overrides.has(capacity))capacity.value=String(max??'');
  if(light){
   if(max!=null)capacity.max=String(max);else capacity.removeAttribute('max');
   const mode=ammoField(kind,'shotMode'),rapid=mode.querySelector('[value=RAPID]');
   rapid.disabled=!applicable.length||!applicable.every(a=>a.rapid===true);
   const standard=comparison?savedCombatComboMode()==='standard':defaultComboSelected();
   mode.parentElement.hidden=!editor||(!elementAmmo.has(type)&&type!=='spread')||!standard;
  }
  const contacts=ammoField(kind,'contactCount');
  if(contacts)contacts.parentElement.hidden=!elementAmmo.has(type)||type==='dragon';
  ammoNotice(kind).textContent=(elementAmmo.has(type)&&resolvedLevel>2?'この弾Lvは装填できますが、初段の計算に必要な係数は未確認です。':type==='spread'?'散弾の標準比較は、各射の全弾が選択部位に命中する条件です。':type==='dragon'?'通常射撃Lv1は選択部位に1発6ヒット固定、物理・龍属性とも順序減衰なしの比較です。速射対応ライトのLv1は比較用の共通仮定として物理・龍とも0.70、1消費で2投射×各6ヒットです。撮影構成以外への適用と比較基準版での成分別倍率は未実測です。':elementAmmo.has(type)?
   light?'火・水・雷・氷の標準比較は、適正距離で選択部位に投射体ごとに6ヒット固定です。速射は消費1発で2投射体。命中数の入力は指定コンボに使います。':'ヘビィ火・水・雷・氷の標準比較は、適正距離で選択した部位に各射6ヒット固定です。命中数の入力は指定コンボに使います。':'');
 }
 function refresh(){
  if(!active||!byKind[active])return;
  if(bowgunKind(active))refreshAmmoChoices(active);
  if(comparison){
   if(comparison.jobs.find(job=>job.equipment)?.equipment&&byKind[active])render(active,{},activeSavedCombatMoves(),{equipment:comparison.jobs.find(job=>job.equipment).equipment,target:comparison.target});
  }else render(active,compareStep5Snapshot(),defaultComboSelected()?[]:undefined);
  if(active==='heavy-bowgun')syncSpecialRows();
 }
 function render(kind,conditions,moves,options){
  const resolved=presentation(kind,conditions,moves,options),{out,saed,cbSaedStock}=resolved;
  const group=groups.get(kind),stock=group.querySelector('[data-cb-saed-stock]');
  if(bowgunKind(kind)){
   const standard=defaultComboSelected();
   group.querySelector('[data-standard-opening]').hidden=!standard;
   for(const key of ['shotOrdinal','fullMagazine'])ammoField(kind,key).parentElement.hidden=standard;
  }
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
     const choice=!resolved.hasMoves?comparisonWeaponAmmoEditor(kind)?.ammo?.choice:null;
     if(choice?.defaultShotMode){
      const label=choice.defaultShotMode==='RAPID'?'速射':'通常射撃';
      input.querySelector('option[value=""]').textContent='自動（'+label+'）';
      input.dataset.resolvedShotMode=choice.shotMode;
      input.value=choice.explicitShotMode??'';
      continue;
     }
     delete input.dataset.resolvedShotMode;
     const equipment=options?.equipment||build,w=equipment===build?selectedWeapon():equipment.weapon;
     const standard=!resolved.hasMoves?nativeLightStandard({...equipment,weapon:w}):null;
     const selectedAmmo=ammoField(kind,'ammoType');
     input.value=!resolved.hasMoves&&overrides.has(selectedAmmo)&&elementAmmo.has(lbgNative(selectedAmmo.value))?'':resolved.actionShot||standard?.shotMode||out.shotMode||'NORMAL';continue;
    }
   }
   if(input&&!overrides.has(input))show(input,out[f.key]);
  }
  if(kind==='heavy-bowgun'&&resolved.hasMoves){
   const ordinal=ammoField(kind,'shotOrdinal');
   ordinal.readOnly=ammoField(kind,'fullMagazine').value==='YES';
   if(ordinal.readOnly)ordinal.value='1';
  }
  if(kind==='light-bowgun')updateLbgRoundControl();
  return resolved;
 }
 function prepare(kind,conditions,{snapshot=false,moves,equipment=build,calculation=calcState,target,fixedContacts=null,fixedMagazine=false,fixedGrenadePowerOnly=false,rowAmmo=null}={}){
  const group=groups.get(kind);
  if(!group||!byKind[kind]||equipment===build&&rawGroups.has(kind))return {conditions,fields:[]};
  const [state,...config]=byKind[kind],entries={},fields=[];
  const sourceWeapon=equipment===build?selectedWeapon():equipment.weapon;
  const parts=equipped(sourceWeapon,equipment.bowgunParts??null);
  if(bowgunKind(kind))conditions=applyPartsConditions(kind,conditions,sourceWeapon,equipment.bowgunParts??null);
  let actionMode=null,actionMoves=null,actionAmmo=null;
  if(bowgunKind(kind)){
   const rows=moves??comboEditorMoves(),isAction=row=>String(row?.techniqueId).startsWith('action:bowgun-');
   if(rows.some(isAction)){
    const actions=new Set(rows.filter(isAction).map(row=>row.techniqueId));
    if(actions.has('action:bowgun-chase'))return {conditions,fields,error:'チェイスショットの火力計算は未対応です。'};
    if(actions.size!==1||!rows.every(isAction))return {conditions,fields,error:'異なる射撃方法を混ぜたコンボは未対応です。'};
    actionMode=actions.has('action:bowgun-rapid')?'RAPID':'NORMAL';
    const light=kind==='light-bowgun';
    const input=ammoField(kind,'ammoType'),type=light?lbgNative(input?.value):input?.value;
    const level=Number(ammoField(kind,'ammoLevel')?.value);
    const weapon=sourceWeapon;
    let resolved=weapon;try{resolved=realPipelineWeapon(weapon,{shotMode:actionMode},equipment)||weapon;}catch{}
    const ammo=ammoEntries(resolved,parts,type,level);
    actionAmmo=ammo.length===1?ammo[0]:null;
    if(!ammo.length)return {conditions,fields,error:'この武器では選択した弾種・弾Lvを装填できません。'};
    const legacyLightDragon=light&&type==='dragon'&&!(['NORMAL','RAPID'].includes(actionMode)&&level===1&&fixedContacts!==1);
    if(legacyLightDragon&&!ammo.some(a=>a.completionEvidence?.scope==='GOGMA_DRAGON_AMMO'))return {conditions,fields,error:'ライトボウガンの滅龍弾は火力計算に未対応です。'};
    if(legacyLightDragon&&actionMode!=='RAPID')return {conditions,fields,error:'この滅龍弾の初段参考は速射に対応しています。'};
    if(actionMode==='RAPID'&&(!light||!ammo.every(a=>a.rapid===true)))return {conditions,fields,error:'この弾は速射に対応していません。'};
    const prefix=light?'LBG':'HBG';
    let id=elementAmmo.has(type)?(light?lbgElementId:hbgElementId):null;
    if(!id&&['normal','pierce','spread','sticky'].includes(type))id=prefix+'_'+type.toUpperCase()+'_'+(actionMode==='RAPID'?'RAPID':'AMMO')+'_'+level;
    if(light&&type==='normal'&&actionMode==='RAPID'&&level===3&&ammo.every(a=>a.level===3))id='LBG_NORMAL_RAPID_NATIVE_3';
    if(type==='spread')id=prefix+'_SPREAD_AMMO_'+level;
    if(!id||!TechniqueDBEngine.get(kind,id))return {conditions,fields,error:(ammoNames[type]||'この弾種')+'の'+(actionMode==='RAPID'?'速射':'通常射撃')+'は火力計算に未対応です。'};
    const profiles=window.MHComparisonBallisticWeapons;
    if(type==='pierce'&&level===2&&actionMode==='NORMAL'&&rows.length===1&&
       (rows[0].count??1)===1&&(rows[0].repeat??1)===1&&
       (profiles.heavyPierce(weapon)||profiles.lightPierce(weapon)))
     conditions={...conditions,comparisonFirstSeven:true};
    if(type==='normal'&&actionMode==='NORMAL'){
     // Backup schema v1 uses repeat as the number of executions. Count is not a shot multiplier.
     if(!explicitNormalTriggerCount(rows))
      return {conditions,fields,error:'通常射撃の保存回数を確認できません。'};
     actionMoves=rows.flatMap(row=>Array.from({length:row.repeat??1},()=>({...row,repeat:1,techniqueId:'canonical:'+id})));
     conditions={...conditions,explicitNormalAutoReload:true,
      ...(kind==='heavy-bowgun'?{explicitNormalBladescaleActive:$('hbgMagazineBladescaleMaximum')?.checked===true}:{})};
    }else actionMoves=rows.map(row=>({...row,techniqueId:'canonical:'+id}));
    moves=actionMoves;
   }
  }
  if(bowgunKind(kind)){
   const rows=moves??comboEditorMoves(),error=specialShotError(kind,rows,sourceWeapon,equipment.bowgunParts??null);
   if(error)return {conditions,fields,error};
   if(parts?.specialShot&&rows.some(row=>specialMove(row.techniqueId)?.[0]==='specialShot'))return {conditions,fields:[]};
  }
  const existing=conditions[state];
  const savedError=kind==='charge-blade'&&!snapshot&&equipment===build&&chargeBladeError();
  if(savedError)return {conditions,fields,error:savedError};
  if(existing!=null&&(typeof existing!=='object'||Array.isArray(existing)))return {conditions,fields:[]};
  const {saed,weapon,automatic,hasMoves,ballistic}=(equipment===build?render(kind,conditions,moves):presentation(kind,conditions,moves,{equipment,calculation,target}));
  const chosenHbg=kind==='heavy-bowgun'&&(actionMode||overrides.has(ammoField(kind,'ammoType')))?ammoField(kind,'ammoType').value:null;
  const hbgElement=chosenHbg&&elementAmmo.has(chosenHbg)&&hasMoves;
  if(chosenHbg&&hasMoves&&!hbgElement){
   const name=ammoNames[chosenHbg],level=Number(ammoField(kind,'ammoLevel').value);
   const ammo=ammoEntries(weapon,parts,chosenHbg,level);
   if(!ammo.length)return {conditions,fields,error:'この武器は'+name+' Lv'+level+'を装填できません。'};
   if(chosenHbg==='pierce'&&ammo.every(a=>a.level!==level))
    return {conditions,fields,error:'貫通弾 Lv'+level+'は装填できますが、強化火薬による貫通弾の火力計算は未対応です。'};
   const rows=moves??comboEditorMoves();
   const legacyHeavyPierce=chosenHbg==='pierce'&&level===2&&rows.length===1&&
    rows[0].techniqueId===heavyPierceRow&&exactPierceRow(rows[0])&&window.MHComparisonBallisticWeapons.heavyPierce(weapon);
   const ids=legacyHeavyPierce?['HBG_PIERCE_AMMO_2']:rows.map(row=>String(resolveAdoptedLegacyComboId(kind,row.techniqueId)||'').replace(/^canonical:/,''));
   const expected=hbgElements[chosenHbg]?'HBG_ELEMENT_FIRST_HIT_REFERENCE':(['normal','pierce','sticky','spread'].includes(chosenHbg))?'HBG_'+chosenHbg.toUpperCase()+'_AMMO_'+level:null;
   if(!expected)return {conditions,fields,error:name+'の火力計算は未対応です。'};
   if(!ids.every(id=>id===expected))return {conditions,fields,error:'選択した弾種・弾レベルと、コンボの技を揃えてください。'};
  }
  const lbgIds=kind==='light-bowgun'?(moves??comboEditorMoves()).map(row=>String(resolveAdoptedLegacyComboId(kind,row.techniqueId)||'').replace(/^canonical:/,'')):[];
  const chosenLbg=kind==='light-bowgun'&&(actionMode||overrides.has(ammoField(kind,'ammoType')))?lbgNative(ammoField(kind,'ammoType').value):null;
  // A legacy reference with an explicit contact policy keeps its original
  // meaning until the user sets a new ammo type or contact count in this UI.
  const lbgElement=lbgIds.includes(lbgElementId)&&
   (chosenLbg||overrides.has(ammoField(kind,'contactCount'))||existing?.contactPolicy==null);
  let capacityIndependentElement=false;
  if(lbgElement||hbgElement){
   const ammoType=lbgElement?lbgNative(ammoField(kind,'ammoType').value):chosenHbg,ammoLevel=Number(ammoField(kind,'ammoLevel').value);
   const dragonComparison=ammoType==='dragon'&&ammoLevel===1&&['NORMAL','RAPID'].includes(actionMode)&&fixedContacts!==1;
   if(!dragonComparison&&ammoType==='dragon'&&lbgElement&&!bowgunRows(weapon).some(a=>a.kind==='dragon'&&a.completionEvidence?.scope==='GOGMA_DRAGON_AMMO'))return {conditions,fields,error:'ライトボウガンの滅龍弾は火力計算に未対応です。'};
   if(!elementAmmo.has(ammoType))return {conditions,fields,error:'武器の設定で属性弾を選んでください。'};
   const rows=moves??comboEditorMoves();
   const expected=lbgElement?lbgElementId:hbgElementId;
   const ids=lbgElement?lbgIds:rows.map(row=>String(resolveAdoptedLegacyComboId(kind,row.techniqueId)||'').replace(/^canonical:/,''));
   if(!ids.every(id=>id===expected))return {conditions,fields,error:'このコンボの射撃方法には、選択した属性弾は未対応です。'};
   if(ids.length!==1||rows.some(row=>(row.repeat??1)!==1||(row.count??1)!==1))return {conditions,fields,error:'属性弾の参考計算は1回の射撃に対応しています。'};
   const mode=lbgElement?(actionMode||ammoField(kind,'shotMode').value):'NORMAL';
   const ammo=ammoEntries(weapon,parts,ammoType,ammoLevel);
   if(!ammo.length)return {conditions,fields,error:'この武器は選択した属性弾・弾Lvを装填できません。'};
   capacityIndependentElement=!!hbgElement&&ammo.some(a=>window.MHBaseHbgCapacityIndependentAmmo?.(weapon,a)===true);
   if(capacityIndependentElement&&['magazineCapacity','shotOrdinal','fullMagazine'].some(key=>overrides.has(ammoField(kind,key))))
    return {conditions,fields,error:'このアーティアの装填数は未確認です。装填順・満装填の指定を解除してから計算してください。'};

   if(![1,2].includes(ammoLevel))return {conditions,fields,error:'この条件の属性弾Lvは火力計算に未対応です。'};
   const countControl=ammoField(kind,'contactCount'),contactCount=dragonComparison?6:fixedContacts??(ammoType==='dragon'?1:Number(countControl.value));
   if(!Number.isInteger(contactCount)||contactCount<1||contactCount>6)return {conditions,fields,error:'1発あたりの命中数を1〜6で指定してください。'};
   const fullMagazine=fixedMagazine||ammoField(kind,'fullMagazine').value==='YES';
   const shotOrdinal=Number(ammoField(kind,'shotOrdinal').value);
   if(!fixedMagazine&&ammoField(kind,'range').value!=='CRITICAL')return {conditions,fields,error:'属性弾の参考計算は適正距離に対応しています。'};
   if(mode==='RAPID'&&!fullMagazine&&!dragonComparison)return {conditions,fields,error:'属性弾の速射は満装填からの参考計算に対応しています。'};
   if(dragonComparison)Object.assign(entries,{contactModelId:window.BowgunElementReference.fixedComparison(kind,'dragon').id,shotMode:mode,magazineCapacity:ammo[0].capacity});
   Object.assign(entries,{ammoLevel,range:'CRITICAL',contactPolicy:'EXPLICIT_CONTACTS',contactTargetPolicy:'CURRENT_TARGET',contactCount,
    ...(capacityIndependentElement?{magazineCapacity:null,shotOrdinal:null,fullMagazine:null,loadedRounds:null}:{shotOrdinal,fullMagazine}),...(lbgElement?{ammoType:lbgAmmoCode(ammoType),shotMode:mode,normalModeLevel:0,rapidReady:mode==='RAPID'}:
     {ammoType:'ELEMENT',elementType:hbgElements[ammoType],normalModeLevel:conditions.hbgState?.normalModeLevel??0})});
  }else if(hasMoves&&elementAmmo.has(chosenLbg)){
   return {conditions,fields,error:'このコンボの射撃方法には、選択した属性弾は未対応です。'};
  }
  if(chosenLbg&&hasMoves&&!lbgElement){
   const name=ammoNames[chosenLbg],level=Number(ammoField(kind,'ammoLevel').value);
   const ammo=ammoEntries(weapon,parts,chosenLbg,level);
   if(!ammo.length)return {conditions,fields,error:'この武器は'+name+' Lv'+level+'を装填できません。'};
   const ids=(moves??comboEditorMoves()).map(row=>String(resolveAdoptedLegacyComboId(kind,row.techniqueId)||'').replace(/^canonical:/,''));
   const shotMode=actionMode||ammoField(kind,'shotMode').value;
   const rapidMeasured=chosenLbg==='pierce'&&shotMode==='RAPID'&&level===2&&weapon?.id===792&&weapon?.gameId===32&&
    parts?.powderAmmo==='pierce'&&parts?.modePart==='rapid'&&parts?.lightSpecial==='adhesive'&&
    ids.length===1&&ids[0]==='LBG_PIERCE_RAPID_2';
   if(chosenLbg==='pierce'&&shotMode==='RAPID'&&!rapidMeasured&&ammo.every(a=>a.level!==level))
    return {conditions,fields,error:'強化貫通弾は装填できますが、速射の火力計算は未検証です。'};
   const measured=chosenLbg==='pierce'&&weapon?.id===792&&weapon?.gameId===32&&
    ['normal','pierce'].includes(parts?.powderAmmo)&&parts?.modePart==='rapid'&&parts?.lightSpecial==='adhesive';
   if(chosenLbg==='pierce'&&ammo.every(a=>a.level!==level)&&!measured)
    return {conditions,fields,error:'貫通弾 Lv'+level+'は装填できますが、この条件での強化貫通弾の火力計算は未対応です。'};
   const ballisticRows=lbgIds.map(id=>/^LBG_(NORMAL|PIERCE|SPREAD)_(AMMO|RAPID(?:_NATIVE)?)_([123])$/.exec(id));
   if(ballisticRows.some(row=>row&&(row[1]!==chosenLbg.toUpperCase()||Number(row[3])!==level||
    (chosenLbg!=='spread'&&(row[2]==='AMMO'?'NORMAL':'RAPID')!==shotMode))))
    return {conditions,fields,error:'選択した弾種・弾レベル・射撃モードと、コンボの技を揃えてください。'};
   if(rapidMeasured||measured&&ids.length===1&&ids[0]==='LBG_PIERCE_AMMO_'+level){
    if(ammoField(kind,'range').value!==(rapidMeasured?'CRITICAL':'NEAR'))
     return {conditions,fields,error:'この貫通弾の参考計算は、トレーニングルーム正面・'+(rapidMeasured?'適正距離':'近距離')+'に対応しています。'};
    for(const key of ['range','shotOrdinal','fullMagazine','loadedRounds']){
     const f=config.find(f=>f.key===key),control=ammoField(kind,key);
     if(control?.value&&!control.validity.valid)return {conditions,fields,error:f.label+'を入力範囲内で指定してください。'};
     if(control?.value)entries[key]=f.read(control.value);
    }
    if(rapidMeasured&&entries.fullMagazine===true&&entries.shotOrdinal===1&&
       !overrides.has(ammoField(kind,'loadedRounds'))&&Number.isInteger(actionAmmo?.capacity))
     entries.loadedRounds=actionAmmo.capacity;
    Object.assign(entries,{shotMode,ammoType:'PIERCE',ammoLevel:level});
   }
  }
  // The specified ordinary sequence uses the opening shown in the editor.
  // Keep explicit saved openings and ignore hidden remaining rounds when full.
  const ordinarySequence=!snapshot&&lbgIds.length>=1&&lbgIds.every(id=>id===lbgIds[0])&&
   (actionMode||ammoField(kind,'shotMode')?.value)==='NORMAL'&&
   (/^LBG_NORMAL_AMMO_[12]$/.test(lbgIds[0])&&[null,undefined,'NONE'].includes(existing?.normalPowder)||
    lbgIds[0]==='LBG_NORMAL_AMMO_3'&&existing?.normalPowder==='LEVEL_PLUS_ONE');
  const singleRapidTwo=!snapshot&&lbgIds.length===1&&lbgIds[0]==='LBG_NORMAL_RAPID_2';
  if(ordinarySequence||singleRapidTwo){
   const full=ammoField(kind,'fullMagazine'),ordinal=ammoField(kind,'shotOrdinal');
   if(missing(existing?.fullMagazine)&&!overrides.has(full))entries.fullMagazine=full.value==='YES';
   if(missing(existing?.shotOrdinal)&&!overrides.has(ordinal)&&ordinal.value==='1')entries.shotOrdinal=1;
  }
  const applyDefaults=hasMoves&&(!snapshot||saed)&&(saed||['long-sword','dual-blades'].includes(kind)||ballistic&&['light-bowgun','heavy-bowgun'].includes(kind));
  for(const f of config){
   const input=group.querySelector('[data-weapon-field="'+f.key+'"]');
   if(!input)continue;
   if(fixedMagazine&&['range','shotOrdinal','loadedRounds','fullMagazine','magazineCapacity'].includes(f.key))continue;
   if(f.key==='contactCount'&&(entries.contactModelId||fixedContacts!==null||lbgElement&&chosenLbg==='dragon'||hbgElement&&chosenHbg==='dragon'))continue;
   const edited=overrides.has(input);
   if(edited&&!input.validity.valid)return {conditions,fields:[],error:f.label+'を入力範囲内で指定してください。'};
   if(kind==='heavy-bowgun'){
    if(capacityIndependentElement&&['magazineCapacity','shotOrdinal','fullMagazine'].includes(f.key))continue;
    // A saved row owns its ammo capacity even when the shared editor has no common level.
    if(f.key==='magazineCapacity'&&rowAmmo&&hasMoves){
     if(edited&&Number(input.value)!==rowAmmo.capacity)
      return {conditions,fields,error:'指定した装填数とこのビルドの装填数が一致しません。'};
     if(Number.isInteger(rowAmmo.capacity)&&rowAmmo.capacity>0)entries.magazineCapacity=rowAmmo.capacity;
     continue;
    }
    if(f.key==='ammoType'){
     if(chosenHbg==='normal'){entries.ammoType='NORMAL';entries.elementType=null;}
     else if(hbgElements[chosenHbg]){entries.ammoType='ELEMENT';entries.elementType=hbgElements[chosenHbg];}
     else if(!chosenHbg&&applyDefaults&&ballistic)entries.ammoType='NORMAL';
     if(chosenHbg)fields.push({state,key:f.key,value:chosenHbg,label:'弾種：'+ammoNames[chosenHbg]});
     continue;
    }
    if(!edited&&hbgDefaultOnly.has(f.key)&&!chosenHbg)continue;
   }
   if(bowgunKind(kind)&&f.key==='contactCount'&&!lbgElement&&!hbgElement)continue;
   if(kind==='light-bowgun'&&lbgDefaultOnly.has(f.key)&&!edited)continue;
   if(!edited&&(!applyDefaults||!missing(automatic[f.key]))&&!(chosenHbg&&['ammoLevel','magazineCapacity','shotOrdinal','fullMagazine','range','normalModeLevel'].includes(f.key))&&!(chosenLbg&&f.key==='ammoLevel'))continue;
   if(input.value==='')continue;
   const value=f.read(input.value);
   entries[f.key]=value;
   if(edited||saed)fields.push({state,key:f.key,value,label:f.label+'：'+(input.selectedOptions?.[0]?.textContent||input.value)});
  }
  if(kind==='heavy-bowgun'&&hasMoves&&!fixedMagazine&&!capacityIndependentElement){
   const capacity=rowAmmo?.capacity??actionAmmo?.capacity??entries.magazineCapacity;
   const ordinal=entries.shotOrdinal??existing?.shotOrdinal;
   if(Number.isInteger(capacity)&&capacity>0&&ordinal>capacity){
    // The fixed grenade comparison rejects ordinal-dependent damage before
    // evaluating this one ordinary shot. Keep the shared editor untouched.
    if(fixedGrenadePowerOnly&&chosenHbg==='normal'){
     entries.shotOrdinal=1;
     entries.fullMagazine=true;
    }else return {conditions,fields,error:'射撃順がこのビルドの選択弾の装填数（'+capacity+'発）を超えています。'};
   }
  }
  // The split/bonus is owned by the existing five-phial SAED reference.
  // Derive the weapon's phial type, never make an impact weapon elemental.
  if(saed&&missing(existing?.phialType)){
   const phial=weapon?.phial;
   if(phial==='element'||phial==='impact')entries.phialType=phial==='element'?'POWER_ELEMENT':'IMPACT';
  }
  if(!Object.keys(entries).length)return {conditions,fields:[]};
  if(actionMode&&kind==='light-bowgun'){
   entries.shotMode=actionMode;
   if(actionMode==='RAPID')entries.rapidReady=true;
  }
  return {...(actionMoves?{moves:actionMoves}:{}),conditions:{...conditions,[state]:{...existing,...entries}},fields,saed};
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
 function selectedAlshamaliFire(kind,weapon){
  const ammo=ammoField(kind,'ammoType');
  return kind==='heavy-bowgun'&&Number(weapon?.id)===1094&&overrides.has(ammo)&&ammo?.value==='flaming'&&Number(ammoField(kind,'ammoLevel')?.value)===1;
 }
 function defaultBowgunAmmoReason(kind,standardAmmo){
  if(!bowgunKind(kind)||!standardAmmo)return null;
  const ammo=ammoField(kind,'ammoType'),level=ammoField(kind,'ammoLevel'),mode=ammoField(kind,'shotMode');
  if((overrides.has(ammo)&&String(ammo.value).toUpperCase()!==standardAmmo.ammoType)||
     (overrides.has(level)&&Number(level.value)!==standardAmmo.level)||
     (mode&&overrides.has(mode)&&mode.value!==standardAmmo.shotMode)){
   const type=kind==='light-bowgun'?lbgNative(ammo.value):ammo.value;
   return elementAmmo.has(type)?'BOWGUN_DEFAULT:ELEMENT_SINGLE_SHOT_ONLY':'BOWGUN_DEFAULT:AMMO_OR_SHOT_MODE_MISMATCH';
  }
  return null;
 }
 function edited(event){
  const input=event.target;
  if(bowgunKind(active)&&(input.hasAttribute('data-ammo-category')||input.hasAttribute('data-ammo-attribute'))){
   if(event.type!=='change')return;
   const ammo=ammoField(active,'ammoType'),attribute=groups.get(active).querySelector('[data-ammo-attribute]');
   const selectingCategory=input.hasAttribute('data-ammo-category')&&input.value==='ELEMENTAL';
   if(selectingCategory&&elementAmmo.has(active==='light-bowgun'?lbgNative(ammo.value):ammo.value))return;
   ammo.value=selectingCategory?attribute.value:input.value;
   if(ammo.value)ammo.dispatchEvent(new Event('change',{bubbles:true}));
   return;
  }
  if(!input.dataset.weaponField)return;
  if(bowgunKind(active)&&['ammoType','shotMode'].includes(input.dataset.weaponField)){
   if(event.type!=='change')return;
   const editor=comparisonWeaponAmmoEditor(active);
   const type=active==='light-bowgun'?lbgNative(ammoField(active,'ammoType').value):ammoField(active,'ammoType').value;
   if(editor?.ammo?.options.some(option=>option.type===type)){
    const modeEdit=input.dataset.weaponField==='shotMode';
    changeComparisonRowAmmo(editor.name,type,modeEdit?{shotMode:input.value||null}:undefined);
   }
   syncCombatCalculationScope();
   return;
  }
  if(input.value===''){overrides.delete(input);if(event.type==='change')refresh();}
  else overrides.add(input);
  if(bowgunKind(active)&&['ammoType','ammoLevel','shotMode'].includes(input.dataset.weaponField)){
   const resetLevel=input.dataset.weaponField!=='ammoLevel';
   overrides.delete(ammoField(active,active==='light-bowgun'?'loadedRounds':'magazineCapacity'));
   if(resetLevel)overrides.delete(ammoField(active,'ammoLevel'));
   refreshAmmoChoices(active,resetLevel);

  }
  if(active==='light-bowgun'&&input.dataset.weaponField==='fullMagazine'){
   if(input.value==='YES'){overrides.delete(ammoField(active,'loadedRounds'));refreshAmmoChoices(active);}
   updateLbgRoundControl();
  }
  if(!comparison&&input.id==='customWeaponExtractState_comboIGExtract'&&input.value&&descendingEditor()){
   $('comboIGExtract').value=input.value;
   $('comboIGExtract').dispatchEvent(new Event('change',{bubbles:true}));
  }
  if(!comparison&&groups.get('charge-blade')?.contains(input)&&input.validity?.valid)
   delete invalidLoadedChargeBlade[input.dataset.weaponField];
  if(comparison)invalidateSavedCombatResult();
  else if(bowgunKind(active))invalidateComboResults('武器の設定が変わりました。');
  else clearCurrentCustomResult();
 }
 $('combo').addEventListener('change',refresh);
 $('addCombo').addEventListener('click',refresh);
 $('comboPreset').addEventListener('change',refresh);
 panel.addEventListener('toggle',()=>{if(panel.open)refresh();});
 panel.addEventListener('focusout',event=>{if(event.target.dataset.weaponField&&event.target.value==='')refresh();});
 panel.addEventListener('input',edited);
 panel.addEventListener('change',edited);
 function captureSettings(kind,entries){
  const group=groups.get(kind);
  return Object.fromEntries(entries.filter(({input,edited})=>edited&&group?.contains(input)).map(({input,value})=>[input.dataset.weaponField,value]));
 }
 function captureCurrentSettings(kind){
  const entries=comparison?editorValues||[]:settingControls().map(input=>({input,value:input.value,edited:overrides.has(input)}));
  return captureSettings(kind,entries);
 }
 function captureComparisonSettings(){
  if(!comparison)return undefined;
  return {fields:captureSettings(active,settingControls().map(input=>({input,value:input.value,edited:overrides.has(input)})))};
 }
 function restoreSettings(kind,fields={}){
  for(const key of ['ammoType',...Object.keys(fields).filter(key=>key!=='ammoType')]){
   if(typeof fields[key]!=='string')continue;
   const input=ammoField(kind,key);
   if(!input)continue;
   show(input,fields[key]);
   if(input.value===fields[key])overrides.add(input);
   if(key==='ammoType'&&bowgunKind(kind))refreshAmmoChoices(kind);
  }
  refresh();
 }
 function restoreComparisonSettings(saved){
  if(!comparison||!saved)return;
  const fields=Object.fromEntries(Object.entries(saved.fields||{}).filter(([key])=>!bowgunKind(active)||!['ammoType','ammoLevel','shotMode'].includes(key)));
  restoreSettings(active,fields);
 }
 window.MHCustomWeaponSettings=Object.freeze({sync,prepare,captureChargeBlade,restoreChargeBlade,savedChargeBlade,chargeBladeError,defaultBowgunAmmoReason,selectedAlshamaliFire,captureComparisonSettings,restoreComparisonSettings,captureCurrentSettings,rowAmmoOptions,withRowAmmo,clearCurrentAmmoOpening,restoreCurrentSettings:restoreSettings});
 sync(comboKind());
})();

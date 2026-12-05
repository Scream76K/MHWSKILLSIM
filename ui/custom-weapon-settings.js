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
 function updateLbgRoundControl(){
  const rounds=ammoField('light-bowgun','loadedRounds'),full=ammoField('light-bowgun','fullMagazine');
  if(rounds&&full)rounds.parentElement.hidden=full.value!=='NO';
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
 function equipped(w){
  const p=build.bowgunParts;
  return p&&validParts(p,w)&&Object.keys(p).length>1?p:undefined;
 }
 function powderMatches(parts,ammo){return parts?.powderAmmo===ammo||parts?.powderAmmo==='element'&&Object.hasOwn(hbgElements,ammo)&&ammo!=='dragon';}
 function ammoWithEffectiveLevel(a,parts){
  return Math.min(a.level+(powderMatches(parts,a.kind)?1:0),3);
 }
 function ammoEntries(w,parts,kind,level){
  return bowgunRows(w).filter(a=>a.kind===kind&&(level==null||ammoWithEffectiveLevel(a,parts)===level));
 }
 function project(w,parts,mode){
  if(!parts||!Array.isArray(w?.ammo))return w;
  return {...w,ammo:w.ammo.map(a=>{
   if(!Number.isInteger(a.capacity)||a.capacity<=0)return a;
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
   if(a.kind==='normal'&&effectiveLevel!==a.level)return {...a,effectiveLevel,capacity:a.capacity+base+rapid};
   return base+rapid?{...a,capacity:a.capacity+base+rapid}:a;
  })};
 }
 const specialOptions={
  lightSpecial:[['blast','起爆竜弾'],['adhesive','圧着竜弾']],
  specialPrimary:[['machine','竜熱機関竜弾'],['piercing','竜熱穿甲弾']],
  specialShot:[['counter','竜熱相殺弾'],['grenade','竜熱擲弾']]
 };
 const specialLabels=Object.fromEntries(Object.values(specialOptions).flat());
 const specialMoves={HBG_IGNITION_COUNTER:['specialShot','counter'],HBG_IGNITION_GRENADE:['specialShot','grenade'],
  HBG_IGNITION_MACHINE:['specialPrimary','machine'],LBG_WYVERN_BLAST:['lightSpecial','blast']};
 const specialMove=id=>specialMoves[String(id||'').replace(/^canonical:/,'')];
 function specialShotError(kind,moves){
  const p=bowgunKind(kind)?equipped(selectedWeapon()):null;
  if(!p)return null;
  for(const m of moves||[]){
   const route=specialMove(m.techniqueId||m.canonicalTechniqueId);
   if(route&&p[route[0]]&&p[route[0]]!==route[1])return '③ 武器登録で設定した特殊弾は'+specialLabels[p[route[0]]]+'です。コンボの技を揃えてください。';
  }
  return null;
 }
 function syncSpecialRows(w=selectedWeapon()){
  const p=equipped(w);
  for(const control of document.querySelectorAll('#combo [data-ignition-profile]')){
   const label=control.closest('label'),route=specialMove(label?.dataset.move);
   if(label)label.style.display=route?.[0]==='specialShot'&&p?.specialShot?'none':'';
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
 loadout.innerHTML='<summary>ボウガンカスタム</summary><div id="bowgunPartFields"></div><p class="small">パーツは装備と一緒に保存されます。特殊弾・回復強化など、一部の効果は火力計算に反映されません。</p>';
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
   control.replaceChildren(new Option(Object.hasOwn(specialOptions,key)?'武器の初期設定':'登録なし',''),...items.map(([v,label])=>new Option(label,v)));control.value=p[key]||'';
  };
  const [upper,lower]=partChoices(w);
  const labels={normal1:'通常モード特化型Ⅰ',normal2:'通常モード特化型Ⅱ',ignition1:'竜熱モード特化型Ⅰ',ignition2:'竜熱モード特化型Ⅱ',
   recovery:'竜熱回復強化パーツ',rapidRecovery:'速射効率強化パーツ',specialRecovery:'特殊弾回復強化パーツ',
   rapid:'速射専用追加弾倉',special:'特殊弾専用追加弾倉'};
  const ammoLabel=(key,suffix)=>(ammoNames[key]||'属性弾')+suffix;
  const format=(v)=>v.startsWith('mag:')?ammoLabel(v.slice(4),'追加弾倉'):labels[v];
  const options=(keys,prefix,suffix)=>keys.filter(x=>x.startsWith(prefix)).map(x=>x.slice(prefix.length))
   .map(x=>[x,ammoLabel(x,suffix)]);
  const legacy=(rows,value,label)=>value&&!rows.some(x=>x[0]===value)?[...rows,[value,'旧設定：'+label]]:rows;
  add('magazineAmmo','bowgunAddedMagazine','強化パーツ①',legacy(options(upper,'mag:','追加弾倉'),p.magazineAmmo,ammoLabel(p.magazineAmmo,'追加弾倉')));
  add('powderAmmo','bowgunAmmoPowder','強化パーツ①',legacy(options(upper,'powder:','強化火薬'),p.powderAmmo,ammoLabel(p.powderAmmo,'強化火薬')));
  add('modePart','bowgunModePart','強化パーツ②',legacy(lower.map(x=>[x,format(x)]),p.modePart,p.modePart&&format(p.modePart)));
  add('specialPrimary','bowgunSpecialPrimary','特殊弾①',k==='heavy-bowgun'?specialOptions.specialPrimary:[]);
  add('specialShot','bowgunSpecialShot','特殊弾②',k==='heavy-bowgun'?specialOptions.specialShot:[]);
  add('lightSpecial','bowgunLightSpecial','特殊弾',k==='light-bowgun'?specialOptions.lightSpecial:[]);
 }
 loadout.addEventListener('change',event=>{
  const key=event.target.dataset.partKey,w=selectedWeapon();if(!key||!w)return;
  const parts={weaponId:String(w.id),...equipped(w)};
  if(event.target.value)parts[key]=event.target.value;else delete parts[key];
  if(key==='magazineAmmo'&&parts.magazineAmmo)delete parts.powderAmmo;
  if(key==='powderAmmo'&&parts.powderAmmo)delete parts.magazineAmmo;
  if(!validParts(parts,w))return;
  if(Object.keys(parts).length>1)build.bowgunParts=parts;else delete build.bowgunParts;
  syncSpecialRows(w);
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
  const nativeRows=ammoEntries(resolved,parts,type);
  const levels=[...new Set(nativeRows.map(a=>ammoWithEffectiveLevel(a,parts)))].sort((a,b)=>b-a);
  const priorLevel=Number(level.value),resolvedLevel=!resetLevel&&overrides.has(level)&&levels.includes(priorLevel)?priorLevel:
    !resetLevel&&levels.includes(state?.ammoLevel)?state.ammoLevel:levels[0];
  if(overrides.has(level)&&!levels.includes(priorLevel))overrides.delete(level);
  level.replaceChildren(...levels.map(n=>new Option('Lv'+n,String(n))));
  level.disabled=true;level.value=String(resolvedLevel??'');
  const applicable=ammoEntries(resolved,parts,type,resolvedLevel);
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
   if(equipped(selectedWeapon())?.specialShot&&rows.some(row=>specialMove(row.techniqueId)?.[0]==='specialShot'))return {conditions,fields:[]};
  }
  const existing=conditions[state];
  const savedError=kind==='charge-blade'&&!snapshot&&chargeBladeError();
  if(savedError)return {conditions,fields,error:savedError};
  if(existing!=null&&(typeof existing!=='object'||Array.isArray(existing)))return {conditions,fields:[]};
  const {saed,weapon,automatic,hasMoves,ballistic}=render(kind,conditions,moves);
  const chosenHbg=kind==='heavy-bowgun'&&overrides.has(ammoField(kind,'ammoType'))?ammoField(kind,'ammoType').value:null;
  if(chosenHbg&&hasMoves){
   const name=ammoNames[chosenHbg],level=Number(ammoField(kind,'ammoLevel').value);
   const parts=equipped(selectedWeapon()),ammo=ammoEntries(weapon,parts,chosenHbg,level);
   if(!ammo.length)return {conditions,fields,error:'この武器は'+name+' Lv'+level+'を装填できません。'};
   if(chosenHbg==='spread')return {conditions,fields,error:spreadNotice};
   if(chosenHbg==='pierce'&&ammo.every(a=>a.level!==level))
    return {conditions,fields,error:'貫通弾 Lv'+level+'は装填できますが、強化火薬による貫通弾の火力計算は未対応です。'};
   const ids=(moves??comboEditorMoves()).map(row=>String(resolveAdoptedLegacyComboId(kind,row.techniqueId)||'').replace(/^canonical:/,''));
   const expected=hbgElements[chosenHbg]?'HBG_ELEMENT_FIRST_HIT_REFERENCE':(chosenHbg==='normal'||chosenHbg==='pierce'||chosenHbg==='sticky')?'HBG_'+chosenHbg.toUpperCase()+'_AMMO_'+level:null;
   if(!expected)return {conditions,fields,error:name+'の火力計算は未対応です。'};
   if(!ids.every(id=>id===expected))return {conditions,fields,error:'選択した弾種・弾レベルと、コンボの技を揃えてください。'};
  }
  const chosenLbg=kind==='light-bowgun'&&overrides.has(ammoField(kind,'ammoType'))?lbgNative(ammoField(kind,'ammoType').value):null;
  if(chosenLbg&&hasMoves){
   const name=ammoNames[chosenLbg],level=Number(ammoField(kind,'ammoLevel').value);
   const parts=equipped(selectedWeapon()),ammo=ammoEntries(weapon,parts,chosenLbg,level);
   if(!ammo.length)return {conditions,fields,error:'この武器は'+name+' Lv'+level+'を装填できません。'};
   if(chosenLbg==='spread')return {conditions,fields,error:spreadNotice};
   const ids=(moves??comboEditorMoves()).map(row=>String(resolveAdoptedLegacyComboId(kind,row.techniqueId)||'').replace(/^canonical:/,''));
   const shotMode=ammoField(kind,'shotMode').value;
   const rapidMeasured=chosenLbg==='pierce'&&shotMode==='RAPID'&&level===2&&weapon?.id===792&&weapon?.gameId===32&&
    parts?.powderAmmo==='pierce'&&parts?.modePart==='rapid'&&parts?.lightSpecial==='adhesive'&&
    ids.length===1&&ids[0]==='LBG_PIERCE_RAPID_2';
   if(chosenLbg==='pierce'&&shotMode==='RAPID'&&!rapidMeasured&&ammo.every(a=>a.level!==level))
    return {conditions,fields,error:'強化貫通弾は装填できますが、速射の火力計算は未検証です。'};
   const measured=chosenLbg==='pierce'&&weapon?.id===792&&weapon?.gameId===32&&
    ['normal','pierce'].includes(parts?.powderAmmo)&&parts?.modePart==='rapid'&&parts?.lightSpecial==='adhesive';
   if(chosenLbg==='pierce'&&ammo.every(a=>a.level!==level)&&!measured)
    return {conditions,fields,error:'貫通弾 Lv'+level+'は装填できますが、この条件での強化貫通弾の火力計算は未対応です。'};
   const ballisticRows=ids.map(id=>/^LBG_(NORMAL|PIERCE|SPREAD)_(AMMO|RAPID(?:_NATIVE)?)_([123])$/.exec(id));
   if(ballisticRows.some(row=>row&&(row[1]!==chosenLbg.toUpperCase()||Number(row[3])!==level||
    (row[2]==='AMMO'?'NORMAL':'RAPID')!==shotMode)))
    return {conditions,fields,error:'選択した弾種・弾レベル・射撃モードと、コンボの技を揃えてください。'};
   if(rapidMeasured||measured&&ids.length===1&&ids[0]==='LBG_PIERCE_AMMO_'+level){
    if(ammoField(kind,'range').value!==(rapidMeasured?'CRITICAL':'NEAR'))
     return {conditions,fields,error:'この貫通弾の参考計算は、トレーニングルーム正面・'+(rapidMeasured?'適正距離':'近距離')+'に対応しています。'};
    for(const key of ['range','shotOrdinal','fullMagazine','loadedRounds']){
     const f=config.find(f=>f.key===key),control=ammoField(kind,key);
     if(control?.value&&!control.validity.valid)return {conditions,fields,error:f.label+'を入力範囲内で指定してください。'};
     if(control?.value)entries[key]=f.read(control.value);
    }
    Object.assign(entries,{shotMode,ammoType:'PIERCE',ammoLevel:level});
   }
  }
  // The existing two-trigger reference uses a proven native magazine. On
  // that route the displayed default is full, so the evaluator can derive
  // remaining rounds from the native capacity and explicitly chosen ordinal.
  // Do not copy the hidden loaded-rounds control into a full-magazine opening.
  const pairIds=kind==='light-bowgun'?(moves??comboEditorMoves()).map(row=>String(resolveAdoptedLegacyComboId(kind,row.techniqueId)||'').replace(/^canonical:/,'')):[];
  const ordinaryPair=!snapshot&&pairIds.length===2&&pairIds[0]===pairIds[1]&&
   /^LBG_NORMAL_AMMO_[12]$/.test(pairIds[0])&&ammoField(kind,'shotMode')?.value==='NORMAL'&&
   [null,undefined,'NONE'].includes(existing?.normalPowder)&&[null,undefined,'NONE'].includes(existing?.rapidMagazine)&&
   [null,undefined,'NONE'].includes(existing?.specialMagazine);
  if(ordinaryPair&&missing(existing?.fullMagazine)&&!overrides.has(ammoField(kind,'fullMagazine'))&&ammoField(kind,'fullMagazine').value==='YES')
   entries.fullMagazine=true;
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

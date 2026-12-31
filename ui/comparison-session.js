/* Input-only editable session. Named saves and calculation results are never written here. */
(function(){
'use strict';
const KEY='mhwilds-comparison-session-v2',LEGACY_KEY='mhwilds-comparison-session-v1';
let initialized=false,attempted=false,restoring=false,blocked=false,targetPending=false,timer=null;
let deferredLegacyBaseline=null;
const targetNotice="前回の対象部位を確認できません。対象と部位を選び直してください。";
window.pendingComparisonTargetMessage=()=>targetPending?targetNotice:"";
function holdTarget(){
  targetPending=true;
  $('status').dataset.sessionRestoreDiagnostic='SESSION_TARGET_SOURCE_UNVERIFIED';
  stat(targetNotice,'warn');
  $('compareOut').textContent=targetNotice;
}
window.MHComparisonSessionTargetHold=holdTarget;
const copy=x=>JSON.parse(JSON.stringify(x)),equal=(a,b)=>backupEqual(a,b);
function deferredBaselineIndex(names){
  const saved=deferredLegacyBaseline;
  if(!saved||names.length!==saved.names.length||!names.every(name=>saved.names.includes(name)))return null;
  return names.indexOf(saved.name);
}
window.MHComparisonSessionTakeBaseline=names=>{
  if(targetPending)return null;
  const index=deferredBaselineIndex(names);
  if(index!==null)deferredLegacyBaseline=null;
  return index;
};

function sameBuild(saved,actual){
  const weapon=DB.weapons.find(w=>String(w.id)===String(saved?.weaponId));
  const kind=weapon&&canonicalWeaponKind(weapon);
  if(unresolvedGogmaGunlanceMutation(weapon,saved.artia)){
    // Compare the unresolved editor state without translating the archived value to a mutation.
    const artia=saved.artia?{...saved.artia,production:null}:normalizedCombatArtia(null,weapon);
    saved={...saved,artia};
  }
  if(kind==='light-bowgun'||kind==='heavy-bowgun'){
    // Older sessions omit unselected slots. Resolve only those defaults
    // on the comparison copy, after validation of the stored choices.
    if(saved.bowgunParts===null)return false;
    const parts=window.MHBowgunLoadout?.equipped(weapon,saved.bowgunParts??{weaponId:String(weapon.id)});
    if(parts)saved={...saved,bowgunParts:parts};
  }
  if(singleLegacyWyvernMove(saved.combo?.moves??[])&&!Object.hasOwn(saved.combo,'legacyWyvernOpening')){
    // The old session wire shape stored the archived conditions in live fields.
    // Verify the migrated receipt against those original fields without changing the live editor.
    const opening=actual.combo?.legacyWyvernOpening;
    if(!opening)return false;
    const comparison={...actual.combo,hbgReferenceState:opening.position,hbgWyvernState:opening.mode};
    delete comparison.legacyWyvernOpening;
    actual={...actual,combatBuffs:opening.combatBuffs,combo:comparison};
  }
  return equal(buildSnapshotComparable(saved),buildSnapshotComparable(actual));
}
const check=(ok,reason)=>{if(!ok)throw Error('SESSION_'+reason);};
function clearDiagnostic(){const status=$('status');if(status)delete status.dataset.sessionRestoreDiagnostic;}
function notice(reason,{saving=false}={}){
  const status=$('status');
  if(status)status.dataset.sessionRestoreDiagnostic=String(reason);
  stat(saving?'編集中の条件を端末に保存できませんでした。':'前回の編集・比較条件を復元できませんでした。保存済み装備と元の記録は保持しています。','warn');
}
function targetUsesMHDB(record){
  // Training and King Arkveld's explicit reference parts are defined by the app.
  const kingReference=record.monster.endsWith(':king')&&/^king-alsh:[0-8]$/.test(record.part);
  return Boolean(record.monster&&record.monster!=='training-room'&&!kingReference);
}
function target(){return {monster:$('monster').value,part:$('monsterPart').value,state:selectedKingChainState()};}
function restoreConditions(c){
  restoreStep5Snapshot(c);
  for(const [id,key]of [['powerDrawAttack','drawAttack'],['powerMounted','mounted']])if($(id))$(id).checked=c[key]===true;
  if($('powerEverlastingStage'))$('powerEverlastingStage').value=c.everlastingStage??'';
}
function validateBuild(b,{current=false}={}){
  check(b&&typeof b==='object'&&!Array.isArray(b),'BUILD');
  const weapon=DB.weapons.find(w=>String(w.id)===String(b.weaponId));check(weapon,'WEAPON_MISSING');
  if(b.weaponKind)check(canonicalWeaponKind(weapon)===b.weaponKind,'WEAPON_KIND');
  if(b.bowgunParts!=null)check(window.MHBowgunLoadout?.validParts(b.bowgunParts,weapon),'BOWGUN_PARTS');
  check(!current||b.armor&&b.combo,'BUILD_SHAPE');
  check(!Object.keys(b.armor||{}).some(k=>!['head','chest','arms','waist','legs'].includes(k)),'ARMOR_SHAPE');
  for(const id of Object.values(b.armor||{}))check(!id||DB.armor.some(a=>String(a.id)===String(id)),'ARMOR_MISSING');
  if(b.combo){
    check(Array.isArray(b.combo.moves)&&b.combo.moves.length<=1000,'COMBO');
    let count=0;
    for(const m of b.combo.moves){
      check(m&&typeof m.techniqueId==='string','COMBO_MOVE');
      // Retain an invalid archived grenade as one inert editor row. A rejected
      // repeat must neither expand nor invalidate the rest of the session.
      const preserveRejectedGrenade=current&&canonicalWeaponKind(weapon)==='heavy-bowgun'&&invalidGrenadeRow(m);
      check(preserveRejectedGrenade||!('repeat'in m)||Number.isInteger(m.repeat)&&m.repeat>0&&m.repeat<=1000,'COMBO_MOVE');
      count+=preserveRejectedGrenade?1:m.repeat??1;
    }
    check(count<=1000,'COMBO_LIMIT');
  }
  for(const key of ['armor','decos','artia','charmCustom'])check(b[key]==null||typeof b[key]==='object'&&!Array.isArray(b[key]),'BUILD_CONTAINER:'+key);
  // Named-load compatibility includes numeric-string levels. Preserve those bytes; current calculation owns skill validity.
  if(b.charmCustom?.skills!=null)check(Array.isArray(b.charmCustom.skills)&&b.charmCustom.skills.length<=100&&b.charmCustom.skills.every(x=>x&&typeof x==='object'&&!Array.isArray(x)&&typeof x.name==='string'),'CHARM_SHAPE');
}
function validate(s,legacy){
  check(s&&s.schemaVersion===(legacy?1:2)&&s.conditions&&s.target,'SCHEMA');backupSafeTree(s);
  check(Array.isArray(s.selectedNames)&&s.selectedNames.length<=1000&&s.selectedNames.every(n=>typeof n==='string')&&new Set(s.selectedNames).size===s.selectedNames.length,'NAMES');
  check(typeof s.comparisonRequested==='boolean'&&Number.isInteger(s.baselineIndex)&&s.baselineIndex>=0&&s.baselineIndex<Math.max(1,s.selectedNames.length),'BASELINE');
  check(typeof s.target.monster==='string'&&typeof s.target.part==='string'&&['released','releasedOff'].includes(s.target.state),'TARGET');
  check(s.targetDataHash===undefined||typeof s.targetDataHash==='string'&&/^[0-9a-f]{64}$/.test(s.targetDataHash),'TARGET_DATA_HASH');
  validateBuild(s.currentBuild,{current:true});
  const map=savedBuildMap();for(const n of s.selectedNames){check(Object.hasOwn(map,n),'SAVED_BUILD_MISSING');validateBuild(map[n]);}
  if(s.comparisonRequested)check(s.selectedNames.length>0&&s.selectedNames.length<=3&&s.selectedNames.every(n=>map[n].weaponKind)&&new Set(s.selectedNames.map(n=>map[n].weaponKind)).size===1,'COMPARISON_KINDS');
  if(s.savedCombat!==undefined){
    check(s.savedCombat&&typeof s.savedCombat==='object'&&Array.isArray(s.savedCombat.moves)&&s.savedCombat.moves.length<=1000&&
      s.savedCombat.moves.every(m=>m&&typeof m.techniqueId==='string')&&typeof s.savedCombat.kind==='string'&&
      (s.savedCombat.mode==null||['standard','custom'].includes(s.savedCombat.mode)),'SAVED_COMBAT');
    const ammo=s.savedCombat.rowAmmo;
    if(ammo!==undefined){
      check(comparisonBowgun(s.savedCombat.kind)&&Array.isArray(ammo)&&ammo.length<=s.selectedNames.length&&
        ammo.every(row=>row&&s.selectedNames.includes(row.name)&&/^[0-9]{1,16}$/.test(row.weaponId)&&
          typeof row.weaponId==='string'&&typeof row.selection==='string'&&/^[a-z]+(?:-[a-z]+)*$/.test(row.selection)&&
          row.selection.length<=32&&(row.shotMode===undefined||
            (s.savedCombat.kind==='light-bowgun'&&['NORMAL','RAPID'].includes(row.shotMode))))&&
        new Set(ammo.map(row=>row.name)).size===ammo.length,'SAVED_ROW_AMMO');
    }
  }
  if(s.currentRowAmmo!==undefined){
    const row=s.currentRowAmmo,kind=s.currentBuild.weaponKind;
    check(comparisonBowgun(kind)&&row&&typeof row.weaponId==='string'&&/^[0-9]{1,16}$/.test(row.weaponId)&&
      typeof row.selection==='string'&&row.selection.length<=32&&/^[a-z]+(?:-[a-z]+)*$/.test(row.selection)&&
      (row.shotMode===undefined||(kind==='light-bowgun'&&['NORMAL','RAPID'].includes(row.shotMode))),'CURRENT_ROW_AMMO');
  }
  check(s.currentCombatRequested===undefined||typeof s.currentCombatRequested==='boolean','CURRENT_COMBAT');
  check(s.comboMode===undefined||['auto','standard','custom'].includes(s.comboMode),'COMBO_MODE');
  const c=s.conditions;for(const k of ['attack','aff','elem','mv','hz','ehz','sharp','esharp','cb','eCrit','dragonHz','uptime'])check(c[k]===''||c[k]==null&&legacy||['string','number'].includes(typeof c[k])&&Number.isFinite(Number(c[k])),'NUMBER:'+k);
  const source=c.dragonHitzoneSource;check(source&&['UNSET','MANUAL','MHDB_PART','ARKVELD_CHAIN_REFERENCE','TRAINING_REFERENCE','KING_REFERENCE'].includes(source.kind),'DRAGON_SOURCE');
  const receipt=['MHDB_PART','ARKVELD_CHAIN_REFERENCE','TRAINING_REFERENCE','KING_REFERENCE'].includes(source.kind),keys=receipt?['kind','monsterId','partId','state','dragonHz']:['kind'];
  check(equal(Object.keys(source).sort(),keys.sort()),'DRAGON_SHAPE');
  if(receipt)check(source.monsterId===s.target.monster&&source.partId===s.target.part&&Number.isFinite(source.dragonHz)&&source.dragonHz>=0&&source.dragonHz<=100&&source.state===(source.kind==='KING_REFERENCE'?s.target.state:null),'DRAGON_RECEIPT');
}
// Only legacy absent fields inherit today's unselected control state. Explicit legacy values are retained and roundtrip-checked.
function fillAbsent(value,defaults){
  if(!defaults||typeof defaults!=='object'||Array.isArray(defaults))return value===undefined?copy(defaults):value;
  if(value===null)return value;
  const result=value===undefined?{}:copy(value);check(result&&typeof result==='object'&&!Array.isArray(result),'LEGACY_SHAPE');
  for(const k of Object.keys(defaults))result[k]=fillAbsent(result[k],defaults[k]);return result;
}
function restore(s,legacy){
  validate(s,legacy);
  const bridge=activeMonsterRekey;
  if(bridge?.sourceHash===s.targetDataHash&&bridge?.targetHash===activeDataPack?.sha256&&bridge?.targets){
    const {monster,part}=s.target,newPart=bridge.targets[monster]?.[part];
    const current=s.currentBuild.target;
    if(newPart&&current?.monsterId===monster&&current.partId===part){
      const dragon=s.conditions.dragonHitzoneSource;
      s={...s,targetDataHash:bridge.targetHash,target:{...s.target,part:newPart},
        currentBuild:{...s.currentBuild,target:{...current,partId:newPart}},
        conditions:dragon.kind==='MHDB_PART'?{...s.conditions,dragonHitzoneSource:{...dragon,partId:newPart}}:s.conditions};
    }
  }
  const resolvedMonster=selectableMonsters().find(m=>String(m.id)===s.target.monster);
  const missingPart=s.target.part&&!resolvedMonster?.parts?.some(p=>String(p.id)===s.target.part);
  const unverifiedSource=targetUsesMHDB(s.target)&&(!s.targetDataHash||s.targetDataHash!==activeDataPack?.sha256);
  if(!unverifiedSource){
    check(!s.target.monster||resolvedMonster,'TARGET_MISSING');
    check(!missingPart,'TARGET_PART_MISSING');
  }
  const needsTarget=unverifiedSource;
  if(needsTarget){
    s={...s,target:{monster:'',part:'',state:'released'},
      currentBuild:{...s.currentBuild,target:{monsterId:'',partId:''}},
      conditions:{...s.conditions,hz:'',ehz:'',dragonHz:'',dragonHitzoneSource:{kind:'UNSET'}}};
  }
  const buildHp=normalizeSelectedHp(s.currentBuild.selectedHp),conditionHp=normalizeSelectedHp(s.conditions.selectedHp);
  check(buildHp&&conditionHp,'SELECTED_HP_INVALID');
  if(!legacy)check(buildHp===conditionHp,'SELECTED_HP_MISMATCH');
  // An ordinary reopen restores the editing session, not its temporary Heroics choice.
  // Named build loads are separate and leave the current calculation conditions alone.
  s={...s,currentBuild:{...s.currentBuild,selectedHp:'FULL_HP'},conditions:{...s.conditions,selectedHp:'FULL_HP'}};
  const before={comboMode:comboModePreference(),model:copy(build),calc:copy(calcState),combo:copy(App.state.combo),controls:captureDataControls(),kind:$('weaponKind').value,rows:lastBuildComparisonRows,context:lastBuildComparisonContext,baseline:lastBuildComparisonBaselineIndex,output:$('compareOut').innerHTML,resultMode:$('compareOut').dataset.resultMode};
  const ammoBefore={...comparisonCurrentAmmo};
  const savedAmmoBefore=new Map(comparisonAmmoIdentities);
  const comparisonBefore={names:compareSelectedNames(),kind:savedCombatCombo.kind,mode:savedCombatCombo.mode,moves:savedCombatCombo.moves,settings:window.MHCustomWeaponSettings?.captureComparisonSettings()};
  const defaults=compareStep5Snapshot();restoring=true;
  try{
    if(legacy){s.conditions=fillAbsent(s.conditions,defaults);s.conditions.cb=s.conditions.cb==null?'':String(s.conditions.cb);if(!s.currentBuild.target)s.currentBuild.target={monsterId:s.target.monster,partId:s.target.part};}
    applyBuildSnapshot(s.currentBuild,{restoreExact:!legacy});
    setComboModePreference(s.comboMode??'auto');
    $('monster').value=s.target.monster;renderMonsterParts();$('monsterPart').value=s.target.part;if($('monsterState'))$('monsterState').value=s.target.state;renderMonsterInfo();
    restoreConditions(s.conditions);
    check(equal(compareStep5Snapshot(),s.conditions),'CONDITION_ROUNDTRIP');
    if(!legacy)check(sameBuild(s.currentBuild,buildSnapshot()),'BUILD_ROUNDTRIP');
    calcBuild();restoreConditions(s.conditions);
    renderSavedBuilds();
    if(s.currentCombatSettings)window.MHCustomWeaponSettings?.restoreCurrentSettings(comboKind(),s.currentCombatSettings);
    const currentAmmo=s.currentRowAmmo;
    if(currentAmmo&&currentAmmo.weaponId===String(s.currentBuild.weaponId)){
      Object.assign(comparisonCurrentAmmo,{selection:currentAmmo.selection,shotMode:currentAmmo.shotMode,fromLegacy:false,latestRequest:null});
      revalidateCurrentRapidMode();
      syncCombatCalculationScope();
      refreshDecorationSelects(true);
    }else if(comboKind()==='heavy-bowgun'){
      const legacyAmmo=legacySpecialAmmoSelection(s.currentBuild,s.currentCombatSettings);
      const selection=s.currentCombatSettings?.comparisonRowAmmo;
      if(legacyAmmo||typeof selection==='string'){
        comparisonCurrentAmmo.selection=typeof selection==='string'?selection:legacyAmmo;
        comparisonCurrentAmmo.fromLegacy=true;
        syncCombatCalculationScope();
      }
    }
    if(!needsTarget&&s.currentCombatRequested)calculateCurrentComparisonRow(resolveCombatContext());
    document.querySelectorAll('#compareBuilds input[data-compare-name]').forEach(e=>{e.checked=s.selectedNames.includes(e.dataset.compareName);});
    const selected=syncCombatCalculationScope();
    if(selected?.selected&&s.savedCombat?.kind===selected.kind){
      savedCombatCombo.moves=s.savedCombat.moves;
      savedCombatCombo.mode=s.savedCombat.mode??null;
      window.MHCustomWeaponSettings?.restoreComparisonSettings(s.savedCombat.settings);
      const saved=savedBuildMap();
      for(const {name,weaponId,selection,shotMode} of s.savedCombat.rowAmmo??[]){
        if(String(saved[name]?.weaponId)!==weaponId)continue;
        comparisonAmmoIdentities.set(name,shotMode===undefined?{selection}:{selection,shotMode});
      }
      syncCombatCalculationScope();
    }
    updateComparisonSelectedSummary();
    if(!needsTarget&&s.comparisonRequested){runCombatCalculation();check(lastBuildComparisonRows?.length===s.selectedNames.length,'COMPARISON');lastBuildComparisonBaselineIndex=s.baselineIndex;renderCachedBuildComparison();}
    // Recalculation below would invalidate the restored comparison table.
    check(equal(compareStep5Snapshot(),s.conditions),'FINAL_CONDITIONS');
    if(!legacy)check(sameBuild(s.currentBuild,buildSnapshot()),'FINAL_BUILD');
    // Keep the reference independently of the target and of result invalidation.
    // A non-default reference can also be saved before running the new comparison.
    if((needsTarget&&s.comparisonRequested)||(!legacy&&!s.comparisonRequested&&s.baselineIndex>0)){
      deferredLegacyBaseline={names:s.selectedNames,name:s.selectedNames[s.baselineIndex]};
    }
    if(needsTarget)holdTarget();
    return true;
  }catch(error){
    for(const key of Reflect.ownKeys(comparisonCurrentAmmo)){
      if(!Object.hasOwn(ammoBefore,key))delete comparisonCurrentAmmo[key];
    }
    Object.assign(comparisonCurrentAmmo,ammoBefore);
    comparisonAmmoIdentities.clear();
    for(const [name,row] of savedAmmoBefore)comparisonAmmoIdentities.set(name,row);
    build=copy(before.model);calcState=copy(before.calc);App.state.build=build;App.state.calc=calcState;App.state.combo=copy(before.combo);
    $('weaponKind').value=before.kind;refreshWeaponListForCurrentKind();renderAll();restoreDataControls(before.controls,{restoreOptions:true});App.state.combo=copy(before.combo);restoreComboRows();
    build=before.model;App.state.build=build;App.state.combo=before.combo;calcState=before.calc;App.state.calc=calcState;lastBuildComparisonRows=before.rows;lastBuildComparisonContext=before.context;lastBuildComparisonBaselineIndex=before.baseline;$('compareOut').innerHTML=before.output;
    document.querySelectorAll('#compareBuilds input[data-compare-name]').forEach(input=>{input.checked=comparisonBefore.names.includes(input.dataset.compareName);});
    savedCombatCombo.kind=comparisonBefore.kind;savedCombatCombo.mode=comparisonBefore.mode;savedCombatCombo.moves=comparisonBefore.moves;
    setComboModePreference(before.comboMode);
    window.MHCustomWeaponSettings?.restoreComparisonSettings(comparisonBefore.settings);
    if(before.resultMode===undefined)delete $('compareOut').dataset.resultMode;else $('compareOut').dataset.resultMode=before.resultMode;
    throw error;
  }finally{restoring=false;}
}
function initialize(){
  if(attempted||restoring||dataLoadBusy||!DB.weapons.length)return false;
  attempted=true;
  try{
    let raw=localStorage.getItem(KEY),legacy=false;if(raw===null){raw=localStorage.getItem(LEGACY_KEY);legacy=raw!==null;}
    if(raw===null){clearDiagnostic();return true;}
    check(raw.length<=2000000,'SIZE');restore(JSON.parse(raw),legacy);if(!targetPending)clearDiagnostic();return true;
  }catch(error){blocked=true;notice(String(error?.message||error));return false;}
}
function save(){
  if(!initialized||restoring||blocked||targetPending||dataLoadBusy||!DB.weapons.length||!selectedWeapon())return;
  if(!attempted&&!initialize())return;
  try{
    const names=compareSelectedNames(),rows=lastBuildComparisonRows;
    const requested=!!rows&&equal(rows.map(r=>r.name),names);
    const deferredIndex=deferredBaselineIndex(names);
    if(deferredIndex===null)deferredLegacyBaseline=null;
    const savedCombat=names.length&&savedCombatCombo.kind?{kind:savedCombatCombo.kind,mode:savedCombatCombo.mode,moves:savedCombatCombo.moves,settings:window.MHCustomWeaponSettings?.captureComparisonSettings()}:undefined;
    if(savedCombat&&comparisonBowgun(savedCombat.kind)){
      const saved=savedBuildMap();
      const rowAmmo=names.flatMap(name=>{
        const {selection,shotMode}=comparisonAmmoIdentities.get(name)??{};
        if(!selection)return [];
        const row={name,weaponId:String(saved[name].weaponId),selection};
        if(savedCombat.kind==='light-bowgun'&&['NORMAL','RAPID'].includes(shotMode))row.shotMode=shotMode;
        return [row];
      });
      if(rowAmmo.length)savedCombat.rowAmmo=rowAmmo;
    }
    const currentCombatRequested=!!calcState.publicCombatResult&&calcState.publicCombatResult.key===consumerCurrentInputKey();
    const currentCombatSettings=window.MHCustomWeaponSettings?.captureCurrentSettings(comboKind());
    if(currentCombatSettings&&comboKind()==='heavy-bowgun'&&comparisonCurrentAmmo.fromLegacy&&comparisonCurrentAmmo.selection)currentCombatSettings.comparisonRowAmmo=comparisonCurrentAmmo.selection;
    const currentBuild=buildSnapshot();
    const {selection,shotMode,fromLegacy}=comparisonCurrentAmmo;
    const currentRowAmmo=comparisonBowgun(currentBuild.weaponKind)&&selection&&!fromLegacy
      ?{weaponId:String(currentBuild.weaponId),selection,
        ...(currentBuild.weaponKind==='light-bowgun'&&['NORMAL','RAPID'].includes(shotMode)?{shotMode}:{})}
      :undefined;
    const session={schemaVersion:2,savedCombat,currentCombatRequested,currentCombatSettings,currentRowAmmo,comboMode:comboModePreference(),currentBuild,conditions:compareStep5Snapshot(),target:target(),selectedNames:names,baselineIndex:requested?lastBuildComparisonBaselineIndex:deferredIndex??0,comparisonRequested:requested};
    if(targetUsesMHDB(session.target)&&activeDataPack?.sha256)session.targetDataHash=activeDataPack.sha256;
    const raw=JSON.stringify(session);check(raw.length<=2000000,'SIZE');localStorage.setItem(KEY,raw);clearDiagnostic();
  }catch(error){notice(String(error?.message||error),{saving:true});}
}
for(const event of ['input','change','click'])document.addEventListener(event,e=>{
  if(!initialized||restoring||blocked)return;
  if(targetPending){
    if(event!=='change'||!['monster','monsterPart','kingTargetPicker'].includes(e.target.id)||!selectedPart())return;
    targetPending=false;
    clearDiagnostic();
    stat("対象部位を選択しました。","ok");
  }
  clearTimeout(timer);timer=setTimeout(save,0);
});
window.addEventListener('pagehide',()=>{clearTimeout(timer);save();});
window.addEventListener('mhwilds-data-ready',()=>{if(initialized&&!restoring)initialize();});
window.__comparisonSessionReady=Promise.resolve(window.__localDBReady).then(loaded=>{initialized=true;return DB.weapons.length?initialize():loaded;}).catch(error=>{initialized=true;blocked=true;notice(String(error?.message||error));return false;});
})();

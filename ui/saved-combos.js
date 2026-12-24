/* Independent, per-weapon combo presets. Never writes the named equipment store. */
(function(){
'use strict';
const KEY='mhwilds-saved-combos-v1', $=id=>document.getElementById(id);
const blank=()=>({version:1,entries:[],sources:[]});
const clip=(s,n)=>[...s].slice(0,n).join('');
function read(){
 const raw=localStorage.getItem(KEY);
 if(raw===null)return blank();
 const box=JSON.parse(raw);
 if(box?.version!==1||!Array.isArray(box.entries)||!Array.isArray(box.sources)||
    !box.entries.every(e=>e&&typeof e.kind==='string'&&typeof e.name==='string'&&validMoves(e.moves))||
    !box.sources.every(x=>typeof x==='string'))throw Error('COMBO_STORE_INVALID');
 return box;
}
function validMoves(moves){
 return Array.isArray(moves)&&moves.length>0&&moves.length<=1000&&moves.every(m=>m&&typeof m.techniqueId==='string'&&m.techniqueId.length>0&&
  (m.repeat==null||Number.isSafeInteger(m.repeat)&&m.repeat>=1&&m.repeat<=1000))&&moves.reduce((n,m)=>n+(m.repeat??1),0)<=1000;
}
function write(box){localStorage.setItem(KEY,JSON.stringify(box));}
function notice(s){$('savedComboStatus').textContent=s;}
function recover(builds=savedBuildMap()){
 const box=read();let changed=false;
 const seen=new Set(box.sources);
 for(const [buildName,build] of Object.entries(builds)){
  const c=build?.combo,kind=build?.weaponKind||canonicalWeaponKind(DB.weapons.find(w=>String(w.id)===String(build?.weaponId)));
  const legacyMoves=Array.isArray(c?.moves)?c.moves.map(m=>m&&{...m,techniqueId:m.techniqueId||m.canonicalTechniqueId}):null;
  if(!kind||!KINDS.some(([id])=>id===kind)||!validMoves(legacyMoves))continue;
  // Saved-at identity survives renames; nameless old formats use their build name.
  const source=JSON.stringify([kind,build.savedAt||buildName,build.weaponId,c.moves]);
  if(seen.has(source))continue;
  const moves=restoreSavedComboMoves(legacyMoves,kind,c.greatSwordDrawOpening,c.lightBowgunState,c.hbgReferenceState);
  if(!validMoves(moves))continue;
  let name=clip(buildName,40)||'旧ビルドのコンボ';
  if(box.entries.some(e=>e.kind===kind&&e.name===name&&JSON.stringify(e.moves)===JSON.stringify(moves))){
   seen.add(source);box.sources.push(source);changed=true;continue;
  }
  const base=name;
  for(let i=2;box.entries.some(e=>e.kind===kind&&e.name===name);i++)name=clip(base,40-String(i).length-2)+' ('+i+')';
  box.entries.push({kind,name,moves});seen.add(source);box.sources.push(source);changed=true;
 }
 if(changed){
  try{write(box);}
  catch{notice('旧コンボは一時表示中です。この端末に保存できませんでした。');}
 }
 return box;
}
function render(){
 const picker=$('savedComboSelect'),prior=picker.value,kind=comboKind();
 let rows=[];
 try{rows=recover().entries.filter(e=>e.kind===kind);}
 catch{notice('保存したコンボを読み込めませんでした。元のデータは保持しています。');}
 picker.replaceChildren(new Option(rows.length?'コンボを選択':'保存コンボなし',''));
 for(const e of rows.sort((a,b)=>a.name.localeCompare(b.name,'ja',{numeric:true})))picker.add(new Option(e.name,e.name));
 if(rows.some(e=>e.name===prior))picker.value=prior;
 picker.disabled=!rows.length;
 $('savedComboName').disabled=$('saveNamedCombo').disabled=!kind;
 sync();
}
function sync(){
 $('loadSavedCombo').disabled=$('deleteSavedCombo').disabled=!$('savedComboSelect').value;
}
function run(action,status=notice){try{action();}catch{status('保存コンボを更新できませんでした。元のデータは保持しています。');}}
function saveCombo(kind,name,moves,status,refresh){
 run(()=>{
  if(!kind||!name){status('武器とコンボ名を指定してください。');return;}
  if([...name].length>40||!validMoves(moves)){status('コンボ名は40文字以内で、技を1つ以上追加してください。');return;}
  const box=recover(),i=box.entries.findIndex(e=>e.kind===kind&&e.name===name);
  if(i>=0&&!confirm('コンボ「'+name+'」を上書きしますか？'))return;
  const entry={kind,name,moves};if(i>=0)box.entries[i]=entry;else box.entries.push(entry);
  write(box);render();refresh(name);status('コンボ「'+name+'」を保存しました。');
 },status);
}
function deleteCombo(kind,name,status){
 run(()=>{
  if(!kind||!name||!confirm('保存コンボ「'+name+'」を削除しますか？'))return;
  const box=recover();box.entries=box.entries.filter(e=>e.kind!==kind||e.name!==name);
  write(box);render();syncCombatCalculationScope();status('保存コンボを削除しました。編集中の技はそのままです。');
 },status);
}
$('savedComboSelect').onchange=sync;
$('saveNamedCombo').onclick=()=>saveCombo(comboKind(),$('savedComboName').value.trim(),comboEditorMoves(),notice,name=>{
 $('savedComboSelect').value=name;sync();
});
$('loadSavedCombo').onclick=()=>run(()=>{
 const kind=comboKind(),name=$('savedComboSelect').value,entry=recover().entries.find(e=>e.kind===kind&&e.name===name);
 if(!entry)return;
 setComboModePreference('custom');App.combo.syncFromDOM();
 delete App.state.combo.legacyWyvernOpening;
 App.state.combo.moves=entry.moves;restoreComboRows();
 $('savedComboName').value=name;syncCombatCalculationScope();updateComparisonSelectedSummary();notice('コンボ「'+name+'」を読み込みました。');
});
$('deleteSavedCombo').onclick=()=>deleteCombo(comboKind(),$('savedComboSelect').value,notice);
const comparisonNotice=text=>{$('comparisonComboStatus').textContent=text;};
if($('saveComparisonCombo'))$('saveComparisonCombo').onclick=()=>saveCombo(savedCombatCombo.kind,$('comparisonComboName').value.trim(),savedCombatCombo.moves,comparisonNotice,name=>{
 syncCombatCalculationScope();$('comparisonComboTemplate').value=name;syncCombatCalculationScope();
});
if($('deleteComparisonCombo'))$('deleteComparisonCombo').onclick=()=>deleteCombo(savedCombatCombo.kind,$('comparisonComboTemplate').value,comparisonNotice);
// Do not allow a named-build overwrite/delete to discard unmigrated rows on storage failure.
function preserveLegacyBuild(builds,name){
 const build=builds[name],c=build?.combo;if(!c?.moves?.length)return true;
 try{
  recover(builds);
  const kind=build.weaponKind||canonicalWeaponKind(DB.weapons.find(w=>String(w.id)===String(build.weaponId)));
  return read().sources.includes(JSON.stringify([kind,build.savedAt||name,build.weaponId,c.moves]));
 }
 catch{return false;}
}
$('clearEditorCombo').onclick=()=>{
 setComboModePreference('auto');App.combo.syncFromDOM();App.state.combo.moves=[];restoreComboRows();
 $('savedComboSelect').value='';$('savedComboName').value='';sync();syncCombatCalculationScope();updateComparisonSelectedSummary();notice('標準コンボに戻しました。');
};
function forWeapon(kind){
 try{return recover().entries.filter(e=>e.kind===kind);}
 catch{notice('保存したコンボを読み込めませんでした。元のデータは保持しています。');return [];}
}
window.MHNamedCombos={render,preserveLegacyBuild,forWeapon};
render();
})();

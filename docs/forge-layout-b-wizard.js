/* FORGE Layout B · Plan-Assistent als Fenster (Design P2–P5 + Mobilität).
 * Ein Vollbild-Fenster, ein paar Fragen pro Seite, „Weiter“ – kein Scrollen.
 * Kraft:     Vorschlag / Selbst → Ziel, Ort, Erfahrung → Aufteilung → Rhythmus → Name & Erstellen
 * Mobilität: Automatisch / Individuell → Routine bzw. Übungen → Wann & Tage → Speichern
 * Data: the strength plan is produced by the app's own generator (generatePlan,
 * incl. cadence engine) after the wizard fills its original controls. The
 * mobility plan is stored exactly like saveMobility() does; the individual mix
 * uses forgePlusToggleMobilityMix (exercise-plus). No new data model.
 */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const ACC='#a9f267',TEAL='#5ee0c8';
const DAYS=Object.freeze(['Mo','Di','Mi','Do','Fr','Sa','So']);
const GOALS=Object.freeze([['muscle','Muskelaufbau'],['strength','Kraft'],['fitness','Allgemeine Fitness'],['fatloss','Fettabbau']]);
const PLACES=Object.freeze([['both','Studio & Zuhause'],['gym','Fitnessstudio'],['home','Zuhause']]);
const LEVELS=Object.freeze([['beginner','Einsteiger'],['intermediate','Fortgeschritten']]);
const SPLITS=Object.freeze([
 ['full','Ganzkörper','Alle großen Muskelgruppen in jeder Einheit.'],
 ['pushpull','Push / Pull','Drücken und Ziehen im Wechsel.'],
 ['upperlower','Oberkörper / Unterkörper','Oberkörper und Beine im Wechsel.'],
 ['ppl','Push / Pull / Legs','Drei Einheiten im Wechsel.'],
 ['mixed','Push / Pull / Beine / Ganzkörper','Vier Einheiten im Wechsel.']]);
const TIMINGS=Object.freeze([['rest','An Ruhetagen','Eigene kurze Einheit an trainingsfreien Tagen'],['after','Nach dem Training','Direkt im Anschluss an dein Krafttraining'],['both','Beides','Ruhetage und nach dem Training']]);

/* ---------- pure helpers (tested) ---------- */
/* Evenly spread n training days over Mo–So (index 0 = Mo). */
function spreadDays(n){
 n=Math.max(1,Math.min(6,Number(n)||3));
 const table={1:[0],2:[0,3],3:[0,2,4],4:[0,1,3,4],5:[0,1,2,4,5],6:[0,1,2,3,4,5]};
 return table[n].slice();
}
function toggleDay(list,day,max){
 const set=new Set(list||[]);
 if(set.has(day)){if(set.size<=1)return [...set].sort((a,b)=>a-b);set.delete(day);}
 else{if(set.size>=(max||6))return [...set].sort((a,b)=>a-b);set.add(day);}
 return [...set].sort((a,b)=>a-b);
}
function label(list,value){const x=(list||[]).find(e=>e[0]===value);return x?x[1]:'';}
function ownRhythmText(s){
 if(s.mmode==='interval')return 'Alle '+s.mevery+' '+(s.mevery===1?'Tag':'Tage')+' · '+s.munits+' '+(s.munits===1?'Einheit':'Einheiten im Wechsel');
 const v=Number(s.mvariety)||0,n=(s.mdays||[]).length;
 return (s.mdays||[]).map(d=>DAYS[d]).join(' · ')+(v>=1&&v<n?' · '+(v===1?'immer Einheit A':v+' Einheiten im Wechsel'):'');
}
function everyOptions(current){const base=[2,3,4,5,7];if(Number.isInteger(current)&&current>=1&&current<=14&&!base.includes(current))base.push(current);return base.sort((a,b)=>a-b);}
function rhythmText(s){
 if(s.mode==='interval')return 'Alle '+s.every+' '+(s.every===1?'Tag':'Tage')+' · '+s.units+' '+(s.units===1?'Einheit':'Einheiten')+' im Wechsel';
 return (s.days||[]).map(d=>DAYS[d]).join(' · ');
}
function equipText(list){const E=typeof window!=='undefined'&&window.ForgeHomeEquipment;return E?E.summary(list):((list||[]).length?(list||[]).join(', '):'Nur Körpergewicht');}
function strengthSummary(s){
 const rows=[['Ziel',label(GOALS,s.goal)],['Trainingsort',label(PLACES,s.place)],['Erfahrung',label(LEVELS,s.level)],['Aufteilung',label(SPLITS,s.split)],['Rhythmus',rhythmText(s)]];
 // #70: Geräte zuhause gehören zum Plan, wenn zuhause trainiert wird.
 if(s.place==='home'||s.place==='both')rows.splice(2,0,['Geräte zuhause',equipText(s.equip)]);
 return rows;
}
function strengthSteps(s){if(s.edit)return ['mname','mdays'];return s.how==='manual'?['how','mname','mdays']:['how','basics',...(s.place==='home'||s.place==='both'?['equip']:[]),'split','rhythm','create'];}
function mobilitySteps(m){return ['how',m.how==='custom'?'pick':'gen','when','save'];}
function canContinue(kind,step,s){
 if(kind==='strength'){
  if(step==='how')return s.how==='auto'||s.how==='manual';
  if(step==='basics')return !!(s.goal&&s.place&&s.level);
  if(step==='split')return !!s.split;
  if(step==='mdays')return s.mmode==='interval'?(s.mevery>=1&&s.mevery<=14&&s.munits>=1&&s.munits<=4&&!!s.manchor):(s.mdays||[]).length>=1&&(s.mdays||[]).length<=7;
  if(step==='rhythm')return s.mode==='interval'?(s.every>=1&&s.every<=14&&s.units>=1&&s.units<=4&&!!s.anchor):(s.days||[]).length>=1;
  return true;
 }
 if(step==='how')return s.how==='auto'||s.how==='custom';
 if(step==='routine')return !!s.routine;
 if(step==='gen')return !!(s.gen&&s.gen.ok);
 if(step==='pick')return (s.picked||[]).length>0;
 if(step==='when')return s.timing==='after'||(s.days||[]).length>0;
 return true;
}
window.ForgeLayoutBWizard=Object.freeze({ownRhythmText,everyOptions,spreadDays,toggleDay,rhythmText,strengthSummary,strengthSteps,mobilitySteps,canContinue,swipeDirection});
if(typeof document==='undefined')return;

/* ---------- environment ---------- */
function enabled(){return !!(document.body&&document.body.classList.contains('forge-layout-b'));}
function el(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;}
function localDate(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
const ICON={
 back:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
 x:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
 spark:'<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.8 4.7L18 9.5l-4.2 1.8L12 16l-1.8-4.7L6 9.5l4.2-1.8zM18 15l.9 2.1L21 18l-2.1.9L18 21l-.9-2.1L15 18l2.1-.9z"/></svg>',
 pen:'<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4l10-10-4-4L4 16z"/></svg>',
 dumbbell:'<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12"/></svg>',
 flow:'<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="4.5" r="1.8"/><path d="M12 7v6M7 10l5 3 5-3M9 21l3-8 3 8"/></svg>',
 check:'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M5 12l5 5L19 7"/></svg>'
};

const W='.forge-lb-wiz';
const CSS=`
${W}{position:fixed;inset:0;overscroll-behavior-x:contain;z-index:2147481000;background:#0b1018;color:#f3f7fc;font-family:Inter,system-ui,sans-serif;display:flex;flex-direction:column;--wa:${ACC};--won:#142016;--wtint:#1a2a22;--wedge:#405d39;--wgrad:#273d2d}
${W}.mob{--wa:${TEAL};--won:#062420;--wtint:#14302d;--wedge:#2f6a62;--wgrad:#1d3b3a}
${W} .wz-in{flex:1;min-height:0;display:flex;flex-direction:column;max-width:560px;width:100%;margin:0 auto;box-sizing:border-box;padding:calc(16px + env(safe-area-inset-top)) 16px calc(18px + env(safe-area-inset-bottom))}
${W} .wz-top{display:flex;align-items:center;gap:12px;min-height:44px}
${W} .wz-round{width:44px;height:44px;flex:0 0 44px;border-radius:22px;border:1px solid #293346;background:#171e2a;color:#f3f7fc;display:flex;align-items:center;justify-content:center;padding:0}
${W} .wz-prog{flex:1;display:flex;gap:6px}
${W} .wz-prog i{flex:1;height:5px;border-radius:3px;background:#293346;display:block}
${W} .wz-prog i.on{background:var(--wa)}
${W} .wz-count{font-size:13px;color:#95a3b7;font-weight:600;min-width:28px;text-align:right}
${W} .wz-kicker{flex:1;text-align:center;font-size:14px;color:#95a3b7;font-weight:600}
${W} .wz-head{padding:18px 6px 4px}
${W} .wz-head h2{margin:0;font-size:clamp(23px,7vw,28px);font-weight:800;line-height:1.15;letter-spacing:-.01em;color:#f3f7fc}
${W} .wz-head p{margin:6px 0 0;font-size:14px;color:#c3cddb;line-height:1.45}
${W} .wz-body{flex:1;min-height:0;overflow-y:auto;padding:14px 0 8px;display:flex;flex-direction:column;gap:14px;scrollbar-width:none}
${W} .wz-body::-webkit-scrollbar{display:none}
${W} .wz-label{font-size:12px;color:#95a3b7;text-transform:uppercase;letter-spacing:1.3px;padding-left:4px;margin-bottom:8px}
${W} .wz-grid{display:grid;gap:8px}
${W} .wz-grid.c2{grid-template-columns:repeat(2,minmax(0,1fr))}
${W} .wz-grid.c3{grid-template-columns:repeat(3,minmax(0,1fr))}
${W} .wz-grid.c4{grid-template-columns:repeat(4,minmax(0,1fr))}
${W} .wz-grid.c5{grid-template-columns:repeat(5,minmax(0,1fr))}
${W} .wz-grid.c7{grid-template-columns:repeat(7,minmax(0,1fr));gap:5px}
${W} .wz-wide{width:100%}
${W} .wz-note{font-size:13px;color:#95a3b7;line-height:1.45;margin:0;padding:0 4px}
${W} .wz-check{display:flex;align-items:center;gap:10px;min-height:48px;font-size:14px;color:#c3cddb;padding:0 4px}
${W} .wz-check input{width:22px;height:22px;accent-color:var(--wa)}
${W} .wz-opt{min-height:50px;border-radius:16px;border:1px solid #293346;background:#171e2a;color:#f3f7fc;font:inherit;font-size:15px;font-weight:600;padding:8px 10px;line-height:1.2}
${W} .wz-opt.sm{font-size:13px}
${W} .wz-opt[aria-pressed="true"],${W} .wz-opt[aria-checked="true"]{border:2px solid var(--wa);background:var(--wtint);font-weight:800}
${W} .wz-opt.day[aria-pressed="true"]{background:var(--wa);color:var(--won);border-color:var(--wa)}
${W} .wz-row{min-height:58px;border-radius:16px;border:1px solid #293346;background:#171e2a;color:#f3f7fc;font:inherit;text-align:left;padding:10px 14px;display:flex;flex-direction:column;justify-content:center;gap:3px}
${W} .wz-row b{font-size:15px;font-weight:700}
${W} .wz-row small{font-size:12px;color:#95a3b7;line-height:1.35}
${W} .wz-row[aria-checked="true"],${W} .wz-row[aria-pressed="true"]{border:2px solid var(--wa);background:var(--wtint)}
${W} .wz-row[aria-checked="true"] small,${W} .wz-row[aria-pressed="true"] small{color:#c3cddb}
${W} .wz-big{flex:1;min-height:150px;max-height:250px;border-radius:28px;border:1px solid #293346;background:#171e2a;color:#f3f7fc;font:inherit;text-align:left;padding:22px;display:flex;flex-direction:column;justify-content:space-between;gap:14px}
${W} .wz-big i{width:52px;height:52px;border-radius:16px;background:#202a38;display:flex;align-items:center;justify-content:center}
${W} .wz-big b{display:block;font-size:22px;font-weight:800}
${W} .wz-big small{display:block;font-size:14px;color:#95a3b7;line-height:1.45;margin-top:6px}
${W} .wz-big[aria-pressed="true"]{border:2px solid var(--wa);background:linear-gradient(160deg,var(--wgrad),#171e2a 65%)}
${W} .wz-big[aria-pressed="true"] i{background:var(--wa);color:var(--won)}
${W} .wz-big[aria-pressed="true"] small{color:#c3cddb}
${W} .wz-big.mob:not([aria-pressed="true"]) i{color:${TEAL}}
${W} .wz-seg{height:54px;border-radius:27px;background:#171e2a;border:1px solid #293346;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));padding:5px;box-sizing:border-box;gap:4px}
${W} .wz-seg button{border:0;border-radius:22px;background:transparent;color:#95a3b7;font:inherit;font-size:15px;font-weight:600}
${W} .wz-seg button[aria-checked="true"]{background:var(--wa);color:var(--won);font-weight:800}
${W} .wz-card,${W} .wz-seg,${W} .wz-sum,${W} .wz-field,${W} .wz-body>div{flex-shrink:0}
${W} .wz-card{background:#171e2a;border:1px solid #293346;border-radius:22px;padding:14px;display:flex;flex-direction:column;gap:10px}
${W} .wz-link{height:44px;border-radius:14px;border:1px solid #293346;background:transparent;color:#f3f7fc;font:inherit;font-size:14px;font-weight:600}
${W} .wz-note{font-size:13px;color:#95a3b7;line-height:1.5;padding:0 6px;margin:0}
${W} .wz-sum{border-radius:24px;background:linear-gradient(160deg,var(--wgrad),#171e2a 65%);border:1px solid var(--wedge);padding:18px;display:flex;flex-direction:column;gap:10px}
${W} .wz-sum small{font-size:13px;color:var(--wa);font-weight:700;text-transform:uppercase;letter-spacing:1.5px}
${W} .wz-sum div{display:flex;justify-content:space-between;gap:12px;font-size:15px}
${W} .wz-sum div span{color:#c3cddb}
${W} .wz-sum div b{text-align:right}
${W} .wz-field{display:flex;flex-direction:column;gap:8px}
${W} .wz-field input,${W} .wz-field select{height:54px;border-radius:16px;border:1px solid #3a4556;background:#0f1620;color:#f3f7fc;font:inherit;font-size:16px;padding:0 16px;box-sizing:border-box;width:100%}
${W} .wz-field input:focus,${W} .wz-field select:focus{outline:2px solid var(--wa);outline-offset:1px}
${W} .wz-chips{flex:0 0 auto;display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;padding-bottom:2px}
${W} .wz-chips::-webkit-scrollbar{display:none}
${W} .wz-genlist{display:flex;flex-direction:column;gap:6px}
${W} .wz-genrow{display:flex;align-items:center;gap:10px;min-height:52px;border-radius:14px;border:1px solid #22303d;background:#17212b;padding:6px 6px 6px 14px}
${W} .wz-genrow>span{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
${W} .wz-genrow b{font-size:14px;font-weight:700;color:#f3f7fc}
${W} .wz-genrow small{font-size:12px;color:#95a3b7}
${W} .wz-swap{width:44px;height:44px;flex:0 0 44px;border-radius:22px;border:1px solid #2f6a62;background:#193b39;color:var(--wa);display:flex;align-items:center;justify-content:center;padding:0}
${W} .wz-regen{display:flex;align-items:center;justify-content:center;gap:8px;border-color:#2f6a62;color:var(--wa);min-height:48px}
${W} .wz-genlist .wz-label{margin:8px 0 2px}
${W}.mob .wz-card{background:#17212b;border-color:#22303d}
${W} .wz-chip{flex:0 0 auto;height:38px;border-radius:19px;border:1px solid #293346;background:#171e2a;color:#c3cddb;font:inherit;font-size:13px;font-weight:600;padding:0 12px}
${W} .wz-chip[aria-pressed="true"]{background:var(--wa);color:var(--won);border-color:var(--wa);font-weight:800}
${W} .wz-list{flex:0 0 auto;display:flex;flex-direction:column;gap:8px}
${W} .wz-ex{display:flex;align-items:center;gap:12px;min-height:60px;border-radius:16px;border:1px solid #293346;background:#171e2a;color:#f3f7fc;font:inherit;text-align:left;padding:8px 12px}
${W} .wz-ex span{flex:1;display:flex;flex-direction:column;gap:2px;min-width:0}
${W} .wz-ex b{font-size:15px;font-weight:700}
${W} .wz-ex small{font-size:12px;color:#95a3b7}
${W} .wz-ex i{width:28px;height:28px;flex:0 0 28px;border-radius:14px;border:2px solid #3a4556;box-sizing:border-box;display:flex;align-items:center;justify-content:center;color:var(--won)}
${W} .wz-ex[aria-pressed="true"]{border-color:var(--wa)}
${W} .wz-ex[aria-pressed="true"] i{background:var(--wa);border-color:var(--wa)}
${W} .wz-foot{display:flex;flex-direction:column;gap:10px;padding-top:8px}
${W} .wz-error{font-size:13px;color:#ffb4b8;text-align:center;margin:0}
${W} .wz-next{height:64px;border-radius:32px;border:0;background:var(--wa);color:var(--won);font:inherit;font-size:18px;font-weight:800;display:flex;align-items:center;justify-content:center;gap:10px}
${W} .wz-next:disabled{opacity:.45}
${W} .wz-sec{height:52px;border-radius:26px;border:1px solid #3a4556;background:#171e2a;color:#f3f7fc;font:inherit;font-size:16px;font-weight:700}
${W} .wz-done{flex:1;display:flex;flex-direction:column;justify-content:center;gap:16px}
${W} .wz-done-icon{width:72px;height:72px;border-radius:24px;background:var(--wa);color:var(--won);display:flex;align-items:center;justify-content:center}
${W} button:focus-visible{outline:2px solid var(--wa);outline-offset:2px}
@media (max-height:700px){${W} .wz-opt{min-height:44px}${W} .wz-row{min-height:50px}${W} .wz-head{padding-top:10px}${W} .wz-next{height:56px}}
`;

/* ---------- state per session ---------- */
let root=null,flow=null;
function defaultsStrength(){
 const v=id=>$(id)?.value;
 let days=spreadDays(3);
 try{if(typeof chosenDays==='function'){const d=chosenDays();if(Array.isArray(d)&&d.length)days=d.slice().sort((a,b)=>a-b);}}catch(e){}
 let cad=null;try{cad=typeof state!=='undefined'&&state.settings&&state.settings.cadence&&state.settings.cadence.mode==='interval'&&state.plan.length?state.settings.cadence:null;}catch(e){}
 const out={kind:'strength',how:'auto',goal:v('goal')||'muscle',place:v('place')||'gym',level:v('level')||'beginner',split:v('split')||'full',
  mode:'weekdays',days,every:3,units:3,anchor:localDate(new Date()),name:'',
  mdays:days.slice(),mvariety:0,mplace:v('place')==='home'?'home':'gym',mmode:'weekdays',mevery:3,munits:3,manchor:localDate(new Date()),
  equip:(()=>{try{return window.ForgeHomeEquipment?window.ForgeHomeEquipment.saved():[];}catch(e){return [];}})(),equipRemember:true};
 // Keep the rhythm the person already trains with (e.g. every 4 days).
 if(cad&&Number.isInteger(cad.every)){
  const n=Array.isArray(cad.planOrder)?cad.planOrder.length:3;
  out.mode='interval';out.every=cad.every;out.units=Math.max(1,Math.min(4,n));
  out.mmode='interval';out.mevery=cad.every;out.munits=Math.max(1,Math.min(4,n));
 }
 return out;
}
function defaultsMobility(){
 let cfg={};try{cfg=typeof mobConfig==='function'?mobConfig():{};}catch(e){}
 let rest=[];try{rest=typeof mobRestSuggestion==='function'?mobRestSuggestion():[];}catch(e){}
 let picked=[];try{picked=typeof window.forgePlusMobilityMixNames==='function'?window.forgePlusMobilityMixNames():[];}catch(e){}
 let auto={};try{auto=state.forgeMobAuto||{};}catch(e){}
 return {kind:'mobility',how:cfg.routine==='forge-custom'?'custom':'auto',routine:cfg.routine&&cfg.routine!=='forge-custom'?cfg.routine:'gentle',
  picked,timing:cfg.timing||'rest',days:(cfg.weekdays&&cfg.weekdays.length?cfg.weekdays:rest).slice(),region:'Alle',
  gfocus:auto.focus||'full',gmin:auto.minutes||10,gequip:auto.equip&&auto.equip!=='none'?auto.equip.slice():'none',gpick:Array.isArray(auto.equip)?auto.equip.slice():[],gen:null,gnote:''};
}
function steps(){
 if(!flow.kind)return ['type'];
 const list=flow.kind==='strength'?strengthSteps(flow.s):mobilitySteps(flow.s);
 return flow.fromType?['type',...list]:list;
}

/* Validated sideways swipes; vertical scrolling and form inputs stay native. */
function swipeDirection(dx,dy,ms){
 if(!Number.isFinite(dx)||!Number.isFinite(dy)||!Number.isFinite(ms)||ms>900||ms<0
    ||Math.abs(dx)<76||Math.abs(dx)<Math.abs(dy)*1.65)return null;
 return dx<0?'next':'back';
}
function ignoreSwipeTarget(target){
 return !!target?.closest?.('input,textarea,select,[contenteditable="true"],.wz-chips,[role="tablist"],[data-no-swipe]');
}
function installSwipe(host){
 let start=null;
 host.addEventListener('touchstart',e=>{
  start=null;
  if(e.touches.length!==1||ignoreSwipeTarget(e.target))return;
  const t=e.touches[0];start={x:t.clientX,y:t.clientY,at:Date.now()};
 },{passive:true});
 host.addEventListener('touchcancel',()=>{start=null;},{passive:true});
 host.addEventListener('touchend',e=>{
  if(!start||e.changedTouches.length!==1||!flow||flow.done)return;
  const t=e.changedTouches[0],d=swipeDirection(t.clientX-start.x,t.clientY-start.y,Date.now()-start.at);start=null;
  if(!d)return;
  if(d==='next'){
   const step=steps()[flow.step];
   if(step==='type'||step==='create'||step==='save'||!canContinue(flow.kind,step,flow.s))return;
  }
  if(e.cancelable)e.preventDefault();
  if(d==='back')back();else next();
 },{passive:false});
}

/* ---------- open / close ---------- */
function open(kind){
 try{window.ForgeLayoutBEditorClearManualDraft?.();}catch(e){}
 if(!enabled())return false;
 if(typeof state!=='undefined'&&state&&state.activeWorkout){
  // Same guard as the generator: no plan change during a running workout.
  flow={kind:null,s:{},step:0,fromType:false,error:'Bitte zuerst dein laufendes Workout abschließen.'};
 }else{
  flow={kind:kind||null,s:kind==='mobility'?defaultsMobility():kind==='strength'?defaultsStrength():{},step:0,fromType:!kind,error:''};
 }
 if(!$('forgeLayoutBWizardStyle')){const st=el('style');st.id='forgeLayoutBWizardStyle';st.textContent=CSS;document.head.append(st);}
 close();
 root=el('div','forge-lb-wiz');root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');
 installSwipe(root);
 document.body.append(root);
 document.addEventListener('keydown',onKey,true);
 render();
 return true;
}
function close(){if(root){root.remove();root=null;document.removeEventListener('keydown',onKey,true);}}
/* #122: bestehenden Plan im selben Assistenten bearbeiten – alle Werte vorausgefüllt. */
function openEdit(){
 if(!enabled()||typeof state==='undefined'||!state||!Array.isArray(state.plan)||!state.plan.length)return false;
 const E=window.ForgeLayoutBEditor;if(!E||typeof E.planToEditInput!=='function')return false;
 try{window.ForgeLayoutBEditorClearManualDraft?.();}catch(e){}
 if(state.activeWorkout){
  flow={kind:null,s:{},step:0,fromType:false,error:'Während eines laufenden Trainings bleibt der Plan unverändert. Beende zuerst dein Workout – deine Sätze bleiben gespeichert.'};
 }else{
  const base=E.planToEditInput(state.plan,state.settings,state.activePlanName);if(!base)return false;
  const d=defaultsStrength();
  flow={kind:'strength',fromType:false,step:0,error:'',s:Object.assign(d,{how:'manual',edit:base,name:base.name,mplace:base.location,
   mmode:base.mode,mdays:base.mode==='weekdays'?base.days.slice():d.mdays,mvariety:base.variety,mevery:base.mode==='interval'?base.every:3,
   munits:base.mode==='interval'?base.units:Math.max(1,Math.min(4,base.groups.length)),manchor:base.anchor||d.manchor})};
 }
 if(!$('forgeLayoutBWizardStyle')){const st=el('style');st.id='forgeLayoutBWizardStyle';st.textContent=CSS;document.head.append(st);}
 close();
 root=el('div','forge-lb-wiz');root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label','Plan bearbeiten');
 installSwipe(root);document.body.append(root);document.addEventListener('keydown',onKey,true);
 render();return true;
}
/* Return from the exercise picker without resetting the manual plan setup. */
function resumeManualDraft(){
 if(!enabled()||!flow||flow.kind!=='strength'||flow.s?.how!=='manual'||flow.done)return false;
 if(steps()[flow.step]!=='mdays')return false;
 if(root){render();return true;}
 root=el('div','forge-lb-wiz');root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');
 installSwipe(root);
 document.body.append(root);document.addEventListener('keydown',onKey,true);
 render();return true;
}
function onKey(e){if(e.key==='Escape'){e.preventDefault();back();}}
function back(){
 if(!flow||flow.done){close();return;}
 flow.error='';
 if(flow.step>0){flow.step--;if(steps()[flow.step]==='type'){flow.kind=null;}render();return;}
 close();
}
function next(){
 const list=steps(),step=list[flow.step];
 flow.error='';
 if(step==='type'){return;}
 if(!canContinue(flow.kind,step,flow.s)){render();return;}
 if(step==='mdays'&&flow.kind==='strength'&&flow.s.how==='manual'){openOwnPlan();return;}
 if(step==='create'){createStrength();return;}
 if(step==='save'){saveMobilityPlan();return;}
 flow.step++;render();
}
function chooseType(kind){
 flow.kind=kind;flow.s=kind==='mobility'?defaultsMobility():defaultsStrength();
 flow.step=1;render();
}

/* ---------- actions on the app ---------- */
function setSelect(id,value){const s=$(id);if(!s)return false;s.value=String(value);s.dispatchEvent(new Event('change',{bubbles:true}));return s.value===String(value);}
function withAlerts(fn){
 const prev=window.alert,msgs=[];
 window.alert=m=>{msgs.push(String(m));};
 try{fn();}finally{window.alert=prev;}
 return msgs;
}
function createStrength(){
 const s=flow.s;
 setSelect('goal',s.goal);setSelect('place',s.place);setSelect('level',s.level);setSelect('split',s.split);
 const cad=$('forgeCadenceAuto');
 const modeSel=cad?.querySelector('[data-forge-cadence-mode]');
 if(modeSel){modeSel.value=s.mode;modeSel.dispatchEvent(new Event('change',{bubbles:true}));}
 if(s.mode==='interval'){
  const every=cad?.querySelector('[data-forge-cadence-every]');if(every){every.value=String(s.every);every.dispatchEvent(new Event('change',{bubbles:true}));}
  const anchor=cad?.querySelector('[data-forge-cadence-anchor]');if(anchor){anchor.value=s.anchor;anchor.dispatchEvent(new Event('change',{bubbles:true}));}
  setSelect('days',s.units);
  const unit=$('forgePlanV2NewUnitCount');if(unit){unit.value=String(s.units);}
 }else{
  setSelect('days',s.days.length);
  try{selectedTrainingDays=s.days.slice();if(typeof renderDayChoices==='function')renderDayChoices();}catch(e){}
 }
 const name=$('generatedPlanName');if(name)name.value=s.name||'';
 const before=typeof state!=='undefined'?state.activePlanId:null;
 const msgs=withAlerts(()=>{if(typeof window.generatePlan==='function')window.generatePlan();});
 if(state.activePlanId&&state.activePlanId!==before){
  // #70: Zuhause-Einheiten an die vorhandenen Geräte anpassen (Studio-Einheiten bleiben).
  try{
   const E=window.ForgeHomeEquipment;
   if(E&&(s.place==='home'||s.place==='both')){
    const eq=E.clean(s.equip);
    state.plan=E.adaptPlan(state.plan,eq,n=>{try{return typeof forge138Defaults==='function'?forge138Defaults(n):null;}catch(e){return null;}});
    state.settings={...(state.settings||{}),homeEquipment:eq};
    if(s.equipRemember!==false)E.remember(eq);
    if(typeof save==='function')save();
   }
  }catch(e){console.error('FORGE Geräte zuhause',e);}
  flow.done={title:'Dein Plan ist bereit',text:(state.activePlanName||'Neuer Plan')+' · '+state.plan.length+' '+(state.plan.length===1?'Einheit':'Einheiten'),rows:strengthSummary(s)};
  try{typeof renderPlan==='function'&&renderPlan();}catch(e){}
 }else{
  flow.error=msgs.find(m=>!/Neuer/.test(m))||'Der Plan konnte nicht erstellt werden.';
 }
 render();
}
/* „Individuell“: first name/place, then cadence, then exercise editor (P6/P7). */
function openOwnPlan(){
 const s=flow.s;
 if(typeof window.ForgeLayoutBEditorDraft!=='function'){flow.error='Der Plan-Editor ist noch nicht geladen. Bitte erneut versuchen.';render();return;}
 const opened=window.ForgeLayoutBEditorDraft({mode:s.mmode,days:s.mdays,every:s.mevery,units:s.munits,variety:s.mvariety,anchor:s.manchor,location:s.mplace,name:s.name,fromWizard:true,edit:s.edit||null});
 if(opened)close();else{flow.error='Der Plan-Editor konnte nicht geöffnet werden.';render();}
}
function saveMobilityPlan(){
 const m=flow.s;
 if(m.how==='custom'){
  const now=typeof window.forgePlusMobilityMixNames==='function'?window.forgePlusMobilityMixNames():[];
  const want=new Set(m.picked);
  if(typeof window.forgePlusToggleMobilityMix==='function'){
   now.filter(n=>!want.has(n)).forEach(n=>window.forgePlusToggleMobilityMix(n));
   m.picked.filter(n=>!now.includes(n)).forEach(n=>window.forgePlusToggleMobilityMix(n));
  }
 }
 let routine=m.how==='custom'?'forge-custom':m.routine;
 if(m.how==='auto'&&m.gen&&m.gen.ok){
  const g=m.gen;
  state.forgeMobAuto={name:g.name,focus:g.focus,minutes:g.minutes,equip:g.equip,items:g.items.map(x=>x.slice()),moves:g.moves.slice(),need:g.need.slice(),optional:g.optional.slice(),rounds:g.rounds,total:g.total,createdAt:new Date().toISOString()};
  try{window.ForgeMobilityGenerator?.registerAutoRoutine?.();}catch(e){}
  routine='forge-auto';
 }
 try{
  const old=typeof mobConfig==='function'?mobConfig():{logs:[]};
  // Same record as saveMobility(); the separate strength plan stays unchanged.
  state.mobility={...old,enabled:true,routine,timing:m.timing,weekdays:m.timing==='after'?(old.weekdays||[]):m.days.slice().sort((a,b)=>a-b),logs:old.logs||[]};
  try{mobSelectedDays=state.mobility.weekdays.slice();}catch(e){}
  const sel=$('mobRoutine');if(sel){if(![...sel.options].some(o=>o.value===routine)){const o=el('option','',routine);o.value=routine;sel.append(o);}sel.value=routine;}
  const t=$('mobTiming');if(t)t.value=m.timing;
  if(typeof save==='function')save();
  if(typeof window.render==='function')try{window.render();}catch(e){}
  const r=typeof MOB_ROUTINES!=='undefined'?MOB_ROUTINES[routine]:null;
  const cnt=routine==='forge-auto'&&m.gen?m.gen.moves.length+' Übungen'+(m.gen.rounds>1?' · '+m.gen.rounds+' Runden':'')+' · ca. '+Math.round(m.gen.total/60)+' Min.':(r?.items?.length||m.picked.length)+' Übungen';
  flow.done={title:'Mobilitätsplan gespeichert',text:(r?.name||'Mobilität')+' · '+cnt,
   rows:[['Wann',label(TIMINGS,m.timing)],...(m.timing==='after'?[]:[['Tage',m.days.map(d=>DAYS[d]).join(' · ')]]),['Krafttraining','bleibt unverändert']]};
 }catch(e){flow.error='Der Mobilitätsplan konnte nicht gespeichert werden.';}
 render();
}

/* ---------- automatischer Mobilitätsplaner ---------- */
const GI={swap:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h13l-3-3M20 17H7l3 3"/></svg>',
 dice:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v4h-4"/></svg>'};
function regen(s,avoid){
 const G=window.ForgeMobilityGenerator;if(!G){s.gen={ok:false,reason:'Der Planer wird noch geladen.'};return;}
 const equip=s.gequip==='none'?'none':s.gpick.slice();
 const prev=s.gen&&s.gen.ok?s.gen.moves:[];
 s.gen=G.generateMobility({focus:s.gfocus,minutes:s.gmin,equip,seed:Date.now()+Math.floor(Math.random()*1e6),avoid:avoid?prev:[]});
 s.gnote='';
 if(avoid&&s.gen.ok&&prev.length&&s.gen.moves.every(n=>prev.includes(n)))
  s.gnote='Für diese Auswahl gibt es nur '+s.gen.moves.length+' passende Übungen – die Reihenfolge wurde neu gemischt. Mit Hilfsmitteln oder anderem Fokus gibt es mehr Auswahl.';
}
function secLabel(it){return it[3]&&it[3].sides?'je Seite '+it[1]+' Sek.':it[1]+' Sek.';}
function genStep(s,head,body){
 const G=window.ForgeMobilityGenerator;
 head.append(el('h2','','Automatischer Mobilitätsplan'),el('p','','Fokus, Dauer und Hilfsmittel wählen – FORGE stellt kurze Übungen (max. 60 Sek.) in sinnvoller Reihenfolge zusammen.'));
 if(!G){body.append(el('p','wz-note','Der Planer wird noch geladen …'));return;}
 if(!s.gen)regen(s,false);
 const change=fn=>()=>{fn();regen(s,false);render();};
 body.append(group('Fokus',2,G.GEN_FOCUS.map(([k,t])=>opt(t,s.gfocus===k,change(()=>{s.gfocus=k;}))))); 
 body.append(group('Gesamtdauer',4,G.GEN_MINUTES.map(m=>opt(m+' Min.',s.gmin===m,change(()=>{s.gmin=m;}),'sm'))));
 const eq=el('div','wz-card wz-equip');
 eq.append(el('div','wz-label','Hilfsmittel'));
 const seg=el('div','wz-seg');seg.setAttribute('role','radiogroup');seg.setAttribute('aria-label','Hilfsmittel');
 [['none','Ohne Hilfsmittel'],['pick','Hilfsmittel auswählen']].forEach(([v,t])=>{const b=el('button','',t);b.type='button';b.setAttribute('role','radio');
  const on=v==='none'?s.gequip==='none':s.gequip!=='none';b.setAttribute('aria-checked',String(on));
  b.addEventListener('click',change(()=>{s.gequip=v==='none'?'none':s.gpick.slice();}));seg.append(b);});
 eq.append(seg);
 if(s.gequip!=='none'){
  const chips=el('div','wz-grid c2');
  G.GEN_EQUIP.forEach(([k,t])=>{chips.append(opt(t,s.gpick.includes(k),change(()=>{s.gpick=s.gpick.includes(k)?s.gpick.filter(x=>x!==k):s.gpick.concat(k);s.gequip=s.gpick.slice();}),'sm'));});
  eq.append(chips,el('p','wz-note','Übungen ohne Geräte bleiben immer dabei. Eine Matte ist nie Pflicht, nur bequemer.'));
 }else eq.append(el('p','wz-note','Nur Übungen ohne Gegenstände, Wand oder Türrahmen.'));
 body.append(eq);
 const g=s.gen;
 if(!g||!g.ok){body.append(el('p','wz-error',g?g.reason:'Kein Plan.'));return;}
 const sum=el('div','wz-sum wz-gen');
 sum.append(el('small','','Dein Plan'));
 const r1=el('div');r1.append(el('span','','Dauer'),el('b','','ca. '+Math.round(g.total/60)+' Min. · '+g.moves.length+' Übungen'+(g.rounds>1?' · '+g.rounds+' Runden':'')));sum.append(r1);
 if(s.gequip!=='none'){const r=el('div');r.append(el('span','','Meine Hilfsmittel'),el('b','',s.gpick.length?s.gpick.map(G.equipLabel).join(', '):'keine ausgewählt'));sum.append(r);}
 const r2=el('div');r2.append(el('span','','Du brauchst'),el('b','',g.need.length?g.need.map(G.equipLabel).join(', '):'Keine Hilfsmittel erforderlich'));sum.append(r2);
 if(g.optional.length){const r3=el('div');r3.append(el('span','','Optional'),el('b','',g.optional.map(G.equipLabel).join(', ')));sum.append(r3);}
 body.append(sum);
 const list=el('div','wz-list wz-genlist');
 let lastRound=0;
 g.items.forEach(it=>{
  const m=it[3]||{};
  if(g.rounds>1&&m.round!==lastRound){lastRound=m.round;list.append(el('div','wz-label','Runde '+m.round+'/'+g.rounds+(m.round>1?' · umgekehrte Reihenfolge':'')));}
  const row=el('div','wz-genrow');const t=el('span');t.append(el('b','',it[0]),el('small','',secLabel(it)));
  row.append(t);
  if(m.round===1){const b=el('button','wz-swap');b.type='button';b.innerHTML=GI.swap;b.setAttribute('aria-label',it[0]+' ersetzen');
   b.addEventListener('click',()=>{const n=G.replaceMove(s.gen,it[0],Date.now());if(n){s.gen=n;s.gnote='';}else s.gnote='Für '+it[0]+' gibt es keine weitere passende Übung.';render();});row.append(b);}
  list.append(row);
 });
 body.append(list);
 if(s.gnote)body.append(el('p','wz-note',s.gnote));
 const again=el('button','wz-link wz-regen');again.type='button';again.innerHTML=GI.dice+'<span>Neu generieren</span>';
 again.addEventListener('click',()=>{regen(s,true);render();});body.append(again);
}

/* ---------- mobility library ---------- */
let mobLib=null;
function loadMobLib(){
 if(mobLib)return Promise.resolve(mobLib);
 return fetch('./exercise-plus-data.json',{cache:'force-cache'}).then(r=>r.json()).then(d=>{mobLib=Array.isArray(d.mobility)?d.mobility:[];try{if(window.ForgeMobilityCatalog)mobLib=window.ForgeMobilityCatalog.withExtras(mobLib,typeof FORGE_EX_GUIDES!=='undefined'?FORGE_EX_GUIDES:{});}catch(e){}return mobLib;}).catch(()=>{mobLib=[];return mobLib;});
}

/* ---------- rendering ---------- */
function opt(text,on,fn,cls){const b=el('button','wz-opt'+(cls?' '+cls:''),text);b.type='button';b.setAttribute('aria-pressed',String(!!on));b.addEventListener('click',fn);return b;}
function group(title,cols,items){const g=el('div');g.append(el('div','wz-label',title));const grid=el('div','wz-grid c'+cols);items.forEach(i=>grid.append(i));g.append(grid);return g;}
function render(){
 if(!root||!flow)return;
 const list=steps(),step=list[flow.step]||list[0];
 root.className='forge-lb-wiz'+(flow.kind==='mobility'?' mob':'');
 const inner=el('div','wz-in');
 // top bar
 const top=el('div','wz-top');
 const b=el('button','wz-round');b.type='button';b.innerHTML=flow.step>0&&!flow.done?ICON.back:ICON.x;
 b.setAttribute('aria-label',flow.step>0&&!flow.done?'Zurück':'Schließen');b.addEventListener('click',back);
 top.append(b);
 const counted=list.filter(x=>x!=='type'&&x!=='how');
  // The manual exercise selector is the third page of the same plan flow.
  if(flow.kind==='strength'&&flow.s?.how==='manual')counted.push('exercises');
 const idx=counted.indexOf(step);
 if(idx>=0&&!flow.done){
  const prog=el('div','wz-prog');prog.setAttribute('aria-label','Schritt '+(idx+1)+' von '+counted.length);
  counted.forEach((_,k)=>prog.append(el('i',k<=idx?'on':'')));
  top.append(prog,el('div','wz-count',(idx+1)+'/'+counted.length));
 }else{
  top.append(el('div','wz-kicker',flow.kind==='mobility'?'Mobilitätsplan':flow.s&&flow.s.edit?'Plan bearbeiten':'Neuer Plan'));
  top.append(el('div','wz-count',''));
 }
 inner.append(top);
 if(flow.done){renderDone(inner);root.replaceChildren(inner);return;}
 if(!flow.kind&&flow.error){
  const h=el('div','wz-head');h.append(el('h2','','Gerade nicht möglich'),el('p','',flow.error));inner.append(h);
  const f=el('div','wz-foot');const c=el('button','wz-next','Verstanden');c.type='button';c.addEventListener('click',close);f.append(c);
  inner.append(el('div','wz-body'),f);root.replaceChildren(inner);return;
 }
 const head=el('div','wz-head'),body=el('div','wz-body'),foot=el('div','wz-foot');
 let nextLabel='Weiter',showNext=true;
 const s=flow.s;
 if(step==='type'){
  head.append(el('h2','','Was möchtest du planen?'),el('p','','Krafttraining und Mobilität sind getrennte Pläne – du kannst beide haben.'));
  const k=bigCard(ICON.dumbbell,'Krafttraining','Ziel, Aufteilung und Trainingstage – FORGE stellt die Übungen zusammen.',false,()=>chooseType('strength'));
  const m=bigCard(ICON.flow,'Mobilität','Automatische Routine oder deine eigenen Übungen, an Ruhetagen oder nach dem Training.',false,()=>chooseType('mobility'),'mob');
  body.style.justifyContent='flex-end';body.append(k,m);showNext=false;
 }else if(flow.kind==='strength'){
  if(step==='how'){
   head.append(el('h2','','Neuen Trainingsplan erstellen'),el('p','','Automatisch zusammenstellen oder komplett selbst gestalten.'));
   body.style.justifyContent='flex-end';
   body.append(bigCard(ICON.spark,'Automatisch','4 kurze Schritte. FORGE schlägt Übungen vor, danach kannst du jede Einheit frei anpassen.',s.how==='auto',()=>{s.how='auto';render();}),
    bigCard(ICON.pen,'Individuell','Zuerst Name und Trainingsort, danach Rhythmus und Übungen selbst wählen.',s.how==='manual',()=>{s.how='manual';render();}));
   body.append(el('p','wz-note','Dein aktueller Plan bleibt aktiv, bis der neue erstellt ist. Danach wird er archiviert.'));
   nextLabel='Weiter';
  }else if(step==='mdays'){
   head.append(el('h2','',s.edit?'Trainingstage & Rhythmus':'Wie oft möchtest du trainieren?'),el('p','',s.edit?'Deine bisherigen Einstellungen sind ausgewählt. Deine Übungen bleiben erhalten – im nächsten Schritt siehst und änderst du sie.':'Wähle feste Wochentage oder alle X Tage und wie viele unterschiedliche Einheiten du möchtest.'));
   const seg=el('div','wz-seg');seg.setAttribute('role','radiogroup');seg.setAttribute('aria-label','Trainingsrhythmus');
   [['weekdays','Feste Wochentage'],['interval','Alle X Tage']].forEach(([v,t])=>{const x=el('button','',t);x.type='button';x.setAttribute('role','radio');x.setAttribute('aria-checked',String(s.mmode===v));x.addEventListener('click',()=>{s.mmode=v;render();});seg.append(x);});
   body.append(seg);
   if(s.mmode==='interval'){
    const ev=everyOptions(s.mevery);
    const c1=el('div','wz-card');c1.append(group('Alle wie viele Tage?',ev.length<=5?ev.length:3,ev.map(n=>opt(String(n),s.mevery===n,()=>{s.mevery=n;render();}))));
    const c2=el('div','wz-card');c2.append(group('Verschiedene Einheiten im Wechsel',4,[1,2,3,4].map(n=>opt(n===1?'Nur A':'A–'+String.fromCharCode(64+n),s.munits===n,()=>{s.munits=n;render();},'sm'))));
    const f=el('label','wz-field');f.append(el('span','wz-label','Erster Trainingstag'));const inp=el('input');inp.type='date';inp.value=s.manchor;inp.addEventListener('change',()=>{s.manchor=inp.value;render();});f.append(inp);
    body.append(c1,c2,f);
   }else{
    const c=el('div','wz-card');c.append(group('Deine Trainingstage',7,DAYS.map((d,i)=>opt(d,s.mdays.includes(i),()=>{s.mdays=s.mdays.includes(i)?s.mdays.filter(x=>x!==i):s.mdays.concat(i).sort((a,b)=>a-b);render();},'day sm'))));
    c.append(el('p','wz-note',s.mdays.length?s.mdays.length+' '+(s.mdays.length===1?'Trainingstag':'Trainingstage')+' pro Woche':'Tippe mindestens einen Tag an.'));
    body.append(c);
    // How many different units: every day its own, or A / A–B / … alternating.
    const nd=s.mdays.length;
    if(nd>=2){
     if(!(Number(s.mvariety)>=1&&Number(s.mvariety)<nd))s.mvariety=0;
     const opts=[opt('Jeder Tag anders',!s.mvariety,()=>{s.mvariety=0;render();},'sm')];
     for(let k=1;k<=Math.min(4,nd-1);k++)opts.push(opt(k===1?'Immer A':'A–'+String.fromCharCode(64+k),s.mvariety===k,()=>{s.mvariety=k;render();},'sm'));
     const c3=el('div','wz-card');c3.append(group('Verschiedene Einheiten',Math.min(3,opts.length),opts));
     const v=Number(s.mvariety)||0;
     const L=i=>String.fromCharCode(65+i);
     c3.append(el('p','wz-note',v?s.mdays.map((d,i)=>DAYS[d]+' '+L(i%v)).join(' · '):'Jeder Trainingstag bekommt eigene Übungen.'));
     body.append(c3);
    }
   }
   nextLabel='Übungen auswählen';
  }else if(step==='mname'){
   head.append(el('h2','',s.edit?'Plan bearbeiten':'Wie soll dein Plan heißen?'),el('p','',s.edit?'Name und Trainingsort deines aktuellen Plans. Danach Rhythmus und Übungen – gespeichert wird erst ganz am Ende.':'Gib deinem Plan einen Namen und wähle den Trainingsort. Danach legst du deinen Trainingsrhythmus fest.'));
   if(s.edit&&s.edit.tooMany)body.append(el('p','wz-note','Hinweis: Im Wechsel sind höchstens 4 Einheiten möglich – weitere Einheiten deines Plans werden hier nicht angezeigt.'));
   const f=el('label','wz-field');f.append(el('span','wz-label','Name deines Plans (optional)'));
   const inp=el('input');inp.type='text';inp.maxLength=70;inp.placeholder='Zum Beispiel „Mein 3er-Split“';inp.value=s.name||'';inp.autocomplete='off';
   inp.addEventListener('input',()=>{s.name=inp.value;});f.append(inp);
   const place=group('Trainingsort',2,[['gym','Fitnessstudio'],['home','Zuhause']].map(([v,t])=>opt(t,s.mplace===v,()=>{s.mplace=v;render();})));
   body.append(f,place);
   nextLabel='Weiter: Trainingsrhythmus';
  }else if(step==='basics'){
   head.append(el('h2','','Was möchtest du trainieren?'),el('p','','Wähle, was zu deinem Alltag passt. Alles lässt sich später ändern.'));
   body.append(group('Dein Ziel',2,GOALS.map(([v,t])=>opt(t,s.goal===v,()=>{s.goal=v;render();}))));
   body.append(group('Trainingsort',3,PLACES.map(([v,t])=>opt(t,s.place===v,()=>{s.place=v;render();},'sm'))));
   body.append(group('Erfahrung',2,LEVELS.map(([v,t])=>opt(t,s.level===v,()=>{s.level=v;render();}))));
  }else if(step==='equip'){
   const E=window.ForgeHomeEquipment;
   head.append(el('h2','','Welche Geräte hast du zuhause?'),el('p','','Mehrfachauswahl. FORGE plant zuhause nur Übungen, für die alles da ist. Ohne Auswahl: nur Körpergewicht.'));
   s.equip=Array.isArray(s.equip)?s.equip:[];
   const none=opt('Nur Körpergewicht',!s.equip.length,()=>{s.equip=[];render();});none.classList.add('wz-wide');
   body.append(none);
   if(E)body.append(group('Geräte & Hilfsmittel',2,E.OPTIONS.map(([k,t])=>opt(t,s.equip.includes(k),()=>{s.equip=s.equip.includes(k)?s.equip.filter(x=>x!==k):s.equip.concat(k);render();}))));
   if(E&&s.equip.some(k=>E.NO_EXERCISES.includes(k)))body.append(el('p','wz-note','Für '+s.equip.filter(k=>E.NO_EXERCISES.includes(k)).map(E.label).join(' und ')+' gibt es noch keine eigenen Übungen im Katalog – sie ändern den Plan derzeit nicht.'));
   if(s.place==='both')body.append(el('p','wz-note','Gilt nur für die Zuhause-Einheiten. Im Studio plant FORGE wie gewohnt.'));
   const rem=el('label','wz-check');const cb=el('input');cb.type='checkbox';cb.checked=s.equipRemember!==false;cb.addEventListener('change',()=>{s.equipRemember=cb.checked;});
   rem.append(cb,el('span','','Meine Geräte für nächste Pläne merken'));body.append(rem);
  }else if(step==='split'){
   head.append(el('h2','','Wie teilst du dein Training auf?'),el('p','','FORGE wählt die Übungen passend zur Aufteilung.'));
   const g=el('div','wz-list');g.setAttribute('role','radiogroup');g.setAttribute('aria-label','Aufteilung');
   SPLITS.forEach(([v,t,d])=>{const r=el('button','wz-row');r.type='button';r.setAttribute('role','radio');r.setAttribute('aria-checked',String(s.split===v));r.append(el('b','',t),el('small','',d));r.addEventListener('click',()=>{s.split=v;render();});g.append(r);});
   body.append(g);
  }else if(step==='rhythm'){
   head.append(el('h2','','Wann möchtest du trainieren?'),el('p','','Feste Wochentage oder zum Beispiel alle drei Tage.'));
   const seg=el('div','wz-seg');seg.setAttribute('role','radiogroup');seg.setAttribute('aria-label','Trainingsrhythmus');
   [['weekdays','Feste Wochentage'],['interval','Alle X Tage']].forEach(([v,t])=>{const x=el('button','',t);x.type='button';x.setAttribute('role','radio');x.setAttribute('aria-checked',String(s.mode===v));x.addEventListener('click',()=>{s.mode=v;render();});seg.append(x);});
   body.append(seg);
   if(s.mode==='weekdays'){
    const c1=el('div','wz-card');c1.append(group('Wie viele Trainingstage?',5,[2,3,4,5,6].map(n=>opt(String(n),s.days.length===n,()=>{s.days=spreadDays(n);render();}))));
    const c2=el('div','wz-card');c2.append(group('Deine Wochentage',7,DAYS.map((d,i)=>opt(d,s.days.includes(i),()=>{s.days=toggleDay(s.days,i,6);render();},'day sm'))));
    const even=el('button','wz-link','↻ Wochentage gleichmäßig verteilen');even.type='button';even.addEventListener('click',()=>{s.days=spreadDays(s.days.length);render();});c2.append(even);
    body.append(c1,c2,el('p','wz-note','Die Einheiten wiederholen sich jede Kalenderwoche.'));
   }else{
    const c1=el('div','wz-card');c1.append(group('Alle wie viele Tage?',5,[2,3,4,5,7].map(n=>opt(String(n),s.every===n,()=>{s.every=n;render();}))));
    const c2=el('div','wz-card');c2.append(group('Verschiedene Einheiten im Wechsel',4,[1,2,3,4].map(n=>opt(String(n),s.units===n,()=>{s.units=n;render();}))));
    const f=el('label','wz-field');f.append(el('span','wz-label','Erster Trainingstag'));const inp=el('input');inp.type='date';inp.value=s.anchor;inp.addEventListener('change',()=>{s.anchor=inp.value;});f.append(inp);
    body.append(c1,c2,f);
   }
  }else if(step==='create'){
   head.append(el('h2','','Deinen Plan erstellen'),el('p','','FORGE schlägt Übungen vor – danach kannst du jede Einheit frei anpassen.'));
   const sum=el('div','wz-sum');sum.append(el('small','','Deine Auswahl'));
   strengthSummary(s).forEach(([k,v])=>{const r=el('div');r.append(el('span','',k),el('b','',v));sum.append(r);});
   const ch=el('button','wz-link','Ändern');ch.type='button';ch.style.alignSelf='flex-start';ch.style.padding='0 16px';ch.addEventListener('click',()=>{flow.step=steps().indexOf('basics');render();});sum.append(ch);
   const f=el('label','wz-field');f.append(el('span','wz-label','Name deines Plans (optional)'));
   const inp=el('input');inp.type='text';inp.maxLength=70;inp.placeholder='Zum Beispiel „Mein Krafttraining“';inp.value=s.name||'';inp.autocomplete='off';
   inp.addEventListener('input',()=>{s.name=inp.value;});f.append(inp);
   body.append(sum,f);
   foot.append(el('p','wz-note','Ein bestehender Plan wird archiviert. Gespeicherte Trainings bleiben erhalten.'));
   nextLabel='Meinen Plan erstellen';
  }
 }else{
  if(step==='how'){
   head.append(el('h2','','Mobilitätsplan erstellen'),el('p','','Eine fertige Routine oder deine eigenen Übungen.'));
   body.style.justifyContent='flex-end';
   body.append(bigCard(ICON.spark,'Automatisch','FORGE wählt eine passende Routine – du entscheidest nur Schwerpunkt und Zeitpunkt.',s.how==='auto',()=>{s.how='auto';render();},'mob'),
    bigCard(ICON.pen,'Individuell','Stelle deinen eigenen Mobilitätsmix aus dem Übungskatalog zusammen.',s.how==='custom',()=>{s.how='custom';render();},'mob'));
   body.append(el('p','wz-note','Dein Krafttrainingsplan bleibt unverändert.'));
  }else if(step==='routine'){
   head.append(el('h2','','Worauf möchtest du dich konzentrieren?'),el('p','','Jede Routine dauert nur wenige Minuten.'));
   const g=el('div','wz-list');g.setAttribute('role','radiogroup');g.setAttribute('aria-label','Routine');
   const R=typeof MOB_ROUTINES!=='undefined'?MOB_ROUTINES:{};
   ['gentle','yoga','hips','upper'].filter(k=>R[k]).forEach(k=>{
    const r=R[k],min=Math.max(1,Math.ceil(r.items.reduce((a,i)=>a+(Number(i[1])||0),0)/60));
    const x=el('button','wz-row');x.type='button';x.setAttribute('role','radio');x.setAttribute('aria-checked',String(s.routine===k));
    x.append(el('b','',r.name),el('small','',r.items.length+' Übungen · ca. '+min+' Min. · '+r.items.slice(0,3).map(i=>i[0]).join(', ')));
    x.addEventListener('click',()=>{s.routine=k;render();});g.append(x);
   });
   body.append(g);
  }else if(step==='gen'){
   genStep(s,head,body);
   nextLabel='Plan übernehmen';
  }else if(step==='pick'){
   head.append(el('h2','','Deine Übungen'),el('p','','Tippe an, was in deinen Mix soll. '+s.picked.length+' ausgewählt.'));
   const chips=el('div','wz-chips');const lst=el('div','wz-list');
   body.append(chips,lst);
   loadMobLib().then(lib=>{
    if(!root||steps()[flow.step]!=='pick')return;
    // Unterkategorien wie im Übungskatalog: Gelenke · Yoga · Dehnen.
    const catOf=n=>{try{return window.ForgeMobilityCatalog?window.ForgeMobilityCatalog.categoryOf(n):'Gelenke';}catch(e){return 'Gelenke';}};
    const cats=['Alle','Gelenke','Yoga','Dehnen'];if(!cats.includes(s.region))s.region='Alle';
    chips.replaceChildren(...cats.map(r=>{const c=el('button','wz-chip',r);c.type='button';c.setAttribute('aria-pressed',String(s.region===r));c.addEventListener('click',()=>{s.region=r;render();});return c;}));
    const shown=lib.filter(x=>s.region==='Alle'||(window.ForgeMobilityCatalog&&window.ForgeMobilityCatalog.inCategory?window.ForgeMobilityCatalog.inCategory(x.name,s.region):catOf(x.name)===s.region));
    lst.replaceChildren(...shown.map(x=>{
     const on=s.picked.includes(x.name);
     const b=el('button','wz-ex');b.type='button';b.setAttribute('aria-pressed',String(on));
     const t=el('span');t.append(el('b','',x.name),el('small','',x.region+' · '+(x.seconds?x.seconds+' Sek.':'')+(x.sides?' · je Seite':'')));
     const i=el('i');if(on)i.innerHTML='<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" aria-hidden="true"><path d="M5 12l5 5L19 7"/></svg>';
     b.append(t,i);b.addEventListener('click',()=>{s.picked=on?s.picked.filter(n=>n!==x.name):s.picked.concat(x.name);render();});
     return b;
    }));
    if(!lib.length)lst.append(el('p','wz-note','Der Übungskatalog konnte nicht geladen werden.'));
   });
   nextLabel=s.picked.length?'Weiter mit '+s.picked.length+' '+(s.picked.length===1?'Übung':'Übungen'):'Weiter';
  }else if(step==='when'){
   head.append(el('h2','','Wann möchtest du mobilisieren?'),el('p','','An freien Tagen, direkt nach dem Krafttraining oder beides.'));
   const g=el('div','wz-list');g.setAttribute('role','radiogroup');g.setAttribute('aria-label','Zeitpunkt');
   TIMINGS.forEach(([v,t,d])=>{const r=el('button','wz-row');r.type='button';r.setAttribute('role','radio');r.setAttribute('aria-checked',String(s.timing===v));r.append(el('b','',t),el('small','',d));r.addEventListener('click',()=>{s.timing=v;render();});g.append(r);});
   body.append(g);
   if(s.timing!=='after'){
    const c=el('div','wz-card');c.append(group('An welchen Tagen?',7,DAYS.map((d,i)=>opt(d,s.days.includes(i),()=>{s.days=s.days.includes(i)?s.days.filter(x=>x!==i):s.days.concat(i).sort((a,b)=>a-b);render();},'day sm'))));
    body.append(c);
   }
  }else if(step==='save'){
   head.append(el('h2','','Mobilitätsplan speichern'),el('p','','Du findest ihn danach im Wochenplan und im Workout unter „Mobilität“.'));
   const sum=el('div','wz-sum');sum.append(el('small','','Deine Auswahl'));
   const R=typeof MOB_ROUTINES!=='undefined'?MOB_ROUTINES:{};
   const rows=[['Art',s.how==='custom'?'Individuell':'Automatisch'],[s.how==='custom'?'Übungen':'Routine',s.how==='custom'?s.picked.length+' ausgewählt':(R[s.routine]?.name||'')],['Wann',label(TIMINGS,s.timing)]];
   if(s.timing!=='after')rows.push(['Tage',s.days.map(d=>DAYS[d]).join(' · ')]);
   rows.forEach(([k,v])=>{const r=el('div');r.append(el('span','',k),el('b','',v));sum.append(r);});
   body.append(sum);
   nextLabel='Mobilitätsplan speichern';
  }
 }
 if(flow.error)foot.prepend(el('p','wz-error',flow.error));
 if(showNext){
  const n=el('button','wz-next');n.type='button';
  if(step==='create'||step==='save')n.innerHTML=ICON.check;
  n.append(document.createTextNode(nextLabel));
  n.disabled=!canContinue(flow.kind,step,s);
  n.addEventListener('click',next);foot.append(n);
 }
 inner.append(head,body,foot);
 root.setAttribute('aria-label',(head.querySelector('h2')?.textContent)||'Plan erstellen');
 root.replaceChildren(inner);
 const focusTarget=inner.querySelector('.wz-head h2');if(focusTarget){focusTarget.tabIndex=-1;focusTarget.focus({preventScroll:true});}
}
function bigCard(icon,title,text,on,fn,cls){
 const b=el('button','wz-big'+(cls?' '+cls:''));b.type='button';b.setAttribute('aria-pressed',String(!!on));
 const i=el('i');i.innerHTML=icon;const t=el('span');t.append(el('b','',title),el('small','',text));
 b.append(i,t);b.addEventListener('click',fn);return b;
}
function renderDone(inner){
 const d=flow.done;
 const box=el('div','wz-done');
 const ic=el('div','wz-done-icon');ic.innerHTML=ICON.check;
 const h=el('div','wz-head');h.style.padding='0 4px';h.append(el('h2','',d.title),el('p','',d.text));
 const sum=el('div','wz-sum');d.rows.forEach(([k,v])=>{const r=el('div');r.append(el('span','',k),el('b','',v));sum.append(r);});
 box.append(ic,h,sum);
 const foot=el('div','wz-foot');
 const ok=el('button','wz-next','Zur Plan-Übersicht');ok.type='button';
 ok.addEventListener('click',()=>{close();if(typeof window.go==='function')window.go('plan');});
 foot.append(ok);
 if(flow.kind==='strength'){
  const mob=el('button','wz-sec','Auch eine Mobilitätsroutine erstellen');mob.type='button';mob.addEventListener('click',()=>{if(window.ForgeRoutines&&window.ForgeRoutines.create){close();window.ForgeRoutines.create('mobility');}else open('mobility');});foot.append(mob);
 }
 inner.append(box,foot);
}

/* ---------- entry points ---------- */
function intercept(e){
 if(!enabled())return;
 const t=e.target.closest&&e.target.closest('button');if(!t)return;
 const txt=(t.textContent||'').trim();
 const inPlan=t.closest('#plan');
 let kind=null;
 if(t.classList.contains('forge-lb-tile')&&/Neuer Plan/.test(txt))kind='any';
 else if(t.classList.contains('forge-lb-start')&&$('forgeSimpleHeroAction')?.dataset.action==='create')kind='strength';
 else if(t.classList.contains('forge-lb-mobplan'))kind='mobility';
 if(!kind||!inPlan&&!t.classList.contains('forge-lb-mobplan'))return;
 e.preventDefault();e.stopImmediatePropagation();
 open(kind==='any'?null:kind);
}
function mobilityEntry(){
 /* #112: kein eigener Einstieg „Mobilitätsplan“ mehr – alles unter „Routinen“. */
 document.querySelectorAll('#plan .forge-lb-mobplan').forEach(b=>b.remove());return;
 const rows=document.querySelector('#plan .forge-lb-plan .forge-lb-rows');
 if(!rows||rows.querySelector('.forge-lb-mobplan'))return;
 const b=el('button','forge-lb-row forge-lb-mobplan');b.type='button';
 b.innerHTML='<span>Mobilitätsplan<small>Automatisch nach deinem Plan</small></span><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
 rows.prepend(b);
}
function install(){
 if(!document.body||!enabled())return false;
 document.addEventListener('click',intercept,true);
 setInterval(()=>{if(document.visibilityState!=='hidden')mobilityEntry();},800);
 mobilityEntry();
 window.ForgeLayoutBWizardOpen=open;window.ForgeLayoutBWizardEditPlan=openEdit;
 window.ForgeLayoutBWizardResumeManualDraft=resumeManualDraft;
 return true;
}
function boot(){if(install())return;let n=0;const t=setInterval(()=>{if(install()||++n>20)clearInterval(t);},250);}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});
else boot();
})();

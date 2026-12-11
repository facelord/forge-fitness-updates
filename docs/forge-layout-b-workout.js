/* FORGE Layout B · Phase 2: Workout-Ablauf (Design „B ausgebaut“).
 * - Vor dem Start: Tagesform 1–5 als große Auswahl
 * - Satz erfassen: Fortschritt je Übung, Uhr, Übungsbild mit Technik,
 *   Satzleiste (A · 1 ✓ · Satz 2 jetzt · 3 offen), Tagesform/zuletzt,
 *   große +/−-Karten für kg und Wdh., unten Zurück · Satz fertig · Nächste,
 *   Tauschen als Chip oben rechts im Bild
 * - Wischen auf dem Übungsbild = vorige/nächste Übung
 * - Satzpause als eigener Bildschirm mit Ring, „Zum nächsten Satz“
 * Presentation only: every action is delegated to the existing native
 * controls (save, rest, swap, warm-up, focus navigation). No state writes.
 */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const ACC='#a9f267';

/* ---------- pure helpers (tested) ---------- */
function parseClock(text){
 const m=String(text||'').trim().match(/^(?:(\d+):)?(\d{1,2}):(\d{2})$/);
 if(!m)return null;
 return (Number(m[1]||0)*3600)+Number(m[2])*60+Number(m[3]);
}
function formatShort(sec){
 sec=Math.max(0,Math.round(Number(sec)||0));
 const h=Math.floor(sec/3600),m=Math.floor(sec%3600/60),s=sec%60;
 return h?h+':'+String(m).padStart(2,'0')+':'+String(s).padStart(2,'0'):m+':'+String(s).padStart(2,'0');
}
function fmtKg(v){
 const n=Number(String(v??'').replace(',','.'));
 if(!Number.isFinite(n)||String(v??'').trim()==='')return '';
 return (Math.round(n*100)/100).toLocaleString('de-DE');
}
/* Set chips for one exercise. sets: [{kg,reps,done}], current j (or -1). */
function chipModel(sets,current,warm,warming){
 const out=[];
 if(warm&&Array.isArray(warm.sets)&&warm.sets.length){
  const done=warm.sets.every(s=>s&&s.done);
  const s=warm.sets[warm.sets.length-1]||{};
  if(warming)out.push({kind:'warm',label:'A',sub:'jetzt',current:true,done:false});
  else out.push({kind:'warm',label:'A',sub:done&&fmtKg(s.kg)?fmtKg(s.kg)+'×'+(s.reps||''):done?'✓':'offen',done});
 }else out.push({kind:'warm-add',label:'A',sub:'+ Aufw.',done:false});
 (Array.isArray(sets)?sets:[]).forEach((s,j)=>{
  const done=!!(s&&s.done),kg=fmtKg(s&&s.kg),reps=s&&s.reps!=null?String(s.reps):'';
  if(j===current&&!warming)out.push({kind:'set',j,label:'Satz '+(j+1),sub:'jetzt',current:true,done});
  else if(done)out.push({kind:'set',j,label:(j+1)+' ✓',sub:kg?kg+'×'+reps:reps+' Wdh.',done:true});
  else out.push({kind:'set',j,label:String(j+1),sub:'offen',done:false});
 });
 return out;
}
function exerciseStates(draft,focusI){
 const ex=Array.isArray(draft&&draft.exercises)?draft.exercises:[];
 return ex.map((e,i)=>{
  const sets=Array.isArray(e&&e.sets)?e.sets:[];
  const all=sets.length>0&&sets.every(s=>s&&s.done),some=sets.some(s=>s&&s.done);
  return i===focusI?'current':all?'done':some?'partial':'open';
 });
}

/* Share of finished sets per exercise (0..1) – drives the filling progress bar. */
function exerciseProgress(draft){
 const ex=Array.isArray(draft&&draft.exercises)?draft.exercises:[];
 return ex.map(e=>{const sets=Array.isArray(e&&e.sets)?e.sets:[];return sets.length?sets.filter(x=>x&&x.done).length/sets.length:0;});
}
/* Indices of sets that became done between two snapshots of one exercise. */
function newlyDone(before,after){
 const a=Array.isArray(before)?before:[],b=Array.isArray(after)?after:[];
 return b.map((d,k)=>d&&!a[k]?k:-1).filter(k=>k>=0);
}
function num(v){const n=Number(String(v??'').replace(',','.'));return Number.isFinite(n)?n:0;}
function maxKg(entry){return Math.max(0,...((entry&&entry.sets)||[]).map(x=>num(x&&x.kg)));}
function weekStart(d){const x=new Date(d);x.setHours(0,0,0,0);x.setDate(x.getDate()-((x.getDay()+6)%7));return x.getTime();}
/* Summary for the „Training fertig“ screen. workouts: state.workouts (last = just saved). */
function finishSummary(workouts,weeklyTarget){
 const list=Array.isArray(workouts)?workouts:[];
 const w=list[list.length-1];if(!w)return null;
 const prior=list.slice(0,-1);
 const entries=(w.entries||[]).filter(e=>e&&Array.isArray(e.sets)&&e.sets.length);
 let sets=0,volume=0;
 for(const e of entries)for(const x of e.sets){sets++;volume+=num(x.kg)*num(x.reps);}
 const compare=entries.slice(0,4).map(e=>{
  let prev=null;
  for(let k=prior.length-1;k>=0;k--){const pe=(prior[k].entries||[]).find(z=>z&&z.name===e.name&&Array.isArray(z.sets)&&z.sets.length);if(pe){prev=pe;break;}}
  if(!prev)return {name:e.name,text:'neu heute',tone:'muted'};
  const d=Math.round((maxKg(e)-maxKg(prev))*100)/100;
  if(d>0)return {name:e.name,text:'+'+fmtKg(d)+' kg',tone:'up'};
  if(d<0)return {name:e.name,text:fmtKg(d)+' kg',tone:'muted'};
  return {name:e.name,text:'gleich',tone:'muted'};
 });
 let best=null;
 for(const e of entries){
  const before=Math.max(0,...prior.flatMap(p=>(p.entries||[]).filter(z=>z&&z.name===e.name).map(maxKg)));
  const now=maxKg(e);
  if(before>0&&now>before){
   const top=e.sets.reduce((a,x)=>num(x.kg)>num(a.kg)?x:a,e.sets[0]);
   if(!best||now-before>best.gain)best={name:e.name,text:fmtKg(top.kg)+' kg × '+(top.reps??''),gain:now-before};
  }
 }
 const ws=weekStart(w.date||Date.now());
 const week=list.filter(x=>x&&x.date&&weekStart(x.date)===ws).length;
 return {title:w.title||'Training',minutes:Math.max(1,Math.round(num(w.durationMs)/60000)),sets,volume:Math.round(volume),
  compare,best,week,weekTarget:Math.max(1,Number(weeklyTarget)||0)};
}
/* Steigerungsvorschlag: core suggestion ({step,weights}) vs. this exercise's sets.
 * Returns {kg,step} for the first open set still below the suggestion, else null (pure, tested). */
function raiseHint(sug,sets){
 if(!sug||!Array.isArray(sug.weights)||!sug.weights.length)return null;
 const list=Array.isArray(sets)?sets:[];
 if(!list.length||list.some(x=>x&&x.done))return null;
 for(let k=0;k<list.length;k++){
  const want=Number(sug.weights[Math.min(k,sug.weights.length-1)]);
  if(Number.isFinite(want)&&want>0&&num(list[k]&&list[k].kg)<want)return {kg:want,step:Number(sug.step)||0};
 }
 return null;
}
/* #74 Workout verwerfen: nur die laufende Sitzung räumen – Pläne, Historie,
 * Routinen und Erfolge bleiben unberührt. Gibt die Plan-ID zurück (pure, getestet). */
function discardSession(st){
 if(!st||!st.activeWorkout)return null;
 const planId=st.activeWorkout.planId;
 st.activeWorkout=null;st.workoutDraft=null;st.forgeRest=null;st.forgeTimeSession=null;st.forgeLbWarmup=null;
 if(st.activeMobilityVideo&&st.activeMobilityVideo.linked&&st.activeMobilityVideo.workoutPlanId===planId)st.activeMobilityVideo=null;
 return planId;
}
/* #78 Restzeit der laufenden Pause ändern, ohne den Timer neu zu starten.
 * Bei pausiertem Training zählt der Pausenzeitpunkt (pure, getestet). */
function adjustRest(rest,delta,now,pausedAt){
 if(!rest)return null;
 const base=Number(pausedAt)||Number(now)||Date.now();
 const left=Math.max(0,Math.round((Number(rest.endAt)-base)/1000));
 const next=Math.max(0,Math.min(600,left+Math.round(Number(delta)||0)));
 return {...rest,endAt:base+next*1000,notified:false,left:next};
}
window.ForgeLayoutBWorkout=Object.freeze({allSetsDone,parseClock,formatShort,fmtKg,chipModel,exerciseStates,exerciseProgress,newlyDone,finishSummary,raiseHint,discardSession,adjustRest});
if(typeof document==='undefined')return;

/* ---------- environment ---------- */
function enabled(){return !!(document.body&&document.body.classList.contains('forge-layout-b'));}
function live(){return typeof state!=='undefined'&&state&&state.activeWorkout?state:null;}
function plan(){
 const s=live();if(!s)return null;
 return (s.plan||[]).find(p=>String(p.id)===String(s.activeWorkout.planId))||null;
}
function focus(){
 const p=plan();if(!p||typeof window.forge130CurrentFocus!=='function')return null;
 try{const f=window.forge130CurrentFocus(p);return f&&Number.isInteger(f.i)?f:null;}catch(e){return null;}
}
function workoutVisible(){return $('workout')?.classList.contains('active');}
function el(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;}
function setText(node,text){if(node&&node.textContent!==text)node.textContent=text;}
const SVG={
 list:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/></svg>',
 swap:'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h13l-3-3M20 16H7l3 3"/></svg>',
 check:'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M5 12l5 5L19 7"/></svg>',
 prev:'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>',
 next:'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
 flag:'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 21V4M5 4h11l-2 4 2 4H5"/></svg>',
 up:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg>',
 trend:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="'+ACC+'" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 17l6-6 4 4 6-7"/></svg>',
 pause:'<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>',
 play:'<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l12-7.5z"/></svg>'
};

/* ---------- styles ---------- */
const S='body.forge-layout-b #workout.forge-lb-live.forge-premium-layout';
const H=S+' #forgePremiumShell.forge-b-shell';
const D=H+' :is(#forgeQuickWorkout .forge130-focus-card-grid,#forgeV91Warm .forge-v91-warm-fields)>label.forge-v8-dial';
const CSS=`
${S}{overflow:clip!important}
${H}{grid-template-rows:46px minmax(118px,1fr) 50px auto auto 0px minmax(178px,1.2fr) 74px!important;row-gap:10px!important;padding:10px 14px 8px!important;background:#0b1018!important;max-width:560px!important}
${H}>.forge-b-header,${H}>.forge-b-status,${H}>.forge-b-hud,${H}>.forge-b-footer{position:absolute!important;width:1px!important;height:1px!important;overflow:hidden!important;clip:rect(0 0 0 0)!important;opacity:0!important;pointer-events:none!important;grid-row:auto!important}
${H} .forge-lb-top{grid-row:1;display:flex;align-items:center;gap:10px;min-width:0}
${H} .forge-lb-round{width:44px;height:44px;flex:0 0 44px;border-radius:22px;border:1px solid #293346;background:#171e2a;color:#f3f7fc;display:flex;align-items:center;justify-content:center;padding:0}
${H} .forge-lb-segs{flex:1;display:flex;gap:4px;min-width:0}
${H} .forge-lb-segs span{flex:1;height:6px;border-radius:3px;background:#293346;position:relative;overflow:hidden}
${H} .forge-lb-segs span.current{background:#3a4556}
${H} .forge-lb-segs span i{position:absolute;inset:0 auto 0 0;width:0;border-radius:3px;background:rgba(169,242,103,.55);transition:width .5s cubic-bezier(.2,.8,.2,1)}
${H} .forge-lb-segs span.current i{background:${ACC}}
${H} .forge-lb-segs span.done i{width:100%}
${H} .forge-lb-zkpanel{display:none}
${H}.forge-lb-zk .forge-lb-zkpanel{display:flex!important;flex-direction:column;gap:6px;flex:1 1 auto;justify-content:center;border-radius:24px;border:1px solid #2f5a3a;background:linear-gradient(160deg,#1d2c22,#171e2a 70%);padding:18px 18px;color:#f3f7fc;min-height:0}
${H}.forge-lb-zk .forge-lb-zkpanel small{font-size:12px;letter-spacing:1.3px;text-transform:uppercase;color:${ACC};font-weight:700}
${H}.forge-lb-zk .forge-lb-zkpanel b{font-size:24px;font-weight:800;line-height:1.15}
${H}.forge-lb-zk .forge-lb-zkpanel span{font-size:14px;color:#c3cddb}
${H}.forge-lb-zk .forge-lb-zkpanel p{margin:4px 0 0;font-size:13px;color:#95a3b7;line-height:1.4}
${H}.forge-lb-zk .forge-lb-zkpanel.missing{border-color:#6b5426;background:#1f2530}
${H}.forge-lb-zk .forge-lb-zk-man{margin-top:6px;min-height:44px;border-radius:22px;border:1px solid #3a4556;background:transparent;color:#f3f7fc;font:inherit;font-weight:700}
${H}.forge-lb-zk #forgeQuickWorkout,${H}.forge-lb-zk #forgeV91Warm{display:none!important}
${H} .forge-lb-main{position:relative}
${H} .forge-lb-main.forge-lb-main-save{font-size:16px;line-height:1.1;white-space:normal;text-align:center}
${H} .forge-lb-main.fx-pop{animation:forgeLbPop .42s cubic-bezier(.3,1.6,.5,1)}
${H} .forge-lb-main.fx-pop::after{content:"";position:absolute;inset:0;border-radius:inherit;border:2px solid ${ACC};animation:forgeLbRing .5s ease-out forwards;pointer-events:none}
${H} .forge-lb-main.fx-pop svg path{stroke-dasharray:24;stroke-dashoffset:24;animation:forgeLbDraw .3s .08s ease-out forwards}
${H} .forge-lb-chip{position:relative}
${H} .forge-lb-chip.fx-done{animation:forgeLbPop .42s cubic-bezier(.3,1.6,.5,1)}
${H} .forge-lb-chip.fx-done::after{content:"";position:absolute;inset:-1px;border-radius:inherit;border:2px solid ${ACC};animation:forgeLbRing .5s ease-out forwards;pointer-events:none}
@keyframes forgeLbPop{0%{transform:scale(1)}40%{transform:scale(.9)}100%{transform:scale(1)}}
@keyframes forgeLbRing{0%{transform:scale(1);opacity:.9}100%{transform:scale(1.25,1.6);opacity:0}}
@keyframes forgeLbDraw{to{stroke-dashoffset:0}}
@media (prefers-reduced-motion:reduce){${H} .forge-lb-main.fx-pop,${H} .forge-lb-chip.fx-done,${H} .forge-lb-segs span i{animation:none!important;transition:none!important}${H} .forge-lb-main.fx-pop::after,${H} .forge-lb-chip.fx-done::after{display:none}${H} .forge-lb-main.fx-pop svg path{animation:none!important;stroke-dashoffset:0}}
${H} .forge-lb-clock{height:34px;padding:0 11px;border-radius:17px;background:#171e2a;border:1px solid #293346;color:#f3f7fc;font-size:13px;font-weight:700;display:flex;align-items:center;gap:6px;font-variant-numeric:tabular-nums}
${H} .forge-lb-clock i{width:7px;height:7px;border-radius:4px;background:${ACC};display:block}
${H} .forge-lb-clock.paused i{background:#ffb547}
${H} .forge-lb-clock.paused{color:#ffd28a}
${H} .forge-b-media{grid-row:2!important;border-radius:24px!important;border:1px solid #293346!important;background:#121925!important}
${H} .forge-b-counter,${H} .forge-b-media-arrows,${H} .forge-b-set-heading{display:none!important}
${H} .forge-b-media-shade{background:linear-gradient(180deg,rgba(11,16,24,0) 35%,rgba(11,16,24,.94))!important}
${H} .forge-b-media-bottom{left:16px!important;right:12px!important;bottom:12px!important;align-items:flex-end!important}
${H} #forgeBExerciseName{font-size:clamp(21px,6vw,26px)!important;font-weight:800!important;letter-spacing:-.02em!important;max-width:100%!important}
/* Lange Übungsnamen bleiben vollständig lesbar: etwas kleinere Schrift statt Abschneiden */
${H} #forgeBExerciseName.forge-lb-longname{font-size:clamp(17px,5.2vw,21px)!important;line-height:1.12!important;white-space:normal!important;overflow:visible!important;-webkit-line-clamp:unset!important;text-overflow:clip!important;overflow-wrap:anywhere}
${H} .forge-b-title-stack{max-width:100%!important} /* Technik sitzt nicht mehr im Bild – Name nutzt die volle Breite */
${H} .forge-lb-target{font-size:13px;color:#c3cddb;margin-top:3px;font-weight:500}
${H} .forge-lb-tech{position:absolute;right:12px;bottom:12px;z-index:3;height:36px;border-radius:18px;border:0;background:rgba(243,247,252,.16);color:#f3f7fc;font-size:12px;font-weight:700;padding:0 12px;display:flex;align-items:center;gap:6px;backdrop-filter:blur(6px)}
/* Übersicht (☰): nur Sätze – Aufwärmen steht im Satz-Streifen, Technik hinter dem Bild. */
${S} #workoutExercises .forge140-exercise-warmup,${S} #workoutExercises .forge-strength-guide{display:none!important}
${H} .forge-lb-swapchip{position:absolute;right:12px;top:12px;z-index:3;height:36px;border-radius:18px;border:0;background:rgba(11,16,24,.72);color:#f3f7fc;font-size:12px;font-weight:700;padding:0 12px;display:flex;align-items:center;gap:6px;backdrop-filter:blur(6px)}
${H} .forge-lb-swapchip svg{width:16px;height:16px}
/* Supersatz · Tauschen · Technik: eine Leiste direkt unter den Satzkacheln, gleich breit und hoch, nicht mehr über dem Bild */
${H} .forge-lb-acts{grid-row:4;display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:8px;min-width:0}
${H} .forge-lb-acts>button{position:static!important;inset:auto!important;z-index:auto!important;height:40px!important;min-width:0!important;margin:0!important;border:1.5px solid #9EFF00!important;border-radius:14px!important;background:#121925!important;color:#f3f7fc!important;font:700 12px/1 Inter,system-ui,sans-serif!important;padding:0 8px!important;display:flex!important;align-items:center!important;justify-content:center!important;gap:6px!important;backdrop-filter:none!important;box-shadow:none!important}
${H} .forge-lb-acts>button[hidden]{display:none!important}
/* Aufwärmsatz: Leiste kompakter, damit die Aufwärm-Regler frei bleiben */
${H}.forge-v91-warming{grid-template-rows:46px minmax(96px,.8fr) 50px auto 0px 0px minmax(196px,1.35fr) 74px!important;row-gap:8px!important}
${H}.forge-v91-warming .forge-lb-acts>button{height:34px!important}
${H} .forge-lb-acts>button span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
${H} .forge-lb-acts>button svg{flex:0 0 auto;width:16px;height:16px}
${H} .forge-lb-acts>button.on{background:rgba(158,255,0,.14)!important;color:#d9f59a!important}
${H} .forge-lb-side:disabled{opacity:.35}
${H} .forge-lb-strip{grid-row:3;display:flex;gap:6px;min-width:0;overflow-x:auto;scrollbar-width:none}
${H} .forge-lb-strip::-webkit-scrollbar{display:none}
${H} .forge-lb-chip{flex:1 0 64px;min-width:64px;height:48px;border-radius:14px;background:#171e2a;border:1px solid #293346;color:#95a3b7;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:0;font-size:12px;line-height:1.25}
${H} .forge-lb-chip b{font-size:11px;font-weight:700}
${H} .forge-lb-chip.done{background:#1a2a22;border-color:#405d39;color:#f3f7fc}
${H} .forge-lb-chip.done b{color:${ACC}}
${H} .forge-lb-chip.current{border:2px solid ${ACC};color:#f3f7fc}
${H} .forge-lb-chip.current b{font-weight:800}
${H} .forge-lb-chip.current span{color:#c3cddb}
${H} .forge-lb-chip.open{border-style:dashed;border-color:#3a4556}
${H} .forge-lb-chip.warm-add{border-style:dashed;border-color:#3a4556;color:#95a3b7}
${H} .forge-lb-info{grid-row:5;display:flex;align-items:center;gap:8px;font-size:13px;color:#c3cddb;background:#14202a;border-radius:12px;padding:9px 12px;min-height:18px}
${H} .forge-lb-info:empty{display:none}
${H} .forge-lb-info-t{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
${H} .forge-lb-raise{flex:0 0 auto;min-height:34px;border-radius:17px;border:1px solid #405d39;background:#1f2c1c;color:${ACC};font:inherit;font-size:13px;font-weight:800;padding:0 12px;margin:-4px -4px -4px 0}
${H} .forge-b-rest{display:none!important}
${S}.forge-lb-rest-min #forgePremiumShell.forge-b-shell .forge-b-rest:has(#forgeRestTimer.forge-live-rest-running){display:flex!important;grid-row:6!important}
${S}.forge-lb-rest-min #forgePremiumShell.forge-b-shell{grid-template-rows:46px minmax(100px,1fr) 50px auto auto auto minmax(170px,1.2fr) 74px!important}
${H} .forge-b-set-panel{grid-row:7!important;padding:0!important;background:none!important;border:0!important;box-shadow:none!important;min-height:0!important;display:flex!important;flex-direction:column!important}
${H}:not(.forge-v91-warming) #forgeV91Warm{display:none!important}
${H}.forge-v91-warming #forgeQuickWorkout{display:none!important}
${H}.forge-v91-warming #forgeV91Warm{display:flex!important;flex-direction:column!important;flex:1 1 auto!important;gap:6px!important;min-height:0!important}
${H}.forge-v91-warming #forgeV91WarmDone{position:absolute!important;width:1px!important;height:1px!important;overflow:hidden!important;clip:rect(0 0 0 0)!important;opacity:0!important}
${H}.forge-v91-warming .forge-b-media{display:block!important;grid-row:2!important}
${H}.forge-v91-warming #forgeV91WarmForm{display:flex!important;flex-direction:column!important;flex:1 1 auto!important;min-height:0!important;gap:0!important;margin:0!important}
${H}.forge-v91-warming .forge-v91-warm-fields{display:grid!important;grid-template-columns:minmax(0,1fr) minmax(0,1fr)!important;gap:10px!important;flex:1 1 auto!important;min-height:0!important;height:auto!important}
${H}.forge-v91-warming .forge-v91-warm-bottom{display:none!important}
${H}.forge-v91-warming #forgeV91Warm .forge-v91-warm-fields>label.forge-v8-dial{min-height:0!important}
${H}.forge-v91-warming #forgeV91Warm .forge-v91-warm-fields>label.forge-v8-dial>.forge-v8-unit{margin:4px 0 0!important}
${H}.forge-v91-warming #forgeV91Warm .forge-v91-warm-fields>label.forge-v8-dial input{min-height:36px!important;margin:0 0 2px!important;font-size:clamp(30px,9vw,42px)!important}
${H}.forge-v91-warming #forgeV91Warm .forge-v91-warm-fields>label.forge-v8-dial>:is(.forge-v8-plus,.forge-v8-minus){min-height:34px!important}
${H}.forge-v91-warming #forgeV91WarmRemove{color:#ff9b8a!important}
${H}.forge-v91-warming .forge-v91-warm-bar{padding:4px 6px 4px 12px!important;min-height:0!important;display:flex!important;align-items:center!important;justify-content:space-between!important;gap:8px!important}
${H}.forge-v91-warming .forge-v91-warm-caption{display:none!important}
${H}.forge-v91-warming .forge-lb-warmcap{white-space:nowrap!important;font-size:13px!important;color:${ACC}!important;font-weight:700!important}
${H}.forge-v91-warming .forge-v91-warm-tools{display:flex!important;gap:6px!important;flex-wrap:nowrap!important}
${H}.forge-v91-warming .forge-v91-warm-tools button{white-space:nowrap!important;font-size:12px!important;padding:0 12px!important;min-height:36px!important;min-width:44px!important}
${H}.forge-v91-warming .forge-v91-warm-bar{background:#171e2a!important;border:1px solid #293346!important;border-radius:14px!important;padding:8px 10px!important}
${H} #forgeQuickWorkout{flex:1 1 auto!important;height:100%!important;min-height:0!important;display:flex!important;flex-direction:column!important}
${H} #forgeQuickWorkout>.forge130-focus-card{flex:1 1 auto!important;height:auto!important;min-height:0!important;display:flex!important;flex-direction:column!important}
${H} #forgeQuickWorkout .forge130-focus-card-grid{flex:1 1 auto!important;height:auto!important;min-height:0!important;gap:10px!important;grid-template-columns:minmax(0,1fr) minmax(0,1fr)!important}
${H} #forgeQuickWorkout .forge-primary-action,${H} #forgeQuickWorkout .forge130-actions,${H} #forgeQuickWorkout .forge-v3-progression{display:none!important}
${D}{position:relative!important;display:flex!important;flex-direction:column!important;align-items:stretch!important;justify-content:stretch!important;height:100%!important;min-height:150px!important;padding:0!important;margin:0!important;border-radius:24px!important;overflow:hidden!important;border:1px solid #293346!important;background:#171e2a!important;font-size:0!important;color:transparent!important;box-shadow:none!important}
${D} .forge-v8-arc,${D}>.forge-v8-label,${D}::before,${D}::after{display:none!important}
${D}>.forge-v8-plus,${D}>.forge-v8-minus{position:static!important;transform:none!important;order:0;flex:1 1 0!important;width:100%!important;min-width:0!important;height:auto!important;min-height:40px!important;margin:0!important;padding:0!important;border:0!important;border-radius:0!important;background:#1c2431!important;color:#c3cddb!important;font-size:28px!important;font-weight:600!important;line-height:1!important;box-shadow:none!important;display:flex!important;align-items:center!important;justify-content:center!important}
${D}>.forge-v8-minus{order:3;background:#141b26!important}
${D}>.forge-v8-plus:active,${D}>.forge-v8-minus:active{background:#26324a!important}
${D}>.forge-v8-unit{order:1;position:static!important;display:block!important;font-size:11px!important;color:#95a3b7!important;text-transform:uppercase!important;letter-spacing:1.2px!important;text-align:center!important;margin:8px 0 0!important;transform:none!important}
${D} input{order:2;position:static!important;transform:none!important;width:100%!important;max-width:none!important;height:auto!important;min-height:48px!important;margin:0 0 6px!important;padding:0!important;border:0!important;background:transparent!important;color:#f3f7fc!important;-webkit-text-fill-color:#f3f7fc!important;text-align:center!important;font-size:clamp(34px,11vw,46px)!important;font-weight:800!important;line-height:1.05!important;box-shadow:none!important;font-variant-numeric:tabular-nums!important}
${D} input:focus{outline:2px solid ${ACC}!important;outline-offset:-4px!important;border-radius:10px!important}
${H} .forge-lb-bottom{grid-row:8;display:grid;grid-template-columns:72px minmax(0,1fr) 72px;gap:10px;align-items:center}
${H} .forge-lb-side{height:72px;border-radius:24px;border:1px solid #3a4556;background:#202a38;color:#f3f7fc;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;font-size:11px;font-weight:700;padding:0}
${H} .forge-lb-main{height:72px;border-radius:36px;border:0;background:${ACC};color:#142016;font-size:18px;font-weight:800;display:flex;align-items:center;justify-content:center;gap:8px;padding:0 10px;box-shadow:0 10px 24px rgba(169,242,103,.14);min-width:0}
${H} .forge-lb-main span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
${H} .forge-lb-main:disabled{opacity:.55}
${H} button:focus-visible{outline:2px solid ${ACC}!important;outline-offset:2px!important}
body.forge-layout-b.forge-compact-typing #workout.forge-lb-live #forgePremiumShell.forge-b-shell .forge-b-media{display:none!important}
body.forge-layout-b.forge-compact-typing #workout.forge-lb-live.forge-premium-layout #forgePremiumShell.forge-b-shell.forge-b-shell{grid-template-rows:46px 0 50px 0 auto 0 minmax(178px,1fr) 74px!important}
body.forge-layout-b.forge-compact-typing #workout.forge-lb-live .forge-lb-acts{display:none!important}
/* Satzpause */
${H} .forge-lb-rest{position:absolute;inset:0;z-index:20;display:none;flex-direction:column;background:#0b1018;padding:16px 16px 10px;box-sizing:border-box}
${S}.forge-lb-resting:not(.forge-lb-rest-min) #forgePremiumShell.forge-b-shell .forge-lb-rest{display:flex;animation:forgeLbRestIn .22s ease-out both}
${H} .forge-lb-rest-check{position:relative;width:36px;height:36px;flex:0 0 36px;border-radius:18px;background:${ACC};color:#142016;display:flex;align-items:center;justify-content:center;animation:forgeLbPopIn .45s .05s cubic-bezier(.3,1.6,.5,1) both}
${H} .forge-lb-rest-check svg{width:20px;height:20px}
${H} .forge-lb-rest-kick{display:flex;align-items:center;gap:10px}
@media (max-height:720px){${H} .forge-lb-rest-check{width:26px;height:26px;flex-basis:26px}${H} .forge-lb-rest-check svg{width:15px;height:15px}}
@media (max-height:700px){${H} .forge-lb-rest-kick{display:none}}
${H} .forge-lb-rest-check svg path{stroke-dasharray:24;stroke-dashoffset:24;animation:forgeLbDraw .3s .2s ease-out forwards}
${H} .forge-lb-rest-check::after{content:"";position:absolute;inset:0;border-radius:50%;border:2px solid ${ACC};opacity:0;animation:forgeLbRing2 .6s .15s ease-out}
${H} .forge-lb-rest-bar{height:6px;border-radius:3px;background:#202a38;margin:10px 6px 0;overflow:hidden}
${H} .forge-lb-rest-bar i{display:block;height:100%;border-radius:3px;background:${ACC};transform-origin:left;transform:scaleX(var(--to,0));animation:forgeLbGrow .6s .3s cubic-bezier(.2,.8,.2,1) both}
@keyframes forgeLbRestIn{from{opacity:.6}to{opacity:1}}
@keyframes forgeLbPopIn{0%{transform:scale(.4);opacity:0}60%{transform:scale(1.08);opacity:1}100%{transform:scale(1)}}
@keyframes forgeLbRing2{0%{transform:scale(1);opacity:.9}100%{transform:scale(2);opacity:0}}
@keyframes forgeLbGrow{from{transform:scaleX(var(--from,0))}to{transform:scaleX(var(--to,0))}}
@media (prefers-reduced-motion:reduce){${S} .forge-lb-rest,${H} .forge-lb-rest-check,${H} .forge-lb-rest-check svg path,${H} .forge-lb-rest-bar i{animation:none!important}${H} .forge-lb-rest-check svg path{stroke-dashoffset:0}${H} .forge-lb-rest-check::after{display:none}}
${H} .forge-lb-rest-head{display:flex;justify-content:space-between;gap:10px;font-size:13px;color:#95a3b7;padding:6px 6px 0}
${H} .forge-lb-rest-mid{flex:1;min-height:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px}
${H} .forge-lb-rest-kicker{font-size:13px;color:${ACC};font-weight:700;text-transform:uppercase;letter-spacing:2px}
${H} .forge-lb-ring{position:relative;width:min(240px,62vw);aspect-ratio:1}
${H} .forge-lb-ring svg{width:100%;height:100%;display:block}
${H} .forge-lb-ring-txt{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center}
${H} .forge-lb-ring-txt b{font-size:clamp(46px,15vw,62px);font-weight:800;line-height:1;font-variant-numeric:tabular-nums;color:#f3f7fc}
${H} .forge-lb-ring-txt span{font-size:14px;color:#95a3b7;margin-top:6px}
${H} .forge-lb-rest-row{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}
/* #78: −15 / +15 direkt unter der Pausenuhr, gleich groß */
${H} .forge-lb-rest-adj{display:grid;grid-template-columns:1fr 1fr;gap:10px;width:min(300px,82vw)}
${H} .forge-lb-adj{height:52px;border-radius:26px;border:1.5px solid #9EFF00;background:#121925;color:#f3f7fc;font:800 17px/1 Inter,system-ui,sans-serif;touch-action:manipulation}
${H} .forge-lb-adj:active{background:rgba(158,255,0,.16)}
${H} .forge-lb-adj-note{min-height:16px;margin-top:-8px;font-size:12px;color:#c8f169;text-align:center}
#workout.forge-lb-rest-over .forge-lb-ring-txt b{color:#ffcf6b}
/* Ring, ±15 und Aktionen passen ohne Überlappen auf kleine Displays */
${H} .forge-lb-rest-mid{gap:12px}
${H} .forge-lb-ring{width:min(232px,60vw,31dvh)}
${H} .forge-lb-rest-row{flex-wrap:nowrap}
${H} .forge-lb-rest-row .forge-lb-pill{height:40px;padding:0 13px;font-size:13px;white-space:nowrap}
@media (max-height:700px){${H} .forge-lb-ring{width:min(200px,56vw,28dvh)}${H} .forge-lb-adj{height:46px}${H} .forge-lb-rest-mid{gap:9px}}
@media (max-height:620px){${H} .forge-lb-adj-note{display:none}${H} .forge-lb-ring{width:min(150px,26dvh)}${H} .forge-lb-adj{height:42px;font-size:15px}${H} .forge-lb-rest-mid{gap:7px}}
${H} .forge-lb-pill{height:48px;border-radius:24px;border:1px solid #293346;background:#171e2a;color:#f3f7fc;font-size:14px;font-weight:700;padding:0 18px;display:flex;align-items:center;gap:8px}
${H} .forge-lb-rest-foot{display:flex;flex-direction:column;gap:10px}
${H} .forge-lb-nextcard{background:#171e2a;border:1px solid #293346;border-radius:22px;padding:14px 16px}
${H} .forge-lb-nextcard small{display:block;font-size:12px;color:#95a3b7;text-transform:uppercase;letter-spacing:1.3px}
${H} .forge-lb-nextcard b{display:block;font-size:17px;font-weight:800;margin-top:4px;color:#f3f7fc}
${H} .forge-lb-rest-go{height:68px;border-radius:34px;border:0;background:${ACC};color:#142016;font-size:18px;font-weight:800}
${H} .forge-lb-rest-note{font-size:12px;color:#95a3b7;text-align:center}
${H} .forge-lb-cancel{height:34px;flex:0 0 auto;border-radius:17px;border:1px solid #3a2c33;background:transparent;color:#c9b3ba;font-size:12px;font-weight:700;padding:0 10px;display:flex;align-items:center;gap:4px}
${H} .forge-lb-cancel svg{width:12px;height:12px}
${H} .forge-lb-rest-cancel{align-self:center;min-height:40px;border:0;background:transparent;color:#a99ba2;font-size:13px;font-weight:600;text-decoration:underline;text-underline-offset:3px}
@media (max-height:720px){
 ${H}{grid-template-rows:42px minmax(96px,1fr) 46px auto auto 0px minmax(150px,1.2fr) 64px!important;row-gap:7px!important}
 ${H} .forge-lb-chip{height:44px}
 ${H} .forge-lb-side,${H} .forge-lb-main{height:62px}
 ${H} .forge-lb-info{padding:7px 10px}
 ${H} .forge-lb-acts>button{height:34px!important;border-radius:12px!important}
 ${H} #forgeBExerciseName{font-size:clamp(19px,5.6vw,23px)!important}
 ${H} #forgeBExerciseName.forge-lb-longname{font-size:clamp(16px,4.8vw,19px)!important}
}
@media (max-width:350px){
 ${H} .forge-lb-acts{gap:6px}
 ${H} .forge-lb-acts>button{font-size:11px!important;padding:0 4px!important;gap:3px!important;letter-spacing:-.01em}
 ${H} .forge-lb-acts>button svg{width:14px;height:14px}
}
@media (max-height:680px){
 /* sehr kleine Displays: Leiste unter den Satzkacheln bekommt ihren Platz, ohne dass Bild und Satzkacheln überlappen */
 ${H}{grid-template-rows:40px minmax(84px,1fr) 42px auto auto 0px minmax(150px,1.1fr) 56px!important;row-gap:6px!important}
 ${H} .forge-b-media{min-height:0!important}
 ${H} .forge-lb-chip{height:40px}
 ${H} .forge-lb-acts>button{height:32px!important}
 ${H} .forge-lb-side,${H} .forge-lb-main{height:54px}
 ${H} .forge-lb-target{margin-top:1px}
 ${H}.forge-v91-warming{grid-template-rows:40px minmax(60px,.5fr) 42px auto 0px 0px minmax(186px,1.5fr) 56px!important;row-gap:6px!important}
 ${H}.forge-v91-warming .forge-lb-acts>button{height:30px!important}
}

/* Übersicht: Abschluss-Aktionen */
body.forge-layout-b .forge-lb-ovfoot{display:none}
body.forge-layout-b #workout.forge-lb-live .forge-lb-ovfoot{display:flex;flex-direction:column;gap:10px;margin:14px 0 6px}
body.forge-layout-b .forge-lb-ovfoot p{margin:0;text-align:center;font-size:12px;color:#95a3b7}
body.forge-layout-b .forge-lb-ovfoot button{height:54px;border-radius:27px;font-size:16px;font-weight:700}
body.forge-layout-b .forge-lb-ovfoot .forge-lb-ov-cont{border:1px solid #3a4556;background:#171e2a;color:#f3f7fc}
body.forge-layout-b .forge-lb-ovfoot .forge-lb-ov-end{border:0;background:#f3f7fc;color:#0b1018;font-weight:800}
/* Training fertig */
.forge-lb-finish{position:fixed;inset:0;z-index:2147483000;background:#0b1018;color:#f3f7fc;display:flex;flex-direction:column;padding:calc(22px + env(safe-area-inset-top)) 16px calc(16px + env(safe-area-inset-bottom));box-sizing:border-box;overflow-y:auto;font-family:Inter,system-ui,sans-serif}
.forge-lb-finish .fin-body{flex:1;display:flex;flex-direction:column;gap:12px;max-width:560px;width:100%;margin:0 auto}
.forge-lb-finish .fin-hero{border-radius:28px;background:linear-gradient(160deg,#273d2d,#171e2a 65%);border:1px solid #405d39;padding:22px;display:flex;flex-direction:column;gap:16px}
.forge-lb-finish .fin-kick{font-size:13px;color:${ACC};font-weight:700;text-transform:uppercase;letter-spacing:1.5px}
.forge-lb-finish h2{margin:4px 0 0;font-size:28px;font-weight:800;line-height:1.1;color:#f3f7fc}
.forge-lb-finish .fin-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.forge-lb-finish .fin-stats b{display:block;font-size:24px;font-weight:800;font-variant-numeric:tabular-nums}
.forge-lb-finish .fin-stats span{font-size:12px;color:#c3cddb}
.forge-lb-finish .fin-card{background:#171e2a;border:1px solid #293346;border-radius:20px;padding:16px;display:flex;flex-direction:column;gap:10px}
.forge-lb-finish .fin-card small{font-size:12px;color:#95a3b7;text-transform:uppercase;letter-spacing:1.3px}
.forge-lb-finish .fin-row{display:flex;justify-content:space-between;gap:10px;font-size:15px}
.forge-lb-finish .fin-row em{font-style:normal;color:#95a3b7;white-space:nowrap}
.forge-lb-finish .fin-row em.up{color:${ACC};font-weight:700}
.forge-lb-finish .fin-best{display:flex;align-items:center;gap:12px;background:#1f2530;border:1px solid #6b5426;border-radius:20px;padding:14px 16px}
.forge-lb-finish .fin-best i{width:44px;height:44px;flex:0 0 44px;border-radius:14px;background:#2a2412;display:flex;align-items:center;justify-content:center}
.forge-lb-finish .fin-best b{display:block;font-size:15px;font-weight:800}
.forge-lb-finish .fin-best span{font-size:13px;color:#c3cddb}
.forge-lb-finish .fin-week{display:flex;align-items:center;justify-content:space-between;gap:10px;background:#171e2a;border:1px solid #293346;border-radius:20px;padding:14px 16px}
.forge-lb-finish .fin-week b{display:block;font-size:17px;font-weight:800;margin-top:2px}
.forge-lb-finish .fin-week span{font-size:12px;color:#95a3b7}
.forge-lb-finish .fin-bars{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}
.forge-lb-finish .fin-bars i{width:24px;height:8px;border-radius:4px;background:#293346;display:block}
.forge-lb-finish .fin-bars i.on{background:${ACC}}
.forge-lb-finish .fin-foot{display:flex;flex-direction:column;gap:8px;max-width:560px;width:100%;margin:14px auto 0}
.forge-lb-finish .fin-done{height:68px;border-radius:34px;border:0;background:${ACC};color:#142016;font-size:18px;font-weight:800}
.forge-lb-finish .fin-more{height:44px;border-radius:22px;border:0;background:transparent;color:#95a3b7;font-size:14px;font-weight:600}
.forge-lb-finish button:focus-visible{outline:2px solid ${ACC};outline-offset:2px}

/* Blätter: Technik, Training beenden */
.forge-lb-sheet-wrap{position:fixed;inset:0;z-index:2147482000;background:rgba(5,8,13,.72);display:flex;flex-direction:column;justify-content:flex-end;font-family:Inter,system-ui,sans-serif}
.forge-lb-sheet{background:#111723;color:#f3f7fc;border-top:1px solid #3a4556;border-radius:28px 28px 0 0;padding:10px 16px calc(22px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:12px;max-height:90vh;overflow-y:auto;box-sizing:border-box;max-width:560px;width:100%;margin:0 auto}
.forge-lb-handle{width:44px;height:5px;border-radius:3px;background:#3a4556;align-self:center;flex:0 0 5px}
.forge-lb-sheet-head{display:flex;justify-content:space-between;align-items:center;gap:10px}
.forge-lb-sheet-head small{display:block;font-size:13px;color:#95a3b7}
.forge-lb-sheet-head strong{display:block;font-size:24px;font-weight:800;line-height:1.15}
.forge-lb-x{width:44px;height:44px;flex:0 0 44px;border-radius:22px;border:1px solid #293346;background:#171e2a;color:#f3f7fc;display:flex;align-items:center;justify-content:center;padding:0}
.forge-lb-wsheet .forge-lb-tech-pics,.forge-lb-wsheet .forge-lb-tech-map{border-radius:18px;overflow:hidden;background:#0b1018;border:1px solid #293346}
.forge-lb-wsheet .forge-lb-tech-pics img,.forge-lb-wsheet .forge-lb-tech-map img{max-width:100%;height:auto;display:block}
.forge-lb-tcard{background:#171e2a;border:1px solid #293346;border-radius:18px;padding:14px 16px;display:flex;flex-direction:column;gap:9px;font-size:14px;line-height:1.45}
.forge-lb-tcard>small{font-size:12px;color:#95a3b7;text-transform:uppercase;letter-spacing:1.3px}
.forge-lb-tcard p{margin:0}
.forge-lb-step{display:flex;gap:10px}
.forge-lb-step b{color:${ACC};min-width:12px}
.forge-lb-tip{display:flex;gap:10px;align-items:flex-start;font-size:14px;line-height:1.4;background:#1a2a22;border:1px solid #405d39;border-radius:14px;padding:10px 12px}
.forge-lb-tip b{color:${ACC}}
.forge-lb-tnote{margin:0;font-size:15px;color:#c3cddb;line-height:1.45}
.forge-lb-tlink{color:#95a3b7;font-size:13px;text-align:center}
.forge-lb-tstats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;background:#171e2a;border:1px solid #293346;border-radius:18px;padding:14px}
.forge-lb-tstats b{display:block;font-size:20px;font-weight:800}
.forge-lb-tstats span{font-size:12px;color:#95a3b7}
.forge-lb-sheet-main{height:62px;border-radius:31px;border:0;background:${ACC};color:#142016;font-size:17px;font-weight:800;flex:0 0 auto}
.forge-lb-sheet-sec{height:54px;border-radius:27px;border:1px solid #3a4556;background:#171e2a;color:#f3f7fc;font-size:16px;font-weight:700;flex:0 0 auto}
.forge-lb-sheet-danger{height:54px;border-radius:27px;border:1px solid #6b2f3a;background:transparent;color:#ffb3bd;font-size:16px;font-weight:700;flex:0 0 auto}
.forge-lb-sheet-wrap.forge-lb-top-sheet{z-index:2147482600}
.forge-lb-rs-sec{display:flex;flex-direction:column;gap:8px;padding:12px 0;border-top:1px solid #222b38}
.forge-lb-rs-sec small{font-size:12px;color:#95a3b7;font-weight:700;letter-spacing:.04em;text-transform:uppercase}
.forge-lb-rs-row{display:flex;align-items:center;gap:8px}
.forge-lb-rs-row b{flex:1;text-align:center;font-size:26px;font-weight:800;font-variant-numeric:tabular-nums;color:#f3f7fc}
.forge-lb-rs-row button{min-width:56px;height:46px;border-radius:23px;border:1px solid #3a4556;background:#171e2a;color:#f3f7fc;font:inherit;font-size:15px;font-weight:700}
.forge-lb-rs-check{display:flex;align-items:center;gap:10px;font-size:14px;color:#c9d3df;min-height:44px}
.forge-lb-rs-check input{width:22px;height:22px;accent-color:${ACC}}
.forge-lb-sheet button:focus-visible,.forge-lb-sheet a:focus-visible{outline:2px solid ${ACC};outline-offset:2px}
/* Vor dem Start: Tagesform */
body.forge-layout-b .forge-lb-form[hidden]{display:none!important}
body.forge-layout-b .forge-lb-form{margin:12px 0 14px;display:flex;flex-direction:column;gap:10px}
body.forge-layout-b .forge-lb-form-card{border-radius:24px;background:linear-gradient(160deg,#273d2d,#171e2a 60%);border:1px solid #405d39;padding:18px 18px 16px}
body.forge-layout-b .forge-lb-form-card small{font-size:12px;color:${ACC};font-weight:700;text-transform:uppercase;letter-spacing:1.5px}
body.forge-layout-b .forge-lb-form-card strong{display:block;font-size:22px;font-weight:800;line-height:1.2;margin-top:4px;color:#f3f7fc}
body.forge-layout-b .forge-lb-form-card p{margin:4px 0 0;font-size:13px;color:#c3cddb;line-height:1.45}
body.forge-layout-b .forge-lb-form-row{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px}
body.forge-layout-b .forge-lb-form-row button{height:64px;border-radius:18px;border:1px solid #293346;background:#171e2a;color:#f3f7fc;font-size:24px;font-weight:800;padding:0}
body.forge-layout-b .forge-lb-form-row button[aria-pressed="true"]{border:2px solid ${ACC};background:#1a2a22}
body.forge-layout-b .forge-lb-form-scale{display:flex;justify-content:space-between;font-size:12px;color:#95a3b7;padding:0 4px}
`;

/* ---------- build ---------- */
let nodes=null;
function build(shell){
 const top=el('div','forge-lb-top');
 const list=el('button','forge-lb-round');list.type='button';list.innerHTML=SVG.list;list.setAttribute('aria-label','Alle Übungen anzeigen');
 list.addEventListener('click',()=>$('forgeCompactExercises')?.click());
 const segs=el('div','forge-lb-segs');segs.setAttribute('role','img');
 const clock=el('button','forge-lb-clock');clock.type='button';
 clock.append(el('i'),el('span','','0:00'));
 clock.addEventListener('click',()=>$('forgeLivePause')?.click());
 const cancel=el('button','forge-lb-cancel');cancel.type='button';
 cancel.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg><span>Abbrechen</span>';
 cancel.setAttribute('aria-label','Workout abbrechen');cancel.addEventListener('click',e=>{e.stopPropagation();confirmDiscard();});
 top.append(cancel,list,segs,clock);

 const tech=el('button','forge-lb-tech');tech.type='button';tech.innerHTML=SVG.up+'<span>Technik</span>';
 tech.setAttribute('aria-label','Technik und Muskeln anzeigen');
 tech.addEventListener('click',openTechnique);
 const target=el('div','forge-lb-target');

 const strip=el('div','forge-lb-strip');strip.setAttribute('role','group');strip.setAttribute('aria-label','Sätze dieser Übung');
 const info=el('div','forge-lb-info');

 const bottom=el('div','forge-lb-bottom');
 const prev=el('button','forge-lb-side');prev.type='button';prev.innerHTML=SVG.prev+'<span>Zurück</span>';prev.setAttribute('aria-label','Vorherige Übung');
 prev.addEventListener('click',()=>{if(!prev.disabled)goBack();});
 const swap=el('button','forge-lb-swapchip');swap.type='button';swap.innerHTML=SVG.swap+'<span>Tauschen</span>';swap.setAttribute('aria-label','Übung tauschen');
 swap.addEventListener('click',()=>{const f=focus();if(f)window.ForgeExerciseSwap?.openForSession?.(f.i);});
 // #118: Supersatz – spontan im Training koppeln (nur diese Einheit) oder bearbeiten
 const ss=el('button','forge-ss-chip');ss.type='button';ss.innerHTML='<span>⛓ Supersatz</span>';ss.setAttribute('aria-label','Supersatz erstellen');
 ss.addEventListener('click',()=>{const f=focus();const U=window.ForgeSupersetUI;if(!f||!U)return;const inf=U.liveInfo(f.i);if(inf)U.openManage(f.i);else U.openCreate(f.i);});
 const main=el('button','forge-lb-main');main.type='button';main.innerHTML=SVG.check+'<span>Satz fertig</span>';
 main.addEventListener('click',()=>{fxPop(main);if(main.dataset.mode==='save'){saveAndFinish();return;}if(main.dataset.mode==='zk'){startCircuit();return;}const warm=$('forgePremiumShell')?.classList.contains('forge-v91-warming');(warm?$('forgeV91WarmDone'):document.querySelector('#forgeQuickWorkout .forge-primary-action'))?.click();});
 const next=el('button','forge-lb-side');next.type='button';next.innerHTML=SVG.next+'<span>Nächste</span>';
 next.addEventListener('click',()=>{
  if(next.dataset.mode==='finish'){confirmFinish();return;}
  heroArrow(1);
 });
 bottom.append(prev,main,next);

 const acts=el('div','forge-lb-acts');acts.setAttribute('role','group');acts.setAttribute('aria-label','Übungsaktionen');acts.append(ss,swap,tech);
 const rest=buildRest();
 shell.append(top,strip,acts,info,bottom,rest.root);
 nodes={shell,top,segs,clock,clockText:clock.querySelector('span'),tech,target,strip,acts,info,bottom,swap,ss,prev,main,mainText:main.querySelector('span'),next,nextText:next.querySelector('span'),rest};
 placeHeroExtras();
 bindSwipe(shell);
}
function placeHeroExtras(){
 const media=nodes.shell.querySelector('.forge-b-media');
 // Aktionen liegen in der eigenen Leiste unter den Satzkacheln (nicht auf dem Übungsbild)
 if(nodes.acts&&[nodes.ss,nodes.swap,nodes.tech].some(b=>b&&b.parentNode!==nodes.acts))nodes.acts.append(...[nodes.ss,nodes.swap,nodes.tech].filter(Boolean));
 const stack=nodes.shell.querySelector('.forge-b-title-stack');
 if(stack&&nodes.target.parentNode!==stack)stack.append(nodes.target);
}
function buildRest(){
 const root=el('div','forge-lb-rest');root.setAttribute('role','region');root.setAttribute('aria-label','Satzpause');
 const head=el('div','forge-lb-rest-head');const saved=el('span');const net=el('span');
 const check=el('i','forge-lb-rest-check');check.innerHTML=SVG.check;check.setAttribute('aria-hidden','true');
 head.append(saved,net);
 const bar=el('div','forge-lb-rest-bar');bar.setAttribute('role','progressbar');bar.setAttribute('aria-valuemin','0');bar.setAttribute('aria-valuemax','100');const fill=el('i');bar.append(fill);
 const mid=el('div','forge-lb-rest-mid');
 const kicker=el('div','forge-lb-rest-kicker','Satzpause');
 const ring=el('div','forge-lb-ring');
 ring.innerHTML='<svg viewBox="0 0 260 260" aria-hidden="true"><circle cx="130" cy="130" r="116" fill="none" stroke="#202a38" stroke-width="14"/><circle class="forge-lb-arc" cx="130" cy="130" r="116" fill="none" stroke="'+ACC+'" stroke-width="14" stroke-linecap="round" stroke-dasharray="729" stroke-dashoffset="0" transform="rotate(-90 130 130)"/></svg>';
 const txt=el('div','forge-lb-ring-txt');const big=el('b','','0:00');const of=el('span','','');txt.append(big,of);ring.append(txt);
 const row=el('div','forge-lb-rest-row');
 // #78: −15 / +15 direkt unter der Pausenuhr – ändert die laufende Pause und merkt sie für diese Übung
 const adj=el('div','forge-lb-rest-adj');
 const m15=el('button','forge-lb-adj','−15 Sek.');m15.type='button';m15.setAttribute('aria-label','Pause 15 Sekunden kürzer');
 const p15=el('button','forge-lb-adj','+15 Sek.');p15.type='button';p15.setAttribute('aria-label','Pause 15 Sekunden länger');
 m15.addEventListener('click',()=>{restStep(-15);setTimeout(tick,0);});p15.addEventListener('click',()=>{restStep(15);setTimeout(tick,0);});
 adj.append(m15,p15);
 const adjNote=el('div','forge-lb-adj-note','');adjNote.setAttribute('aria-live','polite');
 const pause=el('button','forge-lb-pill');pause.type='button';pause.innerHTML=SVG.pause+'<span>Training pausieren</span>';
 pause.addEventListener('click',()=>$('forgeLivePause')?.click());
 const adjust=el('button','forge-lb-pill','Pause anpassen');adjust.type='button';
 adjust.setAttribute('aria-label','Pausenzeiten anpassen');
 adjust.addEventListener('click',openRestEditor);
 row.append(pause,adjust);
 const kick=el('div','forge-lb-rest-kick');kick.append(check,kicker);
 mid.append(kick,ring,adj,adjNote,row);
 const foot=el('div','forge-lb-rest-foot');
 const card=el('div','forge-lb-nextcard');const cs=el('small','','Als Nächstes');const cb=el('b','','');card.append(cs,cb);
 const go=el('button','forge-lb-rest-go','Zum nächsten Satz');go.type='button';
 go.addEventListener('click',()=>{if(typeof window.forge130RestSkip==='function')window.forge130RestSkip();setTimeout(tick,0);});
 const note=el('div','forge-lb-rest-note','Automatische Satzpause · Dauer in den Einstellungen');
 const quit=el('button','forge-lb-rest-cancel','Workout abbrechen');quit.type='button';quit.addEventListener('click',e=>{e.stopPropagation();confirmDiscard();});
 foot.append(card,go,quit); // Hinweis „Dauer in den Einstellungen“ entfällt: Pause wird jetzt direkt per ±15 pro Übung eingestellt
 root.append(head,bar,mid,foot);
 return {root,bar,fill,barTo:null,saved,net,big,of,adjNote,arc:ring.querySelector('.forge-lb-arc'),ring,pauseText:pause.querySelector('span'),nextText:cb,total:0,last:null};
}

/* ---------- actions ---------- */
function heroArrow(dir){
 const b=document.querySelectorAll('#forgePremiumShell .forge-b-media-arrows button')[dir<0?0:1];
 if(b)b.click();
}
/* Previous exercise, landing on its first open set (not on its last set). */
function goBack(){
 const before=focus();heroArrow(-1);
 setTimeout(()=>{
  const f=focus(),s=live(),p=plan();if(!f||!s||!p||(before&&f.i===before.i))return;
  const draft=s.workoutDraft&&String(s.workoutDraft.planId)===String(p.id)?s.workoutDraft:null;
  const sets=draft?.exercises?.[f.i]?.sets||[];if(!sets.length)return;
  let t=sets.findIndex(x=>!(x&&x.done));if(t<0)t=sets.length-1;
  if(t!==f.j)stepTo(t);
  try{renderLive();}catch(e){}
 },0);
}
function openOverview(){$('forgeCompactExercises')?.click();}
/* ---------- Blätter: Technik (B2-5) und Training beenden (N5) ---------- */
let sheetWrap=null;
function closeSheet(){if(sheetWrap){sheetWrap.remove();sheetWrap=null;document.removeEventListener('keydown',sheetKey,true);}}
function sheetKey(e){if(e.key==='Escape'){e.preventDefault();closeSheet();}}
function openSheet(label,build){
 closeSheet();
 const wrap=el('div','forge-lb-sheet-wrap');
 const s=el('div','forge-lb-sheet forge-lb-wsheet');s.setAttribute('role','dialog');s.setAttribute('aria-modal','true');s.setAttribute('aria-label',label);
 s.append(el('div','forge-lb-handle'));
 build(s);
 wrap.append(s);wrap.addEventListener('click',e=>{if(e.target===wrap)closeSheet();});
 document.body.append(wrap);sheetWrap=wrap;document.addEventListener('keydown',sheetKey,true);
 s.querySelector('button')?.focus({preventScroll:true});
 return s;
}
function sheetHead(kicker,title,closeLabel){
 const h=el('div','forge-lb-sheet-head');const t=el('div');t.append(el('small','',kicker),el('strong','',title));
 const x=el('button','forge-lb-x');x.type='button';x.setAttribute('aria-label',closeLabel);
 x.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
 x.addEventListener('click',closeSheet);h.append(t,x);return h;
}
function technique(name){
 let guide=null;try{guide=typeof FORGE_STRENGTH_GUIDES!=='undefined'?FORGE_STRENGTH_GUIDES[name]:null;}catch(e){}
 let pics='';try{pics=typeof window.forgePublicExercisePictures==='function'?window.forgePublicExercisePictures(name):'';}catch(e){}
 let map='';try{map=typeof window.forgeMuscleMap==='function'?window.forgeMuscleMap(name):'';}catch(e){}
 return {guide:Array.isArray(guide)?guide:null,pics:String(pics||''),map:String(map||'')};
}
function openTechnique(){
 const s=live();const f=focus();if(!s)return;
 const ex=s.workoutDraft?.exercises?.[f?f.i:0];const name=ex?.name||'Übung';
 const t=technique(name);
 openSheet('Technik: '+name,sh=>{
  sh.append(sheetHead('Technik',name,'Zurück zum Satz'));
  if(t.pics){const box=el('div','forge-lb-tech-pics');box.innerHTML=t.pics;sh.append(box);}
  if(t.map){const box=el('div','forge-lb-tech-map');box.innerHTML=t.map;sh.append(box);}
  if(t.guide){
   const tr=el('div','forge-lb-tcard');tr.append(el('small','','Trainiert'),el('p','',t.guide[0]||''));sh.append(tr);
   const how=el('div','forge-lb-tcard');how.append(el('small','','Ausführung'));
   t.guide.slice(1,4).forEach((x,k)=>{const r=el('div','forge-lb-step');r.append(el('b','',String(k+1)),el('span','',x));how.append(r);});
   sh.append(how);
   if(t.guide[4]){const tip=el('div','forge-lb-tip');tip.append(el('b','','Tipp'),el('span','',t.guide[4]));sh.append(tip);}
  }else{
   sh.append(el('p','forge-lb-tnote','Für diese Übung liegt noch keine geprüfte Einzelanleitung vor.'));
  }
  const yt=el('a','forge-lb-tlink','Videoanleitungen suchen ↗');yt.href='https://www.youtube.com/results?search_query='+encodeURIComponent(name+' Übung richtige Ausführung Anfänger deutsch');yt.target='_blank';yt.rel='noopener noreferrer';
  sh.append(yt);
  const back=el('button','forge-lb-sheet-main','Zurück zum Satz');back.type='button';back.addEventListener('click',closeSheet);sh.append(back);
 });
}
function workoutStats(){
 const s=live();const d=s?.workoutDraft;const ex=d?.exercises||[];
 let done=0,total=0,vol=0;
 for(const e of ex)for(const x of e.sets||[]){total++;if(x&&x.done){done++;vol+=(Number(String(x.kg||'').replace(',','.'))||0)*(Number(x.reps)||0);}}
 const sec=parseClock($('workoutDigitalClock')?.textContent||'')||0;
 return {done,total,vol:Math.round(vol),minutes:Math.max(0,Math.round(sec/60))};
}

/* ---------- #107 gespeicherter Zirkel als Übung im Krafttraining ---------- */
const ZK_PREFIX='Zirkel: ';
function circuitName(name){const m=/^Zirkel:\s*(.+)$/.exec(String(name||''));return m?m[1].trim():'';}
const zkManual={};
function zkPanel(){
 let pn=nodes.zk;const host=nodes.shell.querySelector('.forge-b-set-panel');
 if(!pn){pn=el('div','forge-lb-zkpanel');nodes.zk=pn;}
 if(host&&pn.parentElement!==host)host.prepend(pn);
 return pn;
}
function renderCircuit(p,draft,i,cur,allDone){
 const name=circuitName(cur.name||(p.ex&&p.ex[i]&&p.ex[i].name));
 const open=(cur.sets||[]).some(x=>x&&!x.done);
 const key=p.id+'|'+i;
 const on=!!name&&open&&!allDone&&!zkManual[key]&&!nodes.shell.classList.contains('forge-v91-warming');
 nodes.shell.classList.toggle('forge-lb-zk',on);
 if(!on){if(nodes.main.dataset.mode==='zk')nodes.main.dataset.mode='set';return;}
 const C=window.ForgeCircuits,c=C&&C.byName?C.byName(name):null;
 const pn=zkPanel();const sig=name+'|'+(c?c.id+'|'+c.rounds+'|'+c.items+'|'+c.seconds:'x');
 if(pn.dataset.sig!==sig){
  pn.dataset.sig=sig;pn.replaceChildren();
  pn.append(el('small','','Zirkel im Krafttraining'),el('b','',name));
  if(c){
   pn.append(el('span','',c.items+' '+(c.items===1?'Übung':'Übungen')+' · '+c.rounds+' '+(c.rounds===1?'Runde':'Runden')+' · ca. '+Math.max(1,Math.round(c.seconds/60))+' Min.'));
   pn.append(el('p','','Läuft am Stück mit Wechselpausen. Danach geht es hier mit der nächsten Übung weiter – alles zählt als ein Training.'));
  }else{
   pn.classList.add('missing');
   pn.append(el('p','','Dieser Zirkel wurde umbenannt, archiviert oder gelöscht. Tausche die Übung über „Tauschen“ oder trage sie wie eine normale Übung ein.'));
   const man=el('button','forge-lb-zk-man','Als normale Übung eintragen');man.type='button';man.addEventListener('click',()=>{zkManual[key]=true;renderLive();});pn.append(man);
  }
 }
 pn.classList.toggle('missing',!c);
 nodes.main.dataset.mode=c?'zk':'set';
 setText(nodes.mainText,c?'Zirkel starten':'Satz fertig');
 nodes.main.disabled=!c;
}
function startCircuit(){
 const s=live(),p=plan(),f=focus();if(!s||!p||!f)return;
 const d=s.workoutDraft;const name=circuitName(d&&d.exercises&&d.exercises[f.i]&&d.exercises[f.i].name||p.ex[f.i]&&p.ex[f.i].name);
 const C=window.ForgeCircuits,c=C&&C.byName?C.byName(name):null;if(!c)return;
 C.startEmbedded(c.id,{planId:p.id,exIndex:f.i});
}
/* Rückmeldung des Zirkel-Players: erledigte Runden = erledigte Sätze dieser Position, genau ein Training. */
window.ForgeLayoutBCircuitDone=function(ctx,res){
 const s=live(),p=plan();if(!s||!p||String(p.id)!==String(ctx.planId)||!res)return;
 const i=Number(ctx.exIndex),box=$('workoutExercises');if(!box||!Number.isInteger(i))return;
 const n=Number(res.completedRounds)||0;if(!n)return;
 const rows=(p.ex[i]&&Number(p.ex[i].sets))||0;
 const per=Math.round((Number(res.durationMs)||0)/1000/Math.max(1,res.rounds));
 const upto=n>=res.rounds?rows:Math.min(rows,n);
 for(let j=0;j<upto;j++){
  const q=k=>box.querySelector('[data-ex="'+i+'"][data-set="'+j+'"][data-field="'+k+'"]');
  if(q('reps')&&!q('done')?.checked)q('reps').value=String(per||'');
  if(q('done'))q('done').checked=true;
 }
 try{if(typeof window.forgeSaveWorkoutDraft==='function')window.forgeSaveWorkoutDraft();}catch(e){console.error(e);}
 const d=s.workoutDraft;if(d&&d.exercises&&d.exercises[i]){d.exercises[i].circuitLog={...res,at:new Date().toISOString()};}
 try{if(typeof window.forge130NextPending==='function')s.activeWorkout.focus=window.forge130NextPending(p);}catch(e){}
 s.forgeRest=null;
 try{if(typeof save==='function')save();}catch(e){}
 try{if(typeof window.renderWorkout==='function')window.renderWorkout();}catch(e){}
 renderLive();
};
function allSetsDone(draft){const ex=(draft&&draft.exercises)||[];let total=0;for(const e of ex)for(const x of (e&&e.sets)||[]){total++;if(!x||!x.done)return false;}return total>0;}
let saving=0;
function saveAndFinish(){
 if(saving&&Date.now()-saving<4000)return;            // Doppeltipp-Schutz: nur ein Verlauf-Eintrag
 const st=typeof state!=='undefined'?state:null;if(!st||!st.activeWorkout)return;
 const btn=$('saveWorkout');if(!btn){confirmFinish();return;}
 saving=Date.now();if(nodes&&nodes.main)nodes.main.disabled=true;
 try{$('workoutExercises')?.closest('details')?.removeAttribute('open');btn.click();}catch(e){console.error(e);}
 setTimeout(()=>{saving=0;if(nodes&&nodes.main)nodes.main.disabled=false;},4000);
}
/* #78: laufende Pause ±15 s, ohne Neustart; neue Dauer gilt dauerhaft für die Planübung.
 * Bei nur für heute getauschter Übung bleibt die Änderung in dieser Einheit (Plan-Übung wäre eine andere). */
let restTap=0;
function restStep(d){
 const st=live();if(!st||!st.forgeRest)return null;
 if(Date.now()-restTap<180)return null;restTap=Date.now();
 const before=Number(st.forgeRest.seconds)||0;
 const n=adjustRest(st.forgeRest,d,Date.now(),st.activeWorkout.forgePausedAt);delete n.left;
 const total=Math.max(15,Math.min(600,(before||0)+d));n.seconds=total;
 st.forgeRest=n;
 const p=plan(),f=focus();
 const i=Number.isInteger(n.i)?n.i:(f?f.i:-1);
 const draft=st.workoutDraft&&p&&String(st.workoutDraft.planId)===String(p.id)?st.workoutDraft:null;
 let where='';
 if(p&&p.ex&&p.ex[i]){
  const dn=draft&&draft.exercises&&draft.exercises[i]&&draft.exercises[i].name,pn=p.ex[i].name;
  if(!dn||dn===pn){p.ex[i].rest=total;if(draft&&draft.restOverride&&typeof draft.restOverride==='object')delete draft.restOverride[i];where=pn;}
  else{if(draft){draft.restOverride=draft.restOverride&&typeof draft.restOverride==='object'?draft.restOverride:{};draft.restOverride[i]=total;}where=dn+' (nur heute)';}
 }
 try{save();}catch(e){}
 try{if(typeof forge130RenderRest==='function')forge130RenderRest();}catch(e){}
 if(nodes&&nodes.rest){nodes.rest.total=total;setText(nodes.rest.adjNote,where?'Pause für '+where+': '+formatShort(total)+' · gemerkt':'');}
 return total;
}
function confirmFinish(){
 const st=workoutStats();
 openSheet('Training beenden?',sh=>{
  const h=el('div','forge-lb-sheet-head');const t=el('div');t.append(el('strong','','Training beenden?'));h.append(t);sh.append(h);
  sh.append(el('p','forge-lb-tnote',st.done<st.total?'Du hast '+st.done+' von '+st.total+' Sätzen erledigt. Offene Sätze werden nicht gespeichert.':'Alle '+st.total+' Sätze erledigt. Stark!'));
  const g=el('div','forge-lb-tstats');
  for(const [v,l] of [[String(st.minutes),st.minutes===1?'Minute':'Minuten'],[String(st.done),'Sätze'],[st.vol.toLocaleString('de-DE'),'kg Volumen']]){const c=el('div');c.append(el('b','',v),el('span','',l));g.append(c);}
  sh.append(g);
  const ok=el('button','forge-lb-sheet-main','Beenden & speichern');ok.type='button';
  ok.addEventListener('click',()=>{closeSheet();$('workoutExercises')?.closest('details')?.removeAttribute('open');$('saveWorkout')?.click();});
  const cont=el('button','forge-lb-sheet-sec','Weiter trainieren');cont.type='button';cont.addEventListener('click',closeSheet);
  sh.append(ok,cont);
 });
}
/* ---------- #74 Workout verwerfen ---------- */
function confirmDiscard(){
 const st=typeof state!=='undefined'?state:null;if(!st||!st.activeWorkout)return;
 const sh=openSheet('Workout wirklich verwerfen?',sh=>{
  const h=el('div','forge-lb-sheet-head');const t=el('div');t.append(el('strong','','Workout wirklich verwerfen?'));h.append(t);sh.append(h);
  sh.append(el('p','forge-lb-tnote','Dieses Training wird nicht gespeichert. Alle bisher erfassten Sätze und Zeiten dieser Einheit gehen verloren.'));
  const cont=el('button','forge-lb-sheet-main','Weiter trainieren');cont.type='button';cont.addEventListener('click',closeSheet);
  const drop=el('button','forge-lb-sheet-danger','Workout endgültig verwerfen');drop.type='button';
  // Schutz vor Geister-/Doppeltipps: erst nach kurzer Zeit scharf, nur echte Klicks auf genau diese Taste
  drop.disabled=true;setTimeout(()=>{drop.disabled=false;},450);
  drop.addEventListener('click',e=>{e.stopPropagation();if(drop.disabled)return;closeSheet();discardWorkout();});
  sh.append(cont,drop);
 });
 sheetWrap?.classList.add('forge-lb-top-sheet');
 sh?.querySelector('.forge-lb-sheet-main')?.focus({preventScroll:true});
}
function discardWorkout(){
 const st=typeof state!=='undefined'?state:null;if(!st||!st.activeWorkout)return false;
 const before=Array.isArray(st.workouts)?st.workouts.length:0;
 window.__forgeDiscardConfirmedAt=Date.now();   // #74: bewusst bestätigt – keine Wiederherstellung anbieten
 try{localStorage.removeItem('forge-session-rescue-v1');}catch(e){}
 discardSession(st);
 try{if(typeof save==='function')save();}catch(e){console.error('FORGE Workout verwerfen',e);}
 if((st.workouts||[]).length!==before)console.error('FORGE: Verwerfen hat die Historie verändert');
 document.querySelectorAll('.forge-lb-wu').forEach(n=>n.remove());document.body.classList.remove('forge-lb-wu-open');
 try{if(typeof forge130RenderRest==='function')forge130RenderRest();}catch(e){}
 try{if(typeof window.render==='function')window.render();}catch(e){}
 try{if(typeof go==='function')go('workout');}catch(e){}
 try{window.dispatchEvent(new CustomEvent('forge:workout-discarded'));}catch(e){}
 return true;
}
window.ForgeLayoutBDiscardWorkout=confirmDiscard;
/* ---------- #78 Pausenzeiten im laufenden Training ---------- */
function openRestEditor(){
 const st=typeof state!=='undefined'?state:null;if(!st||!st.activeWorkout)return;
 const R=window.ForgeLayoutBRest;const p=plan();const f=focus();
 const draft=st.workoutDraft&&st.workoutDraft.planId===st.activeWorkout.planId?st.workoutDraft:null;
 const i=st.forgeRest&&Number.isInteger(st.forgeRest.i)?st.forgeRest.i:(f?f.i:0);
 const name=(draft?.exercises?.[i]?.name)||(p?.ex?.[i]?.name)||'Übung';
 const def=()=>{try{return Number(forge130Settings().restSeconds)||90;}catch(e){return 90;}};
 const clk=sec=>R?R.clock(sec):String(sec);
 let tick=null;
 openSheet('Pausenzeiten anpassen',sh=>{
  sh.append(sheetHead('Laufendes Training','Pausenzeiten anpassen','Schließen'));
  // 1) aktuelle Pause
  if(st.forgeRest){
   const sec=el('div','forge-lb-rs-sec');sec.append(el('small','','Aktuelle Pause'));
   const row=el('div','forge-lb-rs-row');const big=el('b','');
   const show=()=>{const base=st.activeWorkout?.forgePausedAt||Date.now();big.textContent=clk(Math.max(0,Math.ceil(((st.forgeRest?.endAt||base)-base)/1000)));};
   const mk=(txt,d)=>{const b=el('button','',txt);b.type='button';b.setAttribute('aria-label','Restpause '+(d>0?'um ':'um minus ')+Math.abs(d)+' Sekunden ändern');
    b.addEventListener('click',()=>{if(!st.forgeRest)return;const n=adjustRest(st.forgeRest,d,Date.now(),st.activeWorkout?.forgePausedAt);
     if(n.left<=0){if(typeof window.forge130RestSkip==='function')window.forge130RestSkip();closeSheet();return;}
     delete n.left;st.forgeRest=n;try{save();}catch(e){}try{forge130RenderRest();}catch(e){}show();});return b;};
   row.append(mk('−30',-30),mk('−15',-15),big,mk('+15',15),mk('+30',30));sec.append(row);sh.append(sec);show();
   tick=setInterval(()=>{if(!sh.isConnected){clearInterval(tick);return;}show();},500);
  }
  // 2) nächste Pausen dieser Übung (nur dieses Training, optional dauerhaft)
  if(R&&draft){
   const sec=el('div','forge-lb-rs-sec');sec.append(el('small','','Nächste Pausen · '+name));
   draft.restOverride=draft.restOverride&&typeof draft.restOverride==='object'?draft.restOverride:{};
   const cur=()=>R.valid(draft.restOverride[i])?Number(draft.restOverride[i]):(R.restFor(p,i)||0);
   const row=el('div','forge-lb-rs-row');const val=el('b','');
   const show=()=>{val.textContent=R.label(cur(),def());};
   const set=dir=>{const n=R.step(cur(),dir,def());draft.restOverride[i]=n||def();
     if(keep.checked&&p&&p.ex&&p.ex[i]){if(n)p.ex[i].rest=n;else delete p.ex[i].rest;}
     try{save();}catch(e){}show();};
   const minus=el('button','','−');minus.type='button';minus.setAttribute('aria-label','Kürzere Pause');minus.addEventListener('click',()=>set(-1));
   const plus=el('button','','+');plus.type='button';plus.setAttribute('aria-label','Längere Pause');plus.addEventListener('click',()=>set(1));
   row.append(minus,val,plus);sec.append(row);
   const lab=el('label','forge-lb-rs-check');const keep=el('input');keep.type='checkbox';
   lab.append(keep,el('span','','Auch dauerhaft im Plan speichern'));
   keep.addEventListener('change',()=>{if(keep.checked&&p&&p.ex&&p.ex[i]){const v=cur();if(R.valid(v)&&v!==def())p.ex[i].rest=v;else delete p.ex[i].rest;try{save();}catch(e){}}});
   sec.append(lab);sh.append(sec);show();
  }
  // 3) Standardpause (Einstellungen)
  if(typeof forge130SetRestDuration==='function'){
   const sec=el('div','forge-lb-rs-sec');sec.append(el('small','','Standardpause für alle Übungen'));
   const row=el('div','forge-lb-rs-row');const val=el('b','');
   const show=()=>{val.textContent=clk(def());};
   const set=dir=>{const list=[45,60,90,120,180];const c=def();
     let n=dir>0?list.find(v=>v>c):list.slice().reverse().find(v=>v<c);if(n===undefined)n=c;
     try{forge130SetRestDuration(n);}catch(e){}show();};
   const minus=el('button','','−');minus.type='button';minus.setAttribute('aria-label','Standardpause kürzer');minus.addEventListener('click',()=>set(-1));
   const plus=el('button','','+');plus.type='button';plus.setAttribute('aria-label','Standardpause länger');plus.addEventListener('click',()=>set(1));
   row.append(minus,val,plus);sec.append(row);sh.append(sec);show();
  }
  const ok=el('button','forge-lb-sheet-main','Fertig');ok.type='button';ok.addEventListener('click',closeSheet);sh.append(ok);
 });
}
window.ForgeLayoutBRestEditor=openRestEditor;
function stepTo(targetJ){
 const p=plan(),nav=window.forge130FocusNavigate;
 const f=focus();if(!p||!f||typeof nav!=='function')return;
 const dir=targetJ>f.j?1:-1;
 for(let k=0;k<40;k++){
  const now=focus();if(!now||now.i!==f.i||now.j===targetJ)break;
  nav(dir);
 }
}
function bindSwipe(shell){
 let t=null;
 shell.addEventListener('touchstart',e=>{
  const media=e.target.closest&&e.target.closest('.forge-b-media,.forge-lb-top');
  if(!media||e.touches.length!==1||e.target.closest('button,input')){t=null;return;}
  t={x:e.touches[0].clientX,y:e.touches[0].clientY,at:Date.now()};
 },{passive:true});
 shell.addEventListener('touchend',e=>{
  if(!t)return;const s=t;t=null;const c=e.changedTouches[0];if(!c)return;
  const dx=c.clientX-s.x,dy=c.clientY-s.y;
  if(Math.abs(dx)>60&&Math.abs(dx)>Math.abs(dy)*1.5&&Date.now()-s.at<700)(dx<0?heroArrow(1):goBack());
 },{passive:true});
}

/* ---------- render ---------- */
let lastKey='';
let lastDone=null;
function reducedMotion(){try{return window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;}catch(e){return false;}}
function fxPop(b){
 if(!b)return;b.classList.remove('fx-pop');void b.offsetWidth;b.classList.add('fx-pop');
 clearTimeout(b._fx);b._fx=setTimeout(()=>b.classList.remove('fx-pop'),600);
 if(!reducedMotion())try{navigator.vibrate&&navigator.vibrate(12);}catch(e){}
}
function fxMark(b){b.classList.add('fx-done');setTimeout(()=>b.classList.remove('fx-done'),600);}
function renderLive(){
 const s=live(),p=plan(),f=focus();
 if(!s||!p||!nodes)return;
 placeHeroExtras();
 {const nm=document.getElementById('forgeBExerciseName');if(nm){const long=(nm.textContent||'').trim().length>22;if(nm.classList.contains('forge-lb-longname')!==long)nm.classList.toggle('forge-lb-longname',long);}}
 const draft=s.workoutDraft&&String(s.workoutDraft.planId)===String(p.id)?s.workoutDraft:null;
 const ex=draft?.exercises||[];
 const i=f?f.i:0,j=f?f.j:-1,cur=ex[i]||{},sets=cur.sets||[];
 // progress segments (plan order as shown by the core)
 const order=typeof window.forge142Order==='function'?window.forge142Order(p):ex.map((_,k)=>k);
 const st=exerciseStates(draft,i);
 const prog=exerciseProgress(draft);
 const segKey=order.join(',');
 if(nodes.segs.dataset.key!==segKey||nodes.segs.children.length!==order.length){
  nodes.segs.dataset.key=segKey;nodes.segs.replaceChildren(...order.map(()=>{const x=el('span');x.append(el('i'));return x;}));
 }
 order.forEach((k,n)=>{const x=nodes.segs.children[n];if(!x)return;const c=st[k]||'open';if(x.className!==c)x.className=c;const w=Math.round((prog[k]||0)*100)+'%';const fill=x.firstChild;if(fill&&fill.style.width!==w)fill.style.width=w;});
 const allSets=ex.reduce((a,e)=>a+((e&&e.sets)||[]).length,0),doneSets=ex.reduce((a,e)=>a+((e&&e.sets)||[]).filter(x=>x&&x.done).length,0);
 nodes.segs.setAttribute('aria-label','Übung '+(order.indexOf(i)+1)+' von '+order.length+' · '+doneSets+' von '+allSets+' Sätzen erledigt');
 // clock
 const digits=$('workoutDigitalClock')?.textContent||'';
 const sec=parseClock(digits);
 setText(nodes.clockText,sec==null?digits:formatShort(sec));
 const paused=!!s.activeWorkout.forgePausedAt;
 nodes.clock.classList.toggle('paused',paused);
 nodes.clock.setAttribute('aria-label',paused?'Training pausiert, antippen zum Fortsetzen':'Trainingszeit, antippen zum Pausieren');
 // target line
 const pe=p.ex?.[i]||{};
 const unit=pe.unit==='sec'||pe.unit==='seconds'?' Sek.':'';
 setText(nodes.target,'Ziel '+(pe.sets||sets.length)+' × '+(pe.reps??'')+unit);
 // chips
 const warm=draft?.warmup?.exercises?.[i];
 const chips=chipModel(sets,j,warm,nodes.shell.classList.contains('forge-v91-warming'));
 const key=i+'|'+JSON.stringify(chips);
 if(key!==lastKey){
  lastKey=key;
  const doneNow=sets.map(x=>!!(x&&x.done));
  const fresh=lastDone&&lastDone.i===i?newlyDone(lastDone.d,doneNow):[];
  lastDone={i,d:doneNow};
  nodes.strip.replaceChildren(...chips.map(c=>{
   const b=el('button','forge-lb-chip '+(c.current?'current':c.done?'done':c.kind==='warm-add'?'warm-add':'open'));
   b.type='button';b.append(el('b','',c.label),el('span','',c.sub));
   if(c.kind==='set'){b.setAttribute('aria-label','Satz '+(c.j+1)+(c.done?' erledigt':c.current?' aktuell':' offen'));b.addEventListener('click',()=>stepTo(c.j));}
   else if(c.kind==='warm-add'){b.setAttribute('aria-label','Aufwärmsatz hinzufügen');b.addEventListener('click',()=>$('forgeV91WarmAdd')?.click());}
   else {b.setAttribute('aria-label','Aufwärmsatz bearbeiten');b.addEventListener('click',()=>{const e=$('forgeV91WarmEdit');(e&&!e.hidden?e:$('forgeV91WarmAdd'))?.click();});}
   if(c.current)b.setAttribute('aria-current','step');
   if(c.kind==='set'&&fresh.includes(c.j))fxMark(b);
   return b;
  }));
  const curChip=nodes.strip.querySelector('.current');
  if(curChip&&nodes.strip.scrollWidth>nodes.strip.clientWidth)nodes.strip.scrollLeft=Math.max(0,curChip.offsetLeft-nodes.strip.clientWidth/2+curChip.offsetWidth/2);
 }
 // info line
 const parts=[];
 try{
  if(typeof forge144Data==='function'&&typeof forge144LocalDay==='function'){
   const e=forge144Data()?.checkIns?.[forge144LocalDay()];if(e)parts.push('Tagesform '+e+'/5');
  }
 }catch(e){}
 try{
  if(typeof forgeLastExercise==='function'&&cur.name){
   const last=forgeLastExercise(cur.name);
   const ls=last?.sets?.[Math.max(0,j)]||last?.sets?.[last.sets.length-1];
   if(ls)parts.push('zuletzt '+(fmtKg(ls.kg)?fmtKg(ls.kg)+' kg × ':'')+(ls.reps??'')+(fmtKg(ls.kg)?'':' Wdh.'));
  }
 }catch(e){}
 // Steigerungsvorschlag from the core rule (two complete sessions in a row → +2.5 / +5 kg).
 let hint=null;
 try{
  const isSec=pe.unit==='sec'||pe.unit==='seconds';
  if(!isSec&&cur.name&&typeof forge130LoadSuggestion==='function'&&typeof forge130ApplySuggestion==='function'){
   const minReps=parseInt(String(pe.reps??''),10);
   if(Number.isFinite(minReps)&&minReps>0)hint=raiseHint(forge130LoadSuggestion(cur.name,Number(pe.sets)||sets.length,minReps),sets);
  }
 }catch(e){hint=null;}
 let ssInfo=null;try{ssInfo=window.ForgeSupersetUI?window.ForgeSupersetUI.liveInfo(i):null;}catch(e){ssInfo=null;}
 if(nodes.ss){const on=!!ssInfo;nodes.ss.classList.toggle('on',on);const t=on?'⛓ mit '+ssInfo.partner:'⛓ Supersatz';const sp=nodes.ss.querySelector('span');if(sp&&sp.textContent!==t)sp.textContent=t;nodes.ss.setAttribute('aria-label',on?'Supersatz bearbeiten, gekoppelt mit '+ssInfo.partner:'Supersatz erstellen');nodes.ss.hidden=!!circuitName(cur.name);}
 // #115: Erinnerung an die eigene Notiz bzw. Coach-Stand (1 von 2) + Zugang zu Coach & Notiz
 let cn=null;const zkNow=!!circuitName(cur.name);try{cn=!zkNow&&!nodes.shell.classList.contains('forge-v91-warming')&&window.ForgeCoachUI?window.ForgeCoachUI.liveLine(i):null;}catch(e){cn=null;}
 if(cn&&ssInfo&&cn.kind==='coach')cn=cn.note?{kind:'has',text:''}:null; // Supersatz-Hinweis hat Vorrang, Coach bleibt über „Notiz“ erreichbar
 const cnOn=!zkNow&&!!window.ForgeCoachUI&&!nodes.shell.classList.contains('forge-v91-warming'); // Aufwärmsätze: keine Coach-/Notizzeile
 if(cn&&cn.kind==='coach'){parts.push(cn.text);cn=cn.note?{kind:'has',text:''}:null;} // Coach-Stand (z. B. „1 von 2“) erscheint in der Infozeile
 const infoText=parts.join(' · ');
 const infoKey=infoText+'|'+(hint?hint.kg:'')+'|'+(ssInfo?ssInfo.text:'')+'|'+i+'|'+(cn?cn.kind+cn.text:'')+'|'+cnOn;
 if(nodes.info.dataset.text!==infoKey){
  nodes.info.dataset.text=infoKey;
  if(infoText||hint||ssInfo||cnOn){
   nodes.info.innerHTML=ssInfo||(cn&&cn.text)?'':SVG.trend;
   if(ssInfo){const tg=el('button','forge-ss-tag',ssInfo.text);tg.type='button';tg.setAttribute('aria-label',ssInfo.text+' – Supersatz bearbeiten');tg.addEventListener('click',()=>window.ForgeSupersetUI?.openManage(i));nodes.info.append(tg);}
   if(cn&&cn.text){const ln=el('button','forge-cn-line'+(cn.kind==='coach'?' coach':''),cn.text);ln.type='button';ln.setAttribute('aria-label',cn.text+' – Coach und Notiz öffnen');ln.addEventListener('click',()=>window.ForgeCoachUI?.open(i));nodes.info.append(ln);}
   else{const t=el('span','forge-lb-info-t',infoText);nodes.info.append(t);}
   if(hint){
    const b=el('button','forge-lb-raise');b.type='button';
    b.textContent='↑ Steigern: '+fmtKg(hint.kg)+' kg';
    b.setAttribute('aria-label','Steigerung übernehmen: '+fmtKg(hint.kg)+' kg für die offenen Sätze'+(hint.step?' (+'+fmtKg(hint.step)+' kg)':''));
    b.addEventListener('click',()=>{try{forge130ApplySuggestion(i);}catch(e){console.error(e);}fxPop(b);});
    nodes.info.append(b);
   }
   if(cnOn){const hasN=!!cn&&(cn.kind!=='coach'||cn.note);const nb=el('button','forge-cn-btn'+(hasN?' has':''),hasN?'📝 Notiz':'✎ Notiz');nb.type='button';nb.setAttribute('aria-label','Coach und Notiz für nächstes Mal');nb.addEventListener('click',()=>window.ForgeCoachUI?.open(i));nodes.info.append(nb);}
  }else nodes.info.replaceChildren();
 }
 // main action mirrors the native primary button
 const warming=nodes.shell.classList.contains('forge-v91-warming');
 const prim=warming?$('forgeV91WarmDone'):document.querySelector('#forgeQuickWorkout .forge-primary-action');
 const label=(prim?.textContent||'Satz fertig').replace(/^[✓✔\s]+/,'').trim();
 const nice=warming?'Satz A fertig':/^(satz abschlie|arbeitssatz)/i.test(label)?'Satz fertig':label;
 if(warming){const rm=$('forgeV91WarmRemove'),tools=document.querySelector('#forgeV91Warm .forge-v91-warm-tools');if(rm&&tools&&rm.parentElement!==tools){rm.textContent='✕';rm.setAttribute('aria-label','Diesen Aufwärmsatz entfernen');tools.append(rm);}
  const ad=$('forgeV91WarmAdd');if(ad&&ad.textContent!=='+ Satz'){ad.textContent='+ Satz';ad.setAttribute('aria-label','Weiteren Aufwärmsatz hinzufügen');}
  const wk=$('forgeV91WarmKg');if(wk&&!wk.placeholder)wk.placeholder='0';
  const cap=$('forgeV91WarmCaption'),m=/(\d+)\s*\/\s*(\d+)/.exec(cap?.textContent||''),ed=$('forgeV91WarmEdit');
  if(cap){let own=cap.parentElement.querySelector('.forge-lb-warmcap');if(!own){own=el('span','forge-lb-warmcap');cap.after(own);}
   const t='A · Aufwärmen'+(m&&m[2]>1?' '+m[1]+'/'+m[2]:'');if(own.textContent!==t)own.textContent=t;}
  if(ed)ed.style.display=m&&Number(m[2])>1?'':'none';}
 // #109: alle Sätze aller Übungen erledigt → Hauptaktion „Speichern und beenden“
 const allDone=!warming&&allSetsDone(draft);
 nodes.main.dataset.mode=allDone?'save':'set';
 nodes.main.classList.toggle('forge-lb-main-save',allDone);
 setText(nodes.mainText,allDone?'Speichern und beenden':(!warming&&ssInfo&&ssInfo.toB&&/^Satz fertig$/.test(nice||'Satz fertig')?'Fertig → B':(nice||'Satz fertig')));
 nodes.main.disabled=allDone?!!saving:!!prim?.disabled;
 // last exercise -> finish
 const pos=order.indexOf(i),lastEx=pos===order.length-1;
 const mode=lastEx?'finish':'next';
 nodes.prev.disabled=pos<=0;
 nodes.next.disabled=false;   // #109: auf der letzten Übung bleibt „Beenden“ als zweiter, eindeutiger Abschlussweg (mit Bestätigung)
 renderCircuit(p,draft,i,cur,allDone);
 if(nodes.next.dataset.mode!==mode){
  nodes.next.dataset.mode=mode;
  nodes.next.innerHTML=(lastEx?SVG.flag:SVG.next)+'<span>'+(lastEx?'Beenden':'Nächste')+'</span>';
  nodes.next.setAttribute('aria-label',lastEx?'Training beenden':'Nächste Übung');
 }
 renderRest(s,p,draft,i,j,cur);
}
function renderRest(s,p,draft,i,j,cur){
 const timer=$('forgeRestTimer'),w=$('workout');
 const running=!!timer?.classList.contains('forge-live-rest-running');
 w.classList.toggle('forge-lb-resting',running);
 const R=nodes.rest;
 if(!running){R.total=0;w.classList.remove('forge-lb-rest-min');return;}
 const remain=parseClock(timer.querySelector('.forge-rest-digits')?.textContent);
 const sel=Number(timer.querySelector('select')?.value)||0;
 const fr=s.forgeRest,base=s.activeWorkout.forgePausedAt||Date.now();
 const over=fr&&Number(fr.endAt)?Math.floor((base-Number(fr.endAt))/1000):-1;
 if(fr&&Number(fr.seconds)>0&&R.total!==Number(fr.seconds)&&(remain==null||remain<=Number(fr.seconds)))R.total=Number(fr.seconds);
 w.classList.toggle('forge-lb-rest-over',over>=1);
 if(over>=1){
  // #78: Überziehungszeit statt stummer 0:00 – weiter geht es erst mit „Zum nächsten Satz“
  setText(R.big,'−'+formatShort(over));setText(R.of,'Pause vorbei');
  R.arc.setAttribute('stroke-dashoffset','729');R.ring.setAttribute('aria-label','Pause seit '+formatShort(over)+' vorbei');
 }else if(remain!=null){
  if(!R.total||remain>R.total)R.total=Math.max(remain,sel);
  setText(R.big,formatShort(remain));
  setText(R.of,'von '+formatShort(R.total));
  const frac=R.total?Math.max(0,Math.min(1,remain/R.total)):0;
  R.arc.setAttribute('stroke-dashoffset',String(Math.round(729*(1-frac))));
  R.ring.setAttribute('aria-label','Noch '+formatShort(remain)+' Pause');
 }
 const done=(cur.sets||[]).filter(x=>x&&x.done).length;
 setText(R.saved,(cur.name||'Übung')+' · '+done+' von '+(cur.sets||[]).length+' Sätzen');
 const all=(draft?.exercises||[]).reduce((a,e)=>a+((e&&e.sets)||[]).length,0),fin=(draft?.exercises||[]).reduce((a,e)=>a+((e&&e.sets)||[]).filter(x=>x&&x.done).length,0);
 const to=all?Math.round(fin/all*1000)/1000:0;
 if(R.barTo!==to){
  const from=R.barTo==null?Math.max(0,to-(all?1/all:0)):R.barTo;
  R.fill.style.setProperty('--from',String(from));R.fill.style.setProperty('--to',String(to));R.barTo=to;
  R.fill.style.animation='none';void R.fill.offsetWidth;R.fill.style.animation='';
  R.bar.setAttribute('aria-valuenow',String(Math.round(to*100)));R.bar.setAttribute('aria-label','Training: '+fin+' von '+all+' Sätzen erledigt');
 }
 setText(R.net,'Training '+(nodes.clockText.textContent||''));
 const paused=!!s.activeWorkout.forgePausedAt;
 setText(R.pauseText,paused?'Training fortsetzen':'Training pausieren');
 // Next set preview from the focus the core already advanced to.
 const ns=cur.sets?.[j];
 let nextText='Nächste Übung';
 if(ns&&!ns.done)nextText='Satz '+(j+1)+' · '+(fmtKg(ns.kg)?fmtKg(ns.kg)+' kg × ':'')+(ns.reps??'')+(fmtKg(ns.kg)?'':' Wdh.');
 else{
  const order=typeof window.forge142Order==='function'?window.forge142Order(p):[];
  const nx=order[order.indexOf(i)+1];
  if(nx!=null&&draft?.exercises?.[nx])nextText=draft.exercises[nx].name;
  else nextText='Training abschließen';
 }
 setText(R.nextText,nextText);
}

/* ---------- pre-start Tagesform ---------- */
function renderForm(){
 const page=$('workout');if(!page)return;
 let box=page.querySelector('.forge-lb-form');
 const start=[...page.querySelectorAll('button')].find(b=>/Training starten/.test(b.textContent||'')&&b.offsetParent!==null);
 const canForm=typeof forge144SetEnergy==='function'&&typeof forge144Data==='function'&&typeof forge144LocalDay==='function';
 if(live()||!start||!canForm||page.classList.contains('forge-lb-today-on')){if(box)box.hidden=true;return;}
 if(!box){
  box=el('div','forge-lb-form');
  const card=el('div','forge-lb-form-card');
  card.append(el('small','','Tagesform'),el('strong','','Wie fühlst du dich heute?'),el('p','','Eine kurze Einschätzung vor dem Training – optional.'));
  const row=el('div','forge-lb-form-row');row.setAttribute('role','group');row.setAttribute('aria-label','Tagesform wählen');
  for(let v=1;v<=5;v++){
   const b=el('button','',String(v));b.type='button';b.dataset.v=String(v);
   b.setAttribute('aria-label','Tagesform '+v+' von 5');
   b.addEventListener('click',()=>{try{forge144SetEnergy(v);}catch(e){}renderForm();});
   row.append(b);
  }
  const scale=el('div','forge-lb-form-scale');scale.append(el('span','','1 = sehr erschöpft'),el('span','','3 = okay'),el('span','','5 = sehr fit'));
  box.append(card,row,scale);
 }
 if(box.nextElementSibling!==start||box.parentNode!==start.parentNode)start.before(box);
 box.hidden=false;
 let energy=0;try{energy=forge144Data()?.checkIns?.[forge144LocalDay()]||0;}catch(e){}
 box.querySelectorAll('.forge-lb-form-row button').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.v)===energy)));
}


/* ---------- Übersicht-Abschluss ---------- */
function overviewFooter(){
 const list=$('workoutExercises')?.closest('details');
 if(!list||list.querySelector('.forge-lb-ovfoot'))return;
 const foot=el('div','forge-lb-ovfoot');
 foot.append(el('p','','Reihenfolge ändern und Tauschen gilt nur für heute'));
 const cont=el('button','forge-lb-ov-cont','Weiter trainieren');cont.type='button';
 cont.addEventListener('click',()=>{list.open=false;});
 const end=el('button','forge-lb-ov-end','Training beenden & speichern');end.type='button';
 end.addEventListener('click',()=>{list.open=false;confirmFinish();});
 foot.append(cont,end);
 list.append(foot);
}

/* ---------- Training fertig ---------- */
const TROPHY='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#ffb547" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M9 20h6"/></svg>';
function showFinish(){
 const s=typeof state!=='undefined'?state:null;if(!s)return;
 const target=Array.isArray(s.plan)?s.plan.length:0;
 const sum=finishSummary(s.workouts,target);if(!sum)return;
 document.querySelector('.forge-lb-finish')?.remove();
 const root=el('div','forge-lb-finish');root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label','Training gespeichert');
 const body=el('div','fin-body');
 const hero=el('div','fin-hero');
 const head=el('div');head.append(el('div','fin-kick','Geschafft · gespeichert'),el('h2','',sum.title));
 const stats=el('div','fin-stats');
 for(const [v,l] of [[String(sum.minutes),sum.minutes===1?'Minute':'Minuten'],[String(sum.sets),'Sätze'],[sum.volume.toLocaleString('de-DE'),'kg Volumen']]){
  const d=el('div');d.append(el('b','',v),el('span','',l));stats.append(d);
 }
 hero.append(head,stats);body.append(hero);
 if(sum.compare.length){
  const c=el('div','fin-card');c.append(el('small','','Im Vergleich zu letztem Mal'));
  for(const r of sum.compare){const row=el('div','fin-row');row.append(el('span','',r.name),el('em',r.tone==='up'?'up':'',r.text));c.append(row);}
  body.append(c);
 }
 if(sum.best){
  const b=el('div','fin-best');const ic=el('i');ic.innerHTML=TROPHY;const t=el('div');t.append(el('b','','Neue Bestleistung'),el('span','',sum.best.name+' · '+sum.best.text));
  b.append(ic,t);body.append(b);
 }
 const wk=el('div','fin-week');const wt=el('div');wt.append(el('span','','Diese Woche'),el('b','',sum.week>=sum.weekTarget?sum.week+(sum.week===1?' Training':' Trainings')+' · Ziel erreicht':sum.week+' von '+sum.weekTarget+' Trainings'));
 const bars=el('div','fin-bars');for(let k=0;k<Math.min(7,Math.max(sum.weekTarget,sum.week));k++)bars.append(el('i',k<sum.week?'on':''));
 wk.append(wt,bars);body.append(wk);
 const foot=el('div','fin-foot');
 const done=el('button','fin-done','Fertig');done.type='button';
 const more=el('button','fin-more','Zu den Erfolgen');more.type='button';
 const close=()=>{root.remove();document.removeEventListener('keydown',esc,true);};
 const esc=e=>{if(e.key==='Escape'){e.preventDefault();close();}};
 done.addEventListener('click',close);
 more.addEventListener('click',()=>{close();if(typeof window.go==='function')window.go('progress');});
 document.addEventListener('keydown',esc,true);
 foot.append(done,more);
 root.append(body,foot);
 document.body.append(root);
 done.focus({preventScroll:true});
}
let wasLive=false,savedCount=-1;
function watchFinish(){
 const s=typeof state!=='undefined'?state:null;if(!s)return;
 const count=Array.isArray(s.workouts)?s.workouts.length:0;
 const isLive=!!s.activeWorkout;
 if(wasLive&&!isLive&&savedCount>=0&&count>savedCount)showFinish();
 wasLive=isLive;savedCount=count;
}
/* ---------- lifecycle ---------- */
function tick(){
 if(!enabled())return;
 watchFinish();
 const w=$('workout');if(!w)return;
 const shell=$('forgePremiumShell');
 const on=!!(live()&&shell&&w.classList.contains('forge-premium-layout'));
 w.classList.toggle('forge-lb-live',on);
 if(on){
  if(!nodes||nodes.shell!==shell||!shell.contains(nodes.bottom)){nodes=null;lastKey='';shell.querySelectorAll('.forge-lb-top,.forge-lb-strip,.forge-lb-info,.forge-lb-bottom,.forge-lb-rest').forEach(n=>n.remove());build(shell);}
  const box=w.querySelector('.forge-lb-form');if(box)box.hidden=true;
  if(w.scrollTop&&!document.body.classList.contains('forge-compact-typing'))w.scrollTop=0;
  if(workoutVisible()){renderLive();overviewFooter();}
 }else{
  w.classList.remove('forge-lb-resting','forge-lb-rest-min');
  if(workoutVisible())renderForm();
 }
}
function install(){
 if(!document.body||!enabled())return false;
 if(!$('forgeLayoutBWorkoutStyle')){const st=el('style');st.id='forgeLayoutBWorkoutStyle';st.textContent=CSS;document.head.append(st);}
 tick();
 setInterval(()=>{if(document.visibilityState!=='hidden')tick();},400);
 return true;
}
function boot(){
 // Layout B (Phase 1) sets body.forge-layout-b during DOMContentLoaded.
 if(install())return;
 let n=0;const t=setInterval(()=>{if(install()||++n>20)clearInterval(t);},250);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});
else boot();
})();

/* FORGE Layout B · „Satz rückgängig“ direkt nach „Satz fertig“ (#125, Idee 4).
 *
 * Nach einem abgeschlossenen ARBEITSSATZ (auch Zeitübung, auch Supersatz A→B)
 * bietet FORGE kurz „Rückgängig“ an:
 *  - in der Satzpause als Taste über „Workout abbrechen“,
 *  - ohne Pause als kleine Leiste oben im Training (ca. 12 s).
 * Rückgängig öffnet genau diesen Satz wieder: Haken weg, kg/Wdh. bleiben zum
 * Korrigieren eingetragen, die dadurch gestartete Pause stoppt, der Fokus geht
 * zurück. Gilt nur bis zur nächsten Aktion (nächster Satz fertig, Training
 * beendet, Übung gewechselt) – nie für Aufwärmsätze oder Zirkel, nie wird ein
 * ganzer Entwurf gelöscht. Andere Rückgängig-Funktionen (Speichern, Tausch,
 * Mahlzeiten) bleiben unberührt.
 */
(function(){
'use strict';
const LIVE_MS=12000;
/* Ist das gemerkte Rückgängig noch gültig? (pure, getestet) */
function valid(u,st,now){
 if(!u||!st||!st.activeWorkout)return false;
 if(String(u.planId)!==String(st.activeWorkout.planId)||Number(u.startedAt)!==Number(st.activeWorkout.startedAt))return false;
 const d=st.workoutDraft&&st.workoutDraft.exercises&&st.workoutDraft.exercises[u.i];
 const set=d&&d.sets&&d.sets[u.j];
 if(!set||!set.done)return false;
 if(d.name!==u.name)return false;                 // Übung inzwischen getauscht
 if(Number(now)-Number(u.at)>10*60*1000)return false;
 return true;
}
const api={valid,LIVE_MS};
window.ForgeSetUndo=api;
if(typeof document==='undefined')return;

function S(){return typeof state!=='undefined'?state:null;}
function plan(){const s=S();return s&&s.activeWorkout?(s.plan||[]).find(p=>String(p.id)===String(s.activeWorkout.planId)):null;}
let last=null;
function box(){return typeof workoutExercises!=='undefined'?workoutExercises:document.getElementById('workoutExercises');}
function wrap(){
 const orig=window.forge130FinishQuickSet;
 if(typeof orig!=='function'||orig.__forgeUndo)return !!orig;
 const w=function(){
  const s=S(),p=plan();let f=null;
  try{f=p&&typeof forge130CurrentFocus==='function'?forge130CurrentFocus(p):null;}catch(e){f=null;}
  const r=orig.apply(this,arguments);
  try{
   if(f&&s&&s.activeWorkout){
    const d=s.workoutDraft&&s.workoutDraft.exercises&&s.workoutDraft.exercises[f.i];
    if(d&&d.sets&&d.sets[f.j]&&d.sets[f.j].done){
     last={planId:s.activeWorkout.planId,startedAt:s.activeWorkout.startedAt,i:f.i,j:f.j,name:d.name,at:Date.now(),kg:d.sets[f.j].kg,reps:d.sets[f.j].reps};
     show();
    }
   }
  }catch(e){console.error('FORGE Rückgängig merken',e);}
  return r;
 };
 w.__forgeUndo=true;Object.keys(orig).forEach(k=>{try{w[k]=orig[k];}catch(e){}});
 window.forge130FinishQuickSet=w;return true;
}
/* Satz wieder öffnen. */
function undo(){
 const s=S(),u=last;
 if(!valid(u,s,Date.now())){last=null;show();return false;}
 const b=box(),q=k=>b&&b.querySelector('[data-ex="'+u.i+'"][data-set="'+u.j+'"][data-field="'+k+'"]');
 const done=q('done');if(done)done.checked=false;
 try{if(typeof forgeSaveWorkoutDraft==='function')forgeSaveWorkoutDraft();}catch(e){}
 const set=s.workoutDraft.exercises[u.i].sets[u.j];if(set.done){set.done=false;} // Fallback ohne DOM
 s.activeWorkout.focus={i:u.i,j:u.j};s.forgeRest=null;
 if(s.activeWorkout.supersetStep)delete s.activeWorkout.supersetStep;
 try{save();}catch(e){}
 last=null;
 try{if(typeof renderWorkout==='function')renderWorkout();}catch(e){}
 try{if(typeof forge130RenderFocus==='function')forge130RenderFocus();}catch(e){}
 try{if(typeof forge130RenderRest==='function')forge130RenderRest();}catch(e){}
 const kg=document.getElementById('forge130QuickKg'),reps=document.getElementById('forge130QuickReps');
 if(kg&&u.kg!==undefined&&u.kg!==null){kg.value=String(u.kg);kg.dispatchEvent(new Event('input',{bubbles:true}));}
 if(reps&&u.reps){reps.value=String(u.reps);reps.dispatchEvent(new Event('input',{bubbles:true}));}
 show();toast('Satz wieder geöffnet – Werte anpassen und erneut „Satz fertig“.');
 return true;
}
function toast(t){const e=document.createElement('div');e.className='forge-undo-toast';e.setAttribute('role','status');e.textContent=t;document.querySelectorAll('.forge-undo-toast').forEach(x=>x.remove());document.body.append(e);setTimeout(()=>e.remove(),2600);}
let restBtn=null,liveBar=null;
function show(){
 styles();
 const s=S(),ok=valid(last,s,Date.now());
 const resting=!!document.querySelector('#workout.forge-lb-resting')&&!document.querySelector('#workout.forge-lb-rest-min');
 // In der Pause: Taste in der Fußzeile
 const foot=document.querySelector('#workout .forge-lb-rest-foot');
 if(ok&&resting&&foot){
  if(!restBtn||!restBtn.isConnected){restBtn=document.createElement('button');restBtn.type='button';restBtn.className='forge-undo-rest';restBtn.addEventListener('click',e=>{e.stopPropagation();undo();});}
  const n=last.j+1;restBtn.textContent='↺ Satz '+n+' rückgängig';restBtn.setAttribute('aria-label','Satz '+n+' von '+last.name+' rückgängig machen');
  const quit=foot.querySelector('.forge-lb-rest-cancel');if(restBtn.parentNode!==foot)foot.insertBefore(restBtn,quit||null);
 }else if(restBtn&&restBtn.isConnected)restBtn.remove();
 // Ohne Pause: kurze Leiste oben
 const fresh=ok&&Date.now()-last.at<LIVE_MS;
 const live=!!document.querySelector('#workout.forge-lb-live.page.active')||!!document.querySelector('#workout.forge-lb-live');
 if(fresh&&!resting&&live&&!s.forgeRest){
  if(!liveBar||!liveBar.isConnected){liveBar=document.createElement('div');liveBar.className='forge-undo-live';liveBar.setAttribute('role','status');
   const t=document.createElement('span');const b=document.createElement('button');b.type='button';b.textContent='Rückgängig';b.addEventListener('click',e=>{e.stopPropagation();undo();});liveBar.append(t,b);document.body.append(liveBar);}
  liveBar.firstChild.textContent='Satz '+(last.j+1)+' · '+last.name+' gespeichert';
 }else if(liveBar&&liveBar.isConnected){liveBar.remove();liveBar=null;}
}
let css=false;
function styles(){
 if(css)return;css=true;const st=document.createElement('style');st.id='forge-undo-css';
 st.textContent=[
  '.forge-undo-rest{width:100%;min-height:46px;border-radius:23px;border:1.5px solid #9EFF00;background:#121925;color:#f3f7fc;font:800 15px/1 Inter,system-ui,sans-serif;margin:0 0 2px}',
  '.forge-undo-live{position:fixed;left:12px;right:12px;top:calc(58px + env(safe-area-inset-top));z-index:2147482000;display:flex;align-items:center;gap:10px;background:#121925;border:1.5px solid #9EFF00;border-radius:16px;padding:8px 8px 8px 14px;color:#f3f7fc;font:600 14px/1.25 Inter,system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.45);max-width:520px;margin:0 auto}',
  '.forge-undo-live span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
  '.forge-undo-live button{flex:0 0 auto;min-height:40px;border:0;border-radius:20px;background:#9EFF00;color:#142016;font:800 14px/1 Inter,system-ui,sans-serif;padding:0 14px}',
  '.forge-undo-toast{position:fixed;left:50%;top:calc(64px + env(safe-area-inset-top));transform:translateX(-50%);z-index:2147483000;background:#171e2a;color:#f3f7fc;border:1px solid #3a4556;border-radius:14px;padding:10px 14px;font:600 14px/1.3 Inter,system-ui,sans-serif;max-width:86vw;text-align:center}'
 ].join('\n');document.head.append(st);
}
window.ForgeSetUndoUI=Object.freeze({undo,show,last:()=>last});
function boot(){styles();wrap();setInterval(()=>{wrap();if(last&&!valid(last,S(),Date.now()))last=null;show();},500);}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();

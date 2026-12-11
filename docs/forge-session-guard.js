/* FORGE · Schutz der laufenden Trainingssession (#74).
 *
 * 1. Sicherungskopie: Solange ein Training läuft, liegt eine Kopie von Session
 *    und Entwurf unter einem eigenen Speicher-Schlüssel. Endet die Session, ohne
 *    dass der Nutzer gespeichert oder im Dialog „Workout verwerfen“ bestätigt
 *    hat, bietet FORGE an, das Training wiederherzustellen – egal welcher Pfad
 *    die Session beendet hat (Fehler, Neustart, fremder Code).
 * 2. Ursachen-Protokoll: Jedes Ende einer Session wird mit Auslöser (Funktion)
 *    protokolliert, damit ein unerwarteter Abbruch nachvollziehbar ist.
 * 3. Android-Zurück im laufenden Training beendet nichts und verlässt die App
 *    nicht; es erscheint ein kurzer Hinweis.
 * 4. Beim Wechsel in den Hintergrund wird der Entwurf sofort gesichert.
 */
(function(){
'use strict';
const RESCUE='forge-session-rescue-v1',LOG='forge-session-log-v1',MAX_AGE=24*3600*1000;
/* Wie endete die Session? (pure, getestet)
 * saved     – regulär gespeichert (lastSaveUndo gehört zu genau dieser Session)
 * discarded – im Dialog bestätigt verworfen
 * unexpected– alles andere */
function outcome(snap,st,discardAt,now){
 if(!snap||!snap.activeWorkout)return Number(discardAt)>0&&Number(now)-Number(discardAt)<15000?'discarded':'none';
 const start=snap.activeWorkout.startedAt;
 const u=st&&st.lastSaveUndo;
 if(u&&u.activeWorkout&&String(u.activeWorkout.startedAt)===String(start))return 'saved';
 if(st&&st.activeWorkout&&String(st.activeWorkout.startedAt)===String(start))return 'running';
 if(Number(discardAt)>0&&Number(now)-Number(discardAt)<15000)return 'discarded';
 return 'unexpected';
}
/* Kopie, die zum Wiederherstellen reicht (pure, getestet). */
function snapshot(st,now){
 if(!st||!st.activeWorkout)return null;
 const a=st.activeWorkout,plan=(st.plan||[]).find(p=>String(p.id)===String(a.planId))||null;
 const draft=st.workoutDraft&&String(st.workoutDraft.planId)===String(a.planId)?st.workoutDraft:null;
 return JSON.parse(JSON.stringify({at:Number(now)||Date.now(),activeWorkout:a,workoutDraft:draft,plan,
  forgeRest:st.forgeRest||null,forgeTimeSession:st.forgeTimeSession||null,forgeLbWarmup:st.forgeLbWarmup||null}));
}
function doneSets(snap){let n=0;for(const e of (snap&&snap.workoutDraft&&snap.workoutDraft.exercises)||[])for(const x of (e&&e.sets)||[])if(x&&x.done)n++;return n;}
/* Wiederherstellen: nur wenn kein anderes Training läuft; Plan nur ergänzen, nie ersetzen (pure, getestet). */
function restore(st,snap){
 if(!st||!snap||!snap.activeWorkout||st.activeWorkout)return false;
 if(!Array.isArray(st.plan))st.plan=[];
 const id=snap.activeWorkout.planId;
 if(!st.plan.some(p=>String(p.id)===String(id))){
  if(!snap.plan)return false;
  st.plan.push(Object.assign({},snap.plan,{forgeRecovered:true}));
 }
 st.activeWorkout=snap.activeWorkout;
 if(snap.workoutDraft)st.workoutDraft=snap.workoutDraft;
 st.forgeRest=null; // eine alte Pause läuft nicht weiter
 if(snap.forgeLbWarmup)st.forgeLbWarmup=snap.forgeLbWarmup;
 return true;
}
/* Lesbarer Auslöser aus einem Stack (pure, getestet). */
function culprit(stack){
 const lines=String(stack||'').split('\n').slice(1).map(l=>l.trim());
 for(const l of lines){
  const m=/^at\s+(?:Object\.|HTMLButtonElement\.|window\.)?([\w$.<>]+)/.exec(l)||/^([\w$.<>]+)@/.exec(l);
  const n=m&&m[1];
  if(n&&!/^(set|trap|Object\.set|activeWorkout|forgeGuard)/.test(n))return n;
 }
 return 'unbekannt';
}
const api={outcome,snapshot,restore,culprit,doneSets,RESCUE,LOG};
window.ForgeSessionGuard=api;
if(typeof document==='undefined')return;

function S(){return typeof state!=='undefined'?state:null;}
function read(k){try{return JSON.parse(localStorage.getItem(k)||'null');}catch(e){return null;}}
function write(k,v){try{if(v==null)localStorage.removeItem(k);else localStorage.setItem(k,JSON.stringify(v));return true;}catch(e){return false;}}
let lastJson='';
function backup(){
 const s=S();if(!s||!s.activeWorkout)return;
 const snap=snapshot(s,Date.now());const j=JSON.stringify({a:snap.activeWorkout,d:snap.workoutDraft,w:snap.forgeLbWarmup});
 if(j===lastJson)return;lastJson=j;write(RESCUE,snap);
}
function logEnd(kind,stack){
 const list=(read(LOG)||[]).slice(-7);
 list.push({at:new Date().toISOString(),kind,by:culprit(stack),stack:String(stack||'').split('\n').slice(1,7).map(l=>l.trim()).join(' | ').slice(0,600)});
 write(LOG,list);
}
/* Fängt jedes Beenden der Session ab (inkl. Auslöser). */
let trapped=null;
function trap(){
 const s=S();if(!s||trapped===s)return;
 const d=Object.getOwnPropertyDescriptor(s,'activeWorkout');if(d&&d.get){trapped=s;return;}
 let v=s.activeWorkout;
 try{
  Object.defineProperty(s,'activeWorkout',{configurable:true,enumerable:true,
   get(){return v;},
   set(n){const had=v;v=n;if(had&&!n){const st=new Error().stack;setTimeout(()=>ended(st),0);}else if(n){setTimeout(backup,0);}}});
  trapped=s;
 }catch(e){trapped=s;}
}
function ended(stack){
 const snap=read(RESCUE),s=S();
 const kind=outcome(snap,s,window.__forgeDiscardConfirmedAt,Date.now());
 if(kind==='running')return;
 logEnd(kind,stack);
 if(kind==='saved'||kind==='discarded'||kind==='none'){write(RESCUE,null);lastJson='';return;}
 offer(snap,culprit(stack));
}
/* Hinweis mit Wiederherstellen – nichts geschieht automatisch. */
let card=null;
function offer(snap,by){
 if(!snap||card)return;
 const s=S();if(s&&s.activeWorkout)return;
 if(Date.now()-Number(snap.at)>MAX_AGE){write(RESCUE,null);return;}
 styles();
 card=document.createElement('div');card.className='forge-sg';card.setAttribute('role','alertdialog');card.setAttribute('aria-modal','false');card.setAttribute('aria-label','Training wiederherstellen');
 const n=doneSets(snap),title=(snap.plan&&snap.plan.title)||'Training';
 const b=document.createElement('strong');b.textContent='Training unterbrochen';
 const p=document.createElement('p');p.textContent='„'+title+'“ wurde beendet, ohne dass du gespeichert oder verworfen hast. '+(n?n+(n===1?' erledigter Satz ist':' erledigte Sätze sind')+' gesichert.':'Die Einheit ist gesichert.');
 const why=document.createElement('small');why.textContent='Auslöser: '+(by||'unbekannt');
 const row=document.createElement('div');row.className='forge-sg-row';
 const ok=document.createElement('button');ok.type='button';ok.className='forge-sg-main';ok.textContent='Training fortsetzen';
 ok.addEventListener('click',()=>{const st=S();if(st&&restore(st,snap)){try{save();}catch(e){}write(RESCUE,null);close();
  try{if(typeof go==='function')go('workout');}catch(e){}try{if(typeof workoutSelect!=='undefined')workoutSelect.value=st.activeWorkout.planId;}catch(e){}
  try{if(typeof renderWorkout==='function')renderWorkout();}catch(e){}backup();}else close();});
 const no=document.createElement('button');no.type='button';no.className='forge-sg-sec';no.textContent='Nicht wiederherstellen';
 no.addEventListener('click',()=>{write(RESCUE,null);lastJson='';close();});
 row.append(ok,no);card.append(b,p,why,row);document.body.append(card);ok.focus({preventScroll:true});
}
function close(){if(card){card.remove();card=null;}}
let css=false;
function styles(){
 if(css)return;css=true;const st=document.createElement('style');st.id='forge-session-guard-css';
 st.textContent=[
  '.forge-sg{position:fixed;left:12px;right:12px;top:calc(12px + env(safe-area-inset-top));z-index:2147483200;background:#121925;border:1.5px solid #9EFF00;border-radius:20px;padding:14px 16px;color:#f3f7fc;font:15px/1.4 Inter,system-ui,sans-serif;box-shadow:0 18px 50px rgba(0,0,0,.55);display:flex;flex-direction:column;gap:6px;max-width:520px;margin:0 auto}',
  '.forge-sg strong{font-size:17px}.forge-sg p{margin:0;color:#c3cddb}.forge-sg small{color:#95a3b7;font-size:12px}',
  '.forge-sg-row{display:flex;gap:8px;flex-wrap:wrap;margin-top:6px}',
  '.forge-sg-main{flex:1 1 160px;min-height:46px;border:0;border-radius:23px;background:#9EFF00;color:#142016;font:800 15px/1 Inter,system-ui,sans-serif}',
  '.forge-sg-sec{flex:1 1 140px;min-height:46px;border:1px solid #3a4556;border-radius:23px;background:#171e2a;color:#f3f7fc;font:700 14px/1 Inter,system-ui,sans-serif}',
  '.forge-sg-toast{position:fixed;left:50%;bottom:calc(110px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:2147483100;background:#171e2a;color:#f3f7fc;border:1px solid #3a4556;border-radius:14px;padding:10px 14px;font:600 14px/1.3 Inter,system-ui,sans-serif;max-width:86vw;text-align:center}'
 ].join('\n');document.head.append(st);
}
/* Android-Zurück: im laufenden Training nichts beenden und die App nicht verlassen. */
const prevBack=window.forgeHandleBack;
window.forgeHandleBack=function(){
 try{if(typeof prevBack==='function'&&prevBack())return true;}catch(e){}
 if(card){close();return true;}
 const s=S();
 if(s&&s.activeWorkout){
  const onWorkout=!!document.querySelector('#workout.page.active');
  if(!onWorkout){try{go('workout');}catch(e){}return true;}
  styles();const t=document.createElement('div');t.className='forge-sg-toast';t.setAttribute('role','status');
  t.textContent='Dein Training läuft weiter. Beenden oder Verwerfen geht nur über „Beenden“ bzw. „Abbrechen“.';
  document.querySelectorAll('.forge-sg-toast').forEach(x=>x.remove());document.body.append(t);setTimeout(()=>t.remove(),2600);
  return true;
 }
 return false;
};
function flush(){
 const s=S();if(!s||!s.activeWorkout)return;
 try{if(typeof window.forgeSaveWorkoutDraft==='function'&&document.getElementById('workoutExercises'))window.forgeSaveWorkoutDraft();}catch(e){}
 try{if(typeof save==='function')save();}catch(e){}
 backup();
}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')flush();});
window.addEventListener('pagehide',flush);
function boot(){
 trap();backup();
 setInterval(()=>{trap();backup();},2000);
 // Nach einem Neustart: Session fehlt, Sicherung aber nicht gespeichert/verworfen → anbieten.
 setTimeout(()=>{
  const snap=read(RESCUE),s=S();if(!snap)return;
  const kind=outcome(snap,s,0,Date.now());
  if(kind==='saved'||kind==='none'){write(RESCUE,null);return;}
  if(kind==='unexpected'){logEnd('unexpected-after-restart','');offer(snap,'App-Neustart ohne laufende Session');}
 },1500);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();

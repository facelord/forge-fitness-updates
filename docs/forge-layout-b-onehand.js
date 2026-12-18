/* FORGE Layout B · Optionaler Einhandmodus (#125, Idee 24).
 *
 * Standard: AUS – die normale Ansicht bleibt unverändert.
 * Eingeschaltet (Menü → „Einhandmodus“, für rechte oder linke Hand):
 *  - Im laufenden Training rücken Supersatz · Tauschen · Technik unter die
 *    Gewichts-/Wiederholungsregler, direkt über die Hauptaktion.
 *  - „Satz fertig“ wird breiter und sitzt auf der Seite des Daumens,
 *    Zurück/Weiter daneben; alles in der unteren Bildschirmhälfte.
 *  - Kein zweiter Trainingsplayer: nur Anordnung, Funktionen bleiben gleich.
 * Gespeichert: state.forgeOneHand = {on:boolean, side:'right'|'left'}.
 */
(function(){
'use strict';
function cfg(raw){const s=raw&&typeof raw==='object'?raw:{};return {on:!!s.on,side:s.side==='left'?'left':'right'};}
const api={cfg};
window.ForgeOneHand=api;
if(typeof document==='undefined')return;

function S(){return typeof state!=='undefined'?state:null;}
function cur(){const s=S();return cfg(s&&s.forgeOneHand);}
function set(v){const s=S();if(!s)return;s.forgeOneHand=Object.assign(cur(),v);try{save();}catch(e){}apply();}
function apply(){
 const c=cur(),b=document.body;if(!b)return;
 b.classList.toggle('forge-onehand',c.on);
 b.classList.toggle('forge-onehand-left',c.on&&c.side==='left');
 b.classList.toggle('forge-onehand-right',c.on&&c.side==='right');
}
const H='body.forge-layout-b.forge-onehand #workout.forge-lb-live.forge-premium-layout #forgePremiumShell.forge-b-shell.forge-b-shell';
function styles(){
 if(document.getElementById('forge-onehand-css'))return;
 const st=document.createElement('style');st.id='forge-onehand-css';
 st.textContent=`
/* Einhandmodus: Aktionen unter die Regler, Hauptaktion auf der Daumenseite */
${H}{grid-template-rows:46px minmax(104px,1fr) 50px auto 0px minmax(178px,1.2fr) auto 78px!important}
${H} .forge-lb-info{grid-row:4!important}
${H} .forge-b-set-panel{grid-row:6!important}
${H} .forge-lb-acts{grid-row:7!important}
${H} .forge-lb-bottom{grid-row:8!important}
${H} .forge-lb-acts>button{height:44px!important}
body.forge-layout-b.forge-onehand-right #workout.forge-lb-live #forgePremiumShell.forge-b-shell .forge-lb-bottom{grid-template-columns:64px 64px minmax(0,1fr)!important}
body.forge-layout-b.forge-onehand-right #workout.forge-lb-live #forgePremiumShell.forge-b-shell .forge-lb-main{order:3}
body.forge-layout-b.forge-onehand-left #workout.forge-lb-live #forgePremiumShell.forge-b-shell .forge-lb-bottom{grid-template-columns:minmax(0,1fr) 64px 64px!important}
body.forge-layout-b.forge-onehand-left #workout.forge-lb-live #forgePremiumShell.forge-b-shell .forge-lb-main{order:-1}
${H} .forge-lb-main{height:78px!important;font-size:19px!important}
${H} .forge-lb-side{height:78px!important}
${H}.forge-v91-warming{grid-template-rows:46px minmax(80px,.8fr) 50px auto 0px minmax(196px,1.35fr) auto 78px!important}
@media (max-height:720px){${H}{grid-template-rows:42px minmax(84px,1fr) 46px auto 0px minmax(150px,1.2fr) auto 66px!important}${H} .forge-lb-main,${H} .forge-lb-side{height:66px!important}${H} .forge-lb-acts>button{height:38px!important}}
@media (max-height:680px){${H}{grid-template-rows:40px minmax(70px,1fr) 42px auto 0px minmax(150px,1.1fr) auto 58px!important;row-gap:6px!important}${H} .forge-lb-main,${H} .forge-lb-side{height:58px!important}${H} .forge-lb-acts>button{height:34px!important}}
.forge-oh-wrap{position:fixed;inset:0;z-index:2147483300;background:rgba(3,6,10,.72);display:flex;align-items:flex-end;justify-content:center}
.forge-oh{width:min(560px,100%);background:#0e141d;border:1px solid #263142;border-radius:24px 24px 0 0;padding:16px 16px calc(18px + env(safe-area-inset-bottom));color:#f3f7fc;font:15px/1.4 Inter,system-ui,sans-serif;display:flex;flex-direction:column;gap:12px}
.forge-oh h2{margin:0;font-size:20px}.forge-oh p{margin:0;color:#c3cddb}
.forge-oh-sw{display:flex;align-items:center;gap:12px;min-height:52px;background:#121925;border:1px solid #263142;border-radius:16px;padding:0 14px;font-weight:700}
.forge-oh-sw input{width:24px;height:24px;accent-color:#9EFF00}
.forge-oh-seg{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.forge-oh-seg button{min-height:48px;border-radius:24px;border:1.5px solid #3a4556;background:#121925;color:#f3f7fc;font:700 15px/1 Inter,system-ui,sans-serif}
.forge-oh-seg button.on{border-color:#9EFF00;background:rgba(158,255,0,.14);color:#d9f59a}
.forge-oh-seg button:disabled{opacity:.45}
.forge-oh-ok{min-height:52px;border:0;border-radius:26px;background:#9EFF00;color:#142016;font:800 16px/1 Inter,system-ui,sans-serif}`;
 document.head.append(st);
}
function open(){
 styles();const c=cur();
 const wrap=document.createElement('div');wrap.className='forge-oh-wrap';
 const s=document.createElement('div');s.className='forge-oh';s.setAttribute('role','dialog');s.setAttribute('aria-modal','true');s.setAttribute('aria-label','Einhandmodus');
 const h=document.createElement('h2');h.textContent='Einhandmodus';
 const p=document.createElement('p');p.textContent='Im Training liegen „Satz fertig“, Zurück/Weiter und Supersatz · Tauschen · Technik unten in Daumenreichweite. Die normale Ansicht bleibt unverändert, solange er aus ist.';
 const sw=document.createElement('label');sw.className='forge-oh-sw';const cb=document.createElement('input');cb.type='checkbox';cb.checked=c.on;const t=document.createElement('span');t.textContent='Einhandmodus verwenden';sw.append(cb,t);
 const seg=document.createElement('div');seg.className='forge-oh-seg';seg.setAttribute('role','radiogroup');seg.setAttribute('aria-label','Hand');
 const mk=(v,label)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.setAttribute('role','radio');return [v,b];};
 const opts=[mk('left','Linke Hand'),mk('right','Rechte Hand')];
 const draw=()=>{const n=cur();cb.checked=n.on;opts.forEach(([v,b])=>{b.classList.toggle('on',n.side===v);b.setAttribute('aria-checked',String(n.side===v));b.disabled=!n.on;});};
 opts.forEach(([v,b])=>{b.addEventListener('click',()=>{set({side:v});draw();});seg.append(b);});
 cb.addEventListener('change',()=>{set({on:cb.checked});draw();});
 const ok=document.createElement('button');ok.type='button';ok.className='forge-oh-ok';ok.textContent='Fertig';
 const close=()=>{wrap.remove();document.removeEventListener('keydown',key,true);};
 const key=e=>{if(e.key==='Escape'){e.preventDefault();close();}};
 ok.addEventListener('click',close);wrap.addEventListener('click',e=>{if(e.target===wrap)close();});
 s.append(h,p,sw,seg,ok);wrap.append(s);document.body.append(wrap);document.addEventListener('keydown',key,true);draw();cb.focus({preventScroll:true});
}
window.forgeOpenOneHand=open;
window.forgeOneHandLabel=()=>{const c=cur();return c.on?(c.side==='left'?'An · links':'An · rechts'):'Aus';};
function boot(){styles();apply();setInterval(apply,1500);}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();

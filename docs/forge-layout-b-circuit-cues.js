/* FORGE Layout B · Zirkel-Countdown mit Ton, Sprache und Vibration (#121).
 *
 * - Letzte 3 Sekunden jeder ZEITGESTEUERTEN Phase (Arbeit auf Zeit, Wechsel,
 *   Rundenpause): 3 · 2 · 1 sichtbar groß, kurzer Piepton je Sekunde und ein
 *   klar anderer Startton beim Phasenwechsel. Wiederholungsübungen haben keinen
 *   Countdown (Ende über „Fertig“).
 * - Optional: Sprachansage „Three, two, one, go!“ (Englisch) oder „Drei, zwei,
 *   eins, los!“ und „Next: …“ / „Als Nächstes: …“ zur nächsten Übung.
 * - Alles einzeln schaltbar und dauerhaft gespeichert: state.forgeCircuitAudio.
 * - Je Phase und Sekunde höchstens ein Signal; keine Signale in Pause, im
 *   Hintergrund oder als Nachholen nach einem Zeitsprung.
 * - Töne werden synthetisch erzeugt (WebAudio), keine Mediendateien; ohne
 *   Audio funktioniert alles weiter (Anzeige + optional Vibration).
 */
(function(){
'use strict';
const DEF=Object.freeze({beep:true,voice:false,announce:false,vibrate:true,lang:'en'});
const WORDS=Object.freeze({en:{3:'Three',2:'Two',1:'One',go:'Go!',next:'Next: '},de:{3:'Drei',2:'Zwei',1:'Eins',go:'Los!',next:'Als Nächstes: '}});
function settings(raw){
 const s=raw&&typeof raw==='object'?raw:{};
 return {beep:s.beep!==undefined?!!s.beep:DEF.beep,voice:!!s.voice,announce:!!s.announce,
  vibrate:s.vibrate!==undefined?!!s.vibrate:DEF.vibrate,lang:s.lang==='de'?'de':'en'};
}
/* Welches Signal gehört zu diesem Tick? (pure, getestet)
 * prev: {key,left} der zuletzt gesehenen Phase/Sekunde oder null.
 * Nur wenn die Sekunde genau um 1 weiterzählt (kein Nachholen nach Sprüngen). */
function countCue(prev,key,left,running){
 if(!running||!(left>=1&&left<=3))return null;
 if(!prev||prev.key!==key)return null;            // Phase gerade erst gesehen: nichts nachholen
 if(prev.left!==left+1)return null;               // nur echter 1-Sekunden-Schritt
 return left;
}
/* Ansage-Text der nächsten Übung, lange Namen gekürzt (pure, getestet). */
function nextText(lang,name){
 const w=WORDS[lang==='de'?'de':'en'];let n=String(name||'').replace(/\s*\(.*?\)\s*/g,' ').trim();
 if(n.length>34)n=n.slice(0,32).replace(/\s+\S*$/,'')+'';
 return n?w.next+n:'';
}
const api={DEF,WORDS,settings,countCue,nextText};
window.ForgeCircuitCues=api;
if(typeof document==='undefined')return;

function S(){return typeof state!=='undefined'?state:null;}
function cfg(){const s=S();return settings(s&&s.forgeCircuitAudio);}
function setCfg(k,v){const s=S();if(!s)return;s.forgeCircuitAudio=Object.assign(settings(s.forgeCircuitAudio),{[k]:v});try{save();}catch(e){}}
let ctx=null;
/* Audio nur nach echter Nutzeraktion freischalten (Autoplay-Regeln). */
function unlock(){
 try{
  const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
  if(!ctx)ctx=new AC();if(ctx.state==='suspended')ctx.resume().catch(()=>{});
 }catch(e){ctx=null;}
}
function tone(freq,ms,gain){
 if(!ctx||ctx.state!=='running')return false;
 try{
  const o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime;
  o.type='sine';o.frequency.value=freq;
  g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(gain,t+0.012);g.gain.exponentialRampToValueAtTime(0.0001,t+ms/1000);
  o.connect(g).connect(ctx.destination);o.start(t);o.stop(t+ms/1000+0.02);return true;
 }catch(e){return false;}
}
function say(text,lang){
 try{
  const sy=window.speechSynthesis;if(!sy||!text)return false;
  const u=new SpeechSynthesisUtterance(text);u.lang=lang==='de'?'de-DE':'en-US';u.rate=1.05;u.volume=1;
  sy.cancel();sy.speak(u);return true;
 }catch(e){return false;}
}
function buzz(p){try{navigator.vibrate&&navigator.vibrate(p);}catch(e){}}
function visible(){return document.visibilityState==='visible';}
let last=null; // {key,left}
let lastGo='';
/* Aufruf aus dem Zirkel-Ticker. */
function onTick(run){
 if(!run||run.done)return;
 const p=run.phases&&run.phases[run.idx];if(!p)return;
 const key=run.startedAt+':'+run.idx;
 const timed=p.secs>0;
 const left=timed?remainingOf(run):0;
 const n=timed&&visible()?countCue(last,key,left,run.running):null;
 last={key,left};
 const big=document.getElementById('forgeZkBig');
 if(big){const c=timed&&run.running&&left>=1&&left<=3;big.classList.toggle('zr-count',c);if(c&&big.dataset.n!==String(left)){big.dataset.n=String(left);big.classList.remove('zr-pop');void big.offsetWidth;big.classList.add('zr-pop');}if(!c)delete big.dataset.n;}
 if(n==null)return;
 const c=cfg();
 if(c.beep)tone(880,110,0.18);
 if(c.voice)say(WORDS[c.lang][n],c.lang);
 if(c.vibrate)buzz(35);
}
function remainingOf(r){
 try{if(window.ForgeCircuitCore&&window.ForgeCircuitCore.remaining)return window.ForgeCircuitCore.remaining(r,Date.now());}catch(e){}
 if(!r.running)return Math.max(0,Number(r.left)||0);
 return Math.max(0,Math.ceil(((Number(r.endsAt)||0)-Date.now())/1000));
}
/* Phasenwechsel: Startton (nur wenn die vorige Phase zeitgesteuert abgelaufen ist) und Ansage. */
function onPhase(run,auto){
 if(!run||run.done||!visible())return;
 const p=run.phases&&run.phases[run.idx];if(!p)return;
 const key=run.startedAt+':'+run.idx;if(lastGo===key)return;lastGo=key;
 last={key,left:p.secs>0?p.secs:0};
 const c=cfg();
 if(auto&&run.running){
  if(c.beep){tone(1320,160,0.22);setTimeout(()=>tone(1760,220,0.2),170);}
  if(c.vibrate)buzz(p.type==='work'?[120]:[60]);
 }
 const sayGo=auto&&run.running&&c.voice&&p.type==='work';
 let line='';
 if(c.announce&&p.type!=='work'&&p.secs>=4)line=nextText(c.lang,p.name);
 else if(c.announce&&p.type==='work'&&auto&&!(run.phases[run.idx-1]&&run.phases[run.idx-1].type!=='work'))line=nextText(c.lang,p.name);
 if(sayGo)say(WORDS[c.lang].go+(line?' '+line.slice(WORDS[c.lang].next.length):''),c.lang);
 else if(line)say(line,c.lang);
}
/* Bedienfeld im Player: Lautsprecher-Taste + kleines Menü. */
function button(){
 const c=cfg();const on=c.beep||c.voice;
 const b=document.createElement('button');b.type='button';b.className='zr-snd'+(on?' on':'');
 b.textContent=on?'🔊':'🔇';b.setAttribute('aria-label','Signale: '+(on?'an':'aus')+' – Einstellungen');
 b.addEventListener('click',e=>{e.stopPropagation();unlock();menu(b);});
 return b;
}
let box=null;
function closeMenu(){if(box){box.remove();box=null;}}
function menu(anchor){
 if(box){closeMenu();return;}
 const c=cfg();
 box=document.createElement('div');box.className='zr-sndbox';box.setAttribute('role','dialog');box.setAttribute('aria-label','Signale im Zirkel');
 const row=(k,label,sub)=>{const l=document.createElement('label');l.className='zr-sw';const i=document.createElement('input');i.type='checkbox';i.checked=!!c[k];
  i.addEventListener('change',()=>{setCfg(k,i.checked);unlock();if(k==='beep'&&i.checked)tone(880,110,0.18);refresh();});
  const t=document.createElement('span');t.textContent=label;if(sub){const s=document.createElement('small');s.textContent=sub;t.append(s);}l.append(i,t);return l;};
 box.append(row('beep','Pieptöne','3 · 2 · 1 und Startton'),row('voice','Sprachansage','„Three, two, one, go!“'),row('announce','Nächste Übung ansagen'),row('vibrate','Vibration'));
 const lang=document.createElement('div');lang.className='zr-lang';
 [['en','English'],['de','Deutsch']].forEach(([k,t])=>{const b=document.createElement('button');b.type='button';b.textContent=t;b.className=c.lang===k?'on':'';b.setAttribute('aria-pressed',String(c.lang===k));b.addEventListener('click',()=>{setCfg('lang',k);closeMenu();menu(anchor);});lang.append(b);});
 box.append(lang);
 const ok=document.createElement('button');ok.type='button';ok.className='zr-sndok';ok.textContent='Fertig';ok.addEventListener('click',closeMenu);box.append(ok);
 (anchor.closest('.forge-lb-zkrun')||document.body).append(box);
 function refresh(){const n=cfg(),on=n.beep||n.voice;anchor.textContent=on?'🔊':'🔇';anchor.classList.toggle('on',on);}
}
function css(){
 if(document.getElementById('forgeZkCueCss'))return;
 const st=document.createElement('style');st.id='forgeZkCueCss';
 st.textContent=[
  '.forge-lb-zkrun .zr-snd{width:44px;height:40px;border-radius:20px;border:1.5px solid #3a4556;background:#121925;color:#f3f7fc;font-size:18px;line-height:1;flex:0 0 auto}',
  '.forge-lb-zkrun .zr-snd.on{border-color:#9EFF00}',
  '.forge-lb-zkrun .zr-big.zr-count{color:#9EFF00}',
  '.forge-lb-zkrun .zr-big.zr-pop{animation:zrPop .45s ease-out}',
  '@keyframes zrPop{0%{transform:scale(1.28)}100%{transform:scale(1)}}',
  '@media (prefers-reduced-motion:reduce){.forge-lb-zkrun .zr-big.zr-pop{animation:none}}',
  '.zr-sndbox{position:absolute;left:12px;right:12px;top:64px;z-index:5;background:#121925;border:1.5px solid #9EFF00;border-radius:18px;padding:12px 14px;display:flex;flex-direction:column;gap:8px;box-shadow:0 16px 40px rgba(0,0,0,.55);color:#f3f7fc;font:15px/1.35 Inter,system-ui,sans-serif}',
  '.zr-sw{display:flex;gap:12px;align-items:center;min-height:40px}.zr-sw input{width:22px;height:22px;accent-color:#9EFF00;flex:0 0 auto}.zr-sw small{display:block;color:#95a3b7;font-size:12px}',
  '.zr-lang{display:flex;gap:8px}.zr-lang button{flex:1;height:38px;border-radius:19px;border:1px solid #3a4556;background:#171e2a;color:#f3f7fc;font:700 13px/1 Inter,system-ui,sans-serif}.zr-lang button.on{border-color:#9EFF00;color:#d9f59a}',
  '.zr-sndok{height:42px;border:0;border-radius:21px;background:#9EFF00;color:#142016;font:800 15px/1 Inter,system-ui,sans-serif}'
 ].join('\n');document.head.append(st);
}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState!=='visible'){last=null;try{window.speechSynthesis&&window.speechSynthesis.cancel();}catch(e){}}});
// Jede Nutzeraktion im Player schaltet Audio frei (nötig für Android-WebView/PWA).
document.addEventListener('pointerdown',e=>{if(e.target&&e.target.closest&&e.target.closest('.forge-lb-zkrun,.forge-lb-zk'))unlock();},true);
window.ForgeCircuitCuesUI=Object.freeze({onTick,onPhase,button,closeMenu,unlock,css});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',css,{once:true});else css();
})();

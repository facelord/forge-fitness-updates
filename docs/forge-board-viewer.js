/* FORGE · Übungstafel als Bilder + Text (#106, Teil „Foto-Paare“).
 *
 * Tippt man eine Übungstafel an, zeigt FORGE nicht mehr die ganze Tafel mit
 * kleiner Schrift, sondern:
 *   oben  – die Fotos groß untereinander (Start, Ende, ggf. Variante/Ablauf)
 *   unten – beim Scrollen Muskeln, Ablauf, Tipps, leichtere Variante, Hinweise
 * Separate Start- und Endfotos laden, bei Ladefehler auf Tafelausschnitt zurückfallen.
 * (board-content.json). Ohne Daten für eine Tafel bleibt die bisherige Ansicht.
 * „Ganze Tafel anzeigen“ öffnet weiterhin das Original.
 */
(function(){
'use strict';
const LABEL={start:'Startposition',end:'Endposition',combo:'Start & Ende',variant:'Leichtere Variante',sequence:'Einstieg Schritt für Schritt',extra:''};
/* Zuschnitt als CSS-Werte in Prozent (pure, getestet). */
function cropStyle(box,W,H){
 const [x,y,w,h]=box;
 return {ratio:w/h,width:(W/w*100),left:(-x/w*100),top:(-y/h*100)};
}
/* Schlüssel aus einer Bild-URL: „strength-boards/bankdruecken.webp“ (pure). */
function keyOf(src){const m=/((?:strength|mobility)-boards\/[^?#]+)/.exec(String(src||''));return m?decodeURIComponent(m[1]):'';}
const api={cropStyle,keyOf,LABEL};
window.ForgeBoardViewer=api;
if(typeof document==='undefined')return;

let data=null,loading=null;
function load(){
 if(data||loading)return loading;
 loading=fetch('./board-content.json',{cache:'force-cache'}).then(r=>{if(!r.ok)throw Error('board-content');return r.json();})
  .then(d=>{data=d&&d.boards?d.boards:{};return data;}).catch(e=>{console.warn('FORGE Tafeltexte',e);data={};return data;});
 return loading;
}
function el(t,c,x){const e=document.createElement(t);if(c)e.className=c;if(x!==undefined)e.textContent=x;return e;}
function styles(){
 if(document.getElementById('forge-board-viewer-css'))return;
 const st=document.createElement('style');st.id='forge-board-viewer-css';
 st.textContent=`
.forge-bv{position:fixed;inset:0;z-index:2147483200;background:rgba(3,6,10,.86);display:flex;justify-content:center}
.forge-bv-sheet{width:min(560px,100%);height:100%;overflow-y:auto;-webkit-overflow-scrolling:touch;background:#0e141d;color:#f3f7fc;font:15px/1.4 Inter,system-ui,sans-serif;padding-bottom:calc(28px + env(safe-area-inset-bottom));overscroll-behavior:contain}
.forge-bv-bar{position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:10px;padding:calc(12px + env(safe-area-inset-top)) 14px 12px 16px;background:rgba(14,20,29,.96);border-bottom:1px solid #1f2836}
.forge-bv-bar div{flex:1;min-width:0}.forge-bv-bar b{display:block;font-size:18px;line-height:1.2}.forge-bv-bar small{display:block;color:#95a3b7;font-size:12px;font-weight:600;margin-top:2px}
.forge-bv-x{flex:0 0 auto;width:42px;height:42px;border-radius:21px;border:1px solid #3a4556;background:#171e2a;color:#f3f7fc;font-size:18px}
.forge-bv-pics{display:flex;flex-direction:column;gap:10px;padding:12px 12px 2px}
.forge-bv-pic{position:relative;overflow:hidden;border-radius:16px;outline:1px solid #263142;background:#05080d}
.forge-bv-pic img{position:absolute;max-width:none;max-height:none;height:auto;display:block;user-select:none;-webkit-user-drag:none}
.forge-bv-fig{margin:0;display:flex;flex-direction:column;gap:6px}.forge-bv-fig.small{width:72%;align-self:center}
.forge-bv-lab{color:#9EFF00;font-size:13px;font-weight:700;text-align:center;line-height:1.3;padding:0 6px}
.forge-bv-ai{align-self:flex-end;color:#c3cddb;font-size:11px;padding:4px 8px;border-radius:8px}
.forge-bv-hint{text-align:center;color:#95a3b7;font-size:13px;padding:10px 0 0}
.forge-bv-sec{margin:12px 12px 0;background:#121925;border:1px solid #232d3c;border-radius:16px;padding:14px 16px}
.forge-bv-sec h3{margin:0 0 8px;font-size:12px;letter-spacing:1.4px;text-transform:uppercase;color:#9EFF00}
.forge-bv-mus{display:flex;gap:10px;margin:8px 0}.forge-bv-dot{flex:0 0 12px;height:12px;border-radius:3px;margin-top:4px}
.forge-bv-mus b{display:block;font-size:14px}.forge-bv-mus span{color:#c3cddb;font-size:14px;line-height:1.4}
.forge-bv ul,.forge-bv ol{margin:0;padding-left:20px}.forge-bv li{margin:6px 0;font-size:15px;line-height:1.4;color:#e6ecf4}.forge-bv li::marker{color:#9EFF00;font-weight:800}
.forge-bv p.t{margin:4px 0;color:#e6ecf4}
.forge-bv-full{display:block;margin:16px auto 0;min-height:44px;border-radius:22px;border:1px solid #3a4556;background:#171e2a;color:#f3f7fc;font:700 14px/1 Inter,system-ui,sans-serif;padding:0 18px}
.forge-bv-full+img{display:block;width:calc(100% - 24px);margin:12px auto 0;border-radius:12px}`;
 document.head.append(st);
}
function pic(src,W,H,ph){
 const c=cropStyle(ph.box,W,H);
 const fig=el('figure','forge-bv-fig'+(ph.small?' small':''));
 const box=el('div','forge-bv-pic');box.style.aspectRatio=String(c.ratio);
 const img=el('img');img.alt=ph.label||LABEL[ph.kind]||'Übungsbild';img.loading='eager';img.decoding='async';
 function crop(){img.onerror=null;img.src=src;img.style.width=c.width+'%';img.style.left=c.left+'%';img.style.top=c.top+'%';}
 if(ph.file){img.onerror=crop;img.style.width='100%';img.style.left=img.style.top='0';img.src=new URL(ph.file,document.baseURI).href;}else crop();
 box.append(img);
 fig.append(box);
 if(ph.label)fig.append(el('figcaption','forge-bv-lab',ph.label));
 return fig;
}
function section(title,body){const s=el('section','forge-bv-sec');s.append(el('h3','',title),body);return s;}
function list(items,ordered){const l=el(ordered?'ol':'ul');items.forEach(t=>l.append(el('li','',t)));return l;}
/* Öffnet die Ansicht; liefert eine Schließen-Funktion oder null (dann bleibt die alte Ansicht). */
function open(src,title,onFull){
 const k=keyOf(src);if(!k)return null;
 if(!data){load();return null;}
 const d=data[k];if(!d||!Array.isArray(d.photos)||!d.photos.length)return null;
 styles();
 const wrap=el('div','forge-bv');wrap.setAttribute('role','dialog');wrap.setAttribute('aria-modal','true');wrap.setAttribute('aria-label',(d.title||title||'Übung')+' – Bilder und Text');
 const sh=el('div','forge-bv-sheet');
 const bar=el('div','forge-bv-bar');const t=el('div');t.append(el('b','',d.title||title||'Übung'));if(d.tag)t.append(el('small','',d.tag));
 const x=el('button','forge-bv-x','✕');x.type='button';x.setAttribute('aria-label','Schließen');bar.append(t,x);
 const pics=el('div','forge-bv-pics');d.photos.forEach(ph=>pics.append(pic(src,d.w,d.h,ph)));
 pics.prepend(el('span','forge-bv-ai','KI-generiert'));
 sh.append(bar,pics);
 const has=(d.muscles&&d.muscles.length)||(d.steps&&d.steps.length)||(d.tips&&d.tips.length)||(d.easy&&d.easy.length)||(d.info&&d.info.length);
 if(has)sh.append(el('div','forge-bv-hint','↓ Muskeln, Ablauf & Tipps'));
 if(d.muscles&&d.muscles.length){const b=el('div');d.muscles.forEach((m,i)=>{const r=el('div','forge-bv-mus');const dot=el('i','forge-bv-dot');dot.style.background=['#ff3b3b','#ff9a2e','#5ec8c4'][i]||'#8b97a8';const tx=el('div');if(m.label)tx.append(el('b','',m.label));tx.append(el('span','',m.text||''));r.append(dot,tx);b.append(r);});sh.append(section(d.musclesTitle||'Muskelgruppe',b));}
 if(d.steps&&d.steps.length)sh.append(section('Ablauf',list(d.steps,true)));
 if(d.tips&&d.tips.length)sh.append(section('Tipps',list(d.tips)));
 if(d.easy&&d.easy.length)sh.append(section(d.easyTitle||'Leichtere Variante',list(d.easy)));
 (d.info||[]).forEach(s=>{if(s&&s.lines&&s.lines.length)sh.append(section(s.title||'Hinweise',list(s.lines)));});
 const full=el('button','forge-bv-full','Ganze Tafel anzeigen');full.type='button';
 full.addEventListener('click',()=>{if(typeof onFull==='function'){onFull();return;}const im=el('img');im.src=src;im.alt='Original-Übungstafel';full.replaceWith(im);});
 sh.append(full);
 wrap.append(sh);
 const oldOverflow=document.body.style.overflow;document.body.style.overflow='hidden';
 const prevFocus=document.activeElement;
 function key(e){if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();}}
 function close(){wrap.remove();document.body.style.overflow=oldOverflow;document.removeEventListener('keydown',key,true);try{prevFocus&&prevFocus.focus&&prevFocus.focus({preventScroll:true});}catch(e){}}
 x.addEventListener('click',e=>{e.stopPropagation();close();});
 wrap.addEventListener('click',e=>{if(e.target===wrap)close();});
 document.addEventListener('keydown',key,true);
 document.body.append(wrap);x.focus({preventScroll:true});
 return close;
}
window.ForgeBoardViewerUI=Object.freeze({open,load,ready:()=>!!data,has:src=>!!(data&&data[keyOf(src)])});
const idle=window.requestIdleCallback||(f=>setTimeout(f,1500));
idle(()=>load());
})();

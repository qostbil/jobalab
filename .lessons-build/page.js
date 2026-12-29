const S=JSON.parse(document.getElementById('data').textContent);
const STG=[['Көр','eye'],['Түсін','bulb'],['Тексер','help'],['Жаса','tool']];
const I={eye:'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',bulb:'<path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/>',help:'<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/>',tool:'<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/>',
 back:'<path d="M15 18l-6-6 6-6"/>',next:'<path d="M9 18l6-6-6-6"/>',check:'<path d="M20 6L9 17l-5-5"/>',lock:'<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',map:'<path d="M9 3L3 6v15l6-3 6 3 6-3V3l-6 3z"/><path d="M9 3v15M15 6v15"/>',redo:'<path d="M1 4v6h6"/><path d="M3.5 15a9 9 0 1 0 2.1-9.4L1 10"/>'};
const ic=k=>`<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>`;
const masc=(p,c='')=>`<img class="masc ${c}" src="img/${p}.webp" alt="" aria-hidden="true">`;
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
// [түсіндірме] жақшаларын сөздік белгісіне айналдырады
const gl=s=>esc(s).replace(/\[([^\]]+)\]/g,'<span class="gl">$1</span>');
let done=new Set(['0-0','0-1','0-2','1-0']),lv=1,mod=1,stg=0,ans=null,view='level';
const isDone=(l,m)=>done.has(l+'-'+m);
const lvDone=l=>[0,1,2].every(m=>isDone(l,m));
const cur=()=>{for(let l=0;l<9;l++)for(let m=0;m<3;m++)if(!isDone(l,m))return [l,m];return [9,0]};
const lvState=l=>lvDone(l)?'done':cur()[0]===l?'now':'lock';
function toast(m,p='jump'){const t=document.createElement('div');t.className='toast';t.innerHTML=`${masc(p)}<span>${esc(m)}</span>`;document.body.append(t);setTimeout(()=>t.remove(),2600)}

function map(){return `<div class="map" role="list">${S.map((L,l)=>{const st=lvState(l);return `<button class="node ${st}${l===lv?' sel':''}" role="listitem" data-lv="${l}" style="--lc:${L.col}" aria-label="${l+1}-деңгей: ${esc(L.title)}">
 <span class="dot">${st==='done'?ic('check'):st==='lock'?ic('lock'):l+1}</span><span class="nt">${esc(L.title)}</span><span class="nd">${[0,1,2].map(m=>`<i class="${isDone(l,m)?'on':''}"></i>`).join('')}</span></button>`}).join('')}</div>`}

function modList(){const L=S[lv];return `<div class="mods">${L.steps.map((s,m)=>`<button class="mod${m===mod?' sel':''}${isDone(lv,m)?' ok':''}" data-mod="${m}"><span class="mn">${isDone(lv,m)?ic('check'):m+1}</span><span><b>${esc(s.t)}</b><small>${isDone(lv,m)?'Бітті':m===mod?'Қазір ашық':'4 қадам · 5–7 минут'}</small></span></button>`).join('')}</div>`}

function stage(){const L=S[lv],M=L.mods[mod],st=L.steps[mod];
 if(stg===0)return `<div class="see"><div class="dw" data-z="${mod}">${L.svg}</div><ol class="pts">${M.pts.map(p=>`<li>${gl(p)}</li>`).join('')}</ol></div>`;
 if(stg===1)return `<div class="und">${masc(L.pose,'big')}<div class="bub"><p class="k" style="margin:0 0 4px">Қарапайым тілмен</p><p class="ana">${esc(M.ana)}</p><p>${esc(st.lesson)}</p>${M.pts.join(' ').match(/\[[^\]]+\]/)?`<p class="k">Сөздік: ${M.pts.flatMap(p=>[...p.matchAll(/(\S+) \[([^\]]+)\]/g)].map(x=>`<b>${esc(x[1])}</b> — ${esc(x[2])}`)).join(' · ')}</p>`:''}</div></div>`;
 if(stg===2){const [q,opts,ok]=M.q;return `<div class="quiz"><h3>${esc(q)}</h3><div class="opts">${opts.map((o,i)=>`<button class="opt${ans===null?'':i===ok?' right':i===ans?' wrong':''}" data-ans="${i}" ${ans!==null?'disabled':''}><span class="ol">${'АӘБ'[i]}</span>${esc(o)}</button>`).join('')}</div>
  ${ans===null?'':ans===ok?`<div class="fb ok">${masc('jump','sm')}<span><b>Дұрыс!</b> Енді тапсырманы орындауға болады.</span></div>`:`<div class="fb bad">${masc('thinking','sm')}<span><b>Тағы бір ойланып көр.</b> «Көр» қадамындағы сызбаға қайта қарашы.</span><button class="btn g sm" data-retry>${ic('redo')}Қайта көру</button></div>`}</div>`}
 return `<div class="do"><div class="task">${masc('checklist','sm')}<div><p class="k" style="margin:0">Тапсырма</p><p style="margin:2px 0 0;font-weight:600">${esc(st.do)}</p></div></div>
  <label class="chk"><input type="checkbox" id="did" ${isDone(lv,mod)?'checked disabled':''}> Тапсырманы орындадым, нәтижесін сақтадым</label>
  ${isDone(lv,mod)?`<div class="fb ok">${masc('trophy','sm')}<span>Бұл модуль бітті.</span></div>`:`<div class="row"><button class="btn perched" data-finish>${masc(L.pose,'on-btn')}${ic('check')}Орындадым</button><span class="k">Келесі модуль ашылады</span></div>`}</div>`}

function lesson(){const L=S[lv],st=L.steps[mod];const locked=lvState(lv)==='lock';
 return `<section class="c les" style="--lc:${L.col}"><div class="lh"><span class="chip b">${lv+1}-деңгей · ${mod+1}-модуль</span><h3>${esc(st.t)}</h3>${locked?`<span class="chip w">${ic('lock')}Жабық: демо үшін ашық</span>`:''}</div>
 <div class="stp" role="tablist">${STG.map(([n,k],i)=>`<button role="tab" aria-selected="${i===stg}" class="${i<stg?'past':''}" data-stg="${i}">${ic(k)}${n}</button>`).join('')}</div>
 <div class="body">${stage()}</div>
 <div class="nav"><button class="btn g" data-prev ${stg===0?'disabled':''}>${ic('back')}Артқа</button><span class="sp"></span>${stg<3?`<button class="btn" data-next ${stg===2&&ans!==S[lv].mods[mod].q[2]?'disabled':''}>${ic('next')}${['Түсіндірмеге','Тексеруге','Тапсырмаға'][stg]}</button>`:''}</div></section>`}

function render(){const L=S[lv];
 document.getElementById('app').innerHTML=`<p class="note">Сызба: оқушы деңгейлер картасынан деңгейді таңдайды, әр деңгейде 3 модуль бар, әр модуль 4 қадамнан тұрады: <b>Көр</b> (сызба), <b>Түсін</b> (қарапайым тілмен), <b>Тексер</b> (бір сұрақ), <b>Жаса</b> (тапсырма). Мәтіндер — ұсыныс, өзгертуге болады.</p>
 <div class="head"><h2>${ic('map')}VibeCoders деңгейлері</h2><span class="sp"></span><span class="chip ok">${done.size} / 27 модуль</span></div>
 ${map()}
 <div class="lvl" style="--lc:${L.col}"><aside class="c side"><div class="lt">${masc(L.pose,'mid')}<div><span class="k">${lv+1}-деңгей</span><h3>${esc(L.title)}</h3></div></div>${modList()}<div class="bar"><i style="width:${[0,1,2].filter(m=>isDone(lv,m)).length/3*100}%"></i></div></aside>${lesson()}</div>
 ${cur()[0]===9?`<div class="c fb ok" style="margin-top:14px">${masc('team','sm')}<span><b>Барлық деңгей бітті.</b> Команда тапсырмалары ашылды.</span></div>`:''}`;
 sync()}
function sync(){document.querySelectorAll('[data-theme-set]').forEach(b=>b.setAttribute('aria-pressed',String((document.documentElement.dataset.theme||'dark')===b.dataset.themeSet)));
 document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(document.body.classList.contains('phone')===(b.dataset.view==='phone'))))}
const go=(l,m)=>{lv=l;mod=m;stg=0;ans=null;render()};
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b.disabled)return;const d=b.dataset;
 if(d.themeSet){document.documentElement.dataset.theme=d.themeSet;try{localStorage.setItem('jobax-theme',d.themeSet)}catch(x){}sync()}
 if(d.view){document.body.classList.toggle('phone',d.view==='phone');sync()}
 if(d.lv){const l=+d.lv;go(l,lvState(l)==='now'?cur()[1]:0)}
 if(d.mod){go(lv,+d.mod)}
 if(d.stg){stg=+d.stg;render()}
 if('next' in d){stg++;render()}
 if('prev' in d){stg--;render()}
 if(d.ans){ans=+d.ans;render()}
 if('retry' in d){ans=null;stg=0;render()}
 if('finish' in d){if(!document.getElementById('did').checked)return toast('Алдымен тапсырманы орындадым деп белгіле','thinking');
  done.add(lv+'-'+mod);const [l,m]=cur();
  if(lvDone(lv)&&l!==lv)toast(`${lv+1}-деңгей бітті! Келесі деңгей ашылды`,'trophy');else toast('Модуль бітті','jump');
  l<9?go(l,m):render()}
});
render();

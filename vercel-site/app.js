(function(){
const CO=[
 ['SpaceX','SX','#1b2a4a',1770,'IPO · Jun 2026',180],
 ['Anthropic','A','#cc785c',965,'Series H',1480],
 ['OpenAI','AI','#0a8a6f',852,'Primary round',184],
 ['Stripe','S','#635bff',159,'Tender offer',75],
 ['Databricks','db','#ee3d2b',134,'Series K',116],
 ['Anduril','AL','#3a3b40',60,'Series G',157],
 ['Ramp','R','#d9c11f',32,'Series F',100],
 ['Perplexity','P','#20808d',20,'Growth',122]
];
const fmtV=v=>v>=1000?'$'+(v/1000).toFixed(2)+'T':'$'+v+'B';
const ico=(m,c,n)=>{const s=n&&window.fcLogoSrc&&window.fcLogoSrc(n);return s?`<i class="lr"><img src="${s}" alt=""></i>`:`<i style="background:${c}">${m}</i>`;};
const rows=document.getElementById('idxRows');
if(!rows)return;
rows.innerHTML=CO.map((c,i)=>`<tr><td>${i+1}</td><td><div class="co">${ico(c[1],c[2],c[0])}${c[0]}</div></td><td class="r">${fmtV(c[3])}</td><td class="r hm">${c[4]}</td><td class="r up">+${c[5]}%</td></tr>`).join('');

/* index chart */
const SER=(()=>{let v=5.9,a=[];for(let i=0;i<52;i++){v*=1+(Math.sin(i*.7)*.012+.0075+(i%9===0?-.02:0));a.push(v);}return a;})();
function line(svg,data,w,h,pad,fill){
 const mn=Math.min(...data),mx=Math.max(...data);
 const pts=data.map((d,i)=>[pad+i*(w-pad*2)/(data.length-1),h-pad-(d-mn)/(mx-mn||1)*(h-pad*2)]);
 const p=pts.map((q,i)=>(i?'L':'M')+q[0].toFixed(1)+' '+q[1].toFixed(1)).join(' ');
 const id='g'+Math.random().toString(36).slice(2,7);
 svg.innerHTML=(fill?`<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fea757" stop-opacity=".35"></stop><stop offset="1" stop-color="#fea757" stop-opacity="0"></stop></linearGradient></defs><path d="${p} L${pts[pts.length-1][0]} ${h} L${pts[0][0]} ${h} Z" fill="url(#${id})"></path>`:'')+
 `<path class="ln" d="${p}" fill="none" stroke="#fea757" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"></path>`+
 (fill?`<circle cx="${pts[pts.length-1][0]}" cy="${pts[pts.length-1][1]}" r="4" fill="#fea757"></circle>`:'');
 const ln=svg.querySelector('.ln');
 try{const L=ln.getTotalLength();ln.style.strokeDasharray=L;ln.style.strokeDashoffset=L;ln.getBoundingClientRect();ln.style.transition='stroke-dashoffset 1.2s ease';requestAnimationFrame(()=>ln.style.strokeDashoffset=0);}catch(e){}
}
const chart=document.getElementById('idxChart');
function drawIdx(m){const n=Math.round(52*m/12);line(chart,SER.slice(-n),600,170,8,true);}
document.getElementById('rng').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;document.querySelectorAll('#rng button').forEach(x=>x.classList.toggle('on',x===b));drawIdx(+b.dataset.r);});

/* count up */
function countUp(){document.querySelectorAll('[data-count]').forEach(el=>{
 const t=+el.dataset.count,pre=el.dataset.pre||'',suf=el.dataset.suf||'',dec=String(t).includes('.')?2:0;
 if(dec&&t<100)el.dataset.dec=t<10?2:1;
 const d=+(el.dataset.dec||0);let s=null;
 const step=ts=>{if(!s)s=ts;const p=Math.min(1,(ts-s)/1100),e=1-Math.pow(1-p,3);el.textContent=pre+(t*e).toLocaleString(undefined,{minimumFractionDigits:d,maximumFractionDigits:d})+suf;if(p<1)requestAnimationFrame(step);};
 requestAnimationFrame(step);});}

/* transactions */
const TX=[
 ['Anthropic','Series H',30,'$965B',1],['SpaceX','Secondary trade',2.1,'$1.77T',1],['Databricks','Series K',5,'$134B',1],
 ['Ramp','Series F',0.5,'$32B',1],['Perplexity','Growth round',1,'$20B',1],['Anduril','Series G',2.5,'$60B',1],
 ['Stripe','Tender offer',1.2,'$159B',0],['OpenAI','Primary round',40,'$852B',1]
];
const coBy=n=>CO.find(c=>c[0]===n);
const feed=document.getElementById('feed');let txi=0,timer=null;
function txHTML(t,isNew){const c=coBy(t[0]);return `<div class="tx${isNew?' new':''}"><div class="co">${ico(c[1],c[2],c[0])}</div><div class="meta"><div class="t1">${t[0]} · ${t[1]}</div><div class="t2">Valuation ${t[3]} · ${isNew?'just now':(2+Math.floor(Math.random()*50))+'m ago'}</div></div><div class="amt">$${t[2]}B<small class="${t[4]?'up':'dn'}">${t[4]?'▲ up round':'▬ flat'}</small></div></div>`;}
function seedFeed(){feed.innerHTML=TX.slice(0,4).map(t=>txHTML(t,false)).join('');txi=4;}
function pushTx(){const t=TX[txi%TX.length];txi++;feed.insertAdjacentHTML('afterbegin',txHTML(t,true));while(feed.children.length>5)feed.lastElementChild.remove();}
const SEC=[['AI',38.4],['Fintech',7.9],['Defense',5.2],['Aerospace',4.1],['Health',3.6],['Consumer',2.6]];
const bars=document.getElementById('bars');
bars.innerHTML=SEC.map(s=>`<div class="bar-row"><span>${s[0]}</span><div class="tr"><div class="fl" data-w="${s[1]/38.4*100}"></div></div><b>$${s[1]}B</b></div>`).join('');
function growBars(){bars.querySelectorAll('.fl').forEach(f=>{f.style.width='0';requestAnimationFrame(()=>requestAnimationFrame(()=>f.style.width=f.dataset.w+'%'));});}

/* AI */
const ANS=[
 '<b>Anthropic</b> has grown from a reported ~$4B valuation in 2022 to <b>$965B</b> after its Series H, one of the fastest climbs of any private company. Growth was driven by enterprise demand for its Claude models.',
 '<b>SpaceX</b> ($1.77T) is the largest company in the index, driven by Starlink and launch revenue. <b>Anduril</b> ($60B) is smaller but grew faster this year (+157%), backed by defense contracts. Both depend heavily on government customers.',
 'This month, <b>6 of 9</b> new unicorns were AI companies. The largest AI raises were OpenAI ($40B), Anthropic ($30B) and Perplexity ($1B).'
];
const chat=document.getElementById('chat'),form=document.getElementById('askForm'),inp=document.getElementById('askIn');
function ask(q,i){
 form.insertAdjacentHTML('beforebegin',`<div class="bub me">${q.replace(/</g,'&lt;')}</div><div class="bub bot" data-t><span class="typing"><i></i><i></i><i></i></span></div>`);
 trim();
 setTimeout(()=>{const b=chat.querySelector('[data-t]');if(b){b.removeAttribute('data-t');b.innerHTML=ANS[i]??'In the full app, I\'d pull funding history, valuation changes and competitors for that company. Try one of the suggested questions to see a sample answer.';}},900);
}
function trim(){const b=chat.querySelectorAll('.bub');if(b.length>5){b[1].remove();b[2]&&b[2].remove();}}
document.querySelectorAll('.sugg button').forEach(b=>b.onclick=()=>ask(b.textContent,+b.dataset.q));
form.onsubmit=e=>{e.preventDefault();const q=inp.value.trim();if(!q)return;inp.value='';ask(q,-1);};

/* watchlist */
const WL=[['SpaceX','Alert: secondary price change'],['Anthropic','Alert: new funding round'],['Anduril','Alert: IPO filing']];
const wl=document.getElementById('wl');
wl.innerHTML=WL.map((w,i)=>{const c=coBy(w[0]);return `<div class="wc"><div class="top"><div class="co">${ico(c[1],c[2],c[0])}${c[0]}</div><span class="up">+${c[5]}%</span></div><div class="val">${fmtV(c[3])}</div><svg viewBox="0 0 200 46" preserveAspectRatio="none" id="sp${i}"></svg><div class="al">${w[1]}</div></div>`;}).join('');
function drawSpark(){WL.forEach((w,i)=>{let v=1,a=[];for(let k=0;k<24;k++){v*=1+Math.sin(k*(i+1)*.5)*.03+.02;a.push(v);}line(document.getElementById('sp'+i),a,200,46,3,false);});}

/* opportunities */
const OP=[['SpaceX','Secondary','$10,000','$1.77T',72],['Anthropic','Pre-IPO','$10,000','$965B',88],['OpenAI','Secondary','$10,000','$852B',64],['Anduril','Series G','$5,000','$60B',41]];
const opps=document.getElementById('opps');
if(opps)opps.innerHTML=OP.map(o=>{const c=coBy(o[0]);return `<div class="opp"><div class="top"><div class="co">${ico(c[1],c[2],c[0])}${o[0]}</div><span class="chip o">${o[1]}</span></div><div class="st"><div><small>Valuation</small><b>${o[3]}</b></div><div><small>Minimum</small><b>${o[2]}</b></div><div><small>1Y</small><b class="up">+${c[5]}%</b></div></div><div class="prog"><i data-w="${o[4]}"></i></div><div class="ft"><span>${o[4]}% allocated</span><a>Read memo →</a></div></div>`;}).join('');
function growOpps(){if(!opps)return;opps.querySelectorAll('.prog i').forEach(f=>{f.style.width='0';requestAnimationFrame(()=>requestAnimationFrame(()=>f.style.width=f.dataset.w+'%'));});}

/* tabs */
function show(id){
 document.querySelectorAll('.tab').forEach(t=>t.classList.toggle('on',t.dataset.v===id));
 document.querySelectorAll('.view').forEach(v=>v.classList.toggle('on',v.id===id));
 clearInterval(timer);
 if(id==='v-idx'){drawIdx(+document.querySelector('#rng .on').dataset.r);countUp();}
 if(id==='v-tx'){seedFeed();growBars();timer=setInterval(pushTx,2600);}
 if(id==='v-wl')drawSpark();
 if(id==='v-op')growOpps();
}
(function(){const side=document.querySelector('.app-side');if(!side||side.querySelector('.seg'))return;const seg=document.createElement('div');seg.className='seg';const bg=document.createElement('span');bg.className='pill-bg';seg.appendChild(bg);side.querySelectorAll('.tab').forEach(t=>seg.appendChild(t));side.appendChild(seg);})();
function movePill(){const on=document.querySelector('.seg .tab.on'),bg=document.querySelector('.seg .pill-bg');if(!on||!bg)return;bg.style.width=on.offsetWidth+'px';bg.style.transform='translateX('+on.offsetLeft+'px)';}
addEventListener('resize',movePill);
document.querySelectorAll('.tab').forEach(t=>t.onclick=()=>{show(t.dataset.v);movePill();});
const pg=document.querySelector('[data-page=premium],[data-page=membership]');let shown=false;
function onRoute(){const on=pg.classList.contains('active')||pg.classList.contains('on');if(on&&!shown){shown=true;show('v-idx');requestAnimationFrame(()=>requestAnimationFrame(movePill));}if(!on&&shown){shown=false;clearInterval(timer);}}
new MutationObserver(onRoute).observe(pg,{attributes:true,attributeFilter:['class']});onRoute();
document.querySelectorAll('[data-pp-jump]').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();const t=document.querySelector(a.getAttribute('href'));if(t)window.scrollTo({top:t.getBoundingClientRect().top+scrollY-80,behavior:'smooth'});}));
})();

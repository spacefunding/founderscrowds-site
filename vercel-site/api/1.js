(function(){
const UPGRADE='https://founderscrowd.beehiiv.com/upgrade';
const KEY='fc_profile_v2';
const I={
user:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"></circle><path d="M4 21c0-4 4-6 8-6s8 2 8 6"></path></svg>',
angel:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.5 6.7 19.4l1.2-6L3.4 9.3l6-.7z"></path></svg>',
rocket:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 15c-1.5 1.5-2 5-2 5s3.5-.5 5-2M14 4c3-1 6-1 6-1s0 3-1 6l-7 7-5-5z"></path><circle cx="15" cy="9" r="1.5"></circle></svg>',
bank:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 10l9-6 9 6M5 10v8M19 10v8M9 10v8M15 10v8M3 21h18"></path></svg>',
chart:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 3v18h18"></path><path d="m7 14 4-4 3 3 5-6"></path></svg>',
brief:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="7" width="18" height="13" rx="2"></rect><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>',
eye:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"></path><circle cx="12" cy="12" r="3"></circle></svg>'};
const STEPS=[
{id:'email',type:'email',k:'Let\'s get started',q:'What\'s your <em>email?</em>',sub:'Your free daily newsletter and your personalized plan will go here.'},
{id:'name',type:'text',k:'Step 1',q:'First, what should we <em>call you?</em>',sub:'We\'ll use it to personalize your newsletter and plan.',ph:'Your first name'},
{id:'investor_type',type:'one',k:'About you',q:'Which best describes you, {name}?',opts:[['Individual investor','Investing my own money',I.user],['Angel investor','I write checks into startups',I.angel],['Founder','Building or raising for a company',I.rocket],['Family office or wealth advisor','Investing for others',I.bank],['VC or fund professional','Working at a fund',I.chart],['Operator or professional','I follow the space for work',I.brief],['Just curious','Learning how private markets work',I.eye]]},
{id:'experience',type:'one',k:'Experience',q:'How long have you invested in <em>private markets?</em>',opts:[['I haven\'t yet'],['Less than 1 year'],['1–3 years'],['3–10 years'],['10+ years']]},
{id:'_s1',type:'stat',big:'40%',p:'of our 60,000 readers are accredited investors, from first-time angels to family offices.',h:'You\'re in good company, {name}.',hp:'Let\'s find the deals that fit you.'},
{id:'accredited',type:'one',k:'Investor status',q:'Are you an accredited investor?',sub:'In the US, generally $200K+ income or $1M+ net worth, excluding your home.',opts:[['Yes'],['No'],['Not sure']]},
{id:'annual_amount',type:'one',k:'Capital',q:'How much do you plan to invest in private markets <em>each year?</em>',opts:[['Nothing yet'],['Under $10K'],['$10K – $50K'],['$50K – $250K'],['$250K – $1M'],['$1M+']]},
{id:'check_size',type:'one',k:'Check size',q:'What\'s a typical check size for you?',opts:[['Under $1K'],['$1K – $10K'],['$10K – $50K'],['$50K – $250K'],['$250K+']]},
{id:'assets',type:'many',k:'Interests',q:'Which investments <em>interest you?</em>',sub:'Pick as many as you like.',grid:1,opts:[['Pre-IPO companies'],['Startups & venture'],['Secondaries'],['Private equity'],['Private credit'],['Real estate'],['Crypto & digital assets'],['Art & collectibles'],['Equity crowdfunding'],['Funds & syndicates']]},
{id:'sectors',type:'many',k:'Sectors',q:'Which sectors do you want <em>deals in?</em>',sub:'We\'ll prioritize these in your plan.',grid:1,opts:[['AI'],['Aerospace & space'],['Defense'],['Fintech'],['Data & software'],['Health & biotech'],['Energy & climate'],['Robotics'],['Consumer'],['Crypto']]},
{id:'_s2',type:'chart',q:'{name}, deal flow <em>compounds.</em>',p:'Members who review one opportunity a week build a pipeline of 50+ researched deals in a year. On your own, most people see a handful.'},
{id:'goal',type:'one',k:'Your goal',q:'What\'s your main goal right now?',opts:[['Find investment opportunities'],['Learn how private markets work'],['Track companies and valuations'],['Raise money for my startup'],['Build my investor network']]},
{id:'sources',type:'many',k:'Today',q:'Where do you find deals <em>today?</em>',sub:'Pick all that apply.',opts:[['Friends & personal network'],['Investment platforms'],['Newsletters & media'],['My advisor or bank'],['Angel groups & syndicates'],['Nowhere yet']]},
{id:'timeline',type:'one',k:'Timing',q:'When do you plan to make your <em>next investment?</em>',opts:[['In the next 30 days'],['In 1–3 months'],['In 3–12 months'],['Just exploring for now']]},
{id:'company',type:'text',k:'Almost done',q:'Where do you work?',sub:'Optional. Helps us tailor research to your industry.',ph:'Company or role',optional:1},
{id:'_m',type:'match'},
{id:'_plan',type:'plan'}];
const CO={Anthropic:['A','#cc785c','$965B','AI'],OpenAI:['AI','#0a8a6f','$852B','AI'],SpaceX:['SX','#1b2a4a','$1.77T','Aerospace & space'],Anduril:['AL','#3a3b40','$60B','Defense'],Stripe:['S','#635bff','$159B','Fintech'],Ramp:['R','#c9a90f','$32B','Fintech'],Databricks:['db','#ee3d2b','$134B','Data & software'],Perplexity:['P','#20808d','$20B','AI']};
let P=load(),idx=0,origin='subscribe',plan='monthly';
function load(){try{return JSON.parse(localStorage.getItem(KEY))||{};}catch(e){return {};}}
function save(){try{localStorage.setItem(KEY,JSON.stringify(P));}catch(e){}}
const nm=()=>P.name?P.name.charAt(0).toUpperCase()+P.name.slice(1):'there';
const fill=s=>(s||'').replace(/\{name\}/g,nm());
const el=document.createElement('div');el.className='ob';el.id='ob';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');
el.innerHTML='<div class="ob-top"><div class="ob-row"><button class="ob-back" aria-label="Back">←</button><div class="ob-logo"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="#fea757" clip-path="url(#fcSun)"></circle></svg>Founderscrowd</div><button class="ob-x" aria-label="Close">✕</button></div><div class="ob-bar"><i></i></div></div><div class="ob-main"></div>';
document.body.appendChild(el);
{const card=document.createElement('div');card.className='ob-card';while(el.firstChild)card.appendChild(el.firstChild);el.appendChild(card);}
el.addEventListener('mousedown',e=>{if(e.target===el)close();});
const main=el.querySelector('.ob-main'),bar=el.querySelector('.ob-bar i'),back=el.querySelector('.ob-back');
back.onclick=()=>{let j=idx-1;while(j>0&&(STEPS[j].type==='match'||skip(STEPS[j])))j--;if(j>=0)render(j);};
el.querySelector('.ob-x').onclick=()=>close();
addEventListener('keydown',e=>{if(e.key==='Escape'&&el.classList.contains('show'))close();});
function skip(s){return s.id==='email'&&P.email;}
function open(from){origin=from;el.classList.add('show');document.body.style.overflow='hidden';try{if(!history.state||!history.state.fcOb)history.pushState({fcOb:1},'');}catch(e){}
 let j=0;if(P.done){j=STEPS.findIndex(s=>s.type==='plan');}else{while(j<STEPS.length&&(skip(STEPS[j])||(STEPS[j].id&&STEPS[j].id[0]!=='_'&&P[STEPS[j].id]!=null&&STEPS[j].type!=='email')))j++;if(j>=STEPS.length-2)j=0;}
 render(j);}
function close(fromPop){if(!el.classList.contains('show'))return;el.classList.remove('show');document.body.style.overflow='';clearInterval(cdT);if(fromPop!==true){try{if(history.state&&history.state.fcOb)history.back();}catch(e){}}}
addEventListener('popstate',()=>{if(el.classList.contains('show'))close(true);});
function next(){let j=idx+1;while(j<STEPS.length&&skip(STEPS[j]))j++;render(j);}
function render(j){
 idx=j;const s=STEPS[j];const total=STEPS.length-1;
 bar.style.width=Math.round(j/total*100)+'%';
 back.hidden=j===0||s.type==='match'||(j===1&&P.email&&STEPS[0].id==='email'&&skip(STEPS[0]));
 el.scrollTop=0;
 let h='';
 if(s.type==='email'||s.type==='text'){
  h=`<div class="ob-step"><div class="ob-k">${s.k}</div><h2>${fill(s.q)}</h2>${s.sub?`<p class="ob-sub">${s.sub}</p>`:''}<form id="obF"><input class="ob-in" id="obIn" type="${s.type==='email'?'email':'text'}" placeholder="${s.type==='email'?'you@email.com':s.ph}" value="${(P[s.id]||'').replace(/"/g,'&quot;')}" ${s.optional?'':'required'} autocomplete="${s.type==='email'?'email':s.id==='name'?'given-name':'organization'}"><button class="ob-go" type="submit">Continue</button></form>${s.optional?'<button class="ob-skip" id="obSkip">Skip</button>':''}${s.type==='email'?'<p class="ob-fine">Free forever. Unsubscribe anytime.</p>':''}</div>`;
 }else if(s.type==='one'||s.type==='many'){
  const cur=P[s.id];const many=s.type==='many';
  h=`<div class="ob-step${s.grid?' wide':''}"><div class="ob-k">${s.k}</div><h2>${fill(s.q)}</h2>${s.sub?`<p class="ob-sub">${s.sub}</p>`:''}<div class="ob-opts${s.grid?' grid':''}">${s.opts.map(o=>{const on=many?(cur||[]).includes(o[0]):cur===o[0];return `<button class="ob-opt${many?'':' r'}${on?' on':''}" data-v="${o[0]}">${o[2]?`<span class="em">${o[2]}</span>`:''}<span class="tx">${o[0]}${o[1]?`<small>${o[1]}</small>`:''}</span><span class="bx">✓</span></button>`;}).join('')}</div>${many?`<button class="ob-go" id="obNext"${(cur||[]).length?'':' disabled'}>Continue</button>`:''}</div>`;
 }else if(s.type==='stat'){
  h=`<div class="ob-step ob-stat"><div class="ob-big">${s.big}</div><p>${s.p}</p><h3>${fill(s.h)}</h3><p>${s.hp}</p><button class="ob-go" id="obNext">Continue</button></div>`;
 }else if(s.type==='chart'){
  h=`<div class="ob-step"><h2>${fill(s.q)}</h2><div class="ob-chart"><div class="ck">Opportunities researched in year one</div>${chartSVG()}<div class="lg"><span><i></i><b>With Founderscrowd</b></span><span><i class="g"></i>On your own</span></div><div class="ill">Illustrative, based on one researched opportunity per week.</div></div><p class="ob-sub">${s.p}</p><button class="ob-go" id="obNext">Continue</button></div>`;
 }else if(s.type==='match'){
  const sec=(P.sectors&&P.sectors[0])||'private markets';
  h=`<div class="ob-step"><div class="ob-big" id="obPct">0%</div><h2 style="font-size:24px;margin-top:10px">Building your plan for ${sec} opportunities…</h2><div class="ob-prog"><i id="obPr"></i></div><div class="ob-checks"><div class="ck">Analyzing your answers</div>${['Investor profile','Risk & check size','Sector matching','Opportunity shortlist'].map(x=>`<div class="it">${x}<span>✓</span></div>`).join('')}</div></div>`;
 }else if(s.type==='plan'){h=planHTML();}
 main.innerHTML=h;wire(s);
}
function wire(s){
 const f=document.getElementById('obF');
 if(f){const inp=document.getElementById('obIn');setTimeout(()=>inp.focus(),60);
  f.onsubmit=e=>{e.preventDefault();const v=inp.value.trim();if(!v&&!s.optional)return;P[s.id]=v;save();
   if(s.id==='email'){send({email:v});}next();};
  const sk=document.getElementById('obSkip');if(sk)sk.onclick=()=>{P[s.id]='';save();next();};}
 main.querySelectorAll('.ob-opt').forEach(b=>b.onclick=()=>{
  const v=b.dataset.v;
  if(s.type==='one'){P[s.id]=v;save();main.querySelectorAll('.ob-opt').forEach(x=>x.classList.toggle('on',x===b));setTimeout(next,260);}
  else{const a=P[s.id]||[];const i=a.indexOf(v);i<0?a.push(v):a.splice(i,1);P[s.id]=a;save();b.classList.toggle('on');document.getElementById('obNext').disabled=!a.length;}
 });
 const n=document.getElementById('obNext');if(n)n.onclick=next;
 if(s.type==='chart')animChart();
 if(s.type==='match')runMatch();
 if(s.type==='plan')wirePlan();
}
function chartSVG(){
 const W=520,H=210,px=i=>20+i*(W-40)/12;
 const us=[2,4,7,11,16,21,26,31,36,41,46,51,56].map(v=>v),own=[2,2.5,3,3.5,4,4.5,5,5.5,6,6.5,7,7.5,8];
 const y=v=>H-30-v/60*(H-60);
 const path=a=>a.map((v,i)=>(i?'L':'M')+px(i).toFixed(1)+' '+y(v).toFixed(1)).join(' ');
 const grid=[0,20,40,60].map(v=>`<line x1="20" x2="${W-20}" y1="${y(v)}" y2="${y(v)}" stroke="#e4e4e9"></line>`).join('');
 const lbl=[['Month 1',0],['Month 4',3],['Month 8',7],['Month 12',12]].map(([t,i])=>`<text x="${px(i)}" y="${H-6}" font-size="12" fill="${i===12?'#0f0e09':'#86868b'}" font-weight="${i===12?700:400}" text-anchor="${i===0?'start':i===12?'end':'middle'}">${t}</text>`).join('');
 const marks=[[3,'First deals'],[7,'A real pipeline'],[12,'50+ researched']].map(([i,t])=>`<g class="obm" style="opacity:0;transition:opacity .4s"><circle cx="${px(i)}" cy="${y(us[i])}" r="${i===12?6:4.5}" fill="#fea757"></circle><text x="${px(i)-(i===12?8:0)}" y="${y(us[i])-14}" font-size="12.5" fill="${i===12?'#0f0e09':'#6e6e73'}" font-weight="${i===12?700:500}" text-anchor="${i===12?'end':'middle'}">${t}</text></g>`).join('');
 return `<svg viewBox="0 0 ${W} ${H}">${grid}<defs><linearGradient id="obG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fea757" stop-opacity=".28"></stop><stop offset="1" stop-color="#fea757" stop-opacity="0"></stop></linearGradient></defs><path class="oba" d="${path(us)} L${px(12)} ${y(0)} L${px(0)} ${y(0)} Z" fill="url(#obG)" style="opacity:0;transition:opacity .8s .6s"></path><path d="${path(own)}" fill="none" stroke="#b8b8bf" stroke-width="2.5" stroke-dasharray="5 5"></path><circle cx="${px(12)}" cy="${y(own[12])}" r="4" fill="#b8b8bf"></circle><path class="obl" d="${path(us)}" fill="none" stroke="#fea757" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"></path>${marks}${lbl}</svg>`;
}
function animChart(){const l=main.querySelector('.obl');if(!l)return;try{const L=l.getTotalLength();l.style.strokeDasharray=L;l.style.strokeDashoffset=L;l.getBoundingClientRect();l.style.transition='stroke-dashoffset 1.4s cubic-bezier(.4,0,.2,1)';l.style.strokeDashoffset=0;}catch(e){}
 main.querySelector('.oba').style.opacity=1;main.querySelectorAll('.obm').forEach((m,i)=>setTimeout(()=>m.style.opacity=1,500+i*420));}
function runMatch(){
 const pct=document.getElementById('obPct'),pr=document.getElementById('obPr'),its=main.querySelectorAll('.ob-checks .it');
 const t0=performance.now(),D=3600;
 send(Object.assign({email:P.email},profileFields()));
 (function f(t){const p=Math.min(1,(t-t0)/D);const e=p<.5?2*p*p:1-Math.pow(-2*p+2,2)/2;pct.textContent=Math.round(e*100)+'%';pr.style.width=e*100+'%';its.forEach((x,i)=>x.classList.toggle('done',e>(i+1)/4.2));
  if(p<1)requestAnimationFrame(f);else{P.done=1;save();setTimeout(next,450);}})(t0);
 setTimeout(()=>{if(STEPS[idx].type==='match'){P.done=1;save();next();}},D+2500);
}
function persona(){
 const t=P.investor_type||'',amt=P.annual_amount||'',acc=P.accredited==='Yes';
 const big=['$50K – $250K','$250K – $1M','$1M+'].includes(amt);
 if(t==='Founder'||P.goal==='Raise money for my startup')return {key:'founder',title:'Your founder plan',lead:'Track who\'s raising, at what valuations, and study the deals investors are backing right now.',why:['See which investors lead rounds in your sector','Study valuations and terms of comparable companies','Ask the AI analyst to benchmark your raise','Weekly Founder Discovery and the Friday memo']};
 if((acc&&big)||t==='Family office or wealth advisor'||t==='VC or fund professional')return {key:'pro',title:'Your investor plan',lead:'Institutional-grade research and premium opportunities, matched to the sectors you picked.',why:['Premium opportunities with full memo, deck and financials','Private Markets Index of the top 1,000 companies','Live transactions and watchlist alerts','AI analyst to pressure-test every deal']};
 if(P.experience==='I haven\'t yet'||amt==='Nothing yet'||t==='Just curious')return {key:'starter',title:'Your starter plan',lead:'Learn how private markets work and get ready for your first investment, one step at a time.',why:['The Friday Investment Memo explained in plain English','Opportunities with minimums that fit your budget','AI analyst to answer any question you have','Private Markets Index to follow the biggest names']};
 return {key:'growth',title:'Your investor plan',lead:'More deals, better research, and the tools to act on them, matched to your interests.',why:['Premium opportunities in your sectors','The Friday Investment Memo every week','Private Markets Index and live transactions','AI analyst and watchlist alerts']};
}
function deals(){const sec=P.sectors||[];let d=Object.keys(CO).filter(n=>sec.some(s=>CO[n][3]===s||(s==='AI'&&CO[n][3]==='AI')));Object.keys(CO).forEach(n=>{if(!d.includes(n))d.push(n);});return d.slice(0,4);}
function planHTML(){
 const p=persona();const chips=[P.investor_type,P.annual_amount&&P.annual_amount!=='Nothing yet'?P.annual_amount+' / yr':null,P.check_size?P.check_size+' checks':null,...(P.sectors||[]).slice(0,3)].filter(Boolean);
 const F=window.fcFounding||{};
 const spots=F.left!=null&&F.sold>0?`<b>${F.left}</b> of ${F.cap} founding spots left`:`Open to the first <b>${F.cap||500}</b> founding members`;
 const dl=window.FC_FOUNDING_DEADLINE?`<div class="pl-cd">Founding rate closes in <b id="plCd">--</b></div>`:'';
 return `<div class="ob-step wide pl2"><div class="pl-head"><div class="ob-k">${p.title}</div><h2>${nm()}, your plan is <em>ready.</em></h2><p class="ob-sub">${p.lead}</p>${chips.length?`<div class="pl-prof">${chips.map(c=>`<span>${c}</span>`).join('')}</div>`:''}</div>
 <section class="pl-buy" aria-label="Choose your plan">
  <div class="pl-urg"><span class="pl-dot"></span><span>Founding rate <b>$100/mo, locked for life</b>. Goes to $220/mo at public launch.</span></div>
  <div class="pl-in">
   <div class="pl-top"><div><h3>Founderscrowds Premium</h3><p>The app, the Friday Investment Memo and the members community</p></div><div class="pl-spots">${spots}</div></div>
   <div class="pl-plans" role="radiogroup">
    <button type="button" role="radio" aria-checked="${plan==='monthly'}" class="pl-plan${plan==='monthly'?' on':''}" data-p="monthly"><span class="pl-r"><span class="bx"></span>Monthly</span><span class="pl-amt">$100<small>/mo</small></span><span class="pl-was"><s>$220/mo</s> after launch</span><span class="pl-note">Founding rate, locked for life</span></button>
    <button type="button" role="radio" aria-checked="${plan==='annual'}" class="pl-plan${plan==='annual'?' on':''}" data-p="annual"><span class="pl-sv">2 months free</span><span class="pl-r"><span class="bx"></span>Annual</span><span class="pl-amt">$1,000<small>/yr</small></span><span class="pl-was"><s>$1,200/yr</s> if paid monthly</span><span class="pl-note">Billed once a year</span></button>
   </div>
   ${dl}
   <button class="ob-go brand pl-cta" id="plBuy">Claim my founding spot <span aria-hidden="true">→</span></button>
   <div class="pl-trust"><span>✓ Cancel anytime</span><span>✓ 14-day money-back guarantee</span><span>🔒 Secure checkout by Stripe</span></div>
  </div>
 </section>
 <div class="pl-grid"><div class="pl-card"><h4>Matched opportunities</h4>${deals().map(n=>`<div class="pl-deal">${window.fcLogoSrc&&window.fcLogoSrc(n)?`<i class="lr"><img src="${window.fcLogoSrc(n)}" alt=""></i>`:`<i style="background:${CO[n][1]}">${CO[n][0]}</i>`}<div class="m"><b>${n}</b><small>${CO[n][3]} · ${CO[n][2]} valuation</small></div><span class="lk">🔒 Premium</span></div>`).join('')}</div>
 <div class="pl-card"><h4>What you get</h4><ul class="pl-why">${p.why.map(w=>`<li>${w}</li>`).join('')}</ul></div></div>
 <button class="pl-free" id="plFree" type="button">Continue with the free newsletter<span aria-hidden="true">→</span></button></div>`;
}
let cdT=null;
function wirePlan(){
 main.querySelectorAll('.pl-plan').forEach(b=>b.onclick=()=>{plan=b.dataset.p;main.querySelectorAll('.pl-plan').forEach(x=>{x.classList.toggle('on',x===b);x.setAttribute('aria-checked',x===b);});});
 document.getElementById('plBuy').onclick=()=>{P.chosen_plan=plan;save();send(Object.assign({email:P.email},profileFields(),{intent:'checkout_'+plan}));
  const box=main.querySelector('.pl-buy');
  const pr=plan==='annual'?['$1,000','per year','Billed yearly · 2 months free']:['$100','per month','Founding rate, locked for life'];
  if(window.fcPay){main.querySelectorAll('.pl-grid,.pl-free,.pl-prof').forEach(x=>x.style.display='none');box.className='ob-co';box.innerHTML='<div class="ob-co-sum"><div class="ob-co-l"><span class="ob-co-ic">✓</span><div><b>Founderscrowds Premium</b><small>'+pr[2]+'</small></div></div><div class="ob-co-r"><b>'+pr[0]+'</b><small>'+pr[1]+'</small></div></div><div class="ob-pay" id="obPay"><div class="fcp-load">Loading secure checkout…</div></div>';window.fcPay(plan,'#obPay');}};
 document.getElementById('plFree').onclick=close;
 clearInterval(cdT);
 const cd=document.getElementById('plCd');const T=window.FC_FOUNDING_DEADLINE?Date.parse(window.FC_FOUNDING_DEADLINE):0;
 if(cd&&T>Date.now()){const tk=()=>{let d=Math.max(0,T-Date.now());const D=Math.floor(d/864e5);d-=D*864e5;const h=Math.floor(d/36e5);d-=h*36e5;const m=Math.floor(d/6e4);const s=Math.floor(d%6e4/1e3);cd.textContent=`${D}d ${String(h).padStart(2,'0')}h ${String(m).padStart(2,'0')}m ${String(s).padStart(2,'0')}s`;};tk();cdT=setInterval(tk,1000);}
 else if(cd){cd.parentElement.remove();}
}
function profileFields(){const f={};['name','investor_type','experience','accredited','annual_amount','check_size','goal','timeline','company','chosen_plan'].forEach(k=>{if(P[k])f[k]=P[k];});['assets','sectors','sources'].forEach(k=>{if(P[k]&&P[k].length)f[k]=P[k].join(', ');});if(f.name){f.first_name=f.name;delete f.name;}f.persona=persona().key;return {source:origin,profile:f};}
function send(body){if(!body.email)return;try{fetch('/api/subscribe',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}).catch(()=>{});}catch(e){}}
window.fcOnboard={open,close,profile:()=>P};
window.openUpsell=function(e){if(e&&e.preventDefault)e.preventDefault();const hp=e&&e.target&&e.target.querySelector&&e.target.querySelector('input[name=company_website]');if(hp&&hp.value)return false;const inp=e&&e.target&&e.target.querySelector&&e.target.querySelector('input[type=email]');
 if(inp&&inp.value){const v=inp.value.trim();if(P.email!==v){P={email:v};}save();send({email:v,source:'subscribe'});inp.value='';}
 if(typeof closeUpsell==='function')closeUpsell();open('subscribe');return false;};
window.goCheckout=function(){if(typeof closeUpsell==='function')closeUpsell();open('premium');};
})();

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
{id:'name',type:'text',k:'Step 1 of 6',q:'First, what should we <em>call you?</em>',sub:'We\'ll use it to personalize your newsletter and plan.',ph:'Your first name'},
{id:'investor_type',type:'one',k:'About you',q:'Which best describes you, {name}?',opts:[['Individual investor','Investing my own money',I.user],['Angel investor','I write checks into startups',I.angel],['Founder','Building or raising for a company',I.rocket],['Family office or wealth advisor','Investing for others',I.bank],['VC or fund professional','Working at a fund',I.chart],['Operator or professional','I follow the space for work',I.brief],['Just curious','Learning how private markets work',I.eye]]},
{id:'experience',type:'one',k:'Experience',q:'How long have you invested in <em>private markets?</em>',opts:[['I haven\'t yet'],['Less than 1 year'],['1–3 years'],['3–10 years'],['10+ years']]},
{id:'annual_amount',type:'one',k:'Capital',q:'How much do you plan to invest in private markets <em>each year?</em>',opts:[['Nothing yet'],['Under $10K'],['$10K – $50K'],['$50K – $250K'],['$250K – $1M'],['$1M+']]},
{id:'sectors',type:'many',k:'Sectors',q:'Which sectors do you want <em>deals in?</em>',sub:'We\'ll prioritize these in your plan.',grid:1,opts:[['AI'],['Aerospace & space'],['Defense'],['Fintech'],['Data & software'],['Health & biotech'],['Energy & climate'],['Robotics'],['Consumer'],['Crypto']]},
{id:'goal',type:'one',k:'Your goal',q:'What\'s your main goal right now?',opts:[['Find investment opportunities'],['Learn how private markets work'],['Track companies and valuations'],['Raise money for my startup'],['Build my investor network']]},
{id:'_wk',type:'week'},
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
 fast=from==='premium';let j=0;if(P.done||(fast&&P.email)){j=STEPS.findIndex(s=>s.type==='plan');}else if(fast){j=0;}else{while(j<STEPS.length&&(skip(STEPS[j])||(STEPS[j].id&&STEPS[j].id[0]!=='_'&&P[STEPS[j].id]!=null&&STEPS[j].type!=='email')))j++;if(j>=STEPS.length-1)j=0;}
 render(j);}
function close(fromPop){if(!el.classList.contains('show'))return;el.classList.remove('show');document.body.style.overflow='';clearInterval(cdT);if(fromPop!==true){try{if(history.state&&history.state.fcOb)history.back();}catch(e){}}}
addEventListener('popstate',()=>{if(el.classList.contains('show'))close(true);});
let fast=false;
function next(){if(fast&&STEPS[idx]&&STEPS[idx].type==='email'){render(STEPS.findIndex(s=>s.type==='plan'));return;}let j=idx+1;while(j<STEPS.length&&skip(STEPS[j]))j++;render(j);}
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
 }else if(s.type==='week'){h=weekHTML();
 }else if(s.type==='plan'){save();goPage();return;}
 main.innerHTML=h;const cd=el.querySelector('.ob-card');if(cd)cd.classList.toggle('co-wide',s.type==='plan');wire(s);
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
 if(s.type==='week')wireWeek();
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
 if(big||t==='Family office or wealth advisor'||t==='VC or fund professional')return {key:'pro',title:'Your investor plan',lead:'Institutional-grade research and premium opportunities, matched to the sectors you picked.',why:['Premium opportunities with full memo, deck and financials','Private Markets Index of the top 1,000 companies','Live transactions and watchlist alerts','AI analyst to pressure-test every deal']};
 if(P.experience==='I haven\'t yet'||amt==='Nothing yet'||t==='Just curious')return {key:'starter',title:'Your starter plan',lead:'Learn how private markets work and get ready for your first investment, one step at a time.',why:['The Friday Investment Memo explained in plain English','Opportunities with minimums that fit your budget','AI analyst to answer any question you have','Private Markets Index to follow the biggest names']};
 return {key:'growth',title:'Your investor plan',lead:'More deals, better research, and the tools to act on them, matched to your interests.',why:['Premium opportunities in your sectors','The Friday Investment Memo every week','Private Markets Index and live transactions','AI analyst and watchlist alerts']};
}
function deals(){const sec=P.sectors||[];let d=Object.keys(CO).filter(n=>sec.some(s=>CO[n][3]===s||(s==='AI'&&CO[n][3]==='AI')));Object.keys(CO).forEach(n=>{if(!d.includes(n))d.push(n);});return d.slice(0,4);}
/* ---------- Step: your first 7 days (personalized chart) ---------- */
function weekHTML(){
 const sec=(P.sectors&&P.sectors[0])||'private markets';
 return `<div class="ob-step wk"><h2>${nm()}, investors like you are <em>7 days</em> from a real edge in ${sec}.</h2>
 <div class="ob-chart wk-c"><div class="ck">Your first week with Founderscrowds</div>${weekSVG()}
 <div class="lg"><span><i></i><b>With Founderscrowds</b></span><span><i class="g"></i>On your own</span></div></div>
 <p class="ob-sub wk-p">In your first week you get five daily briefs, your first Friday Investment Memo and a watchlist built around ${sec}. Most people trying to follow private markets alone spend that week piecing together headlines.</p>
 <button class="ob-go brand" id="obNext">See my plan →</button><p class="wk-ill">Illustration of what your first week covers.</p></div>`;
}
function weekSVG(){
 const W=520,H=230,px=i=>28+i*(W-56)/6,y=v=>H-34-v/100*(H-74);
 const us=[4,10,22,40,60,76,90],own=[4,6,8,10,13,15,18];
 const sm=a=>{let d='M'+px(0)+' '+y(a[0]);for(let i=1;i<a.length;i++){const x0=px(i-1),x1=px(i),c=(x1-x0)/2;d+=` C${x0+c} ${y(a[i-1])} ${x1-c} ${y(a[i])} ${x1} ${y(a[i])}`;}return d;};
 const grid=[0,33,66,100].map(v=>`<line x1="28" x2="${W-28}" y1="${y(v)}" y2="${y(v)}" stroke="#e7e7ec"/>`).join('');
 const days=[0,2,4,6].map(i=>`<text x="${px(i)}" y="${H-8}" font-size="12.5" text-anchor="${i===0?'start':i===6?'end':'middle'}" fill="${i===6?'#0f0e09':'#86868b'}" font-weight="${i===6?700:500}">Day ${i+1}</text>`).join('');
 const marks=[[0,'First brief'],[2,'Your sectors mapped'],[4,'Friday memo'],[6,'Your edge']].map(([i,t],k)=>`<g class="obm" style="opacity:0;transition:opacity .45s"><circle cx="${px(i)}" cy="${y(us[i])}" r="${i===6?7:5}" fill="#fea757" stroke="#fff" stroke-width="2.5"/><text x="${i===6?px(i)-4:px(i)}" y="${y(us[i])-15}" font-size="12.5" text-anchor="${i===0?'start':i===6?'end':'middle'}" fill="${i===6?'#0f0e09':'#6e6e73'}" font-weight="${i===6?700:600}">${t}</text></g>`).join('');
 return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Illustration: with Founderscrowds your private-markets knowledge grows quickly over 7 days; on your own it grows slowly">${grid}<defs><linearGradient id="wkG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fea757" stop-opacity=".32"/><stop offset="1" stop-color="#fea757" stop-opacity="0"/></linearGradient></defs><path class="oba" style="opacity:0;transition:opacity .8s .5s" d="${sm(us)} L${px(6)} ${y(0)} L${px(0)} ${y(0)} Z" fill="url(#wkG)"/><path d="${sm(own)}" fill="none" stroke="#b9b9c0" stroke-width="2.5" stroke-dasharray="5 6"/><circle cx="${px(6)}" cy="${y(own[6])}" r="4" fill="#b9b9c0"/><path class="obl" d="${sm(us)}" fill="none" stroke="#fea757" stroke-width="3.5" stroke-linecap="round"/>${marks}${days}</svg>`;
}
function wireWeek(){
 // Their answers go to beehiiv now, so the follow-ups and newsletter are personalized even if they stop here.
 P.done=1;save();send(Object.assign({email:P.email},profileFields()));
 animChart();
}

/* ---------- Step: checkout page (Rundown-style: summary left, payment right) ---------- */
const PLANS={monthly:{price:100,label:'billed monthly',per:'a month',was:'$220 a month after launch',months:1},annual:{price:1000,label:'billed yearly',per:'a year',was:'$1,200 a year if paid monthly',months:12}};
const money=n=>'$'+n.toLocaleString('en-US');
function nextCharge(m){const d=new Date();d.setMonth(d.getMonth()+m);return d.toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'});}
function sumHTML(){const k=PLANS[plan];return `<div class="co-sum">
 <div class="co-row h"><b>Premium, ${k.label}</b>${plan==='annual'?'<span class="co-save">2 months free</span>':''}</div>
 <div class="co-row"><span>Due today</span><b>${money(k.price)}</b></div>
 <div class="co-row"><span>Then<small>Next charge on ${nextCharge(k.months)}, until you cancel.</small></span><b>${money(k.price)} ${k.per}</b></div>
 <ul class="co-bul"><li>Cancel anytime. Premium stays on until the end of the period you've paid for.</li><li>14-day money-back guarantee. After 14 days, payments are non-refundable.</li><li>Founding rate: join at ${money(k.price)} ${k.per} and keep it for as long as you stay. New members pay ${k.was.replace(' a month after launch','/month after launch')}.</li></ul></div>`;}
function planHTML(){
 const F=window.fcFounding||{};
 const spots=F.left!=null&&F.sold>0?`${F.left} of ${F.cap} founding spots left`:`First ${F.cap||500} founding members only`;
 const sec=(P.sectors&&P.sectors[0])||'';
 return `<div class="co" id="co">
 <div class="co-l">
  <span class="co-k"><i></i>${spots}</span>
  <h2 class="co-h">Join Premium for <em id="coPrice">${plan==='annual'?'$1,000 a year':'$100 a month'}</em>.</h2>
  <p class="co-lead">The Founderscrowds app, the Friday Investment Memo and the members community${sec?`, with your plan built around ${sec}`:''}.</p>
  <div class="co-tog" role="radiogroup" aria-label="Billing"><button type="button" role="radio" data-p="monthly" class="${plan==='monthly'?'on':''}" aria-checked="${plan==='monthly'}">Monthly <span>$100/mo</span></button><button type="button" role="radio" data-p="annual" class="${plan==='annual'?'on':''}" aria-checked="${plan==='annual'}">Yearly <span>$1,000/yr · 2 months free</span></button></div>
  <div id="coSum">${sumHTML()}</div>
 </div>
 <div class="co-l2">
  <h3 class="co-h3">What Premium adds</h3>
  <dl class="co-adds">
   <div><dt>Private Markets Index</dt><dd>The most valuable private companies, their latest valuations and how secondary prices compare with the last round.</dd></div>
   <div><dt>Friday Investment Memo</dt><dd>Every Friday, an in-depth report on one private company: the deck, the financials and our take on the team, market and risks.</dd></div>
   <div><dt>AI analyst</dt><dd>Ask anything about a company or a deal and get an answer built from our data.</dd></div>
   <div><dt>Members community</dt><dd>Investors and founders comparing notes on the deals they're looking at.</dd></div>
  </dl>
  <p class="co-free">Not ready to pay? <button type="button" id="plFree">Continue with the free newsletter</button></p>
 </div>
 <div class="co-r"><div class="co-pay">
  <div class="co-pay-h"><b>Payment</b><span>🔒 Payments handled by Stripe</span></div>
  <div class="co-trust"><span>✓ Cancel anytime</span><span>✓ 14-day money-back</span><span>✓ Founding rate for life</span></div>
  <div class="ob-pay" id="obPay"><div class="fcp-load">Loading secure checkout…</div></div>
 </div>
 <p class="co-legal">Founderscrowds is a media company, not a broker-dealer or investment adviser. Premium is information and education, not investment advice.</p></div>
 </div>`;
}
let cdT=null,coSent=false,R=null,PAGE=false;
function goPage(){location.href='/checkout?plan='+(plan||'monthly');}
function mountPay(){
 if(window.fcPay){window.fcPay(plan,'#obPay');}
 else{const m=document.getElementById('obPay');if(m)m.innerHTML='<div class="fcp-load">Checkout is loading. If it doesn\'t appear, email <a href="mailto:hello@founderscrowds.com">hello@founderscrowds.com</a>.</div>';}
 try{window.fbq&&fbq('track','InitiateCheckout',{value:PLANS[plan].price,currency:'USD',content_ids:[plan]});}catch(e){}
}
function wirePlan(){
 R=R||main;P.chosen_plan=plan;save();
 // Reaching the payment page counts as starting checkout: enrolls them in the follow-up emails (once).
 if(!coSent){coSent=true;send(Object.assign({email:P.email},profileFields(),{intent:'checkout_'+plan}));}
 R.querySelectorAll('.co-tog button').forEach(b=>b.onclick=()=>{if(plan===b.dataset.p)return;plan=b.dataset.p;P.chosen_plan=plan;save();
  R.querySelectorAll('.co-tog button').forEach(x=>{x.classList.toggle('on',x===b);x.setAttribute('aria-checked',x===b);});
  document.getElementById('coPrice').textContent=plan==='annual'?'$1,000 a year':'$100 a month';document.getElementById('coSum').innerHTML=sumHTML();
  document.getElementById('obPay').innerHTML='<div class="fcp-load">Loading secure checkout…</div>';mountPay();});
 document.getElementById('plFree').onclick=PAGE?()=>{location.href='/articles';}:close;
 mountPay();
}
function profileFields(){const f={};['name','investor_type','experience','accredited','annual_amount','check_size','goal','timeline','company','chosen_plan'].forEach(k=>{if(P[k])f[k]=P[k];});['assets','sectors','sources'].forEach(k=>{if(P[k]&&P[k].length)f[k]=P[k].join(', ');});if(f.name){f.first_name=f.name;delete f.name;}f.persona=persona().key;return {source:origin,profile:f};}
function send(body){if(!body.email)return;try{fetch('/api/subscribe',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}).catch(()=>{});}catch(e){}}
window.fcOnboard={open,close,profile:()=>P};
window.openUpsell=function(e){if(e&&e.preventDefault)e.preventDefault();const hp=e&&e.target&&e.target.querySelector&&e.target.querySelector('input[name=company_website]');if(hp&&hp.value)return false;const inp=e&&e.target&&e.target.querySelector&&e.target.querySelector('input[type=email]');
 if(inp&&inp.value){const v=inp.value.trim();if(P.email!==v){P={email:v};}save();send({email:v,source:'subscribe'});inp.value='';}
 if(typeof closeUpsell==='function')closeUpsell();open('subscribe');return false;};
window.goCheckout=function(){if(typeof closeUpsell==='function')closeUpsell();if(P.email){goPage();return;}open('premium');};
window.fcCheckoutPage=function(box){PAGE=true;R=box;const q=new URLSearchParams(location.search).get('plan');if(q==='annual'||q==='monthly')plan=q;else if(P.chosen_plan)plan=P.chosen_plan;box.innerHTML=planHTML();wirePlan();};
})();

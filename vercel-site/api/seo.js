// One server-rendered entry point for everything search engines and AI assistants read:
//   /articles               → articles index (paginated)      ?r=blog
//   /articles/<slug>        → one newsletter, on our domain    ?r=article&slug=
//   /articles/rss.xml       → full-text RSS                    ?r=rss
//   /sitemap.xml            → every page and article           ?r=sitemap
//   /llms.txt               → plain-text site map for AI       ?r=llms
//   /pre-ipo-investing etc. → keyword guide pages              ?r=topic&p=
// Every beehiiv newsletter (web or email-only) is republished here with its own canonical URL,
// so the search value of each issue builds on founderscrowds.com instead of beehiiv's subdomain.
// Kept in one file so the site stays inside Vercel's per-deployment function limit.

const SITE = 'https://www.founderscrowds.com';
const API = 'https://api.beehiiv.com/v2';
const DEFAULT_IMAGE = SITE + '/hero-skyline.jpg';
const LINKEDIN = 'https://www.linkedin.com/in/jose-ruiz-90a296145/';
const PEOPLE = {
  'Jose Ruiz': { '@type': 'Person', name: 'Jose Ruiz', jobTitle: 'Founder and Editor', url: SITE + '/', sameAs: [LINKEDIN] },
  'Mason Trinkner': { '@type': 'Person', name: 'Mason Trinkner', jobTitle: 'Co-founder', url: SITE + '/', sameAs: ['https://www.linkedin.com/in/masontrinkner'] }
};
const ORG = {
  '@type': 'NewsMediaOrganization', '@id': SITE + '/#org', name: 'Founderscrowds', alternateName: 'Founderscrowd', url: SITE + '/',
  logo: { '@type': 'ImageObject', url: SITE + '/logo.svg' }, email: 'hello@founderscrowds.com',
  founder: { '@type': 'Person', name: 'Jose Ruiz', sameAs: [LINKEDIN] },
  sameAs: ['https://www.instagram.com/founderscrowd/', 'https://www.tiktok.com/@founderscrowd', 'https://x.com/Founderscrowd', 'https://founderscrowd.beehiiv.com/']
};

// ---------------------------------------------------------------- beehiiv
async function beehiiv(path) {
  const PUB = (process.env.BEEHIIV_PUBLICATION_ID || '').trim();
  const KEY = (process.env.BEEHIIV_API_KEY || '').trim();
  if (!PUB || !KEY) return null;
  const pub = PUB.startsWith('pub_') ? PUB : 'pub_' + PUB;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const r = await fetch(`${API}/publications/${pub}${path}`, { headers: { Authorization: `Bearer ${KEY}` } });
      if (r.ok) return r.json();
      const retryable = r.status === 429 || r.status >= 500;
      console.error('beehiiv', r.status, 'attempt', attempt + 1, (await r.text()).slice(0, 200));
      if (!retryable || attempt === 3) return null;
      const ra = Number(r.headers.get('retry-after'));
      await new Promise(ok => setTimeout(ok, ra > 0 && ra < 10 ? ra * 1000 : 800 * (attempt + 1) + Math.random() * 400));
    } catch (e) { console.error('beehiiv fetch failed', e.message); if (attempt === 3) return null; await new Promise(ok => setTimeout(ok, 600 * (attempt + 1))); }
  }
  return null;
}

const isPublic = p => p && p.slug && !p.hidden_from_feed && !/^\s*🔒/.test(p.title || '') && (!p.publish_date || p.publish_date <= Date.now() / 1000 + 60);

// Warm functions reuse the list for 10 minutes so related-reading and sitemaps stay fast.
let CACHE = { at: 0, posts: null };
// Cold functions read the post list from a CDN-cached index first, so a crawl burst does not hit beehiiv's rate limit.
async function allPosts() {
  if (CACHE.posts && Date.now() - CACHE.at < 600000) return CACHE.posts;
  try {
    const r = await fetch(SITE + '/api/seo?r=postsidx', { headers: { 'x-fc-internal': '1' } });
    if (r.ok) { const j = await r.json(); if (Array.isArray(j.posts) && j.posts.length) { CACHE = { at: Date.now(), posts: j.posts }; return j.posts; } }
  } catch (e) { console.error('posts index fetch failed', e.message); }
  return allPostsDirect();
}
async function allPostsDirect() {
  if (CACHE.posts && Date.now() - CACHE.at < 600000) return CACHE.posts;
  const out = [];
  for (let page = 1; page <= 15; page++) {
    const j = await beehiiv(`/posts?status=confirmed&platform=all&audience=free&order_by=publish_date&direction=desc&limit=100&page=${page}`);
    if (!j) break;
    out.push(...(j.data || []).filter(isPublic));
    if (page >= (j.total_pages || 1)) break;
  }
  out.sort((a, b) => (b.publish_date || 0) - (a.publish_date || 0));
  if (out.length) CACHE = { at: Date.now(), posts: out };
  return out;
}

async function getPost(slug) {
  // Find the post id from the (cached) list, then load its full content by id.
  const hit = (await allPosts()).find(x => x.slug === slug);
  if (!hit || !hit.id) return null;
  const j = await beehiiv(`/posts/${hit.id}?expand[]=free_web_content&expand[]=free_email_content`);
  const p = j && (j.data && !Array.isArray(j.data) ? j.data : null);
  return isPublic(p) ? p : (isPublic(hit) && !p ? hit : null);
}

const tagsOf = p => (p.content_tags || []).map(t => typeof t === 'string' ? t : (t && (t.display || t.name || t.slug)) || '').filter(Boolean);
const authorOf = p => { const a = (p.authors || [])[0]; const n = typeof a === 'string' ? a : (a && a.name) || ''; return PEOPLE[n] ? n : 'Jose Ruiz'; };

// ---------------------------------------------------------------- html helpers
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtDate = t => t ? new Date(t * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'America/New_York' }) : '';
const iso = t => t ? new Date(t * 1000).toISOString() : '';
const isoAny = v => !v ? '' : typeof v === 'number' ? iso(v) : (isNaN(Date.parse(v)) ? '' : new Date(v).toISOString());
// Search titles read better without the leading emoji the inbox subject uses.
const cleanTitle = s => String(s || '').replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\s]+/u, '').replace(/[\s\p{Extended_Pictographic}\uFE0F\u200D]+$/u, '').replace(/\s*\.\.\.\s*$/, '').replace(/\s*[|·–-]\s*Founderscrowds?\s*$/i, '').trim();
const plainText = h => String(h || '').replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;|&#8217;/g, "'").replace(/&quot;|&ldquo;|&rdquo;/g, '"').replace(/\s+/g, ' ').trim();
const minutes = h => Math.max(1, Math.round(plainText(h).split(' ').length / 230));

function postBody(p) {
  const web = p.content?.free?.web || '';
  return web.length > 200 ? web : (p.content?.free?.email || web);
}

// Remove a whole element (and everything inside it) whose opening tag matches `marker`.
function dropBlock(html, marker) {
  for (let guard = 0; guard < 5; guard++) {
    const i = html.search(marker);
    if (i < 0) return html;
    const start = html.lastIndexOf('<', i);
    const tag = (html.slice(start + 1).match(/^([a-z0-9]+)/i) || [])[1];
    if (!tag) return html;
    const re = new RegExp(`<${tag}\\b|</${tag}>`, 'gi');
    re.lastIndex = start;
    let depth = 0, m, end = -1;
    while ((m = re.exec(html))) { depth += m[0][1] === '/' ? -1 : 1; if (depth === 0) { end = m.index + m[0].length; break; } }
    if (end < 0) return html;
    html = html.slice(0, start) + html.slice(end);
  }
  return html;
}

function cleanHtml(html) {
  let s = String(html || '');
  const body = s.match(/<body[^>]*>([\s\S]*)<\/body>/i);
  if (body) s = body[1];
  // beehiiv's own web header (title, subtitle, byline, share buttons): our page already shows these.
  s = dropBlock(s, /id=['"]web-header['"]/i);
  // One H1 per page (ours); the issue's own headline becomes an H2.
  s = s.replace(/<h1\b/gi, '<h2').replace(/<\/h1>/gi, '</h2>');
  return s
    .replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<link[^>]*>/gi, '').replace(/<meta[^>]*>/gi, '').replace(/<form[\s\S]*?<\/form>/gi, '')
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, '')
    // Email-only issues: drop the unsubscribe / preferences / view-online block and merge tags.
    .replace(/<(p|div|td|tr|table)[^>]*>(?:(?!<\/?\1)[\s\S])*?(unsubscribe|update your email preferences|manage your subscription|view online|read online)[\s\S]*?<\/\1>/gi, '')
    .replace(/\{\{[^}]*\}\}/g, '')
    // Links to other issues stay on our domain.
    .replace(/https?:\/\/(?:founderscrowd\.beehiiv\.com|(?:www\.)?founderscrowds?\.com)\/p\/([a-z0-9-]+)[^"'\s<]*/gi, (_, slug) => `${SITE}/articles/${slug}`)
    .replace(/<img(?![^>]*loading=)/gi, '<img loading="lazy" decoding="async"');
}

// Question headings followed by an answer become FAQ schema (what AI answers and Google quote).
function extractFaqs(html) {
  const out = [];
  const re = /<h[234][^>]*>([\s\S]*?)<\/h[234]>\s*((?:<p[^>]*>[\s\S]*?<\/p>\s*){1,2})/gi;
  let m;
  while ((m = re.exec(html)) && out.length < 6) {
    const q = plainText(m[1]); const a = plainText(m[2]);
    if (q.endsWith('?') && q.length < 160 && a.length > 30) out.push([q, a.slice(0, 600)]);
  }
  return out;
}

function ldScript(graph) {
  const g = (Array.isArray(graph) ? graph : [graph]).filter(Boolean);
  if (!g.length) return '';
  return `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': g }).replace(/</g, '\\u003c')}</script>`;
}

const LOGO = `<svg class="lm" viewBox="0 0 100 100" aria-hidden="true"><defs><clipPath id="fcSun"><rect x="0" y="0" width="100" height="58.6"/><rect x="0" y="65.5" width="100" height="13.6"/><rect x="0" y="85.5" width="100" height="14.5"/></clipPath></defs><circle cx="50" cy="50" r="50" fill="#fea757" clip-path="url(#fcSun)"/></svg>`;

const CSS = `*,*:before,*:after{box-sizing:border-box;margin:0;padding:0}
:root{--ink:#0f0e09;--ink2:#1d1d1f;--k2:#424245;--k3:#6e6e73;--line:#e9e9ec;--brand:#fea757;--bdk:#d4803a;--bdkr:#a85e1e;--cream:#F7F6F3;--grn:#1c8c4e;--red:#d2422e}
html{-webkit-text-size-adjust:100%}body{font-family:'IBM Plex Sans',system-ui,sans-serif;background:#fff;color:var(--ink2);line-height:1.6;-webkit-font-smoothing:antialiased}
a{color:var(--bdkr)}img{max-width:100%;height:auto}
.serif,h1,h2,.h{font-family:'Source Serif 4',Georgia,serif}
nav.top{position:sticky;top:0;z-index:20;background:rgba(255,255,255,.92);backdrop-filter:saturate(180%) blur(14px);-webkit-backdrop-filter:saturate(180%) blur(14px);border-bottom:1px solid var(--line)}
nav.top .in{max-width:1180px;margin:0 auto;padding:0 32px;height:64px;display:flex;align-items:center;justify-content:space-between;gap:20px}
.logo{display:flex;align-items:center;gap:9px;text-decoration:none;color:var(--ink);font-weight:700;font-size:20px;letter-spacing:-.3px}.logo .lm{width:26px;height:26px}.logo .o{color:var(--bdk)}
nav.top ul{display:flex;gap:4px;list-style:none}nav.top ul a{display:block;padding:8px 12px;color:var(--k2);text-decoration:none;font-size:14.5px;font-weight:500;border-radius:100px}nav.top ul a:hover,nav.top ul a.on{color:var(--ink);background:#f5f5f7}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;font:600 14.5px 'IBM Plex Sans',sans-serif;border:0;border-radius:100px;padding:13px 24px;text-decoration:none;cursor:pointer;background:var(--brand);color:#fff;white-space:nowrap}.btn:hover{background:var(--bdk);color:#fff}.btn.dk{background:var(--ink)}
.wrap{max-width:1180px;margin:0 auto;padding:0 32px}.narrow{max-width:740px;margin:0 auto;padding:0 24px}
.lbl{font-size:11.5px;font-weight:700;letter-spacing:2.2px;text-transform:uppercase;color:var(--bdk)}
.hero{background:var(--cream);border-bottom:1px solid var(--line);padding:64px 0 56px}.hero h1{font-size:clamp(34px,5vw,58px);line-height:1.04;letter-spacing:-1px;color:var(--ink);margin:14px 0 16px;max-width:20ch}.hero p.lede{font-size:18px;color:var(--k2);max-width:640px}
form.sub{display:flex;gap:8px;max-width:520px;margin-top:22px;flex-wrap:wrap}form.sub input{flex:1 1 230px;min-width:0;font:16px 'IBM Plex Sans',sans-serif;padding:13px 18px;border:1px solid #d9d9de;border-radius:100px;background:#fff;outline:none}form.sub input:focus{border-color:var(--brand)}
.ok{font-weight:600;color:var(--grn)}.fine{font-size:13px;color:var(--k3);margin-top:10px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,310px),1fr));gap:32px 26px;margin-top:36px}
.card{display:flex;flex-direction:column;gap:10px;text-decoration:none;color:var(--ink)}.card .ph{aspect-ratio:16/9;border-radius:14px;overflow:hidden;background:var(--cream)}.card .ph img{width:100%;height:100%;object-fit:cover}
.card h2,.card h3{font-size:21px;line-height:1.22;letter-spacing:-.3px}.card:hover h2,.card:hover h3{color:var(--bdkr)}.card p{font-size:15px;color:var(--k3);line-height:1.5}
.meta{font-size:12.5px;color:var(--k3);font-weight:500}.meta b{color:var(--bdk);font-weight:700;text-transform:uppercase;letter-spacing:1.2px;font-size:11px}
.feat{display:grid;grid-template-columns:1.25fr 1fr;gap:34px;align-items:center;text-decoration:none;color:var(--ink);margin-top:40px}.feat .ph{aspect-ratio:16/9;border-radius:18px;overflow:hidden;background:var(--cream)}.feat .ph img{width:100%;height:100%;object-fit:cover}.feat h2{font-size:clamp(28px,3.2vw,40px);line-height:1.08;letter-spacing:-.6px;margin:8px 0 10px}.feat:hover h2{color:var(--bdkr)}
.pg{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin:56px 0 0}.pg a{min-width:42px;text-align:center;padding:9px 14px;border:1px solid var(--line);border-radius:100px;color:var(--ink);text-decoration:none;font-weight:600;font-size:14px}.pg a.on{background:var(--ink);color:#fff;border-color:var(--ink)}
article{padding:44px 0 20px}article .crumb{font-size:14px;font-weight:600;text-decoration:none}article h1{font-size:clamp(32px,4.6vw,50px);line-height:1.08;letter-spacing:-.8px;color:var(--ink);margin:18px 0 14px}article .dek{font-size:19px;color:var(--k2);line-height:1.5}
.byline{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;margin:20px 0 26px;font-size:14px;color:var(--k3)}.byline a{color:var(--ink);font-weight:600;text-decoration:none}
.lead-img{border-radius:16px;overflow:hidden;margin-bottom:10px}
.body{font-size:18px;line-height:1.72;color:#2b2a27;overflow-wrap:anywhere}.body>*{max-width:100%}.body h1,.body h2,.body h3{color:var(--ink);line-height:1.2;letter-spacing:-.3px;margin:1.5em 0 .5em}.body h2{font-size:28px}.body h3{font-size:22px}.body p{margin:0 0 1em}.body ul,.body ol{margin:0 0 1em 1.3em}.body li{margin:.3em 0}
.body img{border-radius:12px;margin:12px auto}.body table{border-collapse:collapse;width:100%;max-width:100%;font-size:15px}.body td,.body th{padding:6px 8px;vertical-align:top}.body a{color:var(--bdkr);font-weight:600}.body blockquote{border-left:3px solid var(--brand);padding:4px 0 4px 16px;color:var(--k2);margin:0 0 1em}
.box{background:var(--cream);border-radius:20px;padding:30px;margin:44px 0}.box h2{font-size:28px;line-height:1.15;color:var(--ink);letter-spacing:-.4px;margin:6px 0 8px}.box p{color:var(--k2)}
.disc{font-size:13px;color:var(--k3);line-height:1.55;border-top:1px solid var(--line);padding-top:18px;margin-top:30px}
.chips{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}.chips a{border:1px solid var(--line);border-radius:100px;padding:8px 15px;color:var(--ink);text-decoration:none;font-weight:600;font-size:14px;background:#fff}.chips a:hover{border-color:var(--brand);color:var(--bdkr)}
.more{margin-top:50px}.more h2{font-size:26px;color:var(--ink);letter-spacing:-.4px}
.facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));gap:14px;margin:30px 0}.facts div{background:#fff;border:1px solid var(--line);border-radius:16px;padding:18px}.facts b{display:block;font:700 26px 'Source Serif 4',serif;color:var(--ink);letter-spacing:-.4px}.facts span{font-size:14.5px;color:var(--k3)}
.faq details{border-bottom:1px solid var(--line);padding:16px 0}.faq summary{cursor:pointer;font-weight:600;font-size:17px;color:var(--ink);list-style:none}.faq summary::-webkit-details-marker{display:none}.faq summary:after{content:'+';float:right;color:var(--bdk);font-weight:700}.faq details[open] summary:after{content:'–'}.faq p{margin-top:10px;color:var(--k2);font-size:16px}
footer.ft{background:#111014;color:#a1a1a6;margin-top:72px;padding:46px 0 30px;font-size:14px}footer.ft .row{display:flex;flex-wrap:wrap;justify-content:space-between;gap:24px}footer.ft a{color:#e8e8ed;text-decoration:none}footer.ft nav{display:flex;flex-wrap:wrap;gap:8px 18px}footer.ft .legal{font-size:12.5px;line-height:1.6;color:#86868b;margin-top:26px;max-width:900px}
@media(max-width:860px){nav.top ul{display:none}.feat{grid-template-columns:1fr;gap:18px}}
@media(max-width:600px){nav.top .in,.wrap{padding:0 18px}.narrow{padding:0 18px}.hero{padding:44px 0 40px}.body{font-size:17px}.box{padding:22px}nav.top .btn{padding:10px 16px;font-size:13px}}`;

const SUB_JS = `document.querySelectorAll('form.sub').forEach(function(f){f.addEventListener('submit',function(e){e.preventDefault();var i=f.querySelector('input'),em=(i.value||'').trim();if(!em)return;var b=f.querySelector('button');b.disabled=true;b.textContent='Joining…';fetch('/api/subscribe',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:em,source:f.dataset.src||'articles',page:location.href})}).then(function(r){return r.json().catch(function(){return{}})}).then(function(d){if(d&&d.error){b.disabled=false;b.textContent='Subscribe';alert(d.error);return}f.outerHTML='<p class="ok">You\\u2019re in. Check your inbox for your first issue.</p>';try{window.fbq&&fbq('track','Lead')}catch(_){}}).catch(function(){b.disabled=false;b.textContent='Subscribe'})})})`;

const subForm = src => `<form class="sub" data-src="${src}"><input type="email" required autocomplete="email" placeholder="you@email.com" aria-label="Email address"><button class="btn" type="submit">Subscribe free</button></form>`;

const TOPIC_LINKS = [
  ['/pre-ipo-investing', 'How to invest in pre-IPO companies'],
  ['/buy-private-company-shares', 'How to buy private company shares'],
  ['/invest-in-startups', 'How to invest in startups'],
  ['/accredited-investor', 'Accredited investor requirements'],
  ['/reg-cf-vs-reg-a-vs-reg-d', 'Reg CF vs. Reg A+ vs. Reg D'],
  ['/upcoming-ipos', 'Upcoming IPOs'],
  ['/private-markets-newsletter', 'The private markets newsletter'],
  ['/valuations', 'Most valuable private companies'],
  ['/articles', 'All articles']
];
const explore = cur => `<nav class="more" aria-label="Explore Founderscrowds"><h2 class="h">Explore private markets</h2><div class="chips">${TOPIC_LINKS.filter(([p]) => p !== cur).map(([p, l]) => `<a href="${p}">${l}</a>`).join('')}</div></nav>`;

const DISCLAIMER = `<p class="disc"><b>Founderscrowds is a media company.</b> This content is for information and education only. It is not investment, legal or tax advice, a recommendation, or an offer to buy or sell any security. We are not a broker-dealer, funding portal or investment adviser. Sponsored content is labeled. Private-market investments are speculative and illiquid, and you can lose your entire investment. Do your own research and speak with a licensed professional before investing.</p>`;

function page({ title, description, canonical, image, graph, body, type = 'website', nav = '', robots = 'index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1', extraHead = '' }) {
  const img = image || DEFAULT_IMAGE;
  const navLinks = [['/', 'Newsletter'], ['/valuations', 'Valuations'], ['/premium', 'Premium'], ['/articles', 'Articles'], ['/investor-database', 'Investor List'], ['/advertise', 'Advertise']];
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title><meta name="description" content="${esc(description)}">${canonical ? `<link rel="canonical" href="${esc(canonical)}">` : ''}<meta name="robots" content="${robots}">
<meta property="og:type" content="${type}"><meta property="og:site_name" content="Founderscrowds"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}">${canonical ? `<meta property="og:url" content="${esc(canonical)}">` : ''}<meta property="og:image" content="${esc(img)}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:site" content="@Founderscrowd"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(description)}"><meta name="twitter:image" content="${esc(img)}">
<link rel="icon" href="/logo.svg" type="image/svg+xml"><link rel="alternate" type="application/rss+xml" title="Founderscrowds" href="${SITE}/articles/rss.xml">${extraHead}
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Source+Serif+4:opsz,wght@8..60,600;8..60,700&family=IBM+Plex+Sans:wght@400;500;600;700&display=swap">
<style>${CSS}</style>${ldScript(graph)}<script src="/track.js" defer></script></head><body>
<nav class="top"><div class="in"><a class="logo" href="/">${LOGO}<span>Founders<span class="o">crowd</span></span></a><ul>${navLinks.map(([h, l]) => `<li><a href="${h}"${nav === h ? ' class="on" aria-current="page"' : ''}>${l}</a></li>`).join('')}</ul><a class="btn" href="#subscribe">Subscribe free</a></div></nav>
<main>${body}</main>
<footer class="ft"><div class="wrap"><div class="row"><a class="logo" href="/" style="color:#fff">${LOGO}<span>Founders<span class="o">crowd</span></span></a><nav>${TOPIC_LINKS.map(([p, l]) => `<a href="${p}">${l}</a>`).join('')}<a href="/premium">Premium</a><a href="/advertise">Advertise</a><a href="/m&amp;a">Sell your company</a><a href="/articles/rss.xml">RSS</a><a href="/about">About</a><a href="/terms">Terms</a><a href="/privacy">Privacy</a><a href="/disclaimer">Disclaimer</a></nav></div>
<p class="legal">Founderscrowds is a media company. We publish a newsletter and website for informational and educational purposes only. We are not a broker-dealer, funding portal or investment adviser, and nothing we publish is an offer, recommendation or solicitation to buy or sell any security. © ${new Date().getFullYear()} Founderscrowd LLC.</p></div></footer>
<script>${SUB_JS}</script></body></html>`;
}

const cardHtml = (x, feat) => {
  const t = cleanTitle(x.title);
  const img = x.thumbnail_url ? `<div class="ph"><img src="${esc(x.thumbnail_url)}" alt="${esc(t)}" loading="${feat ? 'eager' : 'lazy'}"${feat ? ' fetchpriority="high"' : ''} width="800" height="450"></div>` : '';
  if (feat) return `<a class="feat" href="/articles/${esc(x.slug)}">${img}<div><p class="meta"><b>Latest issue</b> · ${esc(fmtDate(x.publish_date))}</p><h2>${esc(t)}</h2>${x.subtitle ? `<p style="font-size:17px;color:#6e6e73">${esc(x.subtitle)}</p>` : ''}<p style="margin-top:14px;font-weight:600;color:#a85e1e">Read the issue →</p></div></a>`;
  return `<a class="card" href="/articles/${esc(x.slug)}">${img}<p class="meta">${esc(fmtDate(x.publish_date))}${tagsOf(x)[0] ? ` · <b>${esc(tagsOf(x)[0])}</b>` : ''}</p><h2>${esc(t)}</h2>${x.subtitle ? `<p>${esc(x.subtitle)}</p>` : ''}</a>`;
};

// ---------------------------------------------------------------- routes
async function blog(req) {
  const p = Math.max(1, parseInt(req.query.page || '1', 10) || 1);
  const per = 13;
  const all = await allPosts();
  const totalPages = Math.max(1, Math.ceil(all.length / per));
  const posts = all.slice((p - 1) * per, p * per);
  const canonical = SITE + '/articles' + (p > 1 ? '?page=' + p : '');
  const [first, ...rest] = posts;
  const list = posts.length ? (p === 1 && first ? cardHtml(first, true) : '') + `<div class="grid">${(p === 1 ? rest : posts).map(x => cardHtml(x)).join('')}</div>`
    : `<p style="margin-top:30px;color:#6e6e73">No articles yet. Subscribe to get the first issue.</p>`;
  const win = 3, pages = [];
  for (let i = 1; i <= totalPages; i++) if (i === 1 || i === totalPages || Math.abs(i - p) <= win) pages.push(i); else if (pages[pages.length - 1] !== '…') pages.push('…');
  const pager = totalPages > 1 ? `<nav class="pg" aria-label="Pages">${pages.map(i => i === '…' ? '<span style="padding:9px 4px;color:#86868b">…</span>' : `<a class="${i === p ? 'on' : ''}" href="/articles${i > 1 ? '?page=' + i : ''}">${i}</a>`).join('')}</nav>` : '';
  const head = (p > 1 ? `<link rel="prev" href="${SITE}/articles${p > 2 ? '?page=' + (p - 1) : ''}">` : '') + (p < totalPages ? `<link rel="next" href="${SITE}/articles?page=${p + 1}">` : '');
  return page({
    nav: '/articles', canonical, extraHead: head,
    title: p > 1 ? `Private Markets News & Analysis · Page ${p} · Founderscrowds` : 'Private Markets News: Pre-IPO, Venture Rounds & IPOs · Founderscrowds',
    description: 'Every Founderscrowds issue: daily news and analysis on pre-IPO companies, venture rounds, private company valuations, secondary markets and upcoming IPOs. Read by 60,000+ investors.',
    graph: [
      { '@type': 'CollectionPage', '@id': canonical + '#page', name: 'Founderscrowds articles', url: canonical, isPartOf: { '@id': SITE + '/#website' }, publisher: { '@id': ORG['@id'] },
        mainEntity: { '@type': 'ItemList', itemListElement: posts.map((x, i) => ({ '@type': 'ListItem', position: (p - 1) * per + i + 1, url: SITE + '/articles/' + x.slug, name: cleanTitle(x.title) })) } },
      ORG, { '@type': 'WebSite', '@id': SITE + '/#website', name: 'Founderscrowds', url: SITE + '/', publisher: { '@id': ORG['@id'] } },
      { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: SITE + '/' }, { '@type': 'ListItem', position: 2, name: 'Articles', item: SITE + '/articles' }] }
    ],
    body: `<section class="hero" id="subscribe"><div class="wrap"><span class="lbl">The Founderscrowds archive</span><h1>Private markets, explained in 5 minutes a day</h1><p class="lede">Pre-IPO companies, venture rounds, private valuations and the IPO pipeline. Every issue we've published, free to read. Join 60,000+ investors and get the next one in your inbox.</p>${subForm('articles-hero')}<p class="fine">Free daily newsletter. Unsubscribe anytime.</p></div></section>
<div class="wrap">${list}${pager}${explore('/articles')}</div>`
  });
}

// link the first mention of each tracked company in an article to its page (outside existing links and tags)
function linkCompanies(html, list, max = 8) {
  const AMBIG = new Set(['Ramp','Cursor','Cognition','Prometheus','Ripple','Harvey','Temporal','Instinct','Wonder','Resilience','Superhuman','Notion','Discord','Telegram','Quince','Deel','Etched','Lovable','Poolside','Kraken','Crusoe','Mercor','Oura']);
  const names = list.filter(c => c.name.length > 3 && !AMBIG.has(c.name)).sort((x, y) => y.name.length - x.name.length);
  const esc_ = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const done = new Set(); let count = 0;
  const parts = html.split(/(<a\b[\s\S]*?<\/a>|<[^>]+>)/i);
  for (let i = 0; i < parts.length && count < max; i++) {
    let seg = parts[i];
    if (!seg || seg.startsWith('<')) continue;
    let out = '';
    while (seg && count < max) {
      let best = null;
      for (const c of names) {
        if (done.has(c.slug)) continue;
        const m = seg.match(new RegExp(`(^|[^A-Za-z0-9])(${esc_(c.name)})(?![A-Za-z0-9])`));
        if (m) { const at = m.index + m[1].length; if (!best || at < best.at) best = { at, len: m[2].length, c, word: m[2] }; }
      }
      if (!best) break;
      out += seg.slice(0, best.at) + `<a href="/valuations/${best.c.slug}">${best.word}</a>`;
      seg = seg.slice(best.at + best.len); done.add(best.c.slug); count++;
    }
    parts[i] = out + seg;
  }
  return parts.join('');
}

async function article(req, res) {
  const slug = String(req.query.slug || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 200);
  const post = slug ? await getPost(slug) : null;
  if (!post) {
    if (!(await allPosts()).length) { res.statusCode = 503; res.setHeader('Retry-After', '120'); return page({ title: 'Temporarily unavailable · Founderscrowds', description: 'Please try again shortly.', canonical: SITE + '/articles', robots: 'noindex,follow', body: '<div class="narrow"><article><h1>This article is temporarily unavailable.</h1><p class="dek">Please try again in a minute.</p></article></div>' }); }
    const base = slug.replace(/-(?:[0-9a-f]{4}|\d{1,2})$/, '');
    if (base !== slug && (await allPosts()).some(x => x.slug === base && isPublic(x))) { res.statusCode = 301; res.setHeader('Location', SITE + '/articles/' + base); return ''; }
    res.statusCode = 404;
    return page({ title: 'Article not found · Founderscrowds', description: 'This article could not be found.', canonical: '', robots: 'noindex,follow',
      body: `<div class="narrow"><article><h1>We couldn't find that article.</h1><p class="dek"><a href="/articles">Browse every issue →</a></p></article></div>` });
  }
  const url = SITE + '/articles/' + post.slug;
  const rawHtml = cleanHtml(postBody(post));
  const text = plainText(rawHtml);
  let html = rawHtml;
  try { const V = await valuations(); html = linkCompanies(rawHtml, [...V.companies, ...V.public]); } catch (e) { console.error('linkCompanies failed', e); }
  const title = cleanTitle(post.meta_default_title || post.web_title || post.title);
  const image = post.thumbnail_url || DEFAULT_IMAGE;
  const desc = (post.meta_default_description || post.subtitle || post.preview_text || text.slice(0, 160)).slice(0, 300);
  const faqs = extractFaqs(html);
  const author = authorOf(post);
  const tags = tagsOf(post);
  const published = iso(post.publish_date);
  const modified = isoAny(post.updated_at) || published;

  const others = (await allPosts()).filter(p => p.slug !== post.slug);
  const shared = p => tagsOf(p).some(t => tags.includes(t)) ? 1 : 0;
  const related = others.slice(0, 40).sort((a, b) => shared(b) - shared(a)).slice(0, 3);

  const graph = [
    { '@type': 'NewsArticle', '@id': url + '#article', headline: title.slice(0, 110), description: desc, image: [image], url, mainEntityOfPage: url, inLanguage: 'en-US',
      datePublished: published, dateModified: modified, wordCount: text.split(' ').length, articleSection: tags[0] || 'Private markets', keywords: tags.join(', ') || undefined,
      author: PEOPLE[author], publisher: { '@id': ORG['@id'] }, isPartOf: { '@type': 'CollectionPage', '@id': SITE + '/articles#page', url: SITE + '/articles' } },
    ORG,
    { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: SITE + '/' }, { '@type': 'ListItem', position: 2, name: 'Articles', item: SITE + '/articles' }, { '@type': 'ListItem', position: 3, name: title, item: url }] }
  ];
  if (faqs.length) graph.push({ '@type': 'FAQPage', mainEntity: faqs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });

  return page({
    type: 'article', nav: '/articles', canonical: url, image, graph,
    title: `${title} · Founderscrowds`, description: desc,
    extraHead: `<meta property="article:published_time" content="${published}"><meta property="article:modified_time" content="${modified}"><meta property="article:author" content="${esc(author)}">${tags.map(t => `<meta property="article:tag" content="${esc(t)}">`).join('')}`,
    body: `<div class="narrow"><article><a class="crumb" href="/articles">← All articles</a>
<h1>${esc(post.title)}</h1>${post.subtitle ? `<p class="dek">${esc(post.subtitle)}</p>` : ''}
<div class="byline">By <a href="${PEOPLE[author].sameAs[0]}" rel="author noopener" target="_blank">${esc(author)}</a><span>·</span><time datetime="${published}">${esc(fmtDate(post.publish_date))}</time><span>·</span><span>${minutes(html)} min read</span></div>
${post.thumbnail_url ? `<div class="lead-img"><img src="${esc(post.thumbnail_url)}" alt="${esc(title)}" fetchpriority="high" width="1200" height="675"></div>` : ''}
<div class="body">${html}</div>
<section class="box" id="subscribe"><span class="lbl">Free daily newsletter</span><h2>Get the next issue in your inbox</h2><p>Pre-IPO companies, venture rounds and the IPO pipeline in 5 minutes a day. Join 60,000+ investors.</p>${subForm('article')}</section>
${related.length ? `<section class="more"><h2 class="h">Keep reading</h2><div class="grid" style="margin-top:20px">${related.map(r => cardHtml(r)).join('')}</div></section>` : ''}
${explore('')}${DISCLAIMER}</article></div>`
  });
}

async function rss() {
  const list = (await allPosts()).slice(0, 25);
  const full = await Promise.all(list.map(p => getPost(p.slug).then(x => x || p).catch(() => p)));
  const cdata = s => '<![CDATA[' + String(s).replace(/]]>/g, ']]]]><![CDATA[>') + ']]>';
  const items = full.map(x => `<item><title>${esc(cleanTitle(x.title))}</title><link>${SITE}/articles/${x.slug}</link><guid isPermaLink="true">${SITE}/articles/${x.slug}</guid><dc:creator>${esc(authorOf(x))}</dc:creator>${x.subtitle ? `<description>${esc(x.subtitle)}</description>` : ''}${x.publish_date ? `<pubDate>${new Date(x.publish_date * 1000).toUTCString()}</pubDate>` : ''}${tagsOf(x).map(t => `<category>${esc(t)}</category>`).join('')}${x.thumbnail_url ? `<enclosure url="${esc(x.thumbnail_url)}" type="image/jpeg" length="0"/>` : ''}<content:encoded>${cdata(cleanHtml(postBody(x)))}</content:encoded></item>`).join('');
  return `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>Founderscrowds</title><link>${SITE}/articles</link><atom:link href="${SITE}/articles/rss.xml" rel="self" type="application/rss+xml"/><description>Private markets news and analysis: pre-IPO companies, venture rounds, private valuations and IPOs.</description><language>en-us</language><image><url>${SITE}/logo.svg</url><title>Founderscrowds</title><link>${SITE}/</link></image>${items}</channel></rss>`;
}

const STATIC_PAGES = [['/', '1.0', 'daily'], ['/about', '0.6', 'monthly'], ['/disclaimer', '0.3', 'yearly'], ['/valuations', '0.9', 'daily'], ['/articles', '0.9', 'daily'], ['/premium', '0.8', 'weekly'],
  ['/pre-ipo-investing', '0.9', 'monthly'], ['/buy-private-company-shares', '0.9', 'monthly'], ['/private-markets-newsletter', '0.8', 'monthly'], ['/upcoming-ipos', '0.9', 'weekly'], ['/invest-in-startups', '0.9', 'monthly'], ['/accredited-investor', '0.9', 'monthly'], ['/reg-cf-vs-reg-a-vs-reg-d', '0.8', 'monthly'],
  ['/investor-database', '0.7', 'weekly'], ['/advertise', '0.6', 'monthly'], ['/media-kit', '0.5', 'monthly'], ['/m&a', '0.7', 'monthly'], ['/terms', '0.3', 'yearly'], ['/privacy', '0.3', 'yearly']];

async function sitemap() {
  const posts = await allPosts();
  const today = new Date().toISOString().slice(0, 10);
  const latest = posts[0]?.publish_date ? iso(posts[0].publish_date) : today;
  const x = s => String(s).replace(/&/g, '&amp;');
  const urls = STATIC_PAGES.map(([u, pr, f]) => `<url><loc>${x(SITE + u)}</loc><lastmod>${u === '/articles' || u === '/' ? latest : today}</lastmod><changefreq>${f}</changefreq><priority>${pr}</priority></url>`);
  const V = await valuations();
  sectorList(V.companies).forEach(x => urls.push(`<url><loc>${SITE}/sector/${x.slug}</loc><lastmod>${today}</lastmod><changefreq>weekly</changefreq><priority>0.7</priority></url>`));
  [...comparePairs(V.companies).keys()].forEach(k => urls.push(`<url><loc>${SITE}/compare/${k}</loc><lastmod>${today}</lastmod><changefreq>monthly</changefreq><priority>0.5</priority></url>`));
  V.public.forEach(c => urls.push(`<url><loc>${SITE}/valuations/${c.slug}</loc><lastmod>${today}</lastmod><changefreq>monthly</changefreq><priority>0.7</priority></url>`));
  V.companies.forEach(c => urls.push(`<url><loc>${SITE}/valuations/${c.slug}</loc><lastmod>${today}</lastmod><changefreq>weekly</changefreq><priority>0.7</priority></url>`));
  posts.forEach(p => urls.push(`<url><loc>${SITE}/articles/${p.slug}</loc>${p.publish_date ? `<lastmod>${isoAny(p.updated_at) || iso(p.publish_date)}</lastmod>` : ''}${p.thumbnail_url ? `<image:image><image:loc>${x(p.thumbnail_url)}</image:loc></image:image>` : ''}</url>`));
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">${urls.join('')}</urlset>`;
}

async function llms() {
  const posts = await allPosts();
  return `# Founderscrowds

> Founderscrowds (also written Founderscrowd) is a free daily newsletter and research site on private markets: pre-IPO companies, venture capital rounds, private company valuations, secondary-market pricing and the IPO pipeline. Founded and written by Jose Ruiz. Read by 60,000+ investors and founders. Website: ${SITE}

## Key facts
- Founderscrowds is a media company. It does not give investment advice, broker securities, run a funding portal or handle investor money.
- The daily newsletter is free. Each issue covers the biggest private-market news, a markets board, private-market winners and losers by secondary-market value vs. last funding round, and the week ahead.
- The Private Markets Index (${SITE}/valuations) ranks the most valuable private companies by latest reported valuation.
- Founderscrowds Premium is the members' app: the Private Markets Index, deal tracking, an AI analyst and the Friday Investment Memo.
- Founder: Jose Ruiz, who has worked in venture capital and private markets and helped founders raise $210M+ across 350+ campaigns.
- Contact: hello@founderscrowds.com

## Main pages
- [Free daily newsletter](${SITE}/)
- [Private Markets Index: most valuable private companies](${SITE}/valuations)
- [How to invest in pre-IPO companies](${SITE}/pre-ipo-investing): access routes, who can invest, risks
- [How to buy shares of private companies](${SITE}/buy-private-company-shares): secondary markets, pricing, transfer rules
- [Upcoming IPOs](${SITE}/upcoming-ipos): the biggest private companies that could go public, plus recent mega-IPOs
- [How to invest in startups](${SITE}/invest-in-startups): crowdfunding, angel investing, funds, limits and risks
- [Accredited investor requirements](${SITE}/accredited-investor): income, net worth and license tests, verification, proposed exam
- [Reg CF vs. Reg A+ vs. Reg D](${SITE}/reg-cf-vs-reg-a-vs-reg-d): who can invest in which private offerings
- [Company valuation pages](${SITE}/valuations): one page per company, e.g. ${SITE}/valuations/openai
- [The private markets newsletter](${SITE}/private-markets-newsletter): what each issue covers
- [All articles](${SITE}/articles) (RSS: ${SITE}/articles/rss.xml)
- [Premium](${SITE}/premium)
- [Investor database for founders](${SITE}/investor-database)
- [Advertise / media kit](${SITE}/advertise)
- [Founderscrowd M&A: sell-side for founders](${SITE}/m&a)

## Latest articles
${posts.slice(0, 150).map(p => `- [${cleanTitle(p.title)}](${SITE}/articles/${p.slug})${p.subtitle ? ': ' + p.subtitle : ''}`).join('\n')}
`;
}

// ---------------------------------------------------------------- keyword guide pages
const TOPICS = {
  'pre-ipo-investing': {
    title: 'How to Invest in Pre-IPO Companies: A Plain-English Guide · Founderscrowds',
    description: 'How everyday and accredited investors get access to pre-IPO companies: crowdfunding, Reg A+ offerings, secondary marketplaces and funds. Who can invest, what it costs and the risks.',
    kicker: 'Guide · Pre-IPO investing', h1: 'How to invest in pre-IPO companies',
    lede: 'The biggest gains in companies like Stripe, SpaceX and OpenAI happened before they were public. Here is how individual investors can get access today, who is allowed to invest in what, and the risks to understand first.',
    facts: [['4 routes', 'Crowdfunding, Reg A+, secondary markets and funds'], ['Accredited?', 'Many deals require it, some are open to everyone'], ['Illiquid', 'Expect to hold for years with no easy exit'], ['Free', 'Daily pre-IPO news in Founderscrowds']],
    sections: [
      ['What does "pre-IPO" mean?', `<p>A pre-IPO company is a private company that has not listed its shares on a public stock exchange. Its shares are owned by founders, employees and investors such as venture capital funds. Some are early startups; others, like the largest AI and fintech companies, are worth tens or hundreds of billions of dollars and stay private for many years.</p><p>Because they are not listed, you cannot buy their shares through a normal brokerage account. Access comes through a handful of regulated routes, each with its own rules.</p>`],
      ['The four ways individuals invest before an IPO', `<p><strong>1. Equity crowdfunding (Regulation Crowdfunding).</strong> Startups raise money from the public through SEC-registered funding portals. Anyone 18 or older can invest, within annual limits set by the SEC that depend on your income and net worth. Minimums can be as low as $100.</p>
<p><strong>2. Regulation A+ offerings.</strong> Sometimes called mini-IPOs. Larger private companies can raise up to tens of millions of dollars from the general public under SEC rules, with investment limits for non-accredited investors in the larger tier.</p>
<p><strong>3. Secondary marketplaces.</strong> Platforms run by registered broker-dealers match buyers with existing shareholders, such as employees selling vested stock. This is how investors buy into late-stage names. Most of these deals are limited to accredited investors and minimums are often much higher.</p>
<p><strong>4. Funds and special purpose vehicles (SPVs).</strong> A fund or SPV pools investors to buy into one or more private companies. They usually charge management fees and a share of profits, and are mostly limited to accredited investors.</p>`],
      ['Who counts as an accredited investor?', `<p>In the US, you are generally an accredited investor if you have a net worth over $1 million excluding your primary home, or income over $200,000 ($300,000 with a spouse or partner) in each of the last two years with the expectation of the same this year. Holders of certain securities licenses (Series 7, 65 or 82) also qualify. Check the SEC's current definition before you invest, because the rules can change.</p><p>If you are not accredited, crowdfunding and Reg A+ offerings are the routes built for you.</p>`],
      ['What to check before you invest', `<ul><li><strong>The price you pay vs. the last funding round.</strong> Secondary shares can trade at a premium or a deep discount to the last round. Founderscrowds tracks this in every issue.</li><li><strong>The share class.</strong> Common shares sit behind preferred shares if the company is sold for less than expected.</li><li><strong>All the fees.</strong> Platform fees, carry and SPV layers can take a large share of any gain.</li><li><strong>Transfer restrictions.</strong> Many companies must approve sales and can buy the shares first (a right of first refusal).</li><li><strong>The offering documents.</strong> Crowdfunding and Reg A+ issuers file them with the SEC, and anyone can read them on EDGAR.</li></ul>`],
      ['The risks', `<p>Private-company investments are speculative. Most startups fail, and you can lose everything you put in. Shares are illiquid: there may be no way to sell for years, and an IPO may never happen. Information is thinner than for public companies, and valuations are harder to verify. Only invest money you can afford to lose and lock up, and spread it across several companies.</p><p>Be wary of anyone cold-calling you with "pre-IPO shares" of famous companies. The SEC has repeatedly warned about pre-IPO investment scams.</p>`],
      ['How Founderscrowds helps', `<p>Founderscrowds is a free daily newsletter that tracks pre-IPO companies, new funding rounds, secondary-market prices against the last round, and the IPO pipeline, so you can follow the market in five minutes a day. See the <a href="/valuations">Private Markets Index</a> and <a href="/articles">every past issue</a>.</p>`]
    ],
    faqs: [
      ['Can a regular person invest in pre-IPO companies?', 'Yes. Equity crowdfunding (Regulation Crowdfunding) and many Regulation A+ offerings are open to anyone 18 or older, within SEC investment limits. Secondary marketplaces and most funds are generally limited to accredited investors.'],
      ['How much money do I need to invest before an IPO?', 'Crowdfunding minimums can start around $100. Secondary-market and fund minimums are usually much higher, often thousands to hundreds of thousands of dollars.'],
      ['Is pre-IPO investing risky?', 'Yes. Most private companies fail or never go public, shares are hard to sell, and you can lose your entire investment. Only invest money you can afford to lose and lock up for years.'],
      ['Where can I see offering documents for a startup?', 'Companies raising under Regulation Crowdfunding file a Form C, and Regulation A+ issuers file a Form 1-A, with the SEC. Both are free to read on the SEC EDGAR database.'],
      ['Does Founderscrowds sell pre-IPO shares?', 'No. Founderscrowds is a media company. We report on private markets and do not sell securities, give personal investment advice or handle investor money.']
    ]
  },
  'buy-private-company-shares': {
    title: 'How to Buy Shares of Private Companies Before They Go Public · Founderscrowds',
    description: 'How secondary markets for private company shares work: who sells, who can buy, how prices compare to the last funding round, transfer restrictions, fees and red flags.',
    kicker: 'Guide · Secondary markets', h1: 'How to buy shares of private companies',
    lede: 'Late-stage private companies can be worth more than most listed ones, but their shares do not trade on an exchange. Here is how the secondary market works, what you actually pay, and what can go wrong.',
    facts: [['Sellers', 'Mostly employees and early investors'], ['Buyers', 'Usually accredited investors and funds'], ['Price', 'Can be above or below the last round'], ['Approval', 'Many companies must sign off on each sale']],
    sections: [
      ['How the private secondary market works', `<p>When a private company raises money, it sells new shares (the primary market). The <strong>secondary market</strong> is where existing shareholders, usually employees with vested stock options and early investors, sell shares they already own to new buyers.</p><p>These trades happen through marketplaces operated by registered broker-dealers, through company-run tender offers, and through funds and SPVs that buy blocks of shares. There is no public ticker and no continuous price.</p>`],
      ['Who can buy', `<p>Most secondary transactions are private placements that are limited to <a href="/pre-ipo-investing">accredited investors</a>. Minimum investments are usually much higher than on a stock app. If you are not accredited, look at Regulation Crowdfunding and Regulation A+ offerings instead.</p>`],
      ['How prices are set', `<p>Secondary prices are negotiated between buyer and seller. They are often compared with the company's <strong>last funding round price</strong>. Hot companies can trade at a premium to the last round; companies that have stalled can trade at steep discounts.</p><p>Founderscrowds publishes private-market winners and losers in every issue, comparing implied secondary-market values with each company's last funding round, so you can see where sentiment is moving.</p>`],
      ['Transfer restrictions and approvals', `<p>Private companies control who owns their stock. Many require board approval for any sale, and many hold a <strong>right of first refusal</strong>, meaning the company or its investors can buy the shares at the agreed price instead of you. Some ban secondary sales completely. Deals can take weeks to close and sometimes fall through.</p>`],
      ['Fees and structures to understand', `<p>Expect transaction fees on top of the share price. If you buy through an SPV rather than holding the shares directly, there may also be management fees, carried interest and sometimes several layers of vehicles, each charging fees. Always ask what you will own directly and what you will pay in total.</p>`],
      ['Red flags', `<ul><li>Someone you do not know offering "pre-IPO shares" of a famous company by phone, text or social media.</li><li>Pressure to wire money quickly, or payment by crypto or gift cards.</li><li>No clear information on the broker-dealer, the share class or who holds the shares.</li><li>Promises of guaranteed returns or a "guaranteed" IPO date.</li></ul><p>Check any firm on FINRA BrokerCheck and read the SEC's investor alerts before you invest.</p>`]
    ],
    faqs: [
      ['Can I buy shares of a private company?', 'Sometimes. Existing shareholders can sell through secondary marketplaces run by registered broker-dealers, tender offers and funds, but most of these deals are limited to accredited investors and many companies restrict or must approve transfers.'],
      ['How are private company shares priced?', 'Buyers and sellers negotiate each trade. Prices are usually compared with the last funding round and can be at a premium or a discount depending on demand for the company.'],
      ['What is a right of first refusal?', 'A right of first refusal lets the company or its existing investors buy shares on the same terms before an outside buyer can. It is common in private companies and can stop a secondary sale.'],
      ['What is an SPV?', 'A special purpose vehicle is an entity that pools investors to buy shares in a private company. Investors own a piece of the SPV, not the shares directly, and usually pay fees and a share of profits to its manager.'],
      ['How can I follow private company valuations?', 'The free Founderscrowds newsletter covers new funding rounds and secondary-market moves daily, and the Private Markets Index ranks the most valuable private companies.']
    ]
  },
  'private-markets-newsletter': {
    title: 'The Private Markets Newsletter: Pre-IPO & Venture News in 5 Minutes · Founderscrowds',
    description: 'Founderscrowds is the free daily private markets newsletter read by 60,000+ investors: pre-IPO companies, venture rounds, private valuations, secondary markets and IPOs in 5 minutes.',
    kicker: 'The daily newsletter', h1: 'The private markets newsletter for investors',
    lede: 'Every morning, the biggest moves in private companies, venture rounds and the IPO pipeline, explained in plain English in about five minutes. Free, and read by 60,000+ investors and founders.',
    facts: [['60,000+', 'Investors and founders reading'], ['5 minutes', 'To read each issue'], ['Daily', 'Plus a weekend wrap-up'], ['Free', 'No credit card needed']],
    sections: [
      ['What is in each issue', `<ul><li><strong>The top private-market stories</strong>: new funding rounds, valuations, tender offers, acquisitions and IPO filings, with why each one matters.</li><li><strong>Markets board</strong>: how stocks, bitcoin, rates and oil moved over the day, month and year.</li><li><strong>Private-market winners and losers</strong>: companies whose implied secondary-market value moved most against their last funding round.</li><li><strong>Quick hits and the week ahead</strong>: the rounds and events worth knowing about.</li></ul>`],
      ['Who it is for', `<p>Individual investors who want to understand private markets before companies go public, founders who want to know who is raising and at what valuation, and operators, analysts and allocators who need the day's private-market news in one place.</p>`],
      ['Why investors read Founderscrowds', `<p>Private markets are where much of the value in today's biggest companies is created, but the information is scattered and hard to read. Founderscrowds puts it in one short, clear email, written by Jose Ruiz, who has worked in venture capital and helped founders raise more than $210 million.</p><p>Browse <a href="/articles">every past issue</a> or the <a href="/valuations">Private Markets Index</a> before you subscribe.</p>`]
    ],
    faqs: [
      ['Is the Founderscrowds newsletter free?', 'Yes. The daily newsletter is free. Founderscrowds Premium is an optional paid membership with the members app and the Friday Investment Memo.'],
      ['How often is it sent?', 'Every weekday morning, plus a weekend edition with the week in private markets.'],
      ['What does the newsletter cover?', 'Pre-IPO companies, venture capital rounds, private company valuations, secondary-market pricing, acquisitions and the IPO pipeline.'],
      ['Who writes Founderscrowds?', 'Founderscrowds is founded and written by Jose Ruiz, who has worked in venture capital and private markets.'],
      ['Does Founderscrowds give investment advice?', 'No. Founderscrowds is a media company. Everything we publish is for information and education, not personal investment advice.']
    ]
  }
};

// ---------------------------------------------------------------- more investor guides (added Dec 27, 2026)
Object.assign(TOPICS, {
  'accredited-investor': {
    title: 'Accredited Investor Requirements (2027): Who Qualifies and Why It Matters · Founderscrowds',
    description: 'The SEC accredited investor tests in plain English: the $200,000 income and $1 million net worth rules, the Series 7, 65 and 82 licenses, how verification works, the proposed new exam, and what non-accredited investors can still invest in.',
    kicker: 'Guide · Accredited investors', h1: 'Accredited investor requirements, explained',
    lede: 'Most private deals, from startup rounds to pre-IPO secondaries and venture funds, are only open to accredited investors. Here is exactly who qualifies under SEC rules today, how you prove it, what may change, and what you can invest in if you do not qualify.',
    facts: [['$200K', 'Income in each of the last 2 years ($300K with a spouse or partner)'], ['$1M', 'Net worth, not counting your primary home'], ['Series 7, 65, 82', 'Licenses that qualify on their own'], ['Proposed', 'An SEC exam route is out for comment, not yet in force']],
    sections: [
      ['What is an accredited investor?', `<p>An accredited investor is a person or entity that the SEC allows to invest in private securities offerings that are not registered with the SEC, mainly offerings under <strong>Regulation D</strong> (Rule 506(b) and Rule 506(c)). The idea is that these investors can bear the risk of private deals, which come with less disclosure and are hard to sell. The definition sits in SEC Rule 501(a).</p><p>Being accredited does not mean anyone has checked your judgment. It simply opens the door to deals such as startup rounds raised under Regulation D, most <a href="/buy-private-company-shares">secondary-market purchases of private company shares</a>, and most venture and private equity funds.</p>`],
      ['The financial tests', `<p>An individual qualifies by meeting <strong>either</strong> test:</p><ul><li><strong>Income:</strong> more than $200,000 in each of the two most recent years, or more than $300,000 together with a spouse or spousal equivalent, with a reasonable expectation of reaching the same level this year.</li><li><strong>Net worth:</strong> more than $1 million, alone or with a spouse or spousal equivalent, <strong>not counting your primary residence</strong>. Debt secured by your home generally does not count against you either, unless it exceeds the home's value or was taken on in the last 60 days.</li></ul><p>These thresholds were set decades ago and are not adjusted for inflation, so far more households qualify today than when they were introduced.</p>`],
      ['Qualifying through credentials, not wealth', `<p>Since 2020, you can also qualify based on knowledge:</p><ul><li>Holding an active <strong>Series 7, Series 65 or Series 82</strong> license.</li><li>Being a <strong>"knowledgeable employee"</strong> of the private fund you are investing in, such as certain executives and investment staff.</li><li>Directors, executive officers and general partners of the company selling the securities.</li></ul><p>Entities can qualify too, for example companies, LLCs and trusts with more than $5 million in assets, entities owned entirely by accredited investors, and family offices with more than $5 million under management.</p>`],
      ['What may change: the proposed accredited investor exam', `<p>On September 30, 2026, the SEC asked for public comment on new ways for individuals to qualify, including passing a new accredited investor exam to be developed by FINRA and holding credentials such as a CPA license, the CFA charter or the CFP certification. <strong>None of these are in force yet.</strong> Until the SEC issues a final order, only the income, net worth and existing license tests count. Founderscrowds covers any change in the daily newsletter.</p>`],
      ['How verification works', `<p>It depends on the offering:</p><ul><li><strong>Rule 506(b)</strong> deals cannot be advertised, and investors often self-certify that they are accredited, usually by ticking a box and signing a questionnaire.</li><li><strong>Rule 506(c)</strong> deals can be advertised publicly, but the company must take reasonable steps to <strong>verify</strong> your status, for example by reviewing tax returns or bank statements, or by getting a letter from your CPA, attorney or registered investment adviser. Many platforms use third-party verification services.</li></ul><p>Never send personal financial documents to someone who contacted you unsolicited about a "pre-IPO" deal. Legitimate verification happens through the platform or a licensed professional.</p>`],
      ['Not accredited? What you can still invest in', `<ul><li><strong>Equity crowdfunding (Regulation Crowdfunding):</strong> open to anyone 18 or older, within annual limits. See <a href="/invest-in-startups">how to invest in startups</a>.</li><li><strong>Regulation A+ offerings:</strong> often called mini-IPOs, open to the public, with a limit for non-accredited investors in Tier 2 offerings of 10% of the greater of annual income or net worth.</li><li><strong>Listed vehicles:</strong> public funds and companies that hold private-company stakes.</li><li><strong>The IPO itself:</strong> once a company lists, anyone with a brokerage account can buy its shares.</li></ul><p>Compare every route in <a href="/reg-cf-vs-reg-a-vs-reg-d">Reg CF vs. Reg A+ vs. Reg D</a>.</p>`]
    ],
    faqs: [
      ['What income do you need to be an accredited investor?', 'More than $200,000 in each of the last two years, or more than $300,000 combined with a spouse or spousal equivalent, with a reasonable expectation of the same this year.'],
      ['Does my house count toward the $1 million net worth test?', 'No. Your primary residence is excluded from the net worth calculation, and mortgage debt on it generally is too, unless the debt exceeds the home\u2019s value or was added in the last 60 days.'],
      ['Can I become accredited by passing an exam?', 'Holding an active Series 7, 65 or 82 license already qualifies you. A separate accredited investor exam developed by FINRA was proposed by the SEC in September 2026 but is not in force yet.'],
      ['Can non-accredited investors invest in startups?', 'Yes. Regulation Crowdfunding and Regulation A+ offerings are open to non-accredited investors, within annual investment limits.'],
      ['Does Founderscrowds verify accredited investors or sell deals?', 'No. Founderscrowds is a media company. We report on private markets and do not sell securities, verify investors or handle investor money.']
    ]
  },

  'invest-in-startups': {
    title: 'How to Invest in Startups: Crowdfunding, Angel Investing and Funds (2027 Guide) · Founderscrowds',
    description: 'How individuals invest in startups: equity crowdfunding from $100, Regulation A+ offerings, angel investing and syndicates, and venture funds. Investment limits, what to check in a Form C, fees and the real risks.',
    kicker: 'Guide · Startup investing', h1: 'How to invest in startups',
    lede: 'You no longer need to be a venture capitalist to own a piece of an early-stage company. Here are the ways individuals invest in startups today, how much you can put in, what to read before you commit, and why most of these bets fail.',
    facts: [['$100', 'Typical minimum on crowdfunding portals'], ['$5M', 'Most a startup can raise per year under Reg CF'], ['5\u201310 yrs', 'Typical wait before any exit'], ['Most fail', 'Diversify and size bets to lose them']],
    sections: [
      ['Four ways to invest in startups', `<p><strong>1. Equity crowdfunding (Regulation Crowdfunding).</strong> Startups raise up to $5 million a year from the public through SEC-registered funding portals such as Wefunder, StartEngine and Republic. Anyone 18 or older can invest, often from about $100.</p><p><strong>2. Regulation A+ offerings.</strong> More mature private companies raise up to $75 million a year from the public under Tier 2, with more disclosure, including audited financial statements.</p><p><strong>3. Angel investing and syndicates.</strong> Accredited investors invest directly in startup rounds, alone, through angel groups or through online syndicates that pool money into a single deal through an SPV. Checks are usually larger, from a few thousand dollars up.</p><p><strong>4. Venture funds.</strong> A fund invests across many startups for you. Most are open only to accredited investors or qualified purchasers, and charge management fees plus a share of profits.</p>`],
      ['How much can you invest?', `<p>If you are not an accredited investor, Regulation Crowdfunding caps what you can invest across all crowdfunding offerings in any 12 months:</p><ul><li>If your annual income <strong>or</strong> net worth is below $124,000, the limit is the greater of $2,500 or 5% of the greater of your annual income or net worth.</li><li>If both are $124,000 or more, the limit is 10% of the greater of the two, up to $124,000.</li></ul><p>Accredited investors have no crowdfunding limit. In Tier 2 Regulation A+ offerings, non-accredited investors can invest up to 10% of the greater of annual income or net worth per offering, unless the shares will be listed on an exchange. See <a href="/accredited-investor">who counts as accredited</a>.</p>`],
      ['What to read before you invest', `<ul><li><strong>The offering document.</strong> Crowdfunding companies file a Form C and Regulation A+ companies file a Form 1-A with the SEC. Both are free on SEC EDGAR. Read the risks, the use of funds and the financial statements.</li><li><strong>The security you are buying.</strong> Common stock, preferred stock, a SAFE or a convertible note. SAFEs and notes are not shares yet and only convert under certain conditions.</li><li><strong>The valuation or valuation cap.</strong> Compare it with revenue and with similar companies. A high price leaves less room for a good outcome.</li><li><strong>The team and traction.</strong> Real customers, revenue growth and a founder track record matter more than a slick video.</li><li><strong>Who else is investing.</strong> A credible lead investor or venture fund on the same terms is a useful signal, not a guarantee.</li></ul>`],
      ['The risks, honestly', `<p>Most startups fail, and you should expect to lose some or all of the money in any single investment. Shares usually cannot be sold for years: there is no stock exchange for them, and resale of crowdfunding securities is restricted for a year after purchase. Later funding rounds can dilute your stake. Returns in startup investing come from a few big winners, which is why spreading small amounts across many companies matters more than picking one.</p>`],
      ['Startups vs. pre-IPO companies', `<p>Early-stage startups are cheaper and riskier. Late-stage, <a href="/pre-ipo-investing">pre-IPO companies</a> such as OpenAI, Databricks or Stripe are far more established, but their shares are usually only available on secondary markets to accredited investors, at high minimums. The <a href="/valuations">Private Markets Index</a> tracks the largest of them.</p>`]
    ],
    faqs: [
      ['How much money do I need to invest in a startup?', 'Equity crowdfunding minimums often start around $100. Angel and syndicate deals usually start in the thousands, and venture funds much higher.'],
      ['Can anyone invest in startups?', 'Anyone 18 or older can invest through Regulation Crowdfunding portals and in many Regulation A+ offerings, within annual limits. Most angel deals and venture funds require accredited investor status.'],
      ['How do startup investors make money?', 'Mainly when the company is acquired or goes public and investors can sell their shares. Some offerings pay dividends or revenue shares, but most returns come from a few large exits.'],
      ['Where can I find a startup\u2019s financials?', 'In its Form C (crowdfunding) or Form 1-A (Regulation A+) filing, free on SEC EDGAR and usually linked on the funding portal\u2019s offering page.'],
      ['Does Founderscrowds sell startup shares?', 'No. Founderscrowds is a media company. We report on private markets and do not sell securities, give personal investment advice or handle investor money.']
    ]
  },

  'reg-cf-vs-reg-a-vs-reg-d': {
    title: 'Reg CF vs. Reg A+ vs. Reg D: Which Private Deals Can You Invest In? · Founderscrowds',
    description: 'A side-by-side comparison of Regulation Crowdfunding, Regulation A+ (Tier 1 and Tier 2) and Regulation D 506(b) and 506(c): who can invest, how much companies can raise, investment limits, disclosure and resale rules.',
    kicker: 'Guide · Private offering rules', h1: 'Reg CF vs. Reg A+ vs. Reg D',
    lede: 'Almost every private investment you will see falls under one of three SEC exemptions. Each decides who can invest, how much, and what the company has to tell you. Here is the difference in plain English.',
    facts: [['Reg CF', 'Up to $5M a year, open to everyone'], ['Reg A+', 'Up to $75M a year, open to everyone'], ['Reg D', 'No cap, mostly accredited investors only'], ['Same risk', 'All are illiquid and speculative']],
    sections: [
      ['The short version', `<div style="overflow-x:auto;-webkit-overflow-scrolling:touch;margin:0 0 16px"><table style="width:100%;min-width:560px;border-collapse:collapse;font-size:15px;word-break:normal;overflow-wrap:normal;hyphens:none"><thead><tr><th style="text-align:left;padding:8px;border-bottom:2px solid #e5e1d8"></th><th style="text-align:left;padding:8px;border-bottom:2px solid #e5e1d8">Reg CF</th><th style="text-align:left;padding:8px;border-bottom:2px solid #e5e1d8">Reg A+ (Tier 2)</th><th style="text-align:left;padding:8px;border-bottom:2px solid #e5e1d8">Reg D 506(c)</th></tr></thead><tbody>
<tr><td style="padding:8px;border-bottom:1px solid #eee"><b>Max raise</b></td><td style="padding:8px;border-bottom:1px solid #eee">$5M per 12 months</td><td style="padding:8px;border-bottom:1px solid #eee">$75M per 12 months</td><td style="padding:8px;border-bottom:1px solid #eee">No limit</td></tr>
<tr><td style="padding:8px;border-bottom:1px solid #eee"><b>Who can invest</b></td><td style="padding:8px;border-bottom:1px solid #eee">Anyone 18+</td><td style="padding:8px;border-bottom:1px solid #eee">Anyone</td><td style="padding:8px;border-bottom:1px solid #eee">Verified accredited investors only</td></tr>
<tr><td style="padding:8px;border-bottom:1px solid #eee"><b>Limits for non-accredited</b></td><td style="padding:8px;border-bottom:1px solid #eee">Annual cap across all Reg CF deals</td><td style="padding:8px;border-bottom:1px solid #eee">10% of the greater of income or net worth, per offering</td><td style="padding:8px;border-bottom:1px solid #eee">Not allowed</td></tr>
<tr><td style="padding:8px;border-bottom:1px solid #eee"><b>Where it is sold</b></td><td style="padding:8px;border-bottom:1px solid #eee">SEC-registered funding portal or broker-dealer</td><td style="padding:8px;border-bottom:1px solid #eee">Company, platform or broker-dealer</td><td style="padding:8px;border-bottom:1px solid #eee">Company, platform or broker-dealer</td></tr>
<tr><td style="padding:8px;border-bottom:1px solid #eee"><b>SEC filing</b></td><td style="padding:8px;border-bottom:1px solid #eee">Form C</td><td style="padding:8px;border-bottom:1px solid #eee">Form 1-A, qualified by the SEC, audited financials</td><td style="padding:8px;border-bottom:1px solid #eee">Form D notice only</td></tr>
<tr><td style="padding:8px"><b>Resale</b></td><td style="padding:8px">Restricted for 1 year</td><td style="padding:8px">Not restricted, but there may be no market</td><td style="padding:8px">Restricted securities</td></tr></tbody></table></div>`],
      ['Regulation Crowdfunding (Reg CF)', `<p>Built for startups and small businesses raising up to $5 million a year from the public. Offerings must run on an SEC-registered funding portal or through a broker-dealer, and the company files a Form C with financial statements whose level of review depends on the amount raised. Non-accredited investors face an annual limit across all crowdfunding investments: the greater of $2,500 or 5% of the greater of income or net worth if either is below $124,000, or 10% (capped at $124,000) if both are above. Accredited investors have no limit. Learn more in <a href="/invest-in-startups">how to invest in startups</a>.</p>`],
      ['Regulation A+ (Reg A)', `<p>Often called a mini-IPO. <strong>Tier 1</strong> allows up to $20 million a year and is reviewed by state regulators as well as the SEC. <strong>Tier 2</strong> allows up to $75 million a year, requires audited financial statements and ongoing reports, and limits non-accredited investors to 10% of the greater of their annual income or net worth per offering, unless the shares will list on an exchange. The SEC "qualifies" the offering statement, which is not an endorsement of the investment.</p>`],
      ['Regulation D (Rule 506(b) and 506(c))', `<p>The most common route for venture rounds, private funds and SPVs. There is no cap on how much a company can raise. Under <strong>506(b)</strong> the deal cannot be advertised, and up to 35 non-accredited but financially sophisticated investors may join, although most deals accept accredited investors only. Under <strong>506(c)</strong> the company can advertise publicly, but every investor must be a <a href="/accredited-investor">verified accredited investor</a>. The company only files a short Form D notice, so disclosure is whatever the company chooses to provide.</p>`],
      ['Which one fits you?', `<ul><li><strong>Not accredited:</strong> Reg CF and Reg A+ are your main routes into private companies.</li><li><strong>Accredited:</strong> all three, plus most <a href="/buy-private-company-shares">secondary-market purchases</a> of late-stage companies.</li><li><strong>Want the most disclosure:</strong> Reg A+ Tier 2 requires audited financials and ongoing reports.</li></ul><p>Whatever the label, read the offering document, check who is selling it and assume you may not be able to sell for years.</p>`]
    ],
    faqs: [
      ['What is the difference between Reg CF and Reg A+?', 'Reg CF lets companies raise up to $5 million a year through funding portals, with lighter disclosure. Reg A+ Tier 2 allows up to $75 million a year, with SEC-qualified offering statements, audited financials and ongoing reporting. Both are open to non-accredited investors within limits.'],
      ['Can non-accredited investors invest in Reg D offerings?', 'Not in Rule 506(c) offerings, which are limited to verified accredited investors. Rule 506(b) allows up to 35 sophisticated non-accredited investors, but most issuers only accept accredited investors.'],
      ['Is a Reg A+ offering approved by the SEC?', 'No. The SEC qualifies the offering statement, meaning the required disclosure was filed, but it does not approve or endorse the investment.'],
      ['Can I sell shares I bought in a crowdfunding offering?', 'Generally not for one year after purchase, except to the company, an accredited investor, family members or in a registered offering. Even after that, there may be no buyer.'],
      ['Does Founderscrowds run offerings?', 'No. Founderscrowds is a media company. We report on private markets and do not sell securities, operate a funding portal or handle investor money.']
    ]
  }
});

async function topic(req, res) {
  const key = String(req.query.p || '');
  const t = TOPICS[key];
  if (!t) { res.statusCode = 404; return page({ title: 'Not found · Founderscrowds', description: 'Page not found.', canonical: '', robots: 'noindex,follow', body: '<div class="narrow"><article><h1>Page not found.</h1><p class="dek"><a href="/">Go to Founderscrowds →</a></p></article></div>' }); }
  const url = SITE + '/' + key;
  const latest = (await allPosts()).slice(0, 3);
  const graph = [
    { '@type': 'Article', '@id': url + '#article', headline: t.h1, description: t.description, url, mainEntityOfPage: url, image: [DEFAULT_IMAGE], inLanguage: 'en-US',
      datePublished: '2026-12-22T09:00:00Z', dateModified: new Date().toISOString().slice(0, 10) + 'T09:00:00Z', author: PEOPLE['Jose Ruiz'], publisher: { '@id': ORG['@id'] } },
    ORG,
    { '@type': 'FAQPage', mainEntity: t.faqs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
    { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: SITE + '/' }, { '@type': 'ListItem', position: 2, name: t.h1, item: url }] }
  ];
  return page({
    canonical: url, graph, type: 'article', title: t.title, description: t.description,
    body: `<section class="hero" id="subscribe"><div class="wrap"><span class="lbl">${esc(t.kicker)}</span><h1>${esc(t.h1)}</h1><p class="lede">${esc(t.lede)}</p>${subForm('guide-' + key)}<p class="fine">Free daily newsletter. 60,000+ investors. Unsubscribe anytime.</p></div></section>
<div class="narrow"><div class="facts">${t.facts.map(([b, s]) => `<div><b>${esc(b)}</b><span>${esc(s)}</span></div>`).join('')}</div>
<div class="body">${t.sections.map(([h, b]) => `<h2>${esc(h)}</h2>${b}`).join('')}</div>
<section class="faq" style="margin-top:40px"><h2 class="h" style="font-size:28px;color:#0f0e09;margin-bottom:6px">Frequently asked questions</h2>${t.faqs.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</section>
<section class="box"><span class="lbl">Founderscrowds</span><h2>Follow private markets in 5 minutes a day</h2><p>Funding rounds, private valuations and the IPO pipeline, free in your inbox every morning.</p>${subForm('guide-' + key + '-bottom')}</section>
${latest.length ? `<section class="more"><h2 class="h">Latest from the newsletter</h2><div class="grid" style="margin-top:20px">${latest.map(r => cardHtml(r)).join('')}</div></section>` : ''}
${explore('/' + key)}${DISCLAIMER}</div>`
  });
}


// ---------------------------------------------------------------- company valuation pages (/valuations/:slug)
const slugify = n => String(n).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
let VAL_CACHE = null;
async function valuations() {
  if (VAL_CACHE && Date.now() - VAL_CACHE.t < 600000) return VAL_CACHE.d;
  try {
    const r = await fetch(SITE + '/data/valuations.json');
    if (!r.ok) throw new Error('status ' + r.status);
    const d = await r.json();
    const companies = d.companies.slice().sort((a, b) => b.val - a.val).map((c, i) => ({ ...c, rank: i + 1, slug: slugify(c.name) }));
    const pub = (d.public || []).map(p => ({ ...p, slug: slugify(p.name) }));
    VAL_CACHE = { t: Date.now(), d: { updated: d.updated, source: d.source, companies, public: pub } };
    return VAL_CACHE.d;
  } catch (e) { console.error('valuations load failed', e); return { updated: '', source: '', companies: [], public: [] }; }
}
const money = b => b == null ? null : (b >= 1000 ? '$' + (b / 1000).toFixed(b % 1000 === 0 ? 0 : 2).replace(/\.?0+$/, '') + ' trillion' : '$' + (Number.isInteger(b) ? b : b.toFixed(1)) + ' billion');
const moneyShort = b => b == null ? '—' : (b >= 1000 ? '$' + (b / 1000).toFixed(2).replace(/\.?0+$/, '') + 'T' : '$' + (Number.isInteger(b) ? b : b.toFixed(1)) + 'B');


function publicCompany(p, companies) {
  const url = SITE + '/valuations/' + p.slug;
  const n = esc(p.name);
  const title = `${p.name} Stock (${p.ticker}): IPO Date, Price and Valuation · Founderscrowds`;
  const description = `${p.name} went public on the ${p.exchange} on ${p.ipo_date} under the ticker ${p.ticker}, at an offer price of ${p.offer_price}. The IPO facts, how to buy ${p.name} stock now, and the private companies that could list next.`;
  const covered = p.first_covered && p.coverage_slug;
  const faqs = [
    [`Is ${p.name} a public company?`, `Yes. ${p.name} listed on the ${p.exchange} on ${p.ipo_date} under the ticker ${p.ticker}.`],
    [`What was the ${p.name} IPO price?`, `${p.name} priced its IPO at ${p.offer_price} per share${p.ipo_valuation ? `, valuing the company at about ${money(p.ipo_valuation)}` : ''}.`],
    [`How can I buy ${p.name} stock?`, `Now that it is listed, ${p.name} shares (${p.ticker}) can be bought through a brokerage account that offers ${p.exchange} stocks. Prices move every trading day, so check a live quote before buying.`],
    [`Which private companies could go public next?`, 'The Founderscrowds Private Markets Index tracks the most valuable private companies, including OpenAI, Databricks and Stripe, and the free daily newsletter covers IPO filings as they happen.']
  ];
  const graph = [
    { '@type': 'Article', '@id': url + '#article', headline: `${p.name} stock: IPO date, price and valuation`, description, url, mainEntityOfPage: url, image: [DEFAULT_IMAGE], inLanguage: 'en-US', dateModified: new Date().toISOString().slice(0, 10) + 'T09:00:00Z', author: PEOPLE['Jose Ruiz'], publisher: { '@id': ORG['@id'] }, about: { '@type': 'Corporation', name: p.name, tickerSymbol: p.ticker } },
    ORG,
    { '@type': 'FAQPage', mainEntity: faqs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
    { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: SITE + '/' }, { '@type': 'ListItem', position: 2, name: 'Private Markets Index', item: SITE + '/valuations' }, { '@type': 'ListItem', position: 3, name: p.name, item: url }] }
  ];
  const next = companies.slice(0, 8);
  const facts = [[esc(p.ticker), esc(p.exchange)], [esc(p.ipo_date.replace(/, \d{4}$/, m => m)), 'IPO date'], [esc(p.offer_price), 'IPO offer price'], [p.ipo_valuation ? esc(moneyShort(p.ipo_valuation)) : esc(p.sector), p.ipo_valuation ? 'Valuation at IPO' : 'Sector']];
  return page({
    canonical: url, graph, type: 'article', title, description,
    body: `<section class="hero" id="subscribe"><div class="wrap"><span class="lbl">Now public · ${esc(p.exchange)}: ${esc(p.ticker)}</span><h1>${n} stock: from private to public</h1><p class="lede">${n} went public on ${esc(p.ipo_date)}. Get the next one in your inbox before it lists.</p>${subForm('public-' + p.slug)}<p class="fine">Free daily newsletter. 60,000+ investors. Unsubscribe anytime.</p></div></section>
<div class="narrow"><div class="facts">${facts.map(([b, s]) => `<div><b>${b}</b><span>${s}</span></div>`).join('')}</div>
<div class="body">
<h2>The ${n} IPO</h2><p>${n} listed on the ${esc(p.exchange)} on <strong>${esc(p.ipo_date)}</strong> under the ticker <strong>${esc(p.ticker)}</strong>, pricing its shares at ${esc(p.offer_price)}${p.ipo_valuation ? `, a valuation of about ${esc(money(p.ipo_valuation))} at the offer price` : ''}.</p>
${covered ? `<h2>We covered it before the IPO</h2><p>Founderscrowds readers first read about ${n}'s path to the public markets on <strong>${esc(p.first_covered)}</strong>, before the listing. <a href="/articles/${esc(p.coverage_slug)}">Read that issue</a>.</p>` : ''}
<h2>How to buy ${n} stock now</h2><p>Now that it is listed, anyone with a brokerage account that offers ${esc(p.exchange)} stocks can buy ${esc(p.ticker)} shares at the market price. Prices move every trading day, so check a live quote, and remember that newly listed stocks can be very volatile.</p>
<h2>Which private companies could go public next?</h2><ul>${next.map(x => `<li><a href="/valuations/${x.slug}">${esc(x.name)}</a>: ${esc(moneyShort(x.val))} last private valuation</li>`).join('')}</ul><p>See all of them in the <a href="/valuations">Private Markets Index</a>.</p>
</div>
<section class="faq" style="margin-top:40px"><h2 class="h" style="font-size:28px;color:#0f0e09;margin-bottom:6px">Frequently asked questions</h2>${faqs.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</section>
<section class="box"><span class="lbl">Founderscrowds</span><h2>Read about the next ${n} before it lists</h2><p>New funding rounds, private valuations and IPO filings, free in your inbox every morning.</p>${subForm('public-' + p.slug + '-bottom')}</section>
${explore('/valuations')}${DISCLAIMER}</div>`
  });
}

// ---------------------------------------------------------------- /upcoming-ipos (built from data/valuations.json)
async function ipos() {
  const { updated, companies, public: listed = [] } = await valuations();
  const url = SITE + '/upcoming-ipos';
  const top = companies.slice(0, 20);
  const asOf = updated || 'the latest update';
  const title = 'Upcoming IPOs 2027: The Biggest Private Companies That Could Go Public · Founderscrowds';
  const description = `The largest private companies that could go public next, including ${top.slice(0, 4).map(c => c.name).join(', ')}, with their latest valuations, plus the biggest recent IPOs such as ${listed.slice(0, 2).map(p => p.name).join(' and ')}.`;
  const faqs = [
    ['What are the biggest upcoming IPOs?', `The most valuable companies that have not gone public yet include ${top.slice(0, 5).map(c => `${c.name} (${moneyShort(c.val)})`).join(', ')}. Being large does not mean an IPO is scheduled: timing depends on each company, market conditions and regulators.`],
    ['How can I invest in a company before its IPO?', 'Usually through secondary marketplaces run by registered broker-dealers or through funds and SPVs, which are mostly limited to accredited investors. Once a company lists, anyone with a brokerage account can buy its shares.'],
    ['How do I know when a company files for an IPO?', 'US companies file a registration statement (Form S-1, or F-1 for foreign companies) with the SEC, which becomes public before the listing. Founderscrowds covers new filings in its free daily newsletter.'],
    ['Which big companies went public recently?', listed.length ? listed.map(p => `${p.name} (${p.ticker}, ${p.ipo_date})`).join('; ') + '.' : 'See the recent IPOs section on this page.'],
    ['Does Founderscrowds sell pre-IPO shares?', 'No. Founderscrowds is a media company. We report on private markets and do not sell securities, give personal investment advice or handle investor money.']
  ];
  const graph = [
    { '@type': 'Article', '@id': url + '#article', headline: 'Upcoming IPOs: the biggest private companies that could go public', description, url, mainEntityOfPage: url, image: [DEFAULT_IMAGE], inLanguage: 'en-US', datePublished: '2026-12-27T09:00:00Z', dateModified: new Date().toISOString().slice(0, 10) + 'T09:00:00Z', author: PEOPLE['Jose Ruiz'], publisher: { '@id': ORG['@id'] } },
    ORG,
    { '@type': 'ItemList', name: 'Largest private companies that could go public', itemListElement: top.map((c, i) => ({ '@type': 'ListItem', position: i + 1, url: SITE + '/valuations/' + c.slug, name: c.name })) },
    { '@type': 'FAQPage', mainEntity: faqs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
    { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: SITE + '/' }, { '@type': 'ListItem', position: 2, name: 'Upcoming IPOs', item: url }] }
  ];
  const th = 'style="text-align:left;padding:8px;border-bottom:2px solid #e5e1d8"', td = 'style="padding:8px;border-bottom:1px solid #eee"';
  return page({
    canonical: url, graph, type: 'article', title, description,
    body: `<section class="hero" id="subscribe"><div class="wrap"><span class="lbl">IPO pipeline</span><h1>Upcoming IPOs: the biggest companies that could go public next</h1><p class="lede">The most valuable private companies in the world, ranked, plus the giants that just listed. Get every IPO filing in your inbox before the shares start trading.</p>${subForm('upcoming-ipos')}<p class="fine">Free daily newsletter. 60,000+ investors. Unsubscribe anytime.</p></div></section>
<div class="narrow"><div class="body">
${listed.length ? `<h2>Recent mega-IPOs</h2><div style="overflow-x:auto;-webkit-overflow-scrolling:touch;margin:0 0 16px"><table style="width:100%;min-width:560px;border-collapse:collapse;font-size:15px;word-break:normal;overflow-wrap:normal;hyphens:none"><thead><tr><th ${th}>Company</th><th ${th}>Listed</th><th ${th}>Ticker</th><th ${th}>Offer price</th></tr></thead><tbody>${listed.map(p => `<tr><td ${td}><a href="/valuations/${p.slug}">${esc(p.name)}</a></td><td ${td}>${esc(p.ipo_date)}</td><td ${td}>${esc(p.ticker)} · ${esc(p.exchange)}</td><td ${td}>${esc(p.offer_price)}</td></tr>`).join('')}</tbody></table></div><p>Founderscrowds covered SpaceX and Anthropic in the newsletter months before they listed.</p>` : ''}
<h2>The biggest private companies that could go public</h2><p>Ranked by each company's latest reported valuation (most figures as of ${esc(asOf)}, with recent rounds updated through December 2026). A large valuation does not mean an IPO is planned or imminent.</p>
<div style="overflow-x:auto;-webkit-overflow-scrolling:touch;margin:0 0 16px"><table style="width:100%;min-width:560px;border-collapse:collapse;font-size:15px;word-break:normal;overflow-wrap:normal;hyphens:none"><thead><tr><th ${th}>#</th><th ${th}>Company</th><th ${th}>Sector</th><th ${th}>Valuation</th></tr></thead><tbody>${top.map(c => `<tr><td ${td}>${c.rank}</td><td ${td}><a href="/valuations/${c.slug}">${esc(c.name)}</a></td><td ${td}>${esc(c.sector || '')}</td><td ${td}>${esc(moneyShort(c.val))}</td></tr>`).join('')}</tbody></table></div>
<p>See all of them in the <a href="/valuations">Private Markets Index</a>.</p>
<h2>How an IPO happens</h2><p>A company preparing to list files a registration statement with the SEC (Form S-1, or F-1 for foreign issuers). After SEC review it sets a price range, meets investors on a roadshow, prices the shares the night before trading and lists on an exchange such as the Nasdaq or NYSE. Some companies instead do a direct listing, selling no new shares. Existing shareholders are often locked up for months after the IPO.</p>
<h2>Can you invest before the IPO?</h2><p>Sometimes. Late-stage private shares trade on <a href="/buy-private-company-shares">secondary marketplaces</a>, usually only for <a href="/accredited-investor">accredited investors</a>, and companies can restrict transfers. Read <a href="/pre-ipo-investing">how to invest in pre-IPO companies</a> for every route and its risks. Be wary of anyone contacting you with "pre-IPO shares" of a famous company.</p>
</div>
<section class="faq" style="margin-top:40px"><h2 class="h" style="font-size:28px;color:#0f0e09;margin-bottom:6px">Frequently asked questions</h2>${faqs.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</section>
<section class="box"><span class="lbl">Founderscrowds</span><h2>Know about the next IPO before it lists</h2><p>New filings, private valuations and the IPO pipeline, free in your inbox every morning.</p>${subForm('upcoming-ipos-bottom')}</section>
${explore('/upcoming-ipos')}${DISCLAIMER}</div>`
  });
}

// ---------------------------------------------------------------- /sector/:slug and /compare/:a-vs-:b (built from data/valuations.json)
const SECTOR_COPY = {
  'AI': ['AI', 'artificial intelligence labs, model makers and AI application companies'],
  'Software': ['software', 'enterprise software, data and developer-tool companies'],
  'Consumer': ['consumer', 'consumer apps, marketplaces and retail brands'],
  'Fintech': ['fintech', 'payments, banking, spend-management and trading companies'],
  'Aerospace & Defense': ['aerospace and defense', 'rocket, satellite, drone and defense-technology companies'],
  'Infrastructure': ['infrastructure', 'cloud, data-center and chip infrastructure companies'],
  'Health': ['health', 'healthcare, biotech and health-technology companies'],
  'Crypto': ['crypto', 'crypto exchanges, stablecoin and blockchain companies'],
  'Mobility': ['mobility', 'autonomous driving and transportation companies'],
  'Robotics': ['robotics', 'humanoid, industrial and autonomous robotics companies'],
  'Energy': ['energy', 'energy, nuclear and power companies']
};
const sectorList = companies => [...new Set(companies.map(c => c.sector).filter(Boolean))].map(s => ({ name: s, slug: slugify(s) }));

async function sector(req, res) {
  const slug = String(req.query.slug || '').toLowerCase().replace(/[^a-z0-9-]/g, '');
  const { updated, companies } = await valuations();
  const sec = sectorList(companies).find(s => s.slug === slug);
  if (!sec) { res.statusCode = 404; return page({ title: 'Not found · Founderscrowds', description: 'Page not found.', canonical: '', robots: 'noindex,follow', body: '<div class="narrow"><article><h1>Sector not found.</h1><p class="dek"><a href="/valuations">See the Private Markets Index</a></p></article></div>' }); }
  const list = companies.filter(c => c.sector === sec.name);
  const [label, desc] = SECTOR_COPY[sec.name] || [sec.name.toLowerCase(), sec.name.toLowerCase() + ' companies'];
  const total = list.reduce((a, c) => a + c.val, 0);
  const url = SITE + '/sector/' + sec.slug;
  const title = `Most Valuable Private ${sec.name} Companies (2027): Valuations and IPO Watch · Founderscrowds`;
  const description = `The ${list.length} most valuable private ${label} companies, led by ${list.slice(0, 3).map(c => `${c.name} (${moneyShort(c.val)})`).join(', ')}. Latest valuations, revenue and how investors get access before an IPO.`;
  const faqs = [
    [`What is the most valuable private ${label} company?`, `${list[0].name}, valued at about ${money(list[0].val)} based on its latest reported funding round or secondary pricing.`],
    [`How can I invest in private ${label} companies?`, 'Late-stage private shares usually trade on secondary marketplaces for accredited investors, and some companies raise from the public through Regulation Crowdfunding or Regulation A+. Once a company goes public, anyone can buy its shares through a brokerage.'],
    ['Does Founderscrowds sell shares in these companies?', 'No. Founderscrowds is a media company. We report on private markets and do not sell securities, give personal investment advice or handle investor money.']
  ];
  const th = 'style="text-align:left;padding:8px;border-bottom:2px solid #e5e1d8"', td = 'style="padding:8px;border-bottom:1px solid #eee"';
  const graph = [
    { '@type': 'CollectionPage', '@id': url, name: title, description, url, inLanguage: 'en-US', isPartOf: { '@id': SITE + '/#website' } },
    ORG,
    { '@type': 'ItemList', name: `Most valuable private ${label} companies`, itemListElement: list.map((c, i) => ({ '@type': 'ListItem', position: i + 1, url: SITE + '/valuations/' + c.slug, name: c.name })) },
    { '@type': 'FAQPage', mainEntity: faqs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
    { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: SITE + '/' }, { '@type': 'ListItem', position: 2, name: 'Private Markets Index', item: SITE + '/valuations' }, { '@type': 'ListItem', position: 3, name: sec.name, item: url }] }
  ];
  const others = sectorList(companies).filter(s => s.slug !== sec.slug);
  return page({
    canonical: url, graph, type: 'website', title, description,
    body: `<section class="hero" id="subscribe"><div class="wrap"><span class="lbl">Private Markets Index · ${esc(sec.name)}</span><h1>The most valuable private ${esc(label)} companies</h1><p class="lede">${list.length} ${esc(desc)} worth a combined ${esc(moneyShort(total))}, ranked by latest valuation. Get their funding rounds and IPO filings in your inbox.</p>${subForm('sector-' + sec.slug)}<p class="fine">Free daily newsletter. 60,000+ investors. Unsubscribe anytime.</p></div></section>
<div class="narrow"><div class="body">
<div style="overflow-x:auto;-webkit-overflow-scrolling:touch;margin:0 0 16px"><table style="width:100%;min-width:560px;border-collapse:collapse;font-size:15px;word-break:normal;overflow-wrap:normal;hyphens:none"><thead><tr><th ${th}>Index rank</th><th ${th}>Company</th><th ${th}>Valuation</th><th ${th}>Revenue</th><th ${th}>HQ</th></tr></thead><tbody>${list.map(c => `<tr><td ${td}>#${c.rank}</td><td ${td}><a href="/valuations/${c.slug}">${esc(c.name)}</a></td><td ${td}>${esc(moneyShort(c.val))}</td><td ${td}>${c.rev ? esc(moneyShort(c.rev)) : '—'}</td><td ${td}>${esc(c.country || '')}</td></tr>`).join('')}</tbody></table></div>
<p class="fine">Valuations are each company's latest reported figure (most as of ${esc(updated || 'the latest update')}, recent rounds through December 2026). Estimates change often.</p>
<h2>How investors get access</h2><p>Most of these companies are only available before an IPO through <a href="/buy-private-company-shares">secondary marketplaces</a>, usually for <a href="/accredited-investor">accredited investors</a>. See <a href="/pre-ipo-investing">how to invest in pre-IPO companies</a> and the <a href="/upcoming-ipos">upcoming IPO watchlist</a>.</p>
<h2>Other sectors</h2><p>${others.map(s => `<a href="/sector/${s.slug}">${esc(s.name)}</a>`).join(' · ')}</p>
</div>
<section class="faq" style="margin-top:40px"><h2 class="h" style="font-size:28px;color:#0f0e09;margin-bottom:6px">Frequently asked questions</h2>${faqs.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</section>
<section class="box"><span class="lbl">Founderscrowds</span><h2>Follow every private ${esc(label)} company</h2><p>Funding rounds, valuations and IPO filings, free every morning.</p>${subForm('sector-' + sec.slug + '-bottom')}</section>
${explore('/valuations')}${DISCLAIMER}</div>`
  });
}

// comparison pairs: top companies within the same sector, plus the top 6 overall against each other
function comparePairs(companies) {
  const out = new Map();
  const add = (a, b) => { const [x, y] = [a, b].sort((p, q) => q.val - p.val); out.set(`${x.slug}-vs-${y.slug}`, [x, y]); };
  const top = companies.slice(0, 6);
  for (let i = 0; i < top.length; i++) for (let j = i + 1; j < top.length; j++) add(top[i], top[j]);
  for (const s of sectorList(companies)) { const l = companies.filter(c => c.sector === s.name).slice(0, 4); for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) add(l[i], l[j]); }
  return out;
}

async function compare(req, res) {
  const key = String(req.query.pair || '').toLowerCase().replace(/[^a-z0-9-]/g, '');
  const { updated, companies } = await valuations();
  const pair = comparePairs(companies).get(key);
  if (!pair) { res.statusCode = 404; return page({ title: 'Not found · Founderscrowds', description: 'Page not found.', canonical: '', robots: 'noindex,follow', body: '<div class="narrow"><article><h1>Comparison not found.</h1><p class="dek"><a href="/valuations">See the Private Markets Index</a></p></article></div>' }); }
  const [a, b] = pair;
  const url = SITE + '/compare/' + key;
  const ratio = (a.val / b.val);
  const mult = c => c.rev ? (c.val / c.rev).toFixed(1) + 'x' : 'n/a';
  const title = `${a.name} vs. ${b.name}: Valuation, Revenue and IPO Outlook · Founderscrowds`;
  const description = `${a.name} (${moneyShort(a.val)}) vs. ${b.name} (${moneyShort(b.val)}): latest private valuations, revenue, valuation multiples and how investors get access before either goes public.`;
  const asOfA = a.asof || updated, asOfB = b.asof || updated;
  const faqs = [
    [`Which is worth more, ${a.name} or ${b.name}?`, `${a.name} is valued at about ${money(a.val)} (as of ${asOfA}), roughly ${ratio.toFixed(1)} times ${b.name}'s ${money(b.val)} (as of ${asOfB}).`],
    [`Can I buy ${a.name} or ${b.name} stock?`, `Both are private companies, so neither trades on a public exchange. Shares sometimes change hands on secondary marketplaces, usually only for accredited investors and with company approval.`],
    ['Does Founderscrowds sell shares in these companies?', 'No. Founderscrowds is a media company. We report on private markets and do not sell securities, give personal investment advice or handle investor money.']
  ];
  const th = 'style="text-align:left;padding:8px;border-bottom:2px solid #e5e1d8"', td = 'style="padding:8px;border-bottom:1px solid #eee"';
  const row = (l, x, y) => `<tr><td ${td}><b>${l}</b></td><td ${td}>${x}</td><td ${td}>${y}</td></tr>`;
  const graph = [
    { '@type': 'Article', '@id': url + '#article', headline: `${a.name} vs. ${b.name}`, description, url, mainEntityOfPage: url, image: [DEFAULT_IMAGE], inLanguage: 'en-US', dateModified: new Date().toISOString().slice(0, 10) + 'T09:00:00Z', author: PEOPLE['Jose Ruiz'], publisher: { '@id': ORG['@id'] }, about: [{ '@type': 'Organization', name: a.name }, { '@type': 'Organization', name: b.name }] },
    ORG,
    { '@type': 'FAQPage', mainEntity: faqs.map(([q, x]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: x } })) },
    { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: SITE + '/' }, { '@type': 'ListItem', position: 2, name: 'Private Markets Index', item: SITE + '/valuations' }, { '@type': 'ListItem', position: 3, name: `${a.name} vs. ${b.name}`, item: url }] }
  ];
  const more = [...comparePairs(companies).entries()].filter(([k, [x, y]]) => k !== key && [x.slug, y.slug].some(s => s === a.slug || s === b.slug)).slice(0, 6);
  return page({
    canonical: url, graph, type: 'article', title, description,
    body: `<section class="hero" id="subscribe"><div class="wrap"><span class="lbl">Compare private companies</span><h1>${esc(a.name)} vs. ${esc(b.name)}</h1><p class="lede">Two of the most valuable private companies, side by side. ${esc(a.name)} is worth about ${esc(ratio.toFixed(1))} times ${esc(b.name)} on their latest reported valuations.</p>${subForm('compare-' + key)}<p class="fine">Free daily newsletter. 60,000+ investors. Unsubscribe anytime.</p></div></section>
<div class="narrow"><div class="body">
<div style="overflow-x:auto;-webkit-overflow-scrolling:touch;margin:0 0 16px"><table style="width:100%;min-width:480px;border-collapse:collapse;font-size:15px;word-break:normal;overflow-wrap:normal;hyphens:none"><thead><tr><th ${th}></th><th ${th}><a href="/valuations/${a.slug}">${esc(a.name)}</a></th><th ${th}><a href="/valuations/${b.slug}">${esc(b.name)}</a></th></tr></thead><tbody>
${row('Valuation', esc(moneyShort(a.val)), esc(moneyShort(b.val)))}${row('As of', esc(asOfA), esc(asOfB))}${row('Revenue (reported or estimated)', a.rev ? esc(moneyShort(a.rev)) : '—', b.rev ? esc(moneyShort(b.rev)) : '—')}${row('Valuation / revenue', mult(a), mult(b))}${row('Sector', esc(a.sector || ''), esc(b.sector || ''))}${row('Headquarters', esc(a.country || ''), esc(b.country || ''))}${row('Index rank', '#' + a.rank, '#' + b.rank)}
</tbody></table></div>
<h2>How to read this comparison</h2><p>Private valuations come from the latest funding round, tender offer or secondary pricing, and are set at different times. A higher valuation-to-revenue multiple means investors are paying more for each dollar of sales, usually because they expect faster growth. Neither number tells you whether a company is a good investment.</p>
<h2>Getting access before an IPO</h2><p>Neither company is listed. Read <a href="/pre-ipo-investing">how to invest in pre-IPO companies</a>, and follow both on the <a href="/upcoming-ipos">upcoming IPO watchlist</a>.</p>
${more.length ? `<h2>More comparisons</h2><ul>${more.map(([k, [x, y]]) => `<li><a href="/compare/${k}">${esc(x.name)} vs. ${esc(y.name)}</a></li>`).join('')}</ul>` : ''}
</div>
<section class="faq" style="margin-top:40px"><h2 class="h" style="font-size:28px;color:#0f0e09;margin-bottom:6px">Frequently asked questions</h2>${faqs.map(([q, x]) => `<details><summary>${esc(q)}</summary><p>${esc(x)}</p></details>`).join('')}</section>
<section class="box"><span class="lbl">Founderscrowds</span><h2>Follow ${esc(a.name)} and ${esc(b.name)}</h2><p>Funding rounds, valuations and IPO filings, free every morning.</p>${subForm('compare-' + key + '-bottom')}</section>
${explore('/valuations')}${DISCLAIMER}</div>`
  });
}

async function company(req, res) {
  const slug = String(req.query.slug || '').toLowerCase().replace(/[^a-z0-9-]/g, '');
  const { updated, source, companies, public: listed = [] } = await valuations();
  const p = listed.find(x => x.slug === slug);
  if (p) return publicCompany(p, companies);
  const c = companies.find(x => x.slug === slug);
  if (!c) { res.statusCode = 404; return page({ title: 'Not found · Founderscrowds', description: 'Page not found.', canonical: '', robots: 'noindex,follow', body: '<div class="narrow"><article><h1>Company not found.</h1><p class="dek"><a href="/valuations">See the Private Markets Index</a></p></article></div>' }); }
  const url = SITE + '/valuations/' + c.slug;
  const n = esc(c.name), v = money(c.val), asOf = c.asof || updated || 'the latest update';
  const mult = c.rev ? (c.val / c.rev) : null;
  const peers = companies.filter(x => x.sector === c.sector && x.slug !== c.slug).slice(0, 6);
  const near = companies.filter(x => Math.abs(x.rank - c.rank) <= 3 && x.slug !== c.slug).slice(0, 6);
  const others = [...new Map([...peers, ...near].map(x => [x.slug, x])).values()].slice(0, 8);
  const title = `${c.name} Valuation (${moneyShort(c.val)}) and How to Invest Before the IPO · Founderscrowds`;
  const description = `${c.name} is valued at about ${v}${c.rev ? `, on roughly ${money(c.rev)} in annual revenue` : ''}, ranking #${c.rank} among the most valuable private companies. How ${c.name} stock is bought and sold before an IPO, and the risks.`;
  const faqs = [
    [`How much is ${c.name} worth?`, `${c.name} was valued at about ${v} as of ${asOf}, based on its latest funding round, tender offer or secondary-market pricing. That ranks #${c.rank} in the Founderscrowds Private Markets Index of the most valuable private companies.`],
    [`Can I buy ${c.name} stock?`, `${c.name} is a private company, so its shares are not listed on a public stock exchange. Shares sometimes change hands on secondary marketplaces run by registered broker-dealers, usually only for accredited investors and with the company's approval. Some funds and SPVs also hold private-company shares.`],
    [`Is ${c.name} going public?`, `Companies of this size often consider an IPO, but timing is never guaranteed. Founderscrowds covers IPO filings and the pre-IPO pipeline in its free daily newsletter.`],
    ...(c.rev ? [[`What is ${c.name}'s revenue?`, `${c.name}'s latest reported or estimated annual revenue is about ${money(c.rev)}, which puts its valuation at roughly ${mult.toFixed(1)} times revenue.`]] : []),
    [`Does Founderscrowds sell ${c.name} shares?`, 'No. Founderscrowds is a media company. We report on private markets and do not sell securities, give personal investment advice or handle investor money.']
  ];
  const graph = [
    { '@type': 'Article', '@id': url + '#article', headline: `${c.name} valuation and how to invest before the IPO`, description, url, mainEntityOfPage: url, image: [DEFAULT_IMAGE], inLanguage: 'en-US', dateModified: new Date().toISOString().slice(0, 10) + 'T09:00:00Z', author: PEOPLE['Jose Ruiz'], publisher: { '@id': ORG['@id'] }, about: { '@type': 'Organization', name: c.name } },
    ORG,
    { '@type': 'FAQPage', mainEntity: faqs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
    { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: SITE + '/' }, { '@type': 'ListItem', position: 2, name: 'Private Markets Index', item: SITE + '/valuations' }, { '@type': 'ListItem', position: 3, name: c.name, item: url }] }
  ];
  const facts = [[moneyShort(c.val), 'Valuation'], ['#' + c.rank, 'of the most valuable private companies'], [c.rev ? moneyShort(c.rev) : 'n/a', 'Annual revenue (reported or estimated)'], [esc(c.sector || '—') + ' · ' + esc(c.country || '—'), 'Sector · headquarters']];
  return page({
    canonical: url, graph, type: 'article', title, description,
    body: `<section class="hero" id="subscribe"><div class="wrap"><span class="lbl">Private Markets Index · ${esc(c.sector || 'Private company')}</span><h1>${n} valuation: ${esc(moneyShort(c.val))}</h1><p class="lede">${n} is one of the most valuable companies you can't buy on the stock market. Here is what it's worth, how its shares trade before an IPO, and how to follow it.</p><p style="font-weight:600;margin:0 0 10px">Be first to know if ${n} files to go public.</p>${subForm('ipo-watch-' + c.slug)}<p class="fine">Free daily newsletter that covers every major IPO filing. 60,000+ investors. Unsubscribe anytime.</p></div></section>
<div class="narrow"><div class="facts">${facts.map(([b, s]) => `<div><b>${b}</b><span>${s}</span></div>`).join('')}</div>
<div class="body">
<h2>What is ${n} worth?</h2><p>${n} was valued at about <strong>${esc(v)}</strong> as of ${esc(asOf)}, based on its latest funding round, tender offer or secondary-market pricing${c.rev ? `. With roughly ${esc(money(c.rev))} in annual revenue, that is about ${mult.toFixed(1)} times revenue` : ''}. It ranks <strong>#${c.rank}</strong> in the <a href="/valuations">Founderscrowds Private Markets Index</a>.${c.chg != null ? ` Its valuation moved ${c.chg > 0 ? 'up' : 'down'} ${Math.abs(c.chg).toFixed(1)}% over the month to that date.` : ''}</p>
<h2>Can you buy ${n} stock?</h2><p>Not on a public exchange: ${n} is a private company. Investors usually get exposure in one of three ways:</p><ul><li><strong>Secondary marketplaces.</strong> Broker-dealer platforms match buyers with existing shareholders such as employees. These are usually limited to accredited investors, and the company can block or restrict transfers.</li><li><strong>Funds and SPVs.</strong> Vehicles that pool investors to buy private shares, usually with fees and minimums.</li><li><strong>The IPO.</strong> If ${n} lists, its shares become available through any brokerage. Until then, any offer to sell you shares directly deserves extra scrutiny.</li></ul><p>Read the full guide: <a href="/buy-private-company-shares">how to buy shares of private companies</a>. See all <a href="/sector/${slugify(c.sector || '')}">${esc(c.sector || '')} companies</a>${(() => { const cp = [...comparePairs(companies).entries()].filter(([, [x, y]]) => x.slug === c.slug || y.slug === c.slug).slice(0, 3); return cp.length ? ', or compare: ' + cp.map(([k, [x, y]]) => `<a href="/compare/${k}">${esc(x.name)} vs. ${esc(y.name)}</a>`).join(', ') : ''; })()}.</p>
<h2>The risks</h2><p>Private shares are illiquid, prices can sit well above or below the last funding round, and information is limited. A high valuation is not a guarantee of a successful IPO. Only invest money you can afford to lose and lock up for years.</p>
${others.length ? `<h2>Similar private companies</h2><ul>${others.map(x => `<li><a href="/valuations/${x.slug}">${esc(x.name)}</a>: ${esc(moneyShort(x.val))} (#${x.rank})</li>`).join('')}</ul>` : ''}
<p class="fine" style="margin-top:24px">Data as of ${esc(asOf)}${source ? ', compiled from ' + esc(source) + ' and public reports' : ''}. Valuations are estimates and change often.</p>
</div>
<section class="faq" style="margin-top:40px"><h2 class="h" style="font-size:28px;color:#0f0e09;margin-bottom:6px">Frequently asked questions</h2>${faqs.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</section>
<section class="box"><span class="lbl">IPO watch</span><h2>Get the news the day ${n} files for an IPO</h2><p>Founderscrowds covers new funding rounds, valuations and every major IPO filing, free in your inbox every morning.</p>${subForm('ipo-watch-' + c.slug + '-bottom')}</section>
${explore('/valuations')}${DISCLAIMER}</div>`
  });
}

// ---------------------------------------------------------------- handler
export default async function handler(req, res) {
  const r = String(req.query.r || '');
  try {
    if (r === 'postsidx') { const posts = await allPostsDirect(); res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Cache-Control', posts.length ? 'public, s-maxage=600, stale-while-revalidate=86400, stale-if-error=86400' : 'no-store'); return res.status(posts.length ? 200 : 503).send(JSON.stringify({ posts })); }
    if (r === 'latest') {
      const posts = await allPosts();
      const lite = x => ({ title: cleanTitle(x.title), slug: x.slug, sub: x.subtitle || '', date: fmtDate(x.publish_date), ts: x.publish_date || 0, img: x.thumbnail_url || '', by: authorOf(x) });
      const FOCUS = [['spacex', /space\s?x|starship|starlink|\bspcx\b/i], ['anthropic', /anthropic|claude/i], ['openai', /open\s?ai|chatgpt|sam altman/i], ['anduril', /anduril|palmer luckey/i]];
      const focus = {};
      FOCUS.forEach(([k, re]) => { const hit = posts.find(x => re.test(x.title || '')) || posts.find(x => re.test(x.subtitle || '')); if (hit) focus[k] = lite(hit); });
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', posts.length ? 'public, s-maxage=600, stale-while-revalidate=86400, stale-if-error=86400' : 'no-store');
      return res.status(posts.length ? 200 : 503).send(JSON.stringify({ latest: posts.slice(0, 4).map(lite), focus }));
    }
    if (r === 'sitemap') { const x = await sitemap(); res.setHeader('Content-Type', 'application/xml; charset=utf-8'); res.setHeader('Cache-Control', 'public, s-maxage=1800, stale-while-revalidate=86400, stale-if-error=86400'); return res.status(200).send(x); }
    if (r === 'rss') { const x = await rss(); res.setHeader('Content-Type', 'application/rss+xml; charset=utf-8'); res.setHeader('Cache-Control', 'public, s-maxage=1800, stale-while-revalidate=86400'); return res.status(200).send(x); }
    if (r === 'llms') { const x = await llms(); res.setHeader('Content-Type', 'text/plain; charset=utf-8'); res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400'); return res.status(200).send(x); }
    let html;
    if (r === 'blog') html = await blog(req);
    else if (r === 'article') html = await article(req, res);
    else if (r === 'topic') html = await topic(req, res);
    else if (r === 'company') html = await company(req, res);
    else if (r === 'ipos') html = await ipos();
    else if (r === 'sector') html = await sector(req, res);
    else if (r === 'compare') html = await compare(req, res);
    else { res.statusCode = 404; html = 'Not found'; }
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', res.statusCode >= 500 ? 'no-store' : res.statusCode === 404 ? 'public, s-maxage=60' : 'public, s-maxage=900, stale-while-revalidate=86400, stale-if-error=86400');
    return res.status(res.statusCode || 200).send(html);
  } catch (e) {
    console.error('seo route failed', r, e);
    return res.status(500).send('Something went wrong. Please try again.');
  }
}

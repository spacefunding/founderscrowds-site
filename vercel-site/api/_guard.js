// Shared helpers for the signup form (files starting with "_" are not routes).
import crypto from 'node:crypto';

const MIN_AGE_MS = 1000;               // a human needs at least ~1s to type an email
const MAX_AGE_MS = 24 * 60 * 60 * 1000; // token lasts a day

function secret() {
  return (process.env.FC_FORM_SECRET || process.env.BEEHIIV_API_KEY || 'fc-dev-secret').trim();
}

export function signToken(ts = Date.now()) {
  const sig = crypto.createHmac('sha256', secret()).update('fc-form:' + ts).digest('hex').slice(0, 32);
  return { ts, sig };
}

// Returns '' when the token is fine, otherwise a short reason.
export function checkToken(t, now = Date.now()) {
  if (!t || typeof t !== 'object') return 'no-token';
  const ts = Number(t.ts);
  if (!Number.isFinite(ts) || typeof t.sig !== 'string') return 'bad-token';
  const good = signToken(ts).sig;
  if (t.sig.length !== good.length || !crypto.timingSafeEqual(Buffer.from(t.sig), Buffer.from(good))) return 'bad-sig';
  const age = now - ts;
  if (age < MIN_AGE_MS) return 'too-fast';
  if (age > MAX_AGE_MS) return 'expired';
  return '';
}

// Bot signals in the email itself. Returns '' when it looks fine.
export function emailSpamReason(email) {
  const [local = '', domain = ''] = email.split('@');
  if (domain === 'gmail.com' || domain === 'googlemail.com') {
    // List-bombing bots scatter dots through Gmail addresses (m.aria.j.osep...). Real people rarely use 3+.
    if ((local.match(/\./g) || []).length >= 3) return 'gmail-dots';
  }
  return '';
}

const SOCIAL = {
  'instagram.com': 'instagram', 'l.instagram.com': 'instagram',
  'x.com': 'x', 'twitter.com': 'x', 't.co': 'x',
  'linkedin.com': 'linkedin', 'lnkd.in': 'linkedin',
  'facebook.com': 'facebook', 'm.facebook.com': 'facebook', 'l.facebook.com': 'facebook', 'lm.facebook.com': 'facebook',
  'youtube.com': 'youtube', 'm.youtube.com': 'youtube', 'youtu.be': 'youtube',
  'tiktok.com': 'tiktok', 'reddit.com': 'reddit', 'old.reddit.com': 'reddit', 'threads.net': 'threads', 'threads.com': 'threads',
};
const AI = { 'chatgpt.com': 'chatgpt', 'chat.openai.com': 'chatgpt', 'perplexity.ai': 'perplexity', 'claude.ai': 'claude', 'gemini.google.com': 'gemini', 'copilot.microsoft.com': 'copilot' };

function clean(v, n = 100) { return String(v || '').trim().slice(0, n); }

// Turns the browser's attribution into beehiiv utm fields.
export function attributionToUtm(a = {}, form = 'website') {
  const host = clean(a.referrer, 120).toLowerCase().replace(/^www\./, '');
  let source = clean(a.utm_source).toLowerCase();
  let medium = clean(a.utm_medium).toLowerCase();
  if (!source) {
    if (!host) { source = 'direct'; medium = medium || 'none'; }
    else if (SOCIAL[host]) { source = SOCIAL[host]; medium = medium || 'social'; }
    else if (AI[host]) { source = AI[host]; medium = medium || 'ai'; }
    else if (/(^|\.)google\.|(^|\.)bing\.com$|duckduckgo\.com$|(^|\.)yahoo\.|ecosia\.org$|brave\.com$/.test(host)) { source = host.split('.')[0] === 'search' ? host.split('.')[1] : host.split('.')[0]; medium = medium || 'organic'; }
    else if (/mail\.|beehiiv\.com$|outlook\./.test(host)) { source = host; medium = medium || 'email'; }
    else { source = host; medium = medium || 'referral'; }
  } else if (!medium) {
    medium = 'campaign';
  }
  return {
    utm_source: source,
    utm_medium: medium,
    utm_campaign: clean(a.utm_campaign),
    utm_content: clean(a.utm_content) || form,
    utm_term: clean(a.utm_term),
    referring_site: host ? 'https://' + host : 'https://www.founderscrowds.com' + clean(a.landing || '/', 200),
    first_referrer: host || '(direct)',
    first_landing_page: clean(a.landing || '/', 200),
  };
}

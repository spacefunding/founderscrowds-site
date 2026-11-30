// Stripe webhook → keeps Beehiiv in sync.
// checkout.session.completed (subscription) → subscriber gets the Premium tier in Beehiiv
// checkout.session.completed (one-time)     → subscriber added to Beehiiv + tagged with what they bought
// customer.subscription.deleted              → subscriber moved back to free in Beehiiv
import crypto from 'crypto';
export const config = { api: { bodyParser: false } };
const TIER = 'tier_a8aa1c35-7b5b-458a-933a-85620bba2ab3';
async function raw(req) { const c = []; for await (const x of req) c.push(typeof x === 'string' ? Buffer.from(x) : x); return Buffer.concat(c).toString('utf8'); }
function verify(body, sig, secret) {
  const parts = {}; String(sig || '').split(',').forEach(s => { const i = s.indexOf('='); const k = s.slice(0, i), v = s.slice(i + 1); if (k === 'v1') (parts.v1 = parts.v1 || []).push(v); else parts[k] = v; });
  if (!parts.t || !parts.v1) return false;
  const exp = crypto.createHmac('sha256', secret).update(parts.t + '.' + body).digest('hex');
  const ok = parts.v1.some(v => { try { return crypto.timingSafeEqual(Buffer.from(exp), Buffer.from(v)); } catch { return false; } });
  return ok && Math.abs(Date.now() / 1000 - +parts.t) < 600;
}
function bh() {
  const PUB = (process.env.BEEHIIV_PUBLICATION_ID || '').trim();
  return { pub: PUB.startsWith('pub_') ? PUB : 'pub_' + PUB, H: { Authorization: 'Bearer ' + (process.env.BEEHIIV_API_KEY || '').trim(), 'Content-Type': 'application/json' } };
}
async function setPremium(email, premium) {
  const { pub, H } = bh();
  if (premium) await fetch(`https://api.beehiiv.com/v2/publications/${pub}/subscriptions`, { method: 'POST', headers: H, body: JSON.stringify({ email, reactivate_existing: true, send_welcome_email: false, utm_source: 'stripe_checkout' }) });
  const r = await fetch(`https://api.beehiiv.com/v2/publications/${pub}/subscriptions/by_email/${encodeURIComponent(email)}`, { method: 'PUT', headers: H, body: JSON.stringify(premium ? { tier: 'premium', premium_tier_ids: [TIER] } : { tier: 'free', premium_tier_ids: [] }) });
  console.log('beehiiv', premium ? 'premium' : 'free', email, r.status);
}
async function addBuyer(email, plan) {
  const { pub, H } = bh();
  const r = await fetch(`https://api.beehiiv.com/v2/publications/${pub}/subscriptions`, { method: 'POST', headers: H, body: JSON.stringify({ email, reactivate_existing: true, send_welcome_email: false, utm_source: 'stripe_checkout', utm_campaign: 'investor_db_' + plan, custom_fields: [{ name: 'purchased', value: plan }] }) });
  console.log('beehiiv buyer', plan, email, r.status);
}
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  const body = await raw(req);
  const secret = (process.env.STRIPE_WEBHOOK_SECRET || '').trim();
  if (!secret || !verify(body, req.headers['stripe-signature'], secret)) return res.status(400).send('Bad signature');
  const ev = JSON.parse(body); const o = (ev.data && ev.data.object) || {};
  try {
    if (ev.type === 'checkout.session.completed') {
      const email = (o.customer_details?.email || o.customer_email || '').toLowerCase();
      if (email && o.mode === 'subscription') await setPremium(email, true);
      if (email && o.mode === 'payment') await addBuyer(email, o.metadata?.plan || 'investor_db');
    }
    if (ev.type === 'customer.subscription.deleted' && o.customer) {
      const c = await (await fetch('https://api.stripe.com/v1/customers/' + o.customer, { headers: { Authorization: 'Bearer ' + process.env.STRIPE_SECRET_KEY } })).json();
      if (c.email) await setPremium(c.email.toLowerCase(), false);
    }
  } catch (e) { console.error('webhook error', e); }
  res.status(200).json({ received: true });
}

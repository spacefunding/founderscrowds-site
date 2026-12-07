// Stripe webhook → keeps Beehiiv in sync with every billing event.
// If a Beehiiv update fails we return 500, so Stripe automatically retries for up to 3 days.
//
// Events to enable in Stripe → Webhooks:
//   checkout.session.completed      new Premium member or Investor Database buyer
//   customer.subscription.updated   renewals, failed payments, plan changes, cancel-at-period-end
//   customer.subscription.deleted   subscription ended → back to free
//   invoice.payment_failed          card failed → tagged, Stripe retries the card
//   charge.refunded                 full refund → back to free
import crypto from 'crypto';
export const config = { api: { bodyParser: false } };
const TIER = 'tier_a8aa1c35-7b5b-458a-933a-85620bba2ab3';
const PAID = ['active', 'trialing', 'past_due']; // past_due keeps access while Stripe retries the card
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
async function call(url, opts, label) {
  const r = await fetch(url, opts);
  if (!r.ok && r.status !== 404) { const t = await r.text().catch(() => ''); throw new Error(label + ' ' + r.status + ' ' + t.slice(0, 200)); }
  return r;
}
async function stripeEmail(customerId) {
  const r = await fetch('https://api.stripe.com/v1/customers/' + customerId, { headers: { Authorization: 'Bearer ' + (process.env.STRIPE_SECRET_KEY || '').trim() } });
  if (!r.ok) throw new Error('stripe customer ' + r.status);
  const c = await r.json(); return (c.email || '').toLowerCase();
}
async function ensureSub(email, extra) {
  const { pub, H } = bh();
  await call(`https://api.beehiiv.com/v2/publications/${pub}/subscriptions`, { method: 'POST', headers: H, body: JSON.stringify(Object.assign({ email, reactivate_existing: true, send_welcome_email: false, utm_source: 'stripe_checkout' }, extra || {})) }, 'beehiiv create');
}
async function setPremium(email, premium, customerId, status) {
  const { pub, H } = bh();
  if (premium) await ensureSub(email);
  const body = premium ? { tier: 'premium', premium_tier_ids: [TIER] } : { tier: 'free', premium_tier_ids: [] };
  if (customerId) body.stripe_customer_id = customerId;
  body.custom_fields = [{ name: 'billing_status', value: status || (premium ? 'active' : 'ended') }];
  await call(`https://api.beehiiv.com/v2/publications/${pub}/subscriptions/by_email/${encodeURIComponent(email)}`, { method: 'PUT', headers: H, body: JSON.stringify(body) }, 'beehiiv tier');
  console.log('beehiiv', premium ? 'premium' : 'free', status || '', email);
}
async function tag(email, status) {
  const { pub, H } = bh();
  await call(`https://api.beehiiv.com/v2/publications/${pub}/subscriptions/by_email/${encodeURIComponent(email)}`, { method: 'PUT', headers: H, body: JSON.stringify({ custom_fields: [{ name: 'billing_status', value: status }] }) }, 'beehiiv tag');
}
async function welcome(email) {
  const A = (process.env.BEEHIIV_WELCOME_AUTOMATION_ID || '').trim(); if (!A) return;
  const { pub, H } = bh();
  try { await call(`https://api.beehiiv.com/v2/publications/${pub}/automations/${A}/journeys`, { method: 'POST', headers: H, body: JSON.stringify({ email }) }, 'beehiiv welcome'); }
  catch (e) { console.error('welcome email not sent (non-blocking)', e.message); }
}
async function addBuyer(email, plan) {
  await ensureSub(email, { utm_campaign: 'investor_db_' + plan, custom_fields: [{ name: 'purchased', value: plan }] });
  console.log('beehiiv buyer', plan, email);
}
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  const body = await raw(req);
  const secret = (process.env.STRIPE_WEBHOOK_SECRET || '').trim();
  if (!secret || !verify(body, req.headers['stripe-signature'], secret)) return res.status(400).send('Bad signature');
  const ev = JSON.parse(body); const o = (ev.data && ev.data.object) || {};
  try {
    switch (ev.type) {
      case 'checkout.session.completed': {
        const email = (o.customer_details?.email || o.customer_email || '').toLowerCase(); if (!email) break;
        if (o.mode === 'subscription') { await setPremium(email, true, o.customer, 'active'); await welcome(email); }
        if (o.mode === 'payment') await addBuyer(email, o.metadata?.plan || 'investor_db');
        break;
      }
      case 'customer.subscription.updated': {
        const email = await stripeEmail(o.customer); if (!email) break;
        const status = o.cancel_at_period_end && o.status === 'active' ? 'cancels_at_period_end' : o.status;
        await setPremium(email, PAID.includes(o.status), o.customer, status);
        break;
      }
      case 'customer.subscription.deleted': {
        const email = await stripeEmail(o.customer); if (email) await setPremium(email, false, o.customer, 'ended');
        break;
      }
      case 'invoice.payment_failed': {
        if (!o.subscription && !o.parent?.subscription_details) break;
        const email = (o.customer_email || '').toLowerCase() || await stripeEmail(o.customer);
        if (email) await tag(email, 'payment_failed');
        break;
      }
      case 'charge.refunded': {
        if (!o.refunded || !o.customer) break; // only full refunds
        const email = (o.billing_details?.email || '').toLowerCase() || await stripeEmail(o.customer);
        if (email && (o.invoice || o.description?.toLowerCase().includes('subscription'))) await setPremium(email, false, o.customer, 'refunded');
        break;
      }
    }
  } catch (e) {
    console.error('webhook sync failed, Stripe will retry', ev.type, e.message);
    return res.status(500).json({ error: 'sync failed' });
  }
  res.status(200).json({ received: true });
}

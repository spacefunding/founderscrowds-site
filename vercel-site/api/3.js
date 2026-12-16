// POST /api/checkout { plan, email } -> { clientSecret } for Stripe Embedded Checkout
// Beehiiv's own Premium prices (Stripe account connected to Beehiiv: acct_1UfMMPGU8ylAlJdE)
const PRICES = {
  monthly: 'price_1UfNXXGU8ylAlJdEaqIopqQo', // Founderscrowd Premium $100/mo
  annual: 'price_1UgoCDGU8ylAlJdEsf4IoKMF',  // Founderscrowd Premium $1,000/yr
};
const ONE_TIME = {
  starter: { name: 'Founderscrowds Starter List', amount: 25000, desc: '3,000+ verified early investors with capital ready to deploy.' },
  full: { name: 'Founderscrowds Full Database', amount: 65000, desc: '70,000+ investors, angels, VCs, family offices and investment contacts.' },
  vcready: { name: 'Founderscrowds VC Ready', amount: 105000, desc: 'Full database, fundraising platform, financial model template and outreach templates.' },
};
const TERMS = '14-day money-back guarantee. After 14 days, payments are non-refundable. You can cancel anytime.';
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST' });
  const KEY = (process.env.STRIPE_SECRET_KEY || '').trim();
  if (!KEY) return res.status(500).json({ error: 'Missing STRIPE_SECRET_KEY' });
  let b = req.body || {}; if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = {}; } }
  const plan = String(b.plan || 'monthly');
  const email = String(b.email || '').trim().toLowerCase();
  const p = new URLSearchParams();
  p.append('ui_mode', 'embedded');
  p.append('return_url', 'https://www.founderscrowds.com/thank-you?plan=' + encodeURIComponent(plan) + '&session={CHECKOUT_SESSION_ID}');
  if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) p.append('customer_email', email);
  p.append('metadata[plan]', plan);
  p.append('metadata[source]', 'founderscrowds.com');
  p.append('custom_text[submit][message]', TERMS);
  p.append('adaptive_pricing[enabled]', 'false');
  const SUB = { monthly: { amount: 10000, interval: 'month', label: 'Monthly' }, annual: { amount: 100000, interval: 'year', label: 'Annual' } };
  if (PRICES[plan]) {
    const s = SUB[plan];
    p.append('mode', 'subscription');
    // Clean customer-facing name. Beehiiv access is granted by the webhook (premium tier), not by the price ID.
    p.append('line_items[0][price_data][currency]', 'usd');
    p.append('line_items[0][price_data][unit_amount]', String(s.amount));
    p.append('line_items[0][price_data][recurring][interval]', s.interval);
    p.append('line_items[0][price_data][product_data][name]', 'Founderscrowds Premium · ' + s.label);
    p.append('line_items[0][price_data][product_data][description]', 'The Founderscrowds app, the Friday Investment Memo and the members community. Founding rate, kept while you stay subscribed.');
    p.append('line_items[0][quantity]', '1');
    p.append('subscription_data[metadata][plan]', plan);
    p.append('subscription_data[metadata][tier_id]', 'a8aa1c35-7b5b-458a-933a-85620bba2ab3');
  } else if (ONE_TIME[plan]) {
    const o = ONE_TIME[plan];
    p.append('mode', 'payment');
    p.append('line_items[0][quantity]', '1');
    p.append('line_items[0][price_data][currency]', 'usd');
    p.append('line_items[0][price_data][unit_amount]', String(o.amount));
    p.append('line_items[0][price_data][product_data][name]', o.name);
    p.append('line_items[0][price_data][product_data][description]', o.desc);
    p.append('customer_creation', 'always');
    p.append('payment_intent_data[metadata][plan]', plan);
  } else return res.status(400).json({ error: 'Unknown plan' });
  try {
    const r = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/x-www-form-urlencoded', 'Stripe-Version': '2025-03-31.basil' },
      body: p.toString(),
    });
    let d = await r.json();
    if (!r.ok && PRICES[plan]) {
      const q = new URLSearchParams(p.toString());
      for (const k of [...q.keys()]) if (k.startsWith('line_items[0][price_data]')) q.delete(k);
      q.append('line_items[0][price]', PRICES[plan]);
      const r2 = await fetch('https://api.stripe.com/v1/checkout/sessions', { method: 'POST', headers: { Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/x-www-form-urlencoded', 'Stripe-Version': '2025-03-31.basil' }, body: q.toString() });
      const d2 = await r2.json();
      if (r2.ok) return res.status(200).json({ clientSecret: d2.client_secret });
      console.error('Stripe inline price failed', JSON.stringify(d));
      d = d2;
    }
    if (!r.ok) { console.error('Stripe error', JSON.stringify(d)); return res.status(400).json({ error: d?.error?.message || 'Checkout failed' }); }
    return res.status(200).json({ clientSecret: d.client_secret });
  } catch (e) { return res.status(502).json({ error: 'Could not reach Stripe' }); }
}

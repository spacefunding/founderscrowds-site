// GET /api/order?session=cs_... -> confirms a Stripe Checkout payment for the thank-you page.
// Returns only what conversion tracking needs (no customer details), and only for paid sessions.
const LABELS = {
  monthly: 'Founderscrowds Premium · Monthly',
  annual: 'Founderscrowds Premium · Annual',
  starter: 'Founderscrowds Starter List',
  full: 'Founderscrowds Full Database',
  vcready: 'Founderscrowds VC Ready',
};
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).json({ error: 'Use GET' });
  const KEY = (process.env.STRIPE_SECRET_KEY || '').trim();
  if (!KEY) return res.status(500).json({ error: 'Missing STRIPE_SECRET_KEY' });
  // GET /api/order?stats=founding -> how many founding memberships are active (powers "X of 500 spots left").
  if (req.query && req.query.stats === 'founding') {
    try {
      let sold = 0, after = '';
      for (let i = 0; i < 10; i++) {
        const r = await fetch('https://api.stripe.com/v1/subscriptions?status=active&limit=100' + (after ? '&starting_after=' + after : ''), { headers: { Authorization: 'Bearer ' + KEY } });
        const d = await r.json(); if (!r.ok) throw new Error('stripe');
        sold += (d.data || []).length;
        if (!d.has_more || !d.data.length) break; after = d.data[d.data.length - 1].id;
      }
      const cap = 500;
      res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
      return res.status(200).json({ cap, sold, left: Math.max(0, cap - sold) });
    } catch (e) { return res.status(502).json({ error: 'Could not reach Stripe' }); }
  }
  const id = String((req.query && req.query.session) || '');
  if (!/^cs_(live|test)_[A-Za-z0-9]+$/.test(id)) return res.status(400).json({ error: 'Bad session' });
  try {
    const r = await fetch('https://api.stripe.com/v1/checkout/sessions/' + encodeURIComponent(id), {
      headers: { Authorization: 'Bearer ' + KEY, 'Stripe-Version': '2025-03-31.basil' },
    });
    const d = await r.json();
    if (!r.ok) return res.status(404).json({ error: 'Not found' });
    const paid = d.status === 'complete' && (d.payment_status === 'paid' || d.payment_status === 'no_payment_required');
    const plan = (d.metadata && d.metadata.plan) || '';
    return res.status(200).json({
      paid,
      id: d.id,
      plan,
      label: LABELS[plan] || 'Founderscrowds',
      mode: d.mode,
      value: (d.amount_total || 0) / 100,
      currency: String(d.currency || 'usd').toUpperCase(),
      email: paid ? String((d.customer_details && d.customer_details.email) || d.customer_email || '') : '',
    });
  } catch (e) { return res.status(502).json({ error: 'Could not reach Stripe' }); }
}

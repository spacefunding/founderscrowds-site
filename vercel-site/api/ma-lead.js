// POST /api/ma-lead
// Saves an M&A valuation request to beehiiv as a lead tagged lead_type = "M&A Seller".
// These leads land in the "M&A Sellers" segment and get NO welcome email and NO opt-in email.
// Env vars (Vercel): BEEHIIV_API_KEY, BEEHIIV_PUBLICATION_ID.
// Optional: BEEHIIV_MA_PUBLICATION_ID to send M&A leads to a separate publication instead.
import { emailSpamReason } from './_guard.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST' });

  let b = req.body || {};
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = {}; } }
  const clip = (v, n = 500) => String(v == null ? '' : v).trim().slice(0, n);
  const email = clip(b.email, 200).toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return res.status(400).json({ error: 'Please enter a valid email.' });
  if (clip(b.hp)) return res.status(200).json({ ok: true }); // honeypot: bots fill it, people never see it
  if (emailSpamReason(email)) return res.status(400).json({ error: 'Please use a real work email.' });
  if (!clip(b.name) || !clip(b.company)) return res.status(400).json({ error: 'Please add your name and company.' });

  const fields = {
    lead_type: 'M&A Seller',
    first_name: clip(b.name, 100).split(' ')[0],
    ma_company: clip(b.company, 200),
    ma_website: clip(b.website, 300),
    ma_revenue: clip(b.revenue, 60),
    ma_timeline: clip(b.timeline, 60),
    ma_goal: clip(b.message, 2000),
  };
  const custom_fields = Object.entries(fields).filter(([, v]) => v).map(([name, value]) => ({ name, value }));

  const PUB = (process.env.BEEHIIV_MA_PUBLICATION_ID || process.env.BEEHIIV_PUBLICATION_ID || '').trim();
  const KEY = (process.env.BEEHIIV_API_KEY || '').trim();
  if (!PUB || !KEY) return res.status(500).json({ error: 'Server not configured.' });
  const pubId = PUB.startsWith('pub_') ? PUB : 'pub_' + PUB;

  try {
    const r = await fetch(`https://api.beehiiv.com/v2/publications/${pubId}/subscriptions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email,
        reactivate_existing: true,
        send_welcome_email: false,
        double_opt_override: 'off',
        utm_source: 'ma-valuation',
        utm_medium: 'website',
        utm_campaign: 'founderscrowd-ma',
        referring_site: clip(b.page, 300) || 'founderscrowds.com/m&a',
        custom_fields,
      }),
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      console.error('beehiiv error', r.status, JSON.stringify(data));
      return res.status(502).json({ error: 'We could not save your request.' });
    }
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error('beehiiv unreachable', e);
    return res.status(502).json({ error: 'We could not save your request.' });
  }
}

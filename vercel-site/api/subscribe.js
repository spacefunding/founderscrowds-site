// POST /api/subscribe  { "email": "you@work.com", "source": "website" }
// Adds the email to Beehiiv. The API key stays on the server (Vercel env vars).
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST' });

  let body = req.body || {};
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
  const email = String(body.email || '').trim().toLowerCase();
  const source = String(body.source || 'website').slice(0, 40);
  const profile = body.profile && typeof body.profile === 'object' ? body.profile : {};
  const custom_fields = Object.entries(profile).filter(([, v]) => v != null && v !== '').map(([name, value]) => ({ name, value: String(value).slice(0, 500) }));
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return res.status(400).json({ error: 'Please enter a valid email.' });

  const PUB = (process.env.BEEHIIV_PUBLICATION_ID || '').trim();
  const KEY = (process.env.BEEHIIV_API_KEY || '').trim();
  if (!PUB || !KEY) return res.status(500).json({ error: 'Server not configured: add BEEHIIV_API_KEY and BEEHIIV_PUBLICATION_ID in Vercel, then redeploy.' });
  const pubId = PUB.startsWith('pub_') ? PUB : 'pub_' + PUB;

  try {
    const r = await fetch(`https://api.beehiiv.com/v2/publications/${pubId}/subscriptions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email,
        reactivate_existing: true,
        send_welcome_email: true,
        utm_source: source,
        utm_medium: 'website',
        referring_site: 'founderscrowds.com',
        ...(custom_fields.length ? { custom_fields } : {}),
      }),
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      console.error('Beehiiv error', r.status, JSON.stringify(data));
      return res.status(r.status).json({ error: data?.errors?.[0]?.message || 'Subscription failed.' });
    }
    return res.status(200).json({ ok: true, status: data?.data?.status || 'subscribed' });
  } catch (e) {
    console.error('Beehiiv unreachable', e);
    return res.status(502).json({ error: 'Could not reach Beehiiv.' });
  }
}

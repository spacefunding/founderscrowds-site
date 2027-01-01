// POST /api/subscribe  { "email", "source", "profile", "attribution", "token", "page" }
// Adds the email to Beehiiv. The API key stays on the server (Vercel env vars).
// track.js (loaded on every page) adds attribution + token automatically.
import { checkToken, emailSpamReason, attributionToUtm } from './_guard.js';
import { reportSignup } from './_leads.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST' });

  let body = req.body || {};
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
  const email = String(body.email || '').trim().toLowerCase();
  const source = String(body.source || 'website').slice(0, 40);
  const profile = body.profile && typeof body.profile === 'object' ? body.profile : {};
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return res.status(400).json({ error: 'Please enter a valid email.' });

  // Bot filter. Blocked requests get a normal-looking reply so bots don't learn anything.
  const blocked = checkToken(body.token) || emailSpamReason(email) || (body.company_website ? 'honeypot' : '');
  if (blocked) {
    console.warn('subscribe blocked', JSON.stringify({ reason: blocked, domain: email.split('@')[1], form: source }));
    return res.status(200).json({ ok: true, status: 'subscribed' });
  }

  const utm = attributionToUtm(body.attribution && typeof body.attribution === 'object' ? body.attribution : {}, source);
  const tracking = {
    signup_form: source,
    signup_page: String(body.page || '').slice(0, 200),
    first_landing_page: utm.first_landing_page,
    first_referrer: utm.first_referrer,
  };
  const custom_fields = Object.entries({ ...profile, ...tracking })
    .filter(([, v]) => v != null && v !== '')
    .map(([name, value]) => ({ name, value: String(value).slice(0, 500) }));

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
        utm_source: utm.utm_source,
        utm_medium: utm.utm_medium,
        ...(utm.utm_campaign ? { utm_campaign: utm.utm_campaign } : {}),
        utm_content: utm.utm_content,
        ...(utm.utm_term ? { utm_term: utm.utm_term } : {}),
        referring_site: utm.referring_site,
        custom_fields,
      }),
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      console.error('Beehiiv error', r.status, JSON.stringify(data));
      return res.status(r.status).json({ error: data?.errors?.[0]?.message || 'Subscription failed.' });
    }
    // Started checkout ("Claim my founding spot")? Enroll in the founding-member follow-up.
    // beehiiv only enrolls each person once, and the automation exits anyone who has become Premium.
    if (/^checkout_(monthly|annual)$/.test(String(body.intent || ''))) {
      const AUT = (process.env.BEEHIIV_CHECKOUT_FOLLOWUP_AUTOMATION_ID || 'aut_23b332bc-1d83-4c18-bfe1-f371787eded5').trim();
      try {
        const j = await fetch(`https://api.beehiiv.com/v2/publications/${pubId}/automations/${AUT}/journeys`, {
          method: 'POST', headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ email }),
        });
        if (!j.ok) console.error('checkout follow-up enroll failed', j.status, (await j.text()).slice(0, 200));
        else console.log('checkout follow-up enrolled', body.intent);
      } catch (e) { console.error('checkout follow-up enroll error', e.message); }
    }
    await reportSignup(req, { email, utm });
    console.log('subscribe ok', JSON.stringify({ source: utm.utm_source, medium: utm.utm_medium, campaign: utm.utm_campaign, form: source, page: tracking.signup_page }));
    return res.status(200).json({ ok: true, status: data?.data?.status || 'subscribed' });
  } catch (e) {
    console.error('Beehiiv unreachable', e);
    return res.status(502).json({ error: 'Could not reach Beehiiv.' });
  }
}

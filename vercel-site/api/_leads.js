// Tells the Content Studio that somebody signed up and where they came from, so signups are counted per channel there too.
// The studio keeps a hash of the email (one person counts once), never the address. No key to set up: Vercel signs who we are.
// It never breaks or holds up a signup: at most 2.5 seconds, and a failure is only logged.
const STUDIO = 'https://content-studio.spacefunding.us/api/leads';

export async function reportSignup(req, { email, utm }) {
  if (process.env.VERCEL_ENV !== 'production') return;
  const identity = req.headers['x-vercel-oidc-token'];
  if (!identity) return console.error('signup not reported: no Vercel identity token');
  try {
    const r = await fetch(STUDIO, {
      method: 'POST',
      headers: { Authorization: `Bearer ${identity}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ utm_source: utm.utm_source, utm_campaign: utm.utm_campaign, email }),
      signal: AbortSignal.timeout(2500),
    });
    if (!r.ok) console.error('signup not reported', r.status);
  } catch (e) { console.error('signup not reported', e.name); }
}

// For /api/health: an empty report is turned down with 400 once the studio has accepted who we are (401 when it has not), and counts nobody.
export async function studioStatus(req) {
  const identity = req.headers['x-vercel-oidc-token'];
  if (!identity) return 'no identity token';
  try {
    const r = await fetch(STUDIO, { method: 'POST', headers: { Authorization: `Bearer ${identity}`, 'Content-Type': 'application/json' }, body: '{"leads":["check"]}', signal: AbortSignal.timeout(2500) });
    return r.status === 400 ? 'connected' : 'error ' + r.status;
  } catch { return 'unreachable'; }
}

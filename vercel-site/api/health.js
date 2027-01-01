// GET /api/health — checks the Beehiiv connection without adding anyone.
import { studioStatus } from './_leads.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const PUB = (process.env.BEEHIIV_PUBLICATION_ID || '').trim();
  const KEY = (process.env.BEEHIIV_API_KEY || '').trim();
  const out = { apiKeySet: !!KEY, publicationIdSet: !!PUB, beehiiv: 'not checked' };
  if (KEY && PUB) {
    const pubId = PUB.startsWith('pub_') ? PUB : 'pub_' + PUB;
    try {
      const r = await fetch(`https://api.beehiiv.com/v2/publications/${pubId}`, { headers: { Authorization: `Bearer ${KEY}` } });
      const d = await r.json().catch(() => ({}));
      out.beehiiv = r.ok ? 'connected' : 'error ' + r.status;
      if (r.ok) out.publication = d?.data?.name || pubId;
      else out.detail = d?.errors?.[0]?.message || 'Check the key and publication ID.';
    } catch (e) { out.beehiiv = 'unreachable'; }
  }
  out.contentStudio = await studioStatus(req);
  res.status(200).json(out);
}

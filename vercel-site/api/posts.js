// GET /api/posts → latest published Beehiiv posts (cached 30 min at the edge)
export default async function handler(req, res) {
  const PUB = (process.env.BEEHIIV_PUBLICATION_ID || '').trim();
  const KEY = (process.env.BEEHIIV_API_KEY || '').trim();
  if (!PUB || !KEY) return res.status(500).json({ error: 'Missing BEEHIIV env vars' });
  const pubId = PUB.startsWith('pub_') ? PUB : 'pub_' + PUB;
  try {
    const r = await fetch(`https://api.beehiiv.com/v2/publications/${pubId}/posts?status=confirmed&audience=free&platform=all&limit=50&order_by=publish_date&direction=desc`, { headers: { Authorization: `Bearer ${KEY}` } });
    const d = await r.json();
    if (!r.ok) return res.status(r.status).json({ error: 'Beehiiv error' });
    const now = Date.now() / 1000;
    const posts = (d.data || []).filter(p => p.web_url && (!p.publish_date || p.publish_date <= now) && !/^🔒/.test(p.title || '')).sort((a, b) => (b.publish_date || 0) - (a.publish_date || 0)).slice(0, 6).map(p => ({
      title: p.title, slug: p.slug, url: 'https://www.founderscrowds.com/articles/' + p.slug, thumb: p.thumbnail_url || '', date: p.publish_date || p.displayed_date || null,
      tag: (p.content_tags && p.content_tags[0]) || ''
    }));
    res.setHeader('Cache-Control', 's-maxage=1800, stale-while-revalidate=86400');
    return res.status(200).json({ posts });
  } catch (e) { return res.status(502).json({ error: 'Could not reach Beehiiv' }); }
}

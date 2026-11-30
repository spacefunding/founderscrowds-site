export default function handler(req, res) {
  res.setHeader('Cache-Control', 's-maxage=300');
  res.status(200).json({ stripePk: (process.env.STRIPE_PUBLISHABLE_KEY || '').trim() });
}

// GET /api/token -> { ts, sig }. The signup form must send this back, which stops bots that post straight to /api/subscribe.
import { signToken } from './_guard.js';

export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json(signToken());
}

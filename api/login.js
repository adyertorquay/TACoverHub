import { roleForCode, makeToken } from './_auth.js';
import { roleForUser } from './_users.js';

export default function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  if (!process.env.STAFF_CODE) return res.status(500).json({ error: 'STAFF_CODE is not set in Vercel' });
  const { code, name } = req.body || {};
  const role = roleForUser(name, code) || roleForCode(code);
  if (!role) return res.status(401).json({ error: 'That name and password don’t match.' });
  res.json({ token: makeToken(role, name), role });
}

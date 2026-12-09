import crypto from 'node:crypto';

const secret = () => `${process.env.STAFF_CODE || ''}|${process.env.ADMIN_CODE || ''}|tacoverhub`;
const norm = (c) => String(c || '').trim().toUpperCase().replace(/\s/g, '');

export function roleForCode(code) {
  const c = norm(code);
  if (process.env.ADMIN_CODE && c === norm(process.env.ADMIN_CODE)) return 'admin';
  if (process.env.STAFF_CODE && c === norm(process.env.STAFF_CODE)) return 'staff';
  return null;
}

export function makeToken(role, name) {
  const body = Buffer.from(JSON.stringify({ role, name: String(name || '').slice(0, 60), t: Date.now() })).toString('base64url');
  const sig = crypto.createHmac('sha256', secret()).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export function readToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [body, sig] = token.split('.');
  const want = crypto.createHmac('sha256', secret()).update(body).digest('base64url');
  if (sig.length !== want.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(want))) return null;
  try {
    const p = JSON.parse(Buffer.from(body, 'base64url').toString());
    if (Date.now() - p.t > 1000 * 60 * 60 * 24 * 30) return null; // 30 days
    return p;
  } catch { return null; }
}

export function fromReq(req) {
  const h = req.headers.authorization || '';
  return readToken(h.startsWith('Bearer ') ? h.slice(7) : '');
}

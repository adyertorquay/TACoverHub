import crypto from 'node:crypto';

// Named staff accounts. Passwords are stored as salted scrypt hashes, never as plain text.
// To add someone: node -e "const c=require('crypto');const s=c.randomBytes(16).toString('hex');console.log(s+':'+c.scryptSync('THEIR_PASSWORD',s,32).toString('hex'))"
const USERS = {
  ben: { hash: '1c4a0c8a6d9fbc3d0a5591865645ee13:bf6dd0baadb902a03f1a3f7ea0d591dd8af7d57837c9fd4b0893f7a9359888c2', role: 'staff' },
};

export function roleForUser(name, password) {
  const u = USERS[String(name || '').trim().toLowerCase()];
  if (!u || typeof password !== 'string') return null;
  const [salt, want] = u.hash.split(':');
  const got = crypto.scryptSync(password, salt, 32);
  const w = Buffer.from(want, 'hex');
  return got.length === w.length && crypto.timingSafeEqual(got, w) ? u.role : null;
}

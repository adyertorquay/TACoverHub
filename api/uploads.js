import { del } from '@vercel/blob';
import { fromReq } from './_auth.js';
import { listAll, streamBlob, tk } from './_store.js';

// uploads/<subject>/c<cycle>-y<year>/<stamp>__<uploader>__<file>.pdf  (+ .answers.json and .ready beside it)
function parse(b) {
  const m = b.pathname.match(/^uploads\/([a-z0-9-]+)\/c([1-4])-y(\d+)\/([^_]*)__([^_]*)__(.+)\.pdf$/);
  if (!m) return null;
  return { subject: m[1], cycle: +m[2], year: +m[3], uploader: m[5].replace(/-/g, ' '), file: m[6] + '.pdf',
           pathname: b.pathname, size: b.size, uploadedAt: b.uploadedAt };
}

async function all() {
  const blobs = await listAll('uploads/');
  const names = new Set(blobs.map((b) => b.pathname));
  const items = [];
  for (const b of blobs) {
    const p = parse(b); if (!p) continue;
    const base = p.pathname.replace(/\.pdf$/, '');
    p.status = names.has(base + '.ready') ? 'ready' : names.has(base + '.answers.json') ? 'working' : 'waiting';
    p.url = b.url;
    items.push(p);
  }
  return { items: items.sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt)), blobs };
}

export default async function handler(req, res) {
  const who = fromReq(req);
  if (!who) return res.status(401).json({ error: 'Please sign in again.' });
  res.setHeader('Cache-Control', 'no-store');
  try {
    // Read a booklet PDF or its answers (any signed-in member of staff, so the hub can show it)
    if (req.method === 'GET' && (req.query.file || req.query.download)) {
      const path = String(req.query.file || req.query.download);
      if (!/^uploads\/[a-z0-9-]+\/c[1-4]-y\d{1,2}\/[^/]+\.(pdf|answers\.json)$/.test(path)) return res.status(400).json({ error: 'Bad path' });
      const r = await streamBlob(path);
      if (!r) return res.status(404).json({ error: 'Not found' });
      res.setHeader('Content-Type', path.endsWith('.pdf') ? 'application/pdf' : 'application/json');
      if (req.query.download) res.setHeader('Content-Disposition', `attachment; filename="${path.split('/').pop()}"`);
      const reader = r.stream.getReader();
      for (;;) { const { done, value } = await reader.read(); if (done) break; res.write(Buffer.from(value)); }
      return res.end();
    }
    if (req.method === 'GET') {
      const { items } = await all();
      const pub = items.map(({ url, ...x }) => x);
      if (who.role === 'admin') return res.json({ role: 'admin', items: pub });
      return res.json({ role: 'staff', items: pub.map(({ subject, cycle, year, pathname, status, uploadedAt }) => ({ subject, cycle, year, pathname, status, uploadedAt })) });
    }
    if (req.method === 'DELETE') {
      if (who.role !== 'admin') return res.status(403).json({ error: 'Admins only' });
      const path = String((req.body || {}).pathname || '');
      if (!path.startsWith('uploads/') || !path.endsWith('.pdf')) return res.status(400).json({ error: 'Bad path' });
      const { blobs } = await all();
      const base = path.replace(/\.pdf$/, '');
      const hits = blobs.filter((b) => b.pathname === path || b.pathname === base + '.answers.json' || b.pathname === base + '.ready');
      if (!hits.length) return res.status(404).json({ error: 'Not found' });
      await del(hits.map((b) => b.url), tk());
      return res.json({ ok: true });
    }
    res.status(405).end();
  } catch (e) {
    res.status(500).json({ error: e.message || 'Storage error' });
  }
}

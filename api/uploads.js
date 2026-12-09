import { list, del, get } from '@vercel/blob';
import { fromReq } from './_auth.js';
import { blobToken } from './_blob.js';
const tk = () => (blobToken() ? { token: blobToken() } : {});

// uploads/<subject>/c<cycle>-y<year>/<stamp>__<uploader>__<file>-<random>.pdf
function parse(b) {
  const m = b.pathname.match(/^uploads\/([a-z0-9-]+)\/c([1-4])-y(\d+)\/([^_]*)__([^_]*)__(.+)$/);
  if (!m) return null;
  return { subject: m[1], cycle: +m[2], year: +m[3], uploader: m[5].replace(/-/g, ' '), file: m[6],
           pathname: b.pathname, size: b.size, uploadedAt: b.uploadedAt };
}

async function all() {
  const out = []; let cursor;
  do {
    const r = await list({ prefix: 'uploads/', cursor, limit: 1000, ...tk() });
    for (const b of r.blobs) { const p = parse(b); if (p) out.push({ ...p, url: b.url }); }
    cursor = r.hasMore ? r.cursor : undefined;
  } while (cursor);
  return out.sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt));
}

export default async function handler(req, res) {
  const who = fromReq(req);
  if (!who) return res.status(401).json({ error: 'Please sign in again.' });
  try {
    if (req.method === 'GET' && req.query.download) {
      if (who.role !== 'admin') return res.status(403).json({ error: 'Admins only' });
      const path = String(req.query.download);
      if (!path.startsWith('uploads/')) return res.status(400).end();
      let r = null;
      for (const access of ['private', 'public']) { try { r = await get(path, { access, ...tk() }); if (r) break; } catch {} }
      if (!r) return res.status(404).json({ error: 'Not found' });
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${path.split('/').pop()}"`);
      const reader = r.stream.getReader();
      for (;;) { const { done, value } = await reader.read(); if (done) break; res.write(Buffer.from(value)); }
      return res.end();
    }
    if (req.method === 'GET') {
      const items = await all();
      if (who.role === 'admin') return res.json({ role: 'admin', items: items.map(({ url, ...x }) => x) });
      // staff only see which slots have a booklet waiting
      const slots = {};
      for (const i of items) { const k = `${i.subject}|${i.cycle}|${i.year}`; slots[k] = (slots[k] || 0) + 1; }
      return res.json({ role: 'staff', slots });
    }
    if (req.method === 'DELETE') {
      if (who.role !== 'admin') return res.status(403).json({ error: 'Admins only' });
      const path = String((req.body || {}).pathname || '');
      if (!path.startsWith('uploads/')) return res.status(400).json({ error: 'Bad path' });
      const items = await all();
      const hit = items.find((i) => i.pathname === path);
      if (!hit) return res.status(404).json({ error: 'Not found' });
      await del(hit.url, tk());
      return res.json({ ok: true });
    }
    res.status(405).end();
  } catch (e) {
    res.status(500).json({ error: e.message || 'Storage error – is the Blob store connected to this project?' });
  }
}

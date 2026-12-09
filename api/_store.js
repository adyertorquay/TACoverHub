import { get, put, list } from '@vercel/blob';
import { blobToken } from './_blob.js';

export const tk = () => (blobToken() ? { token: blobToken() } : {});
let ACCESS = null; // the store is either private or public; learn which on first use

export async function readBlob(pathname) {
  for (const access of ACCESS ? [ACCESS] : ['private', 'public']) {
    try {
      const r = await get(pathname, { access, ...tk() });
      if (r) {
        ACCESS = access;
        const chunks = []; const rd = r.stream.getReader();
        for (;;) { const { done, value } = await rd.read(); if (done) break; chunks.push(Buffer.from(value)); }
        return Buffer.concat(chunks);
      }
    } catch (e) { /* try the other access level */ }
  }
  return null;
}

export async function streamBlob(pathname) {
  for (const access of ACCESS ? [ACCESS] : ['private', 'public']) {
    try { const r = await get(pathname, { access, ...tk() }); if (r) { ACCESS = access; return r; } } catch {}
  }
  return null;
}

export async function writeBlob(pathname, body, contentType) {
  let last;
  for (const access of ACCESS ? [ACCESS] : ['private', 'public']) {
    try {
      const r = await put(pathname, body, { access, contentType, addRandomSuffix: false, allowOverwrite: true, ...tk() });
      ACCESS = access; return r;
    } catch (e) { last = e; }
  }
  throw last;
}

export async function listAll(prefix) {
  const out = []; let cursor;
  do {
    const r = await list({ prefix, cursor, limit: 1000, ...tk() });
    out.push(...r.blobs);
    cursor = r.hasMore ? r.cursor : undefined;
  } while (cursor);
  return out;
}

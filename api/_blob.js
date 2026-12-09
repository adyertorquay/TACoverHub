// Finds the Blob store key, whatever prefix the store was connected with.
export function blobToken() {
  if (process.env.BLOB_READ_WRITE_TOKEN) return process.env.BLOB_READ_WRITE_TOKEN;
  for (const [k, v] of Object.entries(process.env)) {
    if (/READ_WRITE_TOKEN$/.test(k) && typeof v === 'string' && v.startsWith('vercel_blob_rw_')) return v;
  }
  return undefined;
}
export function blobVarNames() {
  return Object.keys(process.env).filter((k) => /BLOB|READ_WRITE_TOKEN/.test(k)).sort();
}

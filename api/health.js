import { blobToken, blobVarNames } from './_blob.js';
// Tells the hub whether the Vercel settings it needs are present (names only, never values).
export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    staffCode: !!process.env.STAFF_CODE,
    adminCode: !!process.env.ADMIN_CODE,
    blobStore: !!(blobToken() || process.env.BLOB_STORE_ID),
    answers: !!process.env.ANTHROPIC_API_KEY,
    environment: process.env.VERCEL_ENV || null,
    blobVariables: blobVarNames(),
  });
}

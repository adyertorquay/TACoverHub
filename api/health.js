// Tells the hub whether the Vercel settings it needs are present (never reveals their values).
export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    staffCode: !!process.env.STAFF_CODE,
    adminCode: !!process.env.ADMIN_CODE,
    blobStore: !!process.env.BLOB_READ_WRITE_TOKEN,
  });
}

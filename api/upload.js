import { handleUploadPresigned } from '@vercel/blob/client';
import { issueSignedToken } from '@vercel/blob';
import { readToken } from './_auth.js';
import { blobToken } from './_blob.js';

const PATH = /^uploads\/[a-z0-9-]{1,40}\/c[1-4]-y(7|8|9|10|11|12|13)\/[A-Za-z0-9._-]{1,240}\.pdf$/;
const MAX = 100 * 1024 * 1024;

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  try {
    const result = await handleUploadPresigned({
      request: req,
      body: req.body,
      getSignedToken: async (pathname, clientPayload) => {
        let who = null;
        try { who = readToken(JSON.parse(clientPayload || '{}').token); } catch {}
        if (!who) throw new Error('Please sign in again.');
        if (!PATH.test(pathname)) throw new Error('Choose a subject, cycle and year, and a PDF file.');
        const token = await issueSignedToken({
          pathname,
          operations: ['put'],
          allowedContentTypes: ['application/pdf'],
          maximumSizeInBytes: MAX,
          validUntil: Date.now() + 15 * 60 * 1000,
          ...(blobToken() ? { token: blobToken() } : {}),
        });
        return {
          token,
          urlOptions: { allowedContentTypes: ['application/pdf'], maximumSizeInBytes: MAX, addRandomSuffix: false },
        };
      },
    });
    res.json(result);
  } catch (e) {
    res.status(400).json({ error: e.message || 'Upload failed' });
  }
}

import { handleUpload } from '@vercel/blob/client';
import { readToken } from './_auth.js';
import { blobToken } from './_blob.js';

const PATH = /^uploads\/[a-z0-9-]{1,40}\/c[1-4]-y(7|8|9|10|11|12|13)\/[A-Za-z0-9._-]{1,240}\.pdf$/;

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  try {
    const result = await handleUpload({
      token: blobToken(),
      request: req,
      body: req.body,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        let who = null;
        try { who = readToken(JSON.parse(clientPayload || '{}').token); } catch {}
        if (!who) throw new Error('Please sign in again.');
        if (!PATH.test(pathname)) throw new Error('Choose a subject, cycle and year, and a PDF file.');
        return {
          allowedContentTypes: ['application/pdf'],
          maximumSizeInBytes: 100 * 1024 * 1024,
          addRandomSuffix: true,
          tokenPayload: JSON.stringify({ name: who.name }),
        };
      },
      onUploadCompleted: async () => {},
    });
    res.json(result);
  } catch (e) {
    res.status(400).json({ error: e.message || 'Upload failed' });
  }
}

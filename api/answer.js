// Adds draft answers to an uploaded booklet, a few pages per call (the browser calls again for the next batch).
import { PDFDocument } from 'pdf-lib';
import { readBlob, writeBlob } from './_store.js';
import { fromReq } from './_auth.js';

const PER_CALL = 4;
const MODEL = process.env.ANSWER_MODEL || 'claude-sonnet-5-5';

const RULES = `You are writing the teacher's answer key for a UK secondary school student booklet, so that a cover teacher
who does not teach the subject can confidently run the lesson. For EVERY question, task, table, blank, calculation,
multiple-choice item, retrieval prompt and exam question on these pages, give the correct answer.

Rules:
- UK spelling. Be accurate and specific to the booklet's subject, exam board and level. Show working for calculations.
- Multiple choice: give the letter/option text that is correct.
- Tables to complete: give every missing value.
- Tasks where students write from memory or their own opinion: give a model answer or the key points to look for.
- If a question needs a video, audio or anything not on the page, say "Answer is in the video – pause and check" (or similar).
- Exam-style questions with marks follow this department structure exactly:
  * 3 marks: "One impact/benefit/disadvantage is … This means that … As a result, this leads to … Therefore …"
  * 6 marks: two 3-mark paragraphs ("One…" then "Another…").
  * 9 marks: state the chosen option (or view), one positive paragraph and one negative paragraph in the 3-mark structure, then a conclusion ("Overall… However, it depends on…").
  * 12 marks: define the key term, two positive paragraphs and one negative paragraph in the 3-mark structure, then a conclusion.
- Pages with nothing to answer (covers, reading text, knowledge organisers): return an empty list for that page.

Also identify where each lesson starts (look for headings such as "Lesson 4: …", "Cover lesson 2", "Do Now").`;

function shape(first, last) {
  return `These pages are booklet pages ${first} to ${last} (the first page of this file is page ${first}).
The answers will be handwritten onto the page images, so for each answer also say WHERE it goes.
"box" is [x0, y0, x1, y1] as fractions of the page width and height (0 = left/top edge, 1 = right/bottom edge):
- kind "write": the empty space where a student would write this answer (the blank table cell, the dotted or ruled
  lines, the empty box or the gap under the question). Never cover printed text or pictures; keep the box inside the blank area.
- kind "circle": the printed text of the correct multiple-choice option (the box is drawn around it).
- kind "panel": an answer with no space for it on the page (it will only appear in the typed answer panel); box may be null.
Reply with ONLY a JSON object, no prose, in exactly this shape:
{"title":"subject, year and topic of the booklet if shown on these pages, else null",
 "lessons":[{"n":"4","t":"Business revenue, costs and profits","page":22,"cover":false}],
 "pages":{"${first}":[{"q":"short label, e.g. 'Do Now Q1' or 'Exam (9 marks): Recommend an option'","a":"the answer","kind":"write","box":[0.52,0.18,0.95,0.24]}]}}
Use the real booklet page numbers as keys, include every page from ${first} to ${last}, and list only lessons that START on these pages.`;
}

function parseJSON(text) {
  const a = text.indexOf('{'), b = text.lastIndexOf('}');
  if (a < 0 || b < a) throw new Error('Claude did not return answers for these pages');
  return JSON.parse(text.slice(a, b + 1));
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const who = fromReq(req);
  if (!who) return res.status(401).json({ error: 'Please sign in again.' });
  if (!process.env.ANTHROPIC_API_KEY) return res.status(500).json({ error: 'ANTHROPIC_API_KEY is not set in Vercel, so answers can’t be added yet.' });
  const pathname = String((req.body || {}).pathname || '');
  if (!/^uploads\/[a-z0-9-]+\/c[1-4]-y\d{1,2}\/[^/]+\.pdf$/.test(pathname)) return res.status(400).json({ error: 'Bad booklet path' });
  const jsonPath = pathname.replace(/\.pdf$/, '.answers.json');

  try {
    const pdfBytes = await readBlob(pathname);
    if (!pdfBytes) return res.status(404).json({ error: 'Booklet not found' });
    const src = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
    const total = src.getPageCount();

    let state = null;
    const prev = await readBlob(jsonPath);
    if (prev) { try { state = JSON.parse(prev.toString()); } catch {} }
    if (!state || state.total !== total) state = { status: 'working', total, done: 0, title: null, lessons: [], pages: {}, model: MODEL };
    if (state.status === 'done') return res.json({ status: 'done', done: total, total });

    const first = state.done + 1, last = Math.min(total, state.done + PER_CALL);
    const part = await PDFDocument.create();
    const copied = await part.copyPages(src, Array.from({ length: last - first + 1 }, (_, i) => first - 1 + i));
    copied.forEach((p) => part.addPage(p));
    const data = Buffer.from(await part.save()).toString('base64');

    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({
        model: MODEL, max_tokens: 8000, system: RULES,
        messages: [{ role: 'user', content: [
          { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data } },
          { type: 'text', text: shape(first, last) },
        ] }],
      }),
    });
    const j = await r.json();
    if (!r.ok) throw new Error((j.error && j.error.message) || `Claude API error ${r.status}`);
    const text = (j.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('');
    const out = parseJSON(text);

    for (let p = first; p <= last; p++) state.pages[p] = (Array.isArray(out.pages?.[p]) ? out.pages[p] : []).filter((x) => x && x.a).map((x) => {
      const b = Array.isArray(x.box) && x.box.length === 4 && x.box.every((v) => typeof v === 'number') ? x.box.map((v) => Math.max(0, Math.min(1, v))) : null;
      return { q: String(x.q || ''), a: String(x.a), kind: ['write', 'circle'].includes(x.kind) && b && b[2] > b[0] && b[3] > b[1] ? x.kind : 'panel', box: b };
    });
    for (const l of out.lessons || []) if (l && l.page >= first && l.page <= last) state.lessons.push({ n: String(l.n || ''), t: String(l.t || ''), page: +l.page, cover: !!l.cover });
    if (!state.title && out.title) state.title = String(out.title);
    state.done = last;
    if (last >= total) { state.status = 'done'; state.finishedAt = new Date().toISOString(); }
    await writeBlob(jsonPath, JSON.stringify(state), 'application/json');
    if (state.status === 'done') await writeBlob(pathname.replace(/\.pdf$/, '.ready'), 'ready', 'text/plain');
    res.json({ status: state.status, done: state.done, total });
  } catch (e) {
    res.status(500).json({ error: e.message || 'Answering failed' });
  }
}

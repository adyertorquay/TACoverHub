# Cover Lesson Hub

Torquay Academy cover-teacher site. Staff sign in and flip through a page-for-page copy of the
GCSE Business lesson booklets (Year 9 and Year 10), with every answer written onto the pages in red.

- `index.html` – the site: sign-in, then subject → cycle (1–4) → year group (7–13), then the page viewer
  with 100-minute lesson plans and a hide-answers toggle
- `booklets/<subject>/c<cycle>-y<year>/` – one folder per booklet:
  - `ans/` – booklet pages with answers written in
  - `clean/` – the same pages without answers (used by "Hide answers")
  - `data.js` – title, page count, lesson start pages and typed answers
- `ta-logo.png` – Torquay Academy logo

## Adding a booklet

1. Make a folder such as `booklets/maths/c2-y8/` with `ans/`, `clean/` and `data.js` in it.
2. Add one line to `CATALOG` near the top of the script in `index.html`, e.g.
   `{subject:'Maths',cycle:2,year:8,dir:'booklets/maths/c2-y8/'}`.
   The subject name must match one in the `SUBJECTS` list.

## Hosting (Vercel)

The site runs on Vercel: static pages plus one small server route.

- `api/login.js` – checks the sign-in code and returns a sign-in token, so the code is never in the page itself.

Environment variable in Vercel: `STAFF_CODE` (the sign-in code). New booklets are answered and added by hand
(answers written onto the pages and typed in `data.js`), then pushed to this repo; Vercel redeploys automatically.

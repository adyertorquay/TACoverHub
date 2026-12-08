# Cover Lesson Hub

Torquay Academy cover-teacher site. Staff sign in and flip through a page-for-page copy of the
GCSE Business Year 10 Cycle 3 lesson booklet, with every answer written onto the pages in red.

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

Open `index.html` through any static web host. The staff access code is set near the top of the
script (`CODE`); it is a simple gate, not real security.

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

## Hosting (Vercel)

The site runs on Vercel: static pages plus three small server routes in `api/`.

- `api/login.js` – checks the staff or admin code and returns a sign-in token
- `api/upload.js` – lets signed-in staff upload a PDF straight to Vercel Blob storage
- `api/uploads.js` – lists uploads (staff see which classes have one; admins get the full list, download and delete)

Environment variables in Vercel: `STAFF_CODE` (sign-in code for staff), `ADMIN_CODE` (sign-in code that also
shows the Uploads page), and `BLOB_READ_WRITE_TOKEN` (added automatically when the Blob store is connected).

Uploads are stored as `uploads/<subject>/c<cycle>-y<year>/<date>__<name>__<file>.pdf`. A slot with an upload but no
published booklet shows “Uploaded – answers coming” on the hub.

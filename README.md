# AICE Abhyaas

Class 6 quiz site (Physics, Chemistry, Biology, Maths).

- The site (this folder) is served by **GitHub Pages**.
- Sign-in, scores, leaderboard, questions of the day and the admin panel run on a **Supabase Edge Function** called `api`. Its code is in `server/` (`index.ts` + `core.js`).
- Accounts and passwords are stored only in the Supabase database, never in this repo.
- `aa.js` connects every page to the API. `app.html` shows the sign-in, account and admin pages.
- The quiz itself (`index.html`) is built from Amay Shankar's AICE Abhyaas editor kit. `bank.json` is made from it by `tools/make_bank.py`.

## Page colors

Use the homepage's exact purple background for page content. The dark homepage uses a gradient from #751244 through #510d32 to #2a071c. The sidebar has its own colors. Flag any existing pages with a different purple for the site owner to review before changing them.

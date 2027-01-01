# RN

Open http://127.0.0.1:4210/ while the preview is running. Double-click **Start RN.cmd** to restart it on Windows with Python installed. This build uses Supabase. Sign in with a linked household account. Earlier local entries remain in the original browser and are not uploaded. Export each month from Reports for your records.

## Development

Run `npm ci` then `npm start` with Node 22.12+ on the Node 22 line. Run `npm run build` for the installable production version. Development and production use the same Supabase project unless you change src/config.ts.

## New project setup (skip steps already completed)

1. Create a Supabase project. Disable public signup and create two confirmed email/password users in Authentication. Record their user IDs.
2. Run schema.sql once in the project's SQL editor. In Table Editor > members, set auth_user_id for each person to their Authentication user ID. Keep the generated profile IDs unchanged. Only those two users can read and change the shared ledger.
3. Set url and key in src/config.ts to the project URL and **publishable** key. Never include a service role or secret key. Run `npm run build` again.
4. Upload only the contents of dist/ledger/browser to Cloudflare Pages or connect the repository with build command `npm run build` and output directory `dist/ledger/browser`.
5. Open the HTTPS site on both phones, sign in separately and use Add to Home Screen. Test with one temporary expense and confirm both phones update. Shared mode requires a connection for data access. Local entries remain separate and do not migrate automatically.

Enter positive INR amounts. Net equals credits minus debits. Budgets and spending charts count only debits. Older entries are debits. Select an entry to edit or delete it. Reports use the selected month for downloads and daily totals.

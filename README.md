# RN

Run `npm ci` and `npm start` using Node 22.12+ on the Node 22 line. Deploy main to Cloudflare Pages with `npm run build` and output directory `dist/ledger/browser`.

## Pair two phones without accounts

1. For a new Supabase project only, set its URL and publishable key in src/config.ts and run schema.sql once. Skip the login mapping. Existing RN projects with public.ledger already installed can skip this step.
2. Run pair-phones.sql in Supabase SQL Editor once. Save private_pairing_code privately. Each rerun replaces the code and revokes the old one without deleting records.
3. Open the deployed HTTPS site on each phone. If installing to the home screen, open the installed app first. Choose Raj or Nirali under Settings. Paste the same code under Shared ledger and select Pair this device.
4. Confirm the footer says Shared household. Add a test entry on one phone and check Reports on the other after 20 seconds or use Refresh now. Delete the test entry.

Anyone with the code or access to a paired browser can read, edit and delete shared data. Keep the code private. Disconnect removes the code from this browser. Rotate it after a lost phone. Pairing requires internet. Simultaneous edits to the same record use the last saved value.

Unpaired entries remain in the original browser and do not transfer. Export them from Reports before clearing browser data. Disconnect to return to local mode.

## Payments

Choose debit for a purchase and credit for a receipt or refund. Payment modes are shared household labels. Never enter actual card numbers. Use the same card labels on both phones. Reports show monthly debits and credits by mode, not outstanding balances. Recording a card bill payment as another expense will double count purchases already recorded. Older entries show Unspecified until edited.

# Supply Line: launch checklist

Everything is on the `supply-line` branch and switched off. Nothing below has been done yet. Do the steps in order.

**Run the database step (2) BEFORE deploying the Worker (4).** The new Worker reads the `supporters` table on every save, leaderboard and room visit. If the table doesn't exist yet, saving and the leaderboards break for everyone.

1. **Check the live Worker.** Compare the deployed `bunker-api` code with `api/worker.js` on `main`. If the live copy has changes that aren't in the repo, bring them into the branch first.
2. **Database.** Run the three new `CREATE TABLE` blocks at the end of `api/schema.sql` on the D1 database `bunker`. They are `supply_orders`, `supporters` and `redeem_tries`. They only add tables.
3. **Secrets** (`wrangler secret put` or Cloudflare dashboard > Worker > Settings > Variables):
   - `SUPPLY_PEPPER`: any long random string. Never change it after launch, or past orders can't be matched.
   - `SHOPIFY_SECRET`: the webhook signing secret from step 5.
4. **Deploy** the branch's `api/worker.js`. Check that `https://bunker-api.ejcosmedia.workers.dev/supply/ledger` returns `{"rows":[]}`, and that the room still saves and the boards still load.
5. **Order confirmation email (required).** Claiming uses the order's random confirmation number, not the order number, because order numbers count up (#1001, #1002) and can be guessed. Shopify always shows the confirmation number on the thank-you page. Also add it to Settings > Notifications > Order confirmation, with a line like: "Supply Line? Claim it in your room at jointhebunker.com/room with confirmation number {{ confirmation_number }} and this email." Check the variable name in Shopify's template editor preview before saving.
5b. **Shopify webhooks** (Settings > Notifications > Webhooks, JSON):
   - Order payment → `https://bunker-api.ejcosmedia.workers.dev/shop/paid`
   - Order cancellation → `https://bunker-api.ejcosmedia.workers.dev/shop/cancelled`
   - Copy the signing secret shown there into `SHOPIFY_SECRET`. If Shopify no longer offers webhooks there, stop. The fallback (Flow or a custom app) uses a different secret.
6. **Merge** `supply-line` into `main` with `BK_SUPPLY_PUBLIC = false` still set. Nothing shows to the public. `/ledger/` can be reached by its address but isn't linked anywhere and is hidden from search.
7. **Set "Supply Line: Supplier" to Active.** Leave the store password on.
8. **Test buy.** Ethan buys a Supplier pack through the password page.
9. **Check the webhook arrived** before claiming. In D1, run `SELECT order_id,num,conf_h,sup,qm FROM supply_orders;`. One row with `sup = 1` and a `conf_h` value means it worked. If nothing is there, the problem is the webhook, not the claim. (A missing confirmation number in Shopify's payload would also show up here.)
10. **Claim.** Open `jointhebunker.com/room/?supply=1` and enter the **confirmation number** (from the thank-you page or the email) and the checkout email. Check the badge in the room, the Ledger page and the boards.
11. **Cancel the test order** in Shopify and check that the badge disappears.
12. **Decide about number 1.** The test used Ledger #1, and numbers are never reused. Either:
    - (a) Keep #1 for yourself on purpose, or
    - (b) Reset: drop the three new tables (`DROP TABLE supporters; DROP TABLE supply_orders; DROP TABLE redeem_tries;`) and rerun their `CREATE` blocks, so the first real supporter is #1.
13. **Go public:**
    - In a separate commit, set `window.BK_SUPPLY_PUBLIC = true` in `room/cloud.js` and push.
    - Set "Supply Line: Quartermaster" to Active.
    - Remove the store password.
    - Post the Story.
14. **Refunds.** A cancelled order is revoked automatically. For a refund without cancelling, revoke by hand in D1: `UPDATE supporters SET revoked=1 WHERE order_id='<Shopify order id>';`. A revoked number is never given to anyone else.
15. **Optional.** In Shopify's order confirmation email, add: "Claim your Supply Line badge in your room at jointhebunker.com/room with this order number and your email."

Tests: `node api/supply.test.mjs` for the server, and `python3 tools/supply_ui_test.py` for the page (needs Playwright).

# Supply Line: launch checklist

Everything is on the `supply-line` branch and switched off. Nothing below has been done yet.

1. **Check the live Worker first.** Compare the deployed `bunker-api` code with `api/worker.js` on `main`. If the live copy has changes that aren't in the repo, bring them into the branch before deploying.
2. **Database.** Run the three new `CREATE TABLE` blocks at the end of `api/schema.sql` on the D1 database `bunker`. They are `supply_orders`, `supporters` and `redeem_tries`. They only add tables and don't touch existing data.
3. **Secrets** (`wrangler secret put` or Cloudflare dashboard > Worker > Settings > Variables):
   - `SUPPLY_PEPPER`: any long random string. Never change it after launch, or past orders can't be matched.
   - `SHOPIFY_SECRET`: the webhook signing secret from Shopify (step 5).
4. **Deploy** the branch's `api/worker.js`. Check that `https://bunker-api.ejcosmedia.workers.dev/supply/ledger` returns `{"rows":[]}`.
5. **Shopify webhooks** (Settings > Notifications > Webhooks, JSON, latest API version):
   - Order payment → `https://bunker-api.ejcosmedia.workers.dev/shop/paid`
   - Order cancellation → `https://bunker-api.ejcosmedia.workers.dev/shop/cancelled`
   - Copy the signing secret shown on that page into `SHOPIFY_SECRET`.
6. **Test before going public.** Open the room with `?supply=1` to preview. Then:
   - Buy a Supplier pack yourself and claim it with the order number and email.
   - Check the badge, the Ledger page and the boards.
   - Cancel or refund the order, and check the badge disappears.
7. **Go live:**
   - Set `window.BK_SUPPLY_PUBLIC = true` in `room/cloud.js` and merge `supply-line` into `main`.
   - Set both Shopify products to Active.
   - Remove the store password.
8. **Refunds.** A cancelled order is revoked automatically. For a refund without cancelling, revoke by hand in D1: `UPDATE supporters SET revoked=1 WHERE order_id='<Shopify order id>';`. A revoked number is never given to anyone else.
9. **Optional.** In Shopify's order confirmation email, add a line: "Claim your Supply Line badge in your room at jointhebunker.com/room with this order number and your email."

Tests: `node api/supply.test.mjs` for the server, and `python3 tools/supply_ui_test.py` for the page (needs Playwright).

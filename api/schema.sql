-- Join the Bunker cloud save + leaderboards (Cloudflare D1)
CREATE TABLE IF NOT EXISTS players (
  id TEXT PRIMARY KEY,          -- sha256 of the recovery code (the code itself is never stored)
  handle TEXT NOT NULL,
  bed INTEGER NOT NULL,
  state TEXT NOT NULL,          -- JSON: coins, own, eq, best, earned, coat
  earned INTEGER NOT NULL DEFAULT 0,
  created INTEGER NOT NULL,
  updated INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS players_earned ON players(earned DESC);
CREATE INDEX IF NOT EXISTS players_handle ON players(handle);
CREATE TABLE IF NOT EXISTS scores (
  player TEXT NOT NULL,
  game TEXT NOT NULL,
  day TEXT NOT NULL,            -- YYYY-MM-DD (UTC)
  best INTEGER NOT NULL,
  PRIMARY KEY (player, game, day)
);
CREATE INDEX IF NOT EXISTS scores_game_day ON scores(game, day, best DESC);
CREATE TABLE IF NOT EXISTS daily (
  player TEXT NOT NULL,
  day TEXT NOT NULL,
  gained INTEGER NOT NULL DEFAULT 0,   -- coins earned that day (server-capped)
  writes INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (player, day)
);
-- room visits (opt-in, view only)
CREATE TABLE IF NOT EXISTS pub (
  handle TEXT PRIMARY KEY,
  player TEXT NOT NULL,
  bed INTEGER NOT NULL,
  eq TEXT NOT NULL,             -- JSON: worn items only
  coat TEXT,
  updated INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS pub_player ON pub(player);
CREATE TABLE IF NOT EXISTS likes (
  handle TEXT NOT NULL,
  voter TEXT NOT NULL,
  day TEXT NOT NULL,
  PRIMARY KEY (handle, voter)
);
CREATE INDEX IF NOT EXISTS likes_voter_day ON likes(voter, day);
-- report this name (3 distinct reporters hide a name)
CREATE TABLE IF NOT EXISTS reports (
  handle TEXT NOT NULL,
  voter TEXT NOT NULL,
  day TEXT NOT NULL,
  PRIMARY KEY (handle, voter)
);
CREATE INDEX IF NOT EXISTS reports_voter_day ON reports(voter, day);

-- votes: what should we add next (one vote per topic per player)
CREATE TABLE IF NOT EXISTS votes (
  player TEXT NOT NULL,
  cat TEXT NOT NULL,
  choice TEXT NOT NULL,
  day TEXT NOT NULL,
  PRIMARY KEY (player, cat)
);
CREATE INDEX IF NOT EXISTS votes_cat ON votes(cat, choice);

-- names Ethan has masked by hand after reviewing reports (Survivor B# on boards, room closed)
CREATE TABLE IF NOT EXISTS hides (handle TEXT PRIMARY KEY, day TEXT);

-- PIN recovery (30 Nov 2026): one PIN per name; extra working codes minted by PIN restores; per-network wrong-try counter
CREATE TABLE IF NOT EXISTS pins (handle TEXT PRIMARY KEY, player TEXT NOT NULL, hash TEXT NOT NULL, fails INTEGER NOT NULL DEFAULT 0, lock_until INTEGER NOT NULL DEFAULT 0, updated INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS keys (id TEXT PRIMARY KEY, player TEXT NOT NULL, created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS pinnet (ip TEXT NOT NULL, day TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (ip, day));

-- ---- Supply Line (supporter tags). Added on branch supply-line; run on D1 only at launch. ----
-- Paid Shopify orders arrive by webhook (orders/paid). Only a peppered hash of the checkout email is kept.
CREATE TABLE IF NOT EXISTS supply_orders (
  order_id TEXT PRIMARY KEY,    -- Shopify order id (webhooks can repeat; INSERT OR IGNORE)
  num TEXT NOT NULL,            -- order number digits, e.g. "1001" for #1001 (for Ethan; not used to claim, it is guessable)
  conf_h TEXT,                  -- sha256(pepper | confirmation number): the random code a buyer claims with
  email_h TEXT NOT NULL,        -- sha256(pepper | lowercased email)
  sup INTEGER NOT NULL DEFAULT 0,
  qm INTEGER NOT NULL DEFAULT 0,
  used_sup INTEGER NOT NULL DEFAULT 0,
  used_qm INTEGER NOT NULL DEFAULT 0,
  cancelled INTEGER NOT NULL DEFAULT 0,
  created INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS supply_orders_conf ON supply_orders(conf_h);
-- the Supply Ledger. num is permanent and never reused (AUTOINCREMENT). One row per player; upgrading keeps the number.
CREATE TABLE IF NOT EXISTS supporters (
  num INTEGER PRIMARY KEY AUTOINCREMENT,
  player TEXT NOT NULL UNIQUE,  -- players.id
  tier TEXT NOT NULL,           -- 'sup' (Supplier) or 'qm' (Quartermaster)
  order_id TEXT NOT NULL,
  created INTEGER NOT NULL,
  revoked INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS redeem_tries (
  player TEXT NOT NULL,
  day TEXT NOT NULL,
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (player, day)
);

-- Supply Line room items (1 Dec 2026): which items an order paid for, and which rooms have unlocked them.
CREATE TABLE IF NOT EXISTS order_items (order_id TEXT NOT NULL, item TEXT NOT NULL, qty INTEGER NOT NULL DEFAULT 1, used INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (order_id, item));
CREATE TABLE IF NOT EXISTS unlocks (player TEXT NOT NULL, item TEXT NOT NULL, order_id TEXT NOT NULL, created INTEGER NOT NULL, revoked INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (player, item));

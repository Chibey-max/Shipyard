-- Shipyard bot tables (BOT-01 to BOT-05, SIG-01 to SIG-04). Hashes, not DIDs, and no names of people.
-- Times are unix seconds.

-- One row per group the bot is in. title is the group's own name, used by `shipyard announce --group`.
CREATE TABLE groups (
  chat_id INTEGER PRIMARY KEY,
  title TEXT NOT NULL DEFAULT '',
  gate_on INTEGER NOT NULL DEFAULT 0,
  min_level INTEGER NOT NULL DEFAULT 1,
  allowed INTEGER NOT NULL DEFAULT 0,
  last_announce INTEGER NOT NULL DEFAULT 0
);

-- BOT-02: UNIQUE (chat_id, did_hash) is "one ME ID, one seat per group".
-- address is the ME ID's main me1 address, which is what ME Hub answers for in the daily re-check.
-- checked_at spreads that re-check over the day: each cron run re-reads the few seats checked longest ago.
CREATE TABLE seats (
  chat_id INTEGER NOT NULL,
  tg_user INTEGER NOT NULL,
  address TEXT NOT NULL,
  did_hash TEXT NOT NULL,
  level INTEGER NOT NULL,
  verified_at INTEGER NOT NULL,
  checked_at INTEGER NOT NULL,
  PRIMARY KEY (chat_id, tg_user),
  UNIQUE (chat_id, did_hash)
);
CREATE INDEX seats_checked ON seats (checked_at);

-- Join requests waiting for a proof. Declined after 10 minutes.
CREATE TABLE requests (
  chat_id INTEGER NOT NULL,
  tg_user INTEGER NOT NULL,
  user_chat_id INTEGER NOT NULL,
  requested_at INTEGER NOT NULL,
  PRIMARY KEY (chat_id, tg_user)
);

-- One wallet proof in progress. method: pass (ME Pass micro-transfer) or web (MetaMask or Keplr).
-- status: address (waiting for the me1 address), transfer (waiting for the transfer), open (web page
-- not finished), done, failed, expired.
CREATE TABLE challenges (
  id TEXT PRIMARY KEY,
  tg_user INTEGER NOT NULL,
  chat_id INTEGER,
  method TEXT NOT NULL,
  address TEXT,
  nonce TEXT NOT NULL,
  issued_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  status TEXT NOT NULL
);
CREATE INDEX challenges_status ON challenges (status);
CREATE INDEX challenges_user ON challenges (tg_user, status);

-- The last proof a Telegram account gave, so a second group can admit it at once while the ME ID is live.
CREATE TABLE wallets (
  tg_user INTEGER PRIMARY KEY,
  address TEXT NOT NULL,
  did_hash TEXT NOT NULL,
  level INTEGER NOT NULL,
  verified_at INTEGER NOT NULL
);

-- BOT-05: a Telegram account paired with the CLI. token_hash is sha256 of the CLI's token.
CREATE TABLE links (
  tg_user INTEGER PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  linked_at INTEGER NOT NULL
);

-- One-time codes from `shipyard login --telegram`. Unused codes expire after 10 minutes.
CREATE TABLE link_codes (
  code TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL,
  tg_user INTEGER
);

-- SIG-01: the CLI's automatic reports. /deploy shows the latest deploy.
CREATE TABLE reports (
  tg_user INTEGER NOT NULL,
  kind TEXT NOT NULL,
  text TEXT NOT NULL,
  at INTEGER NOT NULL
);
CREATE INDEX reports_user ON reports (tg_user, kind, at);

-- SIG-03 watches, moved from Signals' JSON file. watch is the Watch as JSON (minUmec as a string).
CREATE TABLE watches (
  chat_id INTEGER NOT NULL,
  key TEXT NOT NULL,
  watch TEXT NOT NULL,
  PRIMARY KEY (chat_id, key)
);

-- Small values that must survive between cron runs: the last block the alerts followed, the Worker's own URL.
CREATE TABLE state (
  k TEXT PRIMARY KEY,
  v TEXT NOT NULL
);

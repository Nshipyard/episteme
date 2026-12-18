CREATE TABLE IF NOT EXISTS links (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 owner_hash text NOT NULL UNIQUE, reader_hash text NOT NULL UNIQUE,
 fingerprint text NOT NULL, kind text NOT NULL CHECK(kind IN ('packet','report')),
 payload jsonb NOT NULL, offered boolean NOT NULL DEFAULT false,
 received timestamptz DEFAULT now() NOT NULL, expires timestamptz NOT NULL DEFAULT now()+interval '7 days'
);
CREATE INDEX IF NOT EXISTS links_expiry ON links(expires);
CREATE TABLE IF NOT EXISTS link_replies (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), parent uuid NOT NULL REFERENCES links ON DELETE CASCADE,
 nonce text UNIQUE NOT NULL, message text NOT NULL, received timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS link_limits (
 bucket text PRIMARY KEY, uses integer NOT NULL, expires timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS retired_links (owner_hash text PRIMARY KEY);

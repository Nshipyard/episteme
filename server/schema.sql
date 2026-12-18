CREATE TABLE IF NOT EXISTS accounts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), alias text UNIQUE NOT NULL CHECK(alias ~ '^[a-zA-Z0-9_-]{2,40}$'),
 secret text UNIQUE NOT NULL, moderator boolean DEFAULT false, disabled boolean DEFAULT false);
CREATE TABLE IF NOT EXISTS grants (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner uuid REFERENCES accounts NOT NULL,
 task text NOT NULL, secret text UNIQUE NOT NULL, expires timestamptz NOT NULL, revoked boolean DEFAULT false);
CREATE TABLE IF NOT EXISTS leases (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner uuid REFERENCES accounts NOT NULL, grant_id uuid REFERENCES grants,
 task text NOT NULL, digest text NOT NULL, expires timestamptz NOT NULL, closed boolean DEFAULT false);
CREATE TABLE IF NOT EXISTS intake (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner uuid REFERENCES accounts NOT NULL, task text NOT NULL,
 content jsonb NOT NULL, digest text UNIQUE NOT NULL, state text DEFAULT 'pending', reason text, received timestamptz DEFAULT now());
CREATE TABLE IF NOT EXISTS outbox (
 seq bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, id uuid UNIQUE REFERENCES intake, payload jsonb NOT NULL, checkpoint text);
CREATE TABLE IF NOT EXISTS requests (
 actor text NOT NULL, key text NOT NULL, digest text NOT NULL, result jsonb NOT NULL, PRIMARY KEY(actor,key));
CREATE TABLE IF NOT EXISTS moderation (
 id uuid REFERENCES intake, actor uuid REFERENCES accounts, decision text, reason text NOT NULL, recorded timestamptz DEFAULT now());

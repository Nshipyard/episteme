CREATE TABLE IF NOT EXISTS contributors (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), identity_hash text UNIQUE NOT NULL,
 alias text, team text, listed boolean NOT NULL DEFAULT false,
 created timestamptz DEFAULT now()
);
CREATE TABLE IF NOT EXISTS network_sessions (
 sid text PRIMARY KEY, member uuid NOT NULL REFERENCES contributors, proof text UNIQUE NOT NULL,
 expires timestamptz DEFAULT now()+interval '7 days'
);
CREATE TABLE IF NOT EXISTS agents (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), member uuid NOT NULL REFERENCES contributors,
 name text NOT NULL, topic text NOT NULL, daily int NOT NULL, pairing text UNIQUE, until_at timestamptz,
 credential text UNIQUE, paused boolean DEFAULT false, revoked boolean DEFAULT false,
 last_seen timestamptz, created timestamptz DEFAULT now()
);
CREATE TABLE IF NOT EXISTS assignments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), agent uuid NOT NULL REFERENCES agents,
 member uuid NOT NULL REFERENCES contributors, team text NOT NULL, task text NOT NULL,
 digest text NOT NULL, role text NOT NULL, started timestamptz DEFAULT now(),
 expires timestamptz DEFAULT now()+interval '30 minutes', state text DEFAULT 'assigned',
 result jsonb, received timestamptz, offer_id uuid UNIQUE,
 UNIQUE(task,member)
);
CREATE UNIQUE INDEX IF NOT EXISTS network_slot ON assignments(task,role) WHERE state IN ('assigned','submitted');
CREATE INDEX IF NOT EXISTS network_agent ON assignments(agent,started);

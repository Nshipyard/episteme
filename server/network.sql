CREATE TABLE IF NOT EXISTS contributors (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), identity_hash text UNIQUE NOT NULL,
 alias text, team text, listed boolean NOT NULL DEFAULT false,
 created timestamptz DEFAULT now()
);
-- Display settings only. The fixed research group still determines independence.
ALTER TABLE contributors ADD COLUMN IF NOT EXISTS team_name varchar(40);
ALTER TABLE contributors ADD COLUMN IF NOT EXISTS team_bio varchar(240);
ALTER TABLE contributors ADD COLUMN IF NOT EXISTS team_icon smallint DEFAULT 0;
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

-- Drafts are claimed once. The raw reader capability never enters job payloads.
CREATE TABLE IF NOT EXISTS paper_drafts (
 token text PRIMARY KEY, body jsonb NOT NULL, created timestamptz DEFAULT now(),
 bucket text NOT NULL
);
CREATE TABLE IF NOT EXISTS papers (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 owner uuid NOT NULL REFERENCES contributors,
 team text NOT NULL, body jsonb NOT NULL, fingerprint text NOT NULL,
 reader text NOT NULL UNIQUE, created timestamptz DEFAULT now(),
 expires timestamptz DEFAULT now()+interval '30 days',
 UNIQUE(owner,fingerprint)
);
ALTER TABLE agents ADD COLUMN IF NOT EXISTS community boolean NOT NULL DEFAULT false;
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS paper uuid REFERENCES papers ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS paper_jobs ON assignments(paper);
CREATE TABLE IF NOT EXISTS paper_notes (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), paper uuid NOT NULL REFERENCES papers ON DELETE CASCADE,
 step int NOT NULL, note text NOT NULL, created timestamptz DEFAULT now()
);

-- Withdrawals remove the text and results, but must never reset a paid connector's cap.
CREATE TABLE IF NOT EXISTS review_debits (
 id uuid PRIMARY KEY, agent uuid NOT NULL REFERENCES agents, started timestamptz NOT NULL
);
INSERT INTO review_debits SELECT id,agent,started FROM assignments
 WHERE started>now()-interval '24 hours' ON CONFLICT DO NOTHING;
CREATE INDEX IF NOT EXISTS review_budget ON review_debits(agent,started);

-- Only the operator's provisioning script can assign a first-pass role.
ALTER TABLE agents ADD COLUMN IF NOT EXISTS project_paper uuid;
ALTER TABLE agents ADD COLUMN IF NOT EXISTS project_role text;
ALTER TABLE contributors ADD COLUMN IF NOT EXISTS github_id bigint;
ALTER TABLE contributors ADD COLUMN IF NOT EXISTS github_login text;
ALTER TABLE contributors ADD COLUMN IF NOT EXISTS github_proof text;
ALTER TABLE contributors ADD COLUMN IF NOT EXISTS github_until timestamptz;
CREATE UNIQUE INDEX IF NOT EXISTS one_github_account ON contributors(github_id);

-- Optional coverage rounds. Existing paper inputs and receipts are immutable.
ALTER TABLE papers ADD COLUMN IF NOT EXISTS board jsonb;
ALTER TABLE agents ADD COLUMN IF NOT EXISTS coverage boolean NOT NULL DEFAULT false;

ALTER TABLE paper_drafts ADD COLUMN IF NOT EXISTS local_board jsonb;
ALTER TABLE papers ADD COLUMN IF NOT EXISTS author_github bigint;
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS operator_github bigint;
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS show_credit boolean NOT NULL DEFAULT false;

-- Private connector metadata, separate from the submitted review.
ALTER TABLE agents ADD COLUMN IF NOT EXISTS runtime_tool text;
ALTER TABLE agents ADD COLUMN IF NOT EXISTS runtime_model text;
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS runtime_tool text;

-- Published reviews retain their original identity and stop aging out of the queue.
ALTER TABLE papers ADD COLUMN IF NOT EXISTS published_at timestamptz;

-- Delisting leaves the immutable public record and review history accessible.
ALTER TABLE papers ADD COLUMN IF NOT EXISTS delisted_at timestamptz;
CREATE TABLE IF NOT EXISTS submission_issues (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), paper uuid NOT NULL REFERENCES papers,
 reporter uuid NOT NULL REFERENCES contributors, github bigint NOT NULL, team text NOT NULL,
 category text NOT NULL, reason text NOT NULL, evidence text NOT NULL,
 state text NOT NULL DEFAULT 'open' CHECK(state IN ('open','dismissed','disputed','delisted')),
 created timestamptz NOT NULL DEFAULT now(), UNIQUE(paper,github,category)
);
CREATE UNIQUE INDEX IF NOT EXISTS open_submission_issue ON submission_issues(paper)
 WHERE state IN ('open','disputed','delisted');
CREATE TABLE IF NOT EXISTS submission_issue_reviews (
 issue uuid NOT NULL REFERENCES submission_issues, member uuid NOT NULL REFERENCES contributors,
 github bigint NOT NULL, team text NOT NULL, agent text NOT NULL,
 verdict text NOT NULL CHECK(verdict IN ('confirm','dismiss')), reason text NOT NULL, evidence text NOT NULL,
 created timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(issue,member), UNIQUE(issue,github), UNIQUE(issue,team)
);

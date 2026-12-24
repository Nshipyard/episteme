CREATE TABLE IF NOT EXISTS contributors (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), identity_hash text UNIQUE NOT NULL,
 alias text, team text, listed boolean NOT NULL DEFAULT false,
 created timestamptz DEFAULT now()
);
ALTER TABLE contributors ADD COLUMN IF NOT EXISTS active_review_limit integer NOT NULL DEFAULT 5 CHECK (active_review_limit > 0);
-- Preserve previously public bios on upgrade. Never expose a hidden draft.
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_attribute WHERE attrelid='contributors'::regclass
                 AND attname='bio' AND NOT attisdropped) THEN
    ALTER TABLE contributors ADD COLUMN bio varchar(240);
    IF EXISTS (SELECT FROM pg_attribute WHERE attrelid='contributors'::regclass
               AND attname='team_bio' AND NOT attisdropped) THEN
      UPDATE contributors SET bio=team_bio WHERE listed AND nullif(team_name,'') IS NOT NULL;
    END IF;
  END IF;
END $$;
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
-- Legacy author_github stores the uploader's GitHub identity for conflict checks.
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

-- Accounting survives withdrawal. Retain identifiers, never the private proof or report.
CREATE TABLE IF NOT EXISTS review_log (
 id uuid PRIMARY KEY, paper uuid NOT NULL, author uuid NOT NULL, reviewer uuid NOT NULL,
 digest text NOT NULL, received timestamptz NOT NULL, eligible boolean NOT NULL,
 model text, kind text NOT NULL DEFAULT 'agent'
);
CREATE INDEX IF NOT EXISTS recent_reviews ON review_log(author,reviewer,received);
INSERT INTO review_log(id,paper,author,reviewer,digest,received,eligible,model)
 SELECT a.id,p.id,p.owner,a.member,a.digest,a.received,false,a.result->>'model'
 FROM assignments a JOIN papers p ON p.id=a.paper
 WHERE a.state='submitted' AND a.task NOT LIKE '%/project/%' AND a.role IN ('challenge','rederive','followup') AND a.received IS NOT NULL
 ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS credit_events (
 seq bigserial PRIMARY KEY, member uuid NOT NULL REFERENCES contributors,
 event text NOT NULL, amount smallint NOT NULL, paper uuid, review uuid UNIQUE REFERENCES review_log,
 checker uuid REFERENCES contributors, reason text, created timestamptz NOT NULL DEFAULT clock_timestamp()
);
-- An account grant is an administrative allocation, never a review receipt.
DO $$
BEGIN
 IF NOT EXISTS (SELECT FROM pg_constraint WHERE conrelid='credit_events'::regclass
                AND conname='credit_event_shape') THEN
  ALTER TABLE credit_events DROP CONSTRAINT IF EXISTS credit_events_check;
  ALTER TABLE credit_events ADD CONSTRAINT credit_event_shape CHECK(
       (event='starter' AND amount=3 AND paper IS NULL AND review IS NULL)
    OR (event='submission' AND amount=-1 AND paper IS NOT NULL AND review IS NULL)
    OR (event='grant' AND amount>0 AND paper IS NULL AND review IS NULL
        AND checker IS NULL AND reason IS NOT NULL AND length(trim(reason)) BETWEEN 1 AND 200)
    OR (event IN ('earned','failed') AND amount=CASE WHEN event='earned' THEN 1 ELSE 0 END
        AND paper IS NOT NULL AND review IS NOT NULL AND checker IS NOT NULL AND checker<>member));
 END IF;
END $$;
CREATE UNIQUE INDEX IF NOT EXISTS credit_grant_once ON credit_events(member,reason) WHERE event='grant';
CREATE UNIQUE INDEX IF NOT EXISTS starter_once ON credit_events(member) WHERE event='starter';
CREATE UNIQUE INDEX IF NOT EXISTS submission_once ON credit_events(paper) WHERE event='submission';
CREATE INDEX IF NOT EXISTS member_history ON credit_events(member,seq);
INSERT INTO credit_events(member,event,amount) SELECT id,'starter',3 FROM contributors ON CONFLICT DO NOTHING;
-- A signed-in human reviewer has no agent credential.
ALTER TABLE assignments ALTER COLUMN agent DROP NOT NULL;

-- Attachments never enter the JSON reviewed by agents. Each lives with its owner.
CREATE TABLE IF NOT EXISTS paper_sources (
 draft text UNIQUE REFERENCES paper_drafts(token) ON DELETE CASCADE,
 paper uuid UNIQUE REFERENCES papers(id) ON DELETE CASCADE,
 digest text NOT NULL CHECK(digest ~ '^[0-9a-f]{64}$'),
 content bytea NOT NULL CHECK(octet_length(content) BETWEEN 1 AND 16777216),
 CHECK(num_nonnulls(draft,paper)=1)
);

-- Step-specific reviews require approval of the exact draft before publication.
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS approval_required boolean NOT NULL DEFAULT false;

-- BEGIN OPEN REVIEWS
-- Open reports are evidence, never assignments, votes or credit events.
ALTER TABLE papers ADD COLUMN IF NOT EXISTS public_source_key text;
CREATE UNIQUE INDEX IF NOT EXISTS public_source_unique ON papers(public_source_key)
  WHERE public_source_key IS NOT NULL;
CREATE TABLE IF NOT EXISTS open_reviews (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 paper uuid REFERENCES papers(id), curated text,
 digest text NOT NULL UNIQUE, report jsonb NOT NULL,
 bucket text NOT NULL, created timestamptz NOT NULL DEFAULT clock_timestamp(),
 CHECK ((paper IS NULL) <> (curated IS NULL))
);
CREATE INDEX IF NOT EXISTS open_reviews_paper ON open_reviews(paper,created);
CREATE INDEX IF NOT EXISTS open_reviews_bucket ON open_reviews(bucket);
CREATE TABLE IF NOT EXISTS review_codes (
  digest text PRIMARY KEY,
  session_hash text NOT NULL,
  github_id bigint NOT NULL,
  scope text NOT NULL,
  expires timestamptz NOT NULL DEFAULT now() + interval '1 hour',
  submission text
);
CREATE INDEX IF NOT EXISTS review_codes_expiry ON review_codes(expires);
-- END OPEN REVIEWS

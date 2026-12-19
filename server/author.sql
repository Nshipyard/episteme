-- Dedicated capability for direct paper submissions. No review-agent privileges.
CREATE TABLE IF NOT EXISTS author_devices (
 member uuid PRIMARY KEY REFERENCES contributors(id) ON DELETE CASCADE,
 digest text NOT NULL UNIQUE,
 created timestamptz NOT NULL DEFAULT now(),
 expires timestamptz NOT NULL DEFAULT now()+interval '90 days'
);

-- Only the operator may import source check records. No writable readiness column.
CREATE TABLE IF NOT EXISTS problem_records (
 id text PRIMARY KEY, record jsonb NOT NULL CHECK(record->>'id'=id AND NOT record ? 'status')
);
CREATE TABLE IF NOT EXISTS proof_records (
 id text PRIMARY KEY, problem text NOT NULL REFERENCES problem_records,
 record jsonb NOT NULL CHECK(record->>'id'=id AND record->>'problem'=problem AND NOT record ? 'status')
);
CREATE TABLE IF NOT EXISTS record_samples (
 seq bigserial PRIMARY KEY, proof text REFERENCES proof_records NOT NULL,
 human text NOT NULL, checked date NOT NULL, pass boolean NOT NULL
);
CREATE TABLE IF NOT EXISTS record_history (
 seq bigserial PRIMARY KEY, kind text NOT NULL, id text NOT NULL, record jsonb NOT NULL,
 changed timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE record_samples ADD COLUMN IF NOT EXISTS pin text;

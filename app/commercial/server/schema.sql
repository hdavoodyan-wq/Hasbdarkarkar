-- Draft for a dedicated Karban backend database. Do not apply to existing customer DBs.
-- Server role only; client and unauthenticated users have no direct table grants.
BEGIN;
CREATE SCHEMA IF NOT EXISTS karban_commercial;
CREATE TABLE karban_commercial.policy (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  trial_days integer NOT NULL CHECK (trial_days BETWEEN 1 AND 365),
  daily_units integer NOT NULL CHECK (daily_units >= 0),
  monthly_units integer NOT NULL CHECK (monthly_units >= 0),
  active_books integer NOT NULL CHECK (active_books >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO karban_commercial.policy(singleton,trial_days,daily_units,monthly_units,active_books)
VALUES(true,14,3,30,1);
CREATE TABLE karban_commercial.accounts (
  account_id uuid PRIMARY KEY,
  -- Link to verified DAVION authentication identity, not to an install ID.
  verified_at timestamptz NOT NULL,
  trial_ends_at timestamptz NOT NULL CHECK(trial_ends_at >= verified_at),
  verified_paid_until timestamptz,
  free_book_ids text[] NOT NULL DEFAULT ARRAY[]::text[]
);
CREATE TABLE karban_commercial.usage (
  account_id uuid NOT NULL REFERENCES karban_commercial.accounts(account_id),
  period_type text NOT NULL CHECK(period_type IN ('day','month')),
  period_key text NOT NULL,
  units integer NOT NULL CHECK(units >= 0),
  PRIMARY KEY(account_id,period_type,period_key)
);
CREATE TABLE karban_commercial.operation_batches (
  account_id uuid NOT NULL REFERENCES karban_commercial.accounts(account_id),
  request_id uuid NOT NULL,
  request_digest text NOT NULL CHECK(request_digest ~ '^[0-9a-f]{64}$'),
  result jsonb NOT NULL,
  committed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(account_id,request_id)
);
CREATE TABLE karban_commercial.work_lineage (
  account_id uuid NOT NULL REFERENCES karban_commercial.accounts(account_id),
  book_id text NOT NULL,
  document_id text NOT NULL,
  root_id text NOT NULL,
  peak_units integer NOT NULL CHECK(peak_units >= 0),
  charge integer NOT NULL CHECK(charge >= 0),
  PRIMARY KEY(account_id,book_id,document_id)
);
REVOKE ALL ON SCHEMA karban_commercial FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA karban_commercial FROM PUBLIC;
COMMIT;

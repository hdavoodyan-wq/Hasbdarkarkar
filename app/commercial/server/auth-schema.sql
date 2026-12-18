-- Separate DAVION login tables, initial Karban database only. Never apply
-- over a production customer database without migration review and approval.
BEGIN;
CREATE SCHEMA davion_auth;
CREATE TABLE davion_auth.identities (
  id uuid PRIMARY KEY,
  phone_hash text NOT NULL UNIQUE,
  phone_last4 char(4) NOT NULL,
  verified_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE davion_auth.otp (
  id uuid PRIMARY KEY,
  phone_hash text NOT NULL,
  phone_last4 char(4) NOT NULL,
  code_mac text NOT NULL,
  state text NOT NULL CHECK(state IN ('pending','sent','failed','used','superseded')),
  attempts integer NOT NULL DEFAULT 0 CHECK(attempts BETWEEN 0 AND 5),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  expires_at timestamptz NOT NULL,
  CHECK(expires_at > created_at)
);
CREATE INDEX otp_phone_created ON davion_auth.otp(phone_hash,created_at DESC);
CREATE TABLE davion_auth.rate_bucket (
  bucket text PRIMARY KEY,
  hits integer NOT NULL CHECK(hits>=0),
  expires_at timestamptz NOT NULL
);
CREATE TABLE davion_auth.sessions (
  id uuid PRIMARY KEY,
  identity_id uuid NOT NULL REFERENCES davion_auth.identities(id),
  product text NOT NULL CHECK(product='karban'),
  access_hash text NOT NULL UNIQUE,
  refresh_hash text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL,
  access_expires_at timestamptz NOT NULL,
  refresh_expires_at timestamptz NOT NULL,
  absolute_expires_at timestamptz NOT NULL,
  revoked_at timestamptz
);
CREATE INDEX sessions_identity ON davion_auth.sessions(identity_id);
REVOKE ALL ON SCHEMA davion_auth FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA davion_auth FROM PUBLIC;
COMMIT;

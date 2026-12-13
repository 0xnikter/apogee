BEGIN;
SET LOCAL lock_timeout='4s';
CREATE TABLE IF NOT EXISTS apogee.accounts (
 pilot char(64) PRIMARY KEY,
 name varchar(16) NOT NULL,
 salt bytea NOT NULL, secret bytea NOT NULL,
 created timestamptz NOT NULL DEFAULT now(),
 gear jsonb
);
CREATE UNIQUE INDEX IF NOT EXISTS accounts_name ON apogee.accounts (lower(name));
CREATE TABLE IF NOT EXISTS apogee.sessions (
 token char(64) PRIMARY KEY,
 pilot char(64) NOT NULL REFERENCES apogee.accounts(pilot) ON DELETE CASCADE,
 expires timestamptz NOT NULL DEFAULT now()+interval '30 days'
);
CREATE INDEX IF NOT EXISTS session_expiry ON apogee.sessions(expires);
CREATE TABLE IF NOT EXISTS apogee.login_limits (
 scope char(64) PRIMARY KEY, attempts integer NOT NULL, expires timestamptz NOT NULL
);
COMMIT;

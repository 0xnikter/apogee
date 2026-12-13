BEGIN;
CREATE SCHEMA apogee;
CREATE TABLE apogee.pilots (
  pilot char(64) PRIMARY KEY,
  seen timestamptz NOT NULL DEFAULT now(),
  target varchar(42) NOT NULL,
  ship smallint NOT NULL CHECK (ship BETWEEN 0 AND 2),
  x smallint NOT NULL,
  y smallint NOT NULL,
  z smallint NOT NULL
);
CREATE INDEX pilots_active ON apogee.pilots (seen DESC);
CREATE TABLE apogee.worlds (
  id varchar(42) PRIMARY KEY,
  owner char(64) NOT NULL,
  data jsonb NOT NULL,
  updated timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX worlds_owner ON apogee.worlds (owner);
CREATE INDEX worlds_updated ON apogee.worlds (updated DESC);
COMMIT;

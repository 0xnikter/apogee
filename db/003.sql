BEGIN;
SET LOCAL lock_timeout='4s';

-- One locked row per short-lived flight. The simulation packet is a compressed
-- JSON value so high-frequency input does not write a row for each ship.
CREATE TABLE IF NOT EXISTS apogee.matches (
  code varchar(6) PRIMARY KEY,
  private boolean NOT NULL,
  sector varchar(10) NOT NULL DEFAULT 'orbit' CHECK (sector IN ('orbit','mars','eclipse')),
  members text[] NOT NULL CHECK (cardinality(members) <= 8),
  touched timestamptz NOT NULL DEFAULT now(),
  state bytea NOT NULL
);
CREATE INDEX IF NOT EXISTS matches_members ON apogee.matches USING gin(members);
-- The small public queue can be scanned in order of human occupancy.
CREATE INDEX IF NOT EXISTS matches_queue ON apogee.matches (sector,cardinality(members) DESC)
  WHERE NOT private;

-- Grant SELECT, INSERT, UPDATE, DELETE on apogee.matches to the runtime role.
-- The service also uses its existing SELECT, INSERT, UPDATE on apogee.pilots.
COMMIT;

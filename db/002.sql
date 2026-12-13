BEGIN;
SET LOCAL lock_timeout='4s';
ALTER TABLE apogee.pilots
 ADD COLUMN IF NOT EXISTS xp integer NOT NULL DEFAULT 0,
 ADD COLUMN IF NOT EXISTS available boolean NOT NULL DEFAULT false,
 ADD COLUMN IF NOT EXISTS invite varchar(10),
 ADD COLUMN IF NOT EXISTS until_at timestamptz,
 ADD COLUMN IF NOT EXISTS arena jsonb;
CREATE INDEX IF NOT EXISTS pilots_callsign ON apogee.pilots ((left(pilot,10)));
COMMIT;

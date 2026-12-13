BEGIN;
SET LOCAL lock_timeout='4s';

-- Both in-progress runs and personal bests belong to an existing pilot.
-- Promoting an anonymous pilot into an account carries the scores forward.
CREATE TABLE IF NOT EXISTS apogee.race_scores (
  pilot char(64) NOT NULL REFERENCES apogee.pilots(pilot)
    ON UPDATE CASCADE ON DELETE CASCADE,
  target varchar(8) NOT NULL CHECK (target IN ('metro','tide','dust')),
  started timestamptz,
  racing_ship smallint NOT NULL CHECK (racing_ship BETWEEN 0 AND 2),
  best_ms integer CHECK (best_ms BETWEEN 17000 AND 1800000),
  best_ship smallint CHECK (best_ship BETWEEN 0 AND 2),
  achieved timestamptz,
  PRIMARY KEY (pilot,target)
);
CREATE INDEX IF NOT EXISTS race_podium
  ON apogee.race_scores(target,best_ms,achieved,pilot)
  WHERE best_ms IS NOT NULL;

-- Grant SELECT, INSERT, UPDATE on apogee.race_scores to the runtime role.
COMMIT;

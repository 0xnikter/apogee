-- Extend the public/private arena queue without changing existing match packets.
BEGIN;
SET LOCAL lock_timeout='4s';
ALTER TABLE apogee.matches
  DROP CONSTRAINT matches_sector_check,
  ADD CONSTRAINT matches_sector_check
  CHECK (sector IN ('orbit','mars','eclipse','metro'));
COMMIT;

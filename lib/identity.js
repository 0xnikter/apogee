import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
const derive = promisify(scrypt);
export const digest = (value) =>
  createHash("sha256").update(value).digest("hex");
export const randomKey = () => randomBytes(32).toString("hex");
export async function resolveSession(db, key) {
  if (typeof key !== "string" || !/^[a-f0-9]{64}$/.test(key)) return null;
  const { rows } = await db.query(
    "SELECT a.pilot,a.name FROM apogee.sessions s JOIN apogee.accounts a USING(pilot) WHERE s.token=$1 AND s.expires>now()",
    [digest(key)],
  );
  return rows[0] || null;
}
export async function hashPassphrase(password, salt) {
  return derive(password, salt, 64, {
    N: 32768,
    r: 8,
    p: 3,
    maxmem: 64 * 1024 * 1024,
  });
}
export async function checkPassphrase(password, row) {
  const value = await hashPassphrase(password, row?.salt || randomBytes(16));
  return !!row && timingSafeEqual(row.secret, value);
}

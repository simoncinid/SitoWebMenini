import { createHash, randomBytes, scrypt as derive, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { ChatError, transaction } from './chat-db.js';
import { createPatientCookie, readPatientCookie } from './patient-gateway.js';

const scrypt = promisify(derive);
export const OPERATOR_COOKIE = '__Host-menini-operator';
export const isOperatorName = value => typeof value === 'string' && /^[a-z0-9][a-z0-9._-]{2,63}$/.test(value);
const digest = token => createHash('sha256').update(token).digest('hex');
const dummyHash = `${'0'.repeat(32)}:${'0'.repeat(64)}`;
const COOKIE_TIME = 30 * 60_000;

export async function hashOperatorPassword(password) {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${(await scrypt(password, salt, 32)).toString('hex')}`;
}

async function checkPassword(password, hash) {
  const [salt, expected] = /^[a-f0-9]{32}:[a-f0-9]{64}$/.test(hash) ? hash.split(':') : dummyHash.split(':');
  return timingSafeEqual(await scrypt(password, salt, 32), Buffer.from(expected, 'hex'));
}

export async function operatorLogin(db, config, body) {
  const username = typeof body?.username === 'string' ? body.username.trim().toLowerCase() : '';
  const password = body?.password;
  if (!isOperatorName(username) || typeof password !== 'string' || !password || password.length > 256) {
    throw new ChatError(401, 'OPERATOR_LOGIN_FAILED');
  }
  const token = randomBytes(32).toString('base64url');
  const expiresAt = Date.now() + COOKIE_TIME;
  const result = await transaction(db, async (tx) => {
    const { rows } = await tx.query('SELECT *, locked_until > now() AS locked FROM menini_operators WHERE username = $1 FOR UPDATE', [username]);
    const account = rows[0];
    if (account?.locked) return 429;
    if (!await checkPassword(password, account?.password_hash ?? dummyHash) || !account?.enabled) {
      if (account?.enabled) {
        await tx.query(`UPDATE menini_operators SET
          locked_until = CASE WHEN failed_attempts >= 4 THEN now() + interval '10 minutes' END,
          failed_attempts = CASE WHEN failed_attempts >= 4 THEN 0 ELSE failed_attempts + 1 END
          WHERE username = $1`, [username]);
      }
      return 401;
    }
    await tx.query('UPDATE menini_operators SET failed_attempts = 0, locked_until = NULL WHERE username = $1', [username]);
    await tx.query('DELETE FROM menini_operator_sessions WHERE expires_at <= now() OR username = $1', [username]);
    await tx.query('INSERT INTO menini_operator_sessions (token_hash, username, expires_at) VALUES ($1, $2, $3)', [digest(token), username, new Date(expiresAt)]);
    return 200;
  });
  if (result !== 200) throw new ChatError(result, result === 429 ? 'RATE_LIMITED' : 'OPERATOR_LOGIN_FAILED');
  return { cookie: createPatientCookie(config, OPERATOR_COOKIE, { token }, expiresAt), username, expiresInMs: Math.max(0, expiresAt - Date.now()) };
}

export async function getOperator(db, config, request) {
  const token = readPatientCookie(request, config, OPERATOR_COOKIE)?.token;
  if (typeof token !== 'string') return null;
  const { rows } = await db.query(`SELECT o.username, s.expires_at FROM menini_operator_sessions s JOIN menini_operators o USING (username)
    WHERE o.enabled AND s.token_hash = $1 AND s.expires_at > now()`, [digest(token)]);
  return rows[0] ? { username: rows[0].username, expiresInMs: Math.max(0, rows[0].expires_at.getTime() - Date.now()) } : null;
}

export async function endOperatorSession(db, config, request) {
  const token = readPatientCookie(request, config, OPERATOR_COOKIE)?.token;
  if (typeof token === 'string') await db.query('DELETE FROM menini_operator_sessions WHERE token_hash = $1', [digest(token)]);
}

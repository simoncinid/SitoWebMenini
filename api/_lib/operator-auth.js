import { createHash, randomBytes, scrypt as derive, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { ChatError } from './chat-db.js';
import { createPatientCookie, readPatientCookie } from './patient-gateway.js';

const scrypt = promisify(derive);
export const OPERATOR_COOKIE = '__Host-menini-operator';
export const isOperatorName = value => typeof value === 'string' && /^[a-z0-9][a-z0-9._-]{2,63}$/.test(value);
const emailPattern = /^[a-z0-9][a-z0-9._+-]*@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/;
const hashPattern = /^[a-f0-9]{32}:[a-f0-9]{64}$/;
const digest = token => createHash('sha256').update(token).digest('hex');
const dummyHash = `${'0'.repeat(32)}:${'0'.repeat(64)}`;
const COOKIE_TIME = 30 * 60_000;
const LOCK_TIME = 10 * 60_000;

export async function hashOperatorPassword(password) {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${(await scrypt(password, salt, 32)).toString('hex')}`;
}

async function checkPassword(password, hash) {
  const [salt, expected] = hashPattern.test(hash) ? hash.split(':') : dummyHash.split(':');
  return timingSafeEqual(await scrypt(password, salt, 32), Buffer.from(expected, 'hex'));
}

export function readOperatorHashes(env = process.env) {
  const raw = env.CHAT_OPERATOR_HASHES;
  if (typeof raw !== 'string' || !raw.trim()) return new Map();
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return new Map();
    const map = new Map();
    for (const [key, value] of Object.entries(parsed)) {
      const name = key.trim().toLowerCase();
      if (isOperatorName(name) && typeof value === 'string' && hashPattern.test(value)) {
        map.set(name, value);
      }
    }
    return map;
  } catch {
    return new Map();
  }
}

export async function operatorLogin(store, config, env, body) {
  const hashes = readOperatorHashes(env);
  if (hashes.size === 0) throw new ChatError(503, 'CHAT_NOT_CONFIGURED');

  const identifier = typeof body?.username === 'string' ? body.username.trim().toLowerCase() : '';
  let username = identifier;
  if (identifier.length <= 64 && emailPattern.test(identifier)) {
    try {
      const aliases = JSON.parse(env.CHAT_OPERATOR_ALIASES || '{}');
      username = aliases && Object.hasOwn(aliases, identifier) ? aliases[identifier] : '';
    } catch {
      username = '';
    }
  }
  const password = body?.password;
  if (!isOperatorName(username) || typeof password !== 'string' || !password || password.length > 256) {
    throw new ChatError(401, 'OPERATOR_LOGIN_FAILED');
  }

  const account = await store.getOperator(username);
  const lockedUntil = account?.LockedUntil ? Date.parse(account.LockedUntil) : NaN;
  if (Number.isFinite(lockedUntil) && lockedUntil > Date.now()) {
    throw new ChatError(429, 'RATE_LIMITED');
  }

  const expectedHash = hashes.get(username);
  const passwordValid = await checkPassword(password, expectedHash ?? dummyHash);
  if (!passwordValid || !account?.Enabled || !expectedHash) {
    if (account?.Enabled) {
      const attempts = Number(account.FailedAttempts ?? 0);
      const shouldLock = attempts >= 4;
      await store.updateOperator(username, {
        PasswordHash: '',
        Enabled: true,
        FailedAttempts: shouldLock ? 0 : attempts + 1,
        LockedUntil: shouldLock ? new Date(Date.now() + LOCK_TIME).toISOString() : null,
      });
    }
    throw new ChatError(401, 'OPERATOR_LOGIN_FAILED');
  }

  if (Number(account.FailedAttempts ?? 0) > 0 || account.LockedUntil) {
    await store.updateOperator(username, {
      PasswordHash: '',
      Enabled: true,
      FailedAttempts: 0,
      LockedUntil: null,
    });
  }

  const now = Date.now();
  const sessions = await store.listOperatorSessions();
  const toDelete = sessions.filter(s => {
    const exp = Date.parse(s.ExpiresAt);
    return s.Username === username || !Number.isFinite(exp) || exp <= now;
  });
  await Promise.all(toDelete.map(s => store.deleteOperatorSession(s.TokenHash).catch(() => {})));

  const token = randomBytes(32).toString('base64url');
  const expiresAt = now + COOKIE_TIME;
  await store.createOperatorSession({
    TokenHash: digest(token),
    Username: username,
    ExpiresAt: new Date(expiresAt).toISOString(),
  });

  return {
    cookie: createPatientCookie(config, OPERATOR_COOKIE, { token }, expiresAt),
    username,
    expiresInMs: Math.max(0, expiresAt - Date.now()),
  };
}

export async function getOperator(store, config, request) {
  const token = readPatientCookie(request, config, OPERATOR_COOKIE)?.token;
  if (typeof token !== 'string') return null;
  const session = await store.getOperatorSession(digest(token));
  if (!session) return null;
  const expiresAt = Date.parse(session.ExpiresAt);
  if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) return null;
  const account = await store.getOperator(session.Username);
  if (!account?.Enabled) return null;
  return { username: account.Username, expiresInMs: Math.max(0, expiresAt - Date.now()) };
}

export async function endOperatorSession(store, config, request) {
  const token = readPatientCookie(request, config, OPERATOR_COOKIE)?.token;
  if (typeof token === 'string') {
    await store.deleteOperatorSession(digest(token));
  }
}

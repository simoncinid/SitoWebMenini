import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

const DEFAULT_TIMEOUT_MS = 8_000;
const SESSION_COOKIE_NAME = 'menini_patient_session';
const SESSION_IV_BYTES = 12;

function normalizedPatientApiBaseUrl(value) {
  if (!value) {
    return undefined;
  }

  try {
    const url = new URL(value);
    const isLocalHttp = url.protocol === 'http:' && ['localhost', '127.0.0.1', '::1'].includes(url.hostname);
    if (url.protocol !== 'https:' && !isLocalHttp) {
      return undefined;
    }
    return url.href.replace(/\/$/, '');
  } catch {
    return undefined;
  }
}

function normalizedTimeoutMs(value) {
  const timeoutMs = Number(value ?? DEFAULT_TIMEOUT_MS);
  return Number.isFinite(timeoutMs) && timeoutMs >= 1_000 && timeoutMs <= 30_000 ? timeoutMs : DEFAULT_TIMEOUT_MS;
}

export function sendJson(response, statusCode, payload, headers = {}) {
  response
    .status(statusCode)
    .setHeader('Content-Type', 'application/json; charset=utf-8')
    .setHeader('Cache-Control', 'no-store, max-age=0');
  for (const [key, value] of Object.entries(headers)) {
    response.setHeader(key, value);
  }
  response.json(payload);
}

export function methodNotAllowed(response, allowedMethods) {
  return sendJson(response, 405, { error: 'METHOD_NOT_ALLOWED' }, { Allow: allowedMethods.join(', ') });
}

export function getPatientApiConfig() {
  const baseUrl = normalizedPatientApiBaseUrl(process.env.PATIENT_API_BASE_URL);
  return {
    baseUrl,
    loginPath: process.env.PATIENT_API_LOGIN_PATH ?? '/auth/login',
    timeoutMs: normalizedTimeoutMs(process.env.PATIENT_API_TIMEOUT_MS),
    sessionSecret: process.env.PATIENT_SESSION_SECRET,
  };
}

export function patientApiUnavailable(response) {
  return sendJson(response, 503, {
    error: 'PATIENT_API_NOT_CONFIGURED',
    message: 'L’area pazienti è in fase di attivazione. Riprova più tardi o contatta la segreteria.',
  });
}

function sessionKey() {
  const secret = process.env.PATIENT_SESSION_SECRET;
  return secret ? createHash('sha256').update(secret).digest() : null;
}

function encryptSessionToken(token) {
  const key = sessionKey();
  if (!key) {
    throw new Error('PATIENT_SESSION_SECRET is not configured');
  }

  const iv = randomBytes(SESSION_IV_BYTES);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(token, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return Buffer.concat([iv, authTag, ciphertext]).toString('base64url');
}

function decryptSessionToken(value) {
  const key = sessionKey();
  if (!key) {
    return null;
  }

  try {
    const encrypted = Buffer.from(value, 'base64url');
    if (encrypted.length <= SESSION_IV_BYTES + 16) {
      return null;
    }

    const iv = encrypted.subarray(0, SESSION_IV_BYTES);
    const authTag = encrypted.subarray(SESSION_IV_BYTES, SESSION_IV_BYTES + 16);
    const ciphertext = encrypted.subarray(SESSION_IV_BYTES + 16);
    const decipher = createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(authTag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
  } catch {
    return null;
  }
}

function readEncryptedSessionCookie(request) {
  const cookies = request.headers.cookie ?? '';
  const match = cookies.match(new RegExp(`(?:^|;\\s*)${SESSION_COOKIE_NAME}=([^;]+)`));
  return match ? decodeURIComponent(match[1]) : null;
}

export function hasSessionCookie(request) {
  return readEncryptedSessionCookie(request) !== null;
}

export function readSessionCookie(request) {
  const value = readEncryptedSessionCookie(request);
  return value ? decryptSessionToken(value) : null;
}

export function sessionCookie(value, maxAge = 900) {
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(encryptSessionToken(value))}; Path=/api/patient; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}

export function expiredSessionCookie() {
  return `${SESSION_COOKIE_NAME}=; Path=/api/patient; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}

export function isSameOriginRequest(request) {
  const origin = request.headers.origin;
  const host = request.headers.host;
  if (!origin || !host) {
    return false;
  }

  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function callPatientApi(url, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? DEFAULT_TIMEOUT_MS);

  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    const contentType = response.headers.get('content-type') ?? '';
    const payload = contentType.includes('application/json') ? await response.json() : null;
    return { response, payload };
  } finally {
    clearTimeout(timeout);
  }
}

export function logAccess(route, status) {
  // Deliberatamente senza codici paziente, token o dati clinici.
  console.info(JSON.stringify({ event: 'patient_api_access', route, status }));
}

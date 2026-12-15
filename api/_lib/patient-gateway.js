import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto';

export const SESSION_COOKIE = '__Host-menini-patient';
const DEFAULT_TIMEOUT_MS = 8_000;
const COOKIE_ATTRIBUTES = 'Path=/; HttpOnly; Secure; SameSite=Strict';
const COOKIE_CONTEXT = 'menini-patient-v2';

function httpsUrl(value) {
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && !url.username && !url.password && !url.search && !url.hash) {
      return url.href.replace(/\/$/, '');
    }
  } catch {
    // An absent or invalid URL leaves the portal unavailable.
  }
  return null;
}

export function getPatientApiConfig({ origin: localOrigin, env = process.env } = {}) {
  const timeout = Number(env.PATIENT_API_TIMEOUT_MS ?? DEFAULT_TIMEOUT_MS);
  const baseUrl = httpsUrl(env.PATIENT_API_BASE_URL ?? 'https://logixapi.scpweb.it/api');
  const apiToken = env.LOGIX_API_TOKEN;
  const secret = env.PATIENT_SESSION_SECRET;
  const rawProxySecret = typeof env.PATIENT_API_PROXY_SECRET === 'string' ? env.PATIENT_API_PROXY_SECRET.trim() : '';
  const proxySecret = rawProxySecret || null;
  if (!baseUrl || !apiToken || !secret || secret.length < 32 || (proxySecret && proxySecret.length < 32)) {
    return null;
  }
  const isLocalOrigin = /^http:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::[0-9]{1,5})?$/.test(localOrigin ?? '');
  const origin = isLocalOrigin ? localOrigin : httpsUrl(env.PATIENT_SITE_ORIGIN);
  if (!origin || new URL(origin).origin !== origin) {
    return null;
  }
  return {
    baseUrl, apiToken, secret, proxySecret, origin,
    timeoutMs: Number.isFinite(timeout) && timeout >= 1_000 && timeout <= 30_000 ? timeout : DEFAULT_TIMEOUT_MS,
  };
}

export function privateHeaders(response) {
  return response
    .setHeader('Cache-Control', 'private, no-store, max-age=0')
    .setHeader('CDN-Cache-Control', 'no-store')
    .setHeader('Vercel-CDN-Cache-Control', 'no-store')
    .setHeader('Referrer-Policy', 'no-referrer')
    .setHeader('Cross-Origin-Resource-Policy', 'same-origin')
    .setHeader('X-Content-Type-Options', 'nosniff');
}

export function sendJson(response, status, payload) {
  return privateHeaders(response).status(status).setHeader('Content-Type', 'application/json; charset=utf-8').json(payload);
}

export function methodNotAllowed(response, allowed) {
  response.setHeader('Allow', allowed);
  return sendJson(response, 405, { error: 'METHOD_NOT_ALLOWED' });
}

export function patientApiUnavailable(response) {
  return sendJson(response, 503, { error: 'PATIENT_API_NOT_CONFIGURED' });
}

export function isSameOriginRequest(request, config) {
  return request.headers.origin === config.origin
    && (!request.headers['sec-fetch-site'] || request.headers['sec-fetch-site'] === 'same-origin');
}

export function isFirstPartyRead(request, config) {
  const origin = request.headers.origin;
  const site = request.headers['sec-fetch-site'];
  return (!origin || origin === config.origin) && (!site || site === 'same-origin');
}

function cookieKey(config, name) {
  return hkdfSync('sha256', config.secret, COOKIE_CONTEXT, name, 32);
}

export function createPatientCookie(config, name, state, expiresAt) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', cookieKey(config, name), iv);
  const clear = JSON.stringify({ ...state, expiresAt });
  const data = Buffer.concat([cipher.update(clear, 'utf8'), cipher.final()]);
  const value = Buffer.concat([iv, cipher.getAuthTag(), data]).toString('base64url');
  const maxAge = Math.floor((expiresAt - Date.now()) / 1000);
  if (maxAge < 1 || value.length > 3600) {
    throw new Error('Invalid session lifetime or size');
  }
  return `${name}=${value}; ${COOKIE_ATTRIBUTES}; Max-Age=${maxAge}`;
}

export function readPatientCookie(request, config, name) {
  const prefix = `${name}=`;
  const cookies = (request.headers.cookie ?? '').split(';').map((cookie) => cookie.trim())
    .filter((cookie) => cookie.startsWith(prefix));
  if (cookies.length !== 1) {
    return null;
  }
  const value = cookies[0].slice(prefix.length);
  if (!/^[A-Za-z0-9_-]{39,3600}$/.test(value)) {
    return null;
  }
  try {
    const data = Buffer.from(value, 'base64url');
    if (data.toString('base64url') !== value) {
      return null;
    }
    const decipher = createDecipheriv('aes-256-gcm', cookieKey(config, name), data.subarray(0, 12));
    decipher.setAuthTag(data.subarray(12, 28));
    const state = JSON.parse(Buffer.concat([decipher.update(data.subarray(28)), decipher.final()]).toString('utf8'));
    return Number.isFinite(state.expiresAt) && state.expiresAt > Date.now() ? state : null;
  } catch {
    return null;
  }
}

export function clearPatientCookie(name) {
  return `${name}=; ${COOKIE_ATTRIBUTES}; Max-Age=0`;
}

export function clearPatientCookies(response) {
  response.setHeader('Set-Cookie', clearPatientCookie(SESSION_COOKIE));
}

export function serverFetch(config, url, options = {}) {
  return fetch(url, {
    ...options,
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(config.timeoutMs),
  });
}

export function logixApiFetch(config, path, { token, method = 'GET', body, accept = 'application/json' } = {}) {
  const headers = { Accept: accept, 'X-Token': config.apiToken };
  if (config.proxySecret) {
    headers['X-Proxy-Secret'] = config.proxySecret;
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  return serverFetch(config, `${config.baseUrl}/${path.replace(/^\/+/, '')}`, { method, headers, body });
}

export function logixFetch(config, path, options = {}) {
  return logixApiFetch(config, `PatientApp/${path}`, options);
}

export async function discardBody(response) {
  await response.body?.cancel();
}

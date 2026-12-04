import { randomBytes } from 'node:crypto';
import {
  SESSION_COOKIE, clearPatientCookies, createPatientCookie, discardBody,
  getPatientApiConfig, isSameOriginRequest, logixFetch, methodNotAllowed, patientApiUnavailable, sendJson,
} from '../_lib/patient-gateway.js';

export default async function handler(request, response) {
  if (request.method !== 'POST') {
    return methodNotAllowed(response, 'POST');
  }
  const config = getPatientApiConfig(request.localDevelopment);
  if (!config) {
    return patientApiUnavailable(response);
  }
  if (!isSameOriginRequest(request, config)) {
    return sendJson(response, 403, { error: 'INVALID_REQUEST_ORIGIN' });
  }
  clearPatientCookies(response);

  const patientCode = typeof request.body?.patientCode === 'string' ? request.body.patientCode.trim() : '';
  const password = typeof request.body?.password === 'string' ? request.body.password : '';
  if (!patientCode || patientCode.length > 128 || patientCode.includes('|') || !password || password.length > 256) {
    return sendJson(response, 400, { error: 'INVALID_CREDENTIALS_PAYLOAD' });
  }
  try {
    const upstream = await logixFetch(config, 'login', {
      method: 'POST',
      body: JSON.stringify({ Data: Buffer.from(`${patientCode}|${password}`, 'utf8').toString('base64') }),
    });
    if (!upstream.ok) {
      const reason = upstream.status === 401 ? (await upstream.text()).trim() : '';
      if (upstream.status !== 401) {
        await discardBody(upstream);
      }
      if (upstream.status === 401 && !/X-Token/i.test(reason)) {
        return sendJson(response, 401, { error: 'LOGIN_FAILED' });
      }
      if (upstream.status === 429) {
        return sendJson(response, 429, { error: 'RATE_LIMITED' });
      }
      return sendJson(response, 503, { error: 'PATIENT_API_UNAVAILABLE' });
    }
    const payload = await upstream.json();
    const { Token: token, ExpiresAtUtc, ANAG_ID: patientNumber } = payload;
    const now = Date.now();
    const expiresAt = Math.min(Date.parse(ExpiresAtUtc), now + 10 * 60_000);
    if (typeof token !== 'string' || !/^[!-~]{1,2000}$/.test(token) || !(expiresAt > now + 1_000)) {
      return sendJson(response, 503, { error: 'PATIENT_API_UNAVAILABLE' });
    }
    const sessionId = randomBytes(24).toString('base64url');
    const patientId = Number.isSafeInteger(patientNumber) && patientNumber > 0 ? String(patientNumber) : null;
    const given = typeof payload.NOME === 'string' ? payload.NOME.trim()
      : typeof payload.ANAG_NOME === 'string' ? payload.ANAG_NOME.trim() : '';
    const family = typeof payload.COGNOME === 'string' ? payload.COGNOME.trim()
      : typeof payload.ANAG_COGN === 'string' ? payload.ANAG_COGN.trim() : '';
    const patientName = [given, family].filter(Boolean).join(' ').slice(0, 120);
    response.setHeader('Set-Cookie', createPatientCookie(config, SESSION_COOKIE, { token, sessionId, patientId, patientName }, expiresAt));
    return sendJson(response, 200, { expiresInMs: expiresAt - now, sessionId });
  } catch {
    return sendJson(response, 503, { error: 'PATIENT_API_UNAVAILABLE' });
  }
}

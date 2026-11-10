import {
  callPatientApi,
  getPatientApiConfig,
  isSameOriginRequest,
  logAccess,
  methodNotAllowed,
  patientApiUnavailable,
  sendJson,
  sessionCookie,
} from '../_lib/patient-gateway.js';

export default async function handler(request, response) {
  if (request.method !== 'POST') {
    return methodNotAllowed(response, ['POST']);
  }

  if (!isSameOriginRequest(request)) {
    return sendJson(response, 403, { error: 'INVALID_REQUEST_ORIGIN' });
  }

  const patientCode = typeof request.body?.patientCode === 'string' ? request.body.patientCode.trim() : '';
  const password = typeof request.body?.password === 'string' ? request.body.password : '';
  if (!patientCode || !password) {
    return sendJson(response, 400, { error: 'INVALID_CREDENTIALS_PAYLOAD' });
  }

  const { baseUrl, loginPath, timeoutMs, sessionSecret } = getPatientApiConfig();
  if (!baseUrl || !sessionSecret) {
    return patientApiUnavailable(response);
  }

  try {
    const { response: upstream, payload } = await callPatientApi(`${baseUrl}${loginPath}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ patientCode, password }),
      timeoutMs,
    });

    if (!upstream.ok || typeof payload?.accessToken !== 'string') {
      logAccess('login', upstream.status);
      return sendJson(response, upstream.status === 401 ? 401 : 502, { error: 'LOGIN_FAILED' });
    }

    logAccess('login', 204);
    return response
      .status(204)
      .setHeader('Cache-Control', 'no-store, max-age=0')
      .setHeader('Set-Cookie', sessionCookie(payload.accessToken))
      .end();
  } catch {
    logAccess('login', 503);
    return sendJson(response, 503, { error: 'PATIENT_API_UNAVAILABLE' });
  }
}

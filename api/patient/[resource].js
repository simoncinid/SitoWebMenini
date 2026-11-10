import {
  callPatientApi,
  expiredSessionCookie,
  getPatientApiConfig,
  hasSessionCookie,
  isSameOriginRequest,
  logAccess,
  methodNotAllowed,
  patientApiUnavailable,
  readSessionCookie,
  sendJson,
} from '../_lib/patient-gateway.js';

const RESOURCE_METHODS = {
  portal: ['GET'],
  appointments: ['GET', 'PATCH'],
  documents: ['GET'],
  chat: ['GET', 'POST'],
};

export default async function handler(request, response) {
  const resource = Array.isArray(request.query.resource) ? request.query.resource[0] : request.query.resource;
  if (!resource || !(resource in RESOURCE_METHODS)) {
    return sendJson(response, 404, { error: 'RESOURCE_NOT_FOUND' });
  }

  const allowedMethods = RESOURCE_METHODS[resource];
  if (!allowedMethods.includes(request.method ?? '')) {
    return methodNotAllowed(response, allowedMethods);
  }

  if (request.method !== 'GET' && !isSameOriginRequest(request)) {
    return sendJson(response, 403, { error: 'INVALID_REQUEST_ORIGIN' });
  }

  if (!hasSessionCookie(request)) {
    return sendJson(response, 401, { error: 'SESSION_REQUIRED' });
  }

  const { baseUrl, timeoutMs, sessionSecret } = getPatientApiConfig();
  if (!baseUrl || !sessionSecret) {
    return patientApiUnavailable(response);
  }

  const sessionToken = readSessionCookie(request);
  if (!sessionToken) {
    return sendJson(response, 401, { error: 'SESSION_REQUIRED' }, { 'Set-Cookie': expiredSessionCookie() });
  }

  try {
    const { response: upstream, payload } = await callPatientApi(`${baseUrl}/patient/${resource}`, {
      method: request.method,
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${sessionToken}`,
        ...(request.method === 'GET' ? {} : { 'Content-Type': 'application/json' }),
      },
      ...(request.method === 'GET' ? {} : { body: JSON.stringify(request.body ?? {}) }),
      timeoutMs,
    });

    logAccess(resource, upstream.status);
    if (upstream.status === 401) {
      return sendJson(response, 401, { error: 'SESSION_EXPIRED' }, { 'Set-Cookie': expiredSessionCookie() });
    }
    if (!upstream.ok) {
      return sendJson(response, 502, { error: 'PATIENT_API_ERROR' });
    }
    return sendJson(response, 200, payload ?? {});
  } catch {
    logAccess(resource, 503);
    return sendJson(response, 503, { error: 'PATIENT_API_UNAVAILABLE' });
  }
}

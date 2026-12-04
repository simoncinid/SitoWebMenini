import {
  clearPatientCookies, getPatientApiConfig, isSameOriginRequest, methodNotAllowed,
  patientApiUnavailable, privateHeaders, sendJson,
} from '../_lib/patient-gateway.js';

export default function handler(request, response) {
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
  return privateHeaders(response).status(204).end();
}

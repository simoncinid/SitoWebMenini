import { expiredSessionCookie, isSameOriginRequest, methodNotAllowed, sendJson } from '../_lib/patient-gateway.js';

export default function handler(request, response) {
  if (request.method !== 'POST') {
    return methodNotAllowed(response, ['POST']);
  }

  if (!isSameOriginRequest(request)) {
    return sendJson(response, 403, { error: 'INVALID_REQUEST_ORIGIN' });
  }

  return response
    .status(204)
    .setHeader('Cache-Control', 'no-store, max-age=0')
    .setHeader('Set-Cookie', expiredSessionCookie())
    .end();
}

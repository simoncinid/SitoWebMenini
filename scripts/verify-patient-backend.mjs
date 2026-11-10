import loginHandler from '../api/patient/login.js';
import logoutHandler from '../api/patient/logout.js';
import resourceHandler from '../api/patient/[resource].js';
import { getPatientApiConfig, readSessionCookie, sessionCookie } from '../api/_lib/patient-gateway.js';

class MockResponse {
  statusCode = 200;
  headers = {};
  body = undefined;
  ended = false;

  status(statusCode) {
    this.statusCode = statusCode;
    return this;
  }

  setHeader(key, value) {
    this.headers[key] = value;
    return this;
  }

  json(payload) {
    this.body = payload;
    return this;
  }

  end() {
    this.ended = true;
    return this;
  }
}

const assert = (condition, message) => {
  if (!condition) {
    throw new Error(message);
  }
};

const originalBaseUrl = process.env.PATIENT_API_BASE_URL;
const originalSessionSecret = process.env.PATIENT_SESSION_SECRET;
const originalTimeoutMs = process.env.PATIENT_API_TIMEOUT_MS;
const originalFetch = globalThis.fetch;
delete process.env.PATIENT_API_BASE_URL;
process.env.PATIENT_SESSION_SECRET = 'test-session-secret-that-is-long-enough-for-encryption';

try {
  const loginResponse = new MockResponse();
  await loginHandler(
    {
      method: 'POST',
      body: { patientCode: 'TEST', password: 'not-a-real-password' },
      headers: { host: 'example.test', origin: 'https://example.test' },
    },
    loginResponse,
  );
  assert(loginResponse.statusCode === 503, 'Il login senza API configurata deve rispondere 503.');
  assert(loginResponse.body?.error === 'PATIENT_API_NOT_CONFIGURED', 'Codice errore login inatteso.');
  assert(loginResponse.headers['Cache-Control'] === 'no-store, max-age=0', 'Le risposte API non devono essere cacheabili.');

  const protectedResponse = new MockResponse();
  await resourceHandler({ method: 'GET', query: { resource: 'portal' }, headers: {} }, protectedResponse);
  assert(protectedResponse.statusCode === 401, 'Una rotta protetta senza sessione deve rispondere 401.');
  assert(protectedResponse.body?.error === 'SESSION_REQUIRED', 'Codice errore sessione inatteso.');

  const unknownResourceResponse = new MockResponse();
  await resourceHandler(
    { method: 'GET', query: { resource: 'unknown' }, headers: { cookie: 'menini_patient_session=test' } },
    unknownResourceResponse,
  );
  assert(unknownResourceResponse.statusCode === 404, 'Una risorsa non ammessa deve rispondere 404.');

  const wrongMethodResponse = new MockResponse();
  await resourceHandler(
    { method: 'POST', query: { resource: 'documents' }, headers: { host: 'example.test', origin: 'https://example.test' } },
    wrongMethodResponse,
  );
  assert(wrongMethodResponse.statusCode === 405, 'I documenti devono essere solo in lettura.');

  const crossOriginResponse = new MockResponse();
  await resourceHandler(
    { method: 'POST', query: { resource: 'chat' }, headers: { host: 'example.test', origin: 'https://other.test' } },
    crossOriginResponse,
  );
  assert(crossOriginResponse.statusCode === 403, 'Una scrittura cross-origin deve essere rifiutata.');

  const crossOriginLoginResponse = new MockResponse();
  await loginHandler(
    {
      method: 'POST',
      body: { patientCode: 'TEST', password: 'not-a-real-password' },
      headers: { host: 'example.test', origin: 'https://other.test' },
    },
    crossOriginLoginResponse,
  );
  assert(crossOriginLoginResponse.statusCode === 403, 'Un login cross-origin deve essere rifiutato.');

  const crossOriginLogoutResponse = new MockResponse();
  await logoutHandler(
    { method: 'POST', headers: { host: 'example.test', origin: 'https://other.test' } },
    crossOriginLogoutResponse,
  );
  assert(crossOriginLogoutResponse.statusCode === 403, 'Un logout cross-origin deve essere rifiutato.');

  process.env.PATIENT_API_BASE_URL = 'http://api.example.test';
  process.env.PATIENT_API_TIMEOUT_MS = 'not-a-number';
  const unsafeConfig = getPatientApiConfig();
  assert(!unsafeConfig.baseUrl, 'Un upstream HTTP non locale non deve essere accettato.');
  assert(unsafeConfig.timeoutMs === 8_000, 'Un timeout non valido deve usare il valore sicuro predefinito.');

  const upstreamToken = 'upstream-token-that-must-not-be-readable-in-the-cookie';
  const encryptedCookie = sessionCookie(upstreamToken);
  assert(!encryptedCookie.includes(upstreamToken), 'Il token upstream non deve comparire in chiaro nel cookie.');
  assert(
    readSessionCookie({ headers: { cookie: encryptedCookie } }) === upstreamToken,
    'Il BFF deve poter decifrare il token di sessione emesso.',
  );
  assert(
    readSessionCookie({ headers: { cookie: 'menini_patient_session=manomesso' } }) === null,
    'Un cookie di sessione manomesso deve essere rifiutato.',
  );

  process.env.PATIENT_API_BASE_URL = 'https://api.example.test';
  const upstreamRequests = [];
  globalThis.fetch = async (url, options) => {
    upstreamRequests.push({ url, options });
    const isLogin = url === 'https://api.example.test/auth/login';
    return {
      ok: true,
      status: 200,
      headers: { get: () => 'application/json' },
      json: async () => (isLogin ? { accessToken: upstreamToken } : { appointments: [] }),
    };
  };

  const configuredLoginResponse = new MockResponse();
  await loginHandler(
    {
      method: 'POST',
      body: { patientCode: 'P-001', password: 'not-logged-or-stored' },
      headers: { host: 'example.test', origin: 'https://example.test' },
    },
    configuredLoginResponse,
  );
  assert(configuredLoginResponse.statusCode === 204, 'Il login configurato deve completarsi senza esporre dati.');
  assert(
    !configuredLoginResponse.headers['Set-Cookie'].includes(upstreamToken),
    'La risposta di login non deve inviare il token upstream in chiaro.',
  );

  const configuredPortalResponse = new MockResponse();
  await resourceHandler(
    {
      method: 'GET',
      query: { resource: 'portal' },
      headers: { cookie: configuredLoginResponse.headers['Set-Cookie'] },
    },
    configuredPortalResponse,
  );
  assert(configuredPortalResponse.statusCode === 200, 'Il BFF deve inoltrare le letture con una sessione valida.');
  assert(configuredPortalResponse.body?.appointments?.length === 0, 'Il BFF deve restituire il payload upstream senza persisterlo.');
  assert(upstreamRequests.length === 2, 'Login e dashboard devono generare una chiamata upstream ciascuno.');
  assert(
    upstreamRequests[1].options.headers.Authorization === `Bearer ${upstreamToken}`,
    'Il token decifrato deve essere inviato solo dal BFF verso l’API upstream.',
  );

  console.log('Verifica BFF pazienti superata: configurazione assente, rotte protette e cookie cifrato verificati.');
} finally {
  if (originalBaseUrl === undefined) {
    delete process.env.PATIENT_API_BASE_URL;
  } else {
    process.env.PATIENT_API_BASE_URL = originalBaseUrl;
  }
  if (originalSessionSecret === undefined) {
    delete process.env.PATIENT_SESSION_SECRET;
  } else {
    process.env.PATIENT_SESSION_SECRET = originalSessionSecret;
  }
  if (originalTimeoutMs === undefined) {
    delete process.env.PATIENT_API_TIMEOUT_MS;
  } else {
    process.env.PATIENT_API_TIMEOUT_MS = originalTimeoutMs;
  }
  globalThis.fetch = originalFetch;
}

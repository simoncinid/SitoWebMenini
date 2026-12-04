import assert from 'node:assert/strict';
import { Writable } from 'node:stream';
import loginHandler from '../api/patient/login.js';
import logoutHandler from '../api/patient/logout.js';
import resourceHandler from '../api/patient/[resource].js';
import { SESSION_COOKIE, createPatientCookie, getPatientApiConfig, readPatientCookie } from '../api/_lib/patient-gateway.js';

class MockResponse extends Writable {
  statusCode = 200;
  headers = {};
  body = undefined;
  chunks = [];

  status(code) {
    this.statusCode = code;
    return this;
  }

  setHeader(name, value) {
    this.headers[name.toLowerCase()] = value;
    return this;
  }

  json(body) {
    this.body = body;
    this.end();
  }

  _write(chunk, _encoding, done) {
    this.chunks.push(chunk);
    done();
  }
}

const origin = 'https://example.test';
const input = { patientCode: 'paziente-test', password: 'password-test' };
const bearer = 'token-logix-test';
const firstDocument = { DOCU_ID: 123, FATT_NUME_COMPLETO: 'A-1', FATT_DATA: '2026-01-01T10:00:00', FATT_PDF: true, FATT_EURO_TOTA: 500 };
const info = { type: 'invoice', id: firstDocument.DOCU_ID };
const mockPdf = '%PDF-1.7\nTest\n%%EOF';
const realFetch = globalThis.fetch;
const calls = [];
let pdfResponse = () => new Response(mockPdf, { headers: { 'Content-Type': 'application/pdf' } });
let loginAccepted = true;

async function invoke(handler, { method = 'GET', requestOrigin = origin, resource, body, cookie, sessionId } = {}) {
  const response = new MockResponse();
  await handler({
    method,
    body,
    query: { resource },
    headers: { origin: requestOrigin, cookie, 'x-patient-session': sessionId },
  }, response);
  assert.match(response.headers['cache-control'], /no-store/);
  return response;
}

try {
  delete process.env.LOGIX_API_TOKEN;
  assert.equal((await invoke(loginHandler, { method: 'POST', body: input })).statusCode, 503);
  const proxySecret = 'proxy-secret-of-at-least-32-characters';
  Object.assign(process.env, {
    LOGIX_API_TOKEN: 'test-app-key',
    PATIENT_SESSION_SECRET: 'test-secret-of-at-least-32-characters',
    PATIENT_API_BASE_URL: 'https://logix.example.test/api',
    PATIENT_SITE_ORIGIN: origin,
  });
  delete process.env.PATIENT_API_PROXY_SECRET;
  assert.equal(getPatientApiConfig({ env: { ...process.env, PATIENT_API_PROXY_SECRET: 'too-short' } }), null);
  process.env.PATIENT_API_PROXY_SECRET = proxySecret;

  globalThis.fetch = async (url, options) => {
    const route = url.split('/PatientApp/')[1];
    calls.push(route);
    assert.equal(options.headers['X-Token'], 'test-app-key');
    assert.equal(options.headers['X-Proxy-Secret'], proxySecret);
    assert.equal(options.redirect, 'error');
    assert.equal(options.cache, 'no-store');

    if (route === 'login') {
      const { Data } = JSON.parse(options.body);
      assert.equal(Buffer.from(Data, 'base64').toString(), `${input.patientCode}|${input.password}`);
      return loginAccepted
        ? Response.json({ Token: bearer, ExpiresAtUtc: new Date(Date.now() + 60_000).toISOString() })
        : new Response(null, { status: 401 });
    }
    assert.equal(options.headers.Authorization, `Bearer ${bearer}`);
    if (route === 'appointments') {
      assert.equal(options.method, 'GET');
      return Response.json([
        { PREN_ID: 456, PREN_DATA: '2026-12-01T00:00:00Z', PREN_DATA_INIZ: '2026-12-01T10:15:00Z',
          PREN_DATA_FINE: '2026-12-01T11:00:00Z', PREN_CONF: false, PREN_STATO: 1,
          TIPO_PREN_DESC: ' Visita ', MEDI_CONO: null, SALA_CODI: 'internal' },
        { PREN_ID: 457 },
      ]);
    }
    if (route === 'invoices') return Response.json([firstDocument]);
    if (route === 'quotes' || route === 'health-certificates') return Response.json([]);
    if (route === 'documents/invoice/123') return pdfResponse();
    throw new Error('Rotta upstream inattesa');
  };

  assert.equal((await invoke(loginHandler, { method: 'POST', requestOrigin: 'https://other.test', body: input })).statusCode, 403);
  assert.equal((await invoke(resourceHandler, { resource: 'documents' })).statusCode, 401);
  assert.equal((await invoke(resourceHandler, { resource: 'appointments' })).statusCode, 401);
  assert.equal((await invoke(resourceHandler, { resource: 'appointments', method: 'PATCH' })).statusCode, 405);
  assert.equal((await invoke(resourceHandler, { resource: 'constructor' })).statusCode, 404);
  assert.equal((await invoke(resourceHandler, { resource: 'pdf' })).statusCode, 405);
  assert.equal(calls.length, 0);

  loginAccepted = false;
  const rejected = await invoke(loginHandler, { method: 'POST', body: input });
  assert.equal(rejected.statusCode, 401);
  assert.match(rejected.headers['set-cookie'], /Max-Age=0/);
  loginAccepted = true;

  const login = await invoke(loginHandler, { method: 'POST', body: input });
  const cookie = login.headers['set-cookie'].split(';')[0];
  const options = { cookie, sessionId: login.body.sessionId };
  assert.equal(login.statusCode, 200);
  assert.ok(login.body.expiresInMs <= 60_000);
  assert.match(login.headers['set-cookie'], /HttpOnly; Secure; SameSite=Strict/);
  assert.doesNotMatch(login.headers['set-cookie'], new RegExp(bearer));
  assert.doesNotMatch(JSON.stringify(login.body), new RegExp(bearer));

  const config = getPatientApiConfig();
  assert.equal(readPatientCookie({ headers: { cookie: `${cookie}x` } }, config, SESSION_COOKIE), null);
  const expiresAt = Date.now() + 10_000;
  const fresh = createPatientCookie(config, SESSION_COOKIE, { token: bearer }, expiresAt).split(';')[0];
  const realNow = Date.now;
  try {
    Date.now = () => expiresAt;
    assert.equal(readPatientCookie({ headers: { cookie: fresh } }, config, SESSION_COOKIE), null);
  } finally {
    Date.now = realNow;
  }

  assert.equal((await invoke(resourceHandler, { resource: 'documents', cookie })).statusCode, 401);
  assert.equal((await invoke(resourceHandler, { ...options, sessionId: 'another-tab', resource: 'documents' })).statusCode, 401);
  assert.equal((await invoke(resourceHandler, { ...options, requestOrigin: 'https://other.test', resource: 'documents' })).statusCode, 403);
  assert.equal((await invoke(resourceHandler, { ...options, requestOrigin: 'https://other.test', resource: 'pdf', method: 'POST', body: info })).statusCode, 403);
  const documents = await invoke(resourceHandler, { ...options, resource: 'documents' });
  assert.deepEqual(documents.body.documents, [
    { id: 123, type: 'invoice', category: 'Fatture', title: 'Fattura A-1', date: '2026-01-01', hasPdf: true },
  ]);

  const appointments = await invoke(resourceHandler, { ...options, resource: 'appointments' });
  assert.equal(appointments.statusCode, 200);
  assert.deepEqual(appointments.body.appointments, [
    { id: 456, date: '2026-12-01', startsAt: '10:15', endsAt: '11:00', confirmed: false, treatment: 'Visita', doctor: null },
  ]);

  const pdfOptions = { ...options, method: 'POST', resource: 'pdf', body: info };
  const outside = await invoke(resourceHandler, { ...pdfOptions, body: { ...info, id: 456 } });
  assert.equal(outside.statusCode, 404);
  assert.ok(!calls.includes('documents/invoice/456'));

  const pdf = await invoke(resourceHandler, pdfOptions);
  assert.equal(pdf.statusCode, 200);
  assert.equal(pdf.headers['content-type'], 'application/pdf');
  assert.equal(pdf.headers['vercel-cdn-cache-control'], 'no-store');
  assert.equal(Buffer.concat(pdf.chunks).toString(), mockPdf);

  pdfResponse = () => new Response(null, { status: 406 });
  assert.equal((await invoke(resourceHandler, pdfOptions)).body.error, 'PDF_UNAVAILABLE');
  pdfResponse = () => new Response('<html>', { headers: { 'Content-Type': 'application/pdf' } });
  assert.equal((await invoke(resourceHandler, pdfOptions)).body.error, 'PDF_UNAVAILABLE');
  pdfResponse = () => new Response(null, { status: 401 });
  const expired = await invoke(resourceHandler, pdfOptions);
  assert.equal(expired.statusCode, 401);
  assert.match(expired.headers['set-cookie'], /Max-Age=0/);

  const logout = await invoke(logoutHandler, { ...options, method: 'POST' });
  assert.equal(logout.statusCode, 204);
  assert.match(logout.headers['set-cookie'], /Max-Age=0/);
  assert.equal((await invoke(logoutHandler, { method: 'POST', requestOrigin: 'https://other.test' })).statusCode, 403);
  console.log('Verifica Logix superata: login, scadenza, isolamento di visite e documenti, streaming PDF e logout.');
} finally {
  globalThis.fetch = realFetch;
}

import { pipeline } from 'node:stream/promises';
import {
  SESSION_COOKIE, clearPatientCookies, discardBody, getPatientApiConfig, isFirstPartyRead, isSameOriginRequest,
  logixFetch, methodNotAllowed, patientApiUnavailable, privateHeaders, readPatientCookie, sendJson,
} from '../_lib/patient-gateway.js';

import { servePatientChat } from '../_lib/patient-chat.js';

const METHODS = new Map([['documents', ['GET']], ['pdf', ['POST']], ['appointments', ['GET']], ['chat', ['GET', 'POST']]]);
const DOCUMENT_TYPES = new Map([
  ['invoice', { route: 'invoices', category: 'Fatture', title: 'Fattura', label: 'FATT_NUME_COMPLETO', date: 'FATT_DATA', pdf: 'FATT_PDF' }],
  ['quote', { route: 'quotes', category: 'Preventivi', title: 'Preventivo', label: 'PREV_SIGL', date: 'PREV_DATA', pdf: 'PREV_PDF' }],
  ['health-certificate', { route: 'health-certificates', category: 'Certificati sanitari', title: 'Certificato sanitario', label: 'PREV_SIGL', date: 'PREV_DATA' }],
]);
const MAX_PDF_BYTES = 32 * 1024 * 1024;

class UpstreamError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

async function getPatientList(config, token, route, errorCode) {
  const upstream = await logixFetch(config, route, { token });
  if (!upstream.ok) {
    await discardBody(upstream);
    if (upstream.status === 401) {
      throw new UpstreamError(401, 'SESSION_EXPIRED');
    }
    throw new UpstreamError(502, errorCode);
  }
  const rows = await upstream.json();
  if (!Array.isArray(rows)) {
    throw new UpstreamError(502, errorCode);
  }
  return rows;
}

function logixDate(value) {
  const date = typeof value === 'string' ? value.match(/^\d{4}-\d{2}-\d{2}(?=T|$)/)?.[0] : null;
  return date && Number.isFinite(Date.parse(date)) ? date : null;
}

function logixTime(value) {
  // Keep the clinic clock shown by Logix, as in the studio's appointment reminders.
  return typeof value === 'string' ? value.match(/T((?:[01]\d|2[0-3]):[0-5]\d)(?=[:.+Z-]|$)/)?.[1] ?? null : null;
}

async function listAppointments(config, token) {
  const rows = await getPatientList(config, token, 'appointments', 'APPOINTMENTS_UNAVAILABLE');
  return rows.flatMap((row) => {
    if (!Number.isSafeInteger(row?.PREN_ID) || row.PREN_ID <= 0) return [];
    const date = logixDate(row.PREN_DATA) ?? logixDate(row.PREN_DATA_INIZ);
    if (!date) return [];
    return [{
      id: row.PREN_ID,
      date,
      startsAt: logixTime(row.PREN_DATA_INIZ),
      endsAt: logixTime(row.PREN_DATA_FINE),
      confirmed: row.PREN_CONF === true,
      doctor: typeof row.MEDI_CONO === 'string' ? row.MEDI_CONO.trim().slice(0, 120) || null : null,
      treatment: typeof row.TIPO_PREN_DESC === 'string' ? row.TIPO_PREN_DESC.trim().slice(0, 120) || null : null,
    }];
  });
}

async function getDocumentList(config, token, type, fields) {
  const rows = await getPatientList(config, token, fields.route, 'DOCUMENTS_UNAVAILABLE');
  return rows.filter((row) => Number.isSafeInteger(row?.DOCU_ID) && row.DOCU_ID > 0).map((row) => {
    const reference = typeof row[fields.label] === 'string' ? row[fields.label].trim().slice(0, 100) : '';
    return {
      id: row.DOCU_ID,
      type,
      category: fields.category,
      title: reference ? `${fields.title} ${reference}` : fields.title,
      date: logixDate(row[fields.date]),
      hasPdf: !fields.pdf || row[fields.pdf] === true,
    };
  });
}

async function servePdf(config, token, request, response) {
  const { type, id } = request.body ?? {};
  const fields = DOCUMENT_TYPES.get(type);
  if (!fields || !Number.isSafeInteger(id) || id <= 0) {
    return sendJson(response, 400, { error: 'INVALID_DOCUMENT' });
  }
  const ownDocuments = await getDocumentList(config, token, type, fields);
  if (!ownDocuments.some((document) => document.id === id && document.hasPdf)) {
    return sendJson(response, 404, { error: 'PDF_NOT_AVAILABLE' });
  }

  const upstream = await logixFetch(config, `documents/${type}/${id}`, { token, accept: 'application/pdf, */*;q=0.5' });
  if (!upstream.ok) {
    await discardBody(upstream);
    if (upstream.status === 401) {
      throw new UpstreamError(401, 'SESSION_EXPIRED');
    }
    if (upstream.status === 404) {
      return sendJson(response, 404, { error: 'PDF_NOT_AVAILABLE' });
    }
    return sendJson(response, 502, { error: 'PDF_UNAVAILABLE' });
  }

  const mime = upstream.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase();
  if (!upstream.body || !['application/pdf', 'application/octet-stream'].includes(mime)
      || Number(upstream.headers.get('content-length')) > MAX_PDF_BYTES) {
    await discardBody(upstream);
    return sendJson(response, 502, { error: 'PDF_UNAVAILABLE' });
  }

  const reader = upstream.body.getReader();
  try {
    const head = [];
    let bytes = 0;
    while (bytes < 5) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      head.push(Buffer.from(value));
      bytes += value.byteLength;
    }
    if (bytes > MAX_PDF_BYTES || Buffer.concat(head, bytes).toString('ascii', 0, 5) !== '%PDF-') {
      return sendJson(response, 502, { error: 'PDF_UNAVAILABLE' });
    }
    privateHeaders(response).status(200)
      .setHeader('Content-Type', 'application/pdf')
      .setHeader('Content-Security-Policy', "sandbox; default-src 'none'; frame-ancestors 'none'");

    async function* chunks() {
      yield* head;
      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          return;
        }
        bytes += value.byteLength;
        if (bytes > MAX_PDF_BYTES) {
          throw new Error('PDF exceeds transfer limit');
        }
        yield value;
      }
    }
    await pipeline(chunks(), response);
  } finally {
    await reader.cancel().catch(() => {});
  }
}

export default async function handler(request, response) {
  const resource = request.query?.resource;
  const allowed = METHODS.get(resource);
  if (!allowed) {
    return sendJson(response, 404, { error: 'RESOURCE_NOT_FOUND' });
  }
  if (!allowed.includes(request.method)) {
    return methodNotAllowed(response, allowed.join(', '));
  }
  const config = getPatientApiConfig(request.localDevelopment);
  if (!config) {
    return patientApiUnavailable(response);
  }
  const firstParty = request.method === 'POST' ? isSameOriginRequest(request, config) : isFirstPartyRead(request, config);
  if (!firstParty) {
    return sendJson(response, 403, { error: 'INVALID_REQUEST_ORIGIN' });
  }
  const session = readPatientCookie(request, config, SESSION_COOKIE);
  if (!session || typeof session.sessionId !== 'string' || request.headers['x-patient-session'] !== session.sessionId) {
    return sendJson(response, 401, { error: 'SESSION_REQUIRED' });
  }

  if (resource === 'chat') return servePatientChat(request, response, session);

  try {
    if (resource === 'pdf') {
      return await servePdf(config, session.token, request, response);
    }
    if (resource === 'appointments') {
      return sendJson(response, 200, { appointments: await listAppointments(config, session.token) });
    }
    const groups = await Promise.all(Array.from(DOCUMENT_TYPES, ([type, fields]) =>
      getDocumentList(config, session.token, type, fields),
    ));
    const documents = groups.flat().sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
    return sendJson(response, 200, { documents });
  } catch (error) {
    if (response.headersSent || response.destroyed) {
      response.destroy();
      return;
    }
    if (error instanceof UpstreamError) {
      if (error.status === 401) {
        clearPatientCookies(response);
      }
      return sendJson(response, error.status, { error: error.code });
    }
    const errors = { pdf: 'PDF_UNAVAILABLE', appointments: 'APPOINTMENTS_UNAVAILABLE', documents: 'DOCUMENTS_UNAVAILABLE' };
    return sendJson(response, 503, { error: errors[resource] });
  }
}

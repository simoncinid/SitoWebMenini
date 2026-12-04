export class PatientApiError extends Error {
  constructor(readonly code: string, readonly status: number) {
    super(code);
  }
}

export type PatientDocument = {
  readonly id: number;
  readonly type: 'invoice' | 'quote' | 'health-certificate';
  readonly category: string;
  readonly title: string;
  readonly date: string | null;
  readonly hasPdf: boolean;
};

export type PatientAppointment = {
  readonly id: number;
  readonly date: string;
  readonly startsAt: string | null;
  readonly endsAt: string | null;
  readonly confirmed: boolean;
  readonly doctor: string | null;
  readonly treatment: string | null;
};

async function request(path: string, init: RequestInit = {}) {
  let response: Response;
  try {
    response = await fetch(`/api/patient/${path}`, {
      ...init,
      credentials: 'same-origin',
      cache: 'no-store',
      redirect: 'error',
      headers: { Accept: 'application/json', ...init.headers },
    });
  } catch (error) {
    if (init.signal?.aborted) throw error;
    throw new PatientApiError('PATIENT_API_UNAVAILABLE', 503);
  }
  if (response.ok) return response;

  const body = await response.json().catch(() => null);
  throw new PatientApiError(typeof body?.error === 'string' ? body.error : 'UNKNOWN_ERROR', response.status);
}

function post(body: object): RequestInit {
  return {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  };
}

export async function loginPatient(patientCode: string, password: string): Promise<{ expiresInMs: number; sessionId: string }> {
  const response = await request('login', post({ patientCode, password }));
  return response.json();
}

export async function logoutPatient() {
  await request('logout', { method: 'POST' });
}

export async function getPatientAppointments(sessionId: string, signal: AbortSignal): Promise<{ appointments: PatientAppointment[] }> {
  const response = await request('appointments', { signal, headers: { 'X-Patient-Session': sessionId } });
  return response.json();
}

export async function getPatientDocuments(sessionId: string, signal: AbortSignal): Promise<{ documents: PatientDocument[] }> {
  const response = await request('documents', { signal, headers: { 'X-Patient-Session': sessionId } });
  return response.json();
}

export async function getPatientPdf(document: PatientDocument, sessionId: string, signal: AbortSignal) {
  const options = post({ type: document.type, id: document.id });
  const response = await request('pdf', {
    ...options,
    headers: { ...options.headers, 'X-Patient-Session': sessionId },
    signal,
  });
  if (response.headers.get('Content-Type')?.split(';')[0] !== 'application/pdf') {
    throw new PatientApiError('PDF_UNAVAILABLE', 502);
  }
  return new Uint8Array(await response.arrayBuffer());
}

export type PatientApiErrorCode =
  | 'LOGIN_FAILED'
  | 'PATIENT_API_NOT_CONFIGURED'
  | 'PATIENT_API_UNAVAILABLE'
  | 'SESSION_EXPIRED'
  | 'UNKNOWN_ERROR';

export class PatientApiError extends Error {
  constructor(
    readonly code: PatientApiErrorCode,
    readonly status: number,
  ) {
    super(code);
  }
}

async function request(path: string, init: RequestInit = {}) {
  let response: Response;
  try {
    response = await fetch(path, {
      credentials: 'same-origin',
      ...init,
      headers: { Accept: 'application/json', ...init.headers },
    });
  } catch {
    throw new PatientApiError('PATIENT_API_UNAVAILABLE', 503);
  }

  if (response.ok) {
    return response;
  }

  const body = await response.json().catch(() => null);
  const code = typeof body?.error === 'string' ? body.error : 'UNKNOWN_ERROR';
  throw new PatientApiError(code as PatientApiErrorCode, response.status);
}

export async function loginPatient(patientCode: string, password: string) {
  await request('/api/patient/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ patientCode, password }),
  });
}

export async function logoutPatient() {
  await request('/api/patient/logout', { method: 'POST' });
}

export async function getPatientPortal() {
  const response = await request('/api/patient/portal');
  return response.json().catch(() => ({}));
}

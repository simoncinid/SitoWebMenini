import { timingSafeEqual } from 'node:crypto';
import { getPatientApiConfig, methodNotAllowed, sendJson } from '../_lib/patient-gateway.js';
import { ChatError } from '../_lib/chat-db.js';
import { createLogixChatStore } from '../_lib/logix-chat-store.js';

const DEFAULT_RETENTION_DAYS = 60;

function isAuthorizedCron(request, secret) {
  if (typeof secret !== 'string' || secret.length < 16) return false;
  const header = request.headers.authorization;
  if (typeof header !== 'string' || !header.startsWith('Bearer ')) return false;
  const received = Buffer.from(header.slice(7));
  const expected = Buffer.from(secret);
  return received.length === expected.length && timingSafeEqual(received, expected);
}

export function resolveRetentionDays(env = process.env) {
  const raw = env.CHAT_RETENTION_DAYS;
  if (raw === undefined || raw === '') return DEFAULT_RETENTION_DAYS;
  const parsed = Number(raw);
  return /^\d{1,5}$/.test(String(raw)) && parsed > 0 ? parsed : null;
}

export default async function handler(request, response) {
  if (request.method !== 'GET' && request.method !== 'POST') {
    return methodNotAllowed(response, 'GET, POST');
  }
  const env = request.localDevelopment?.env ?? process.env;
  if (!isAuthorizedCron(request, env.CRON_SECRET)) {
    return sendJson(response, 401, { error: 'CRON_UNAUTHORIZED' });
  }
  const config = getPatientApiConfig(request.localDevelopment ?? { env });
  const days = resolveRetentionDays(env);
  if (!config || !days) {
    return sendJson(response, 503, { error: 'CHAT_NOT_CONFIGURED' });
  }
  const store = createLogixChatStore(config);
  try {
    const result = await store.purgeOldThreads(days);
    return sendJson(response, 200, { ok: true, days, result });
  } catch (error) {
    return error instanceof ChatError
      ? sendJson(response, error.status, { error: error.code })
      : sendJson(response, 503, { error: 'CHAT_UNAVAILABLE' });
  }
}

import { sendJson } from './patient-gateway.js';
import { ChatError, chatDatabase } from './chat-db.js';
import { getConversation, isChatId, submitPatientMessage } from './chat-service.js';

export async function servePatientChat(request, response, session) {
  const env = request.localDevelopment?.env ?? process.env;
  const db = chatDatabase(env);
  if (!db) return sendJson(response, 503, { error: 'CHAT_NOT_CONFIGURED' });
  // The identity comes from the authenticated Logix session.
  if (!isChatId(session.patientId)) return sendJson(response, 401, { error: 'SESSION_REQUIRED' });
  try {
    const chat = request.method === 'GET'
      ? await getConversation(db, session.patientId, request.query.before)
      : await submitPatientMessage(db, env, session.patientId, request.body, session.patientName);
    return sendJson(response, 200, chat);
  } catch (error) {
    return error instanceof ChatError
      ? sendJson(response, error.status, { error: error.code })
      : sendJson(response, 503, { error: 'CHAT_UNAVAILABLE' });
  }
}

import { getPatientApiConfig, sendJson } from './patient-gateway.js';
import { ChatError } from './chat-db.js';
import { createLogixChatStore } from './logix-chat-store.js';
import { getConversation, isChatId, submitPatientMessage } from './chat-service.js';

export async function servePatientChat(request, response, session) {
  const env = request.localDevelopment?.env ?? process.env;
  const config = getPatientApiConfig(request.localDevelopment);
  if (!config) return sendJson(response, 503, { error: 'CHAT_NOT_CONFIGURED' });
  // The identity comes from the authenticated Logix session.
  if (!isChatId(session.patientId)) return sendJson(response, 401, { error: 'SESSION_REQUIRED' });
  const store = createLogixChatStore(config);
  try {
    const chat = request.method === 'GET'
      ? await getConversation(store, session.patientId, request.query.before)
      : await submitPatientMessage(store, env, session.patientId, request.body);
    return sendJson(response, 200, chat);
  } catch (error) {
    return error instanceof ChatError
      ? sendJson(response, error.status, { error: error.code })
      : sendJson(response, 503, { error: 'CHAT_UNAVAILABLE' });
  }
}

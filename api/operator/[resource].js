import { clearPatientCookie, getPatientApiConfig, isFirstPartyRead, isSameOriginRequest, methodNotAllowed, sendJson } from '../_lib/patient-gateway.js';
import { ChatError } from '../_lib/chat-db.js';
import { createLogixChatStore } from '../_lib/logix-chat-store.js';
import { endOperatorSession, getOperator, operatorLogin, OPERATOR_COOKIE } from '../_lib/operator-auth.js';
import { getConversation, getKnowledge, listConversations, saveKnowledge, submitOperatorMessage } from '../_lib/chat-service.js';
import { assistantReply, needsOperator } from '../_lib/chat-ai.js';

const methods = new Map([
  ['login', ['POST']], ['logout', ['POST']], ['session', ['GET']], ['inbox', ['GET']],
  ['thread', ['POST']], ['chat', ['POST']], ['knowledge', ['GET', 'PUT']], ['assistant-preview', ['POST']],
]);

export default async function handler(request, response) {
  const resource = request.query?.resource;
  const allowed = methods.get(resource);
  if (!allowed) return sendJson(response, 404, { error: 'RESOURCE_NOT_FOUND' });
  if (!allowed.includes(request.method)) return methodNotAllowed(response, allowed.join(', '));

  const env = request.localDevelopment?.env ?? process.env;
  const config = getPatientApiConfig(request.localDevelopment);
  if (!config) return sendJson(response, 503, { error: 'CHAT_NOT_CONFIGURED' });
  const firstParty = request.method === 'GET' ? isFirstPartyRead(request, config) : isSameOriginRequest(request, config);
  if (!firstParty) return sendJson(response, 403, { error: 'INVALID_REQUEST_ORIGIN' });

  const store = createLogixChatStore(config);
  try {
    if (resource === 'login') {
      const { cookie, ...session } = await operatorLogin(store, config, env, request.body);
      response.setHeader('Set-Cookie', cookie);
      return sendJson(response, 200, session);
    }
    if (resource === 'logout') {
      response.setHeader('Set-Cookie', clearPatientCookie(OPERATOR_COOKIE));
      await endOperatorSession(store, config, request);
      return sendJson(response, 200, { ok: true });
    }
    const operator = await getOperator(store, config, request);
    if (!operator) return sendJson(response, 401, { error: 'OPERATOR_SESSION_REQUIRED' });
    if (resource === 'session') return sendJson(response, 200, operator);
    if (resource === 'assistant-preview') {
      const text = typeof request.body?.text === 'string' ? request.body.text.trim() : '';
      if (!text || text.length > 650 || needsOperator(text)) return sendJson(response, 400, { error: 'INVALID_MESSAGE' });
      return sendJson(response, 200, { answer: await assistantReply(env, await getKnowledge(store, env), text) });
    }
    if (resource === 'knowledge') {
      const knowledge = request.method === 'GET'
        ? await getKnowledge(store, env) : await saveKnowledge(store, env, operator.username, request.body);
      return sendJson(response, 200, { ...knowledge, openaiConfigured: Boolean(env.OPENAI_API_KEY) });
    }
    if (resource === 'inbox') {
      const raw = request.query.offset ?? '0';
      const offset = typeof raw === 'string' && /^\d{1,6}$/.test(raw) ? Number(raw) : NaN;
      return sendJson(response, 200, await listConversations(store, offset));
    }
    const patientId = request.body?.patientId;
    const chat = resource === 'thread'
      ? await getConversation(store, patientId, request.body?.before)
      : await submitOperatorMessage(store, patientId, operator.username, request.body);
    return sendJson(response, 200, chat);
  } catch (error) {
    return error instanceof ChatError
      ? sendJson(response, error.status, { error: error.code })
      : sendJson(response, 503, { error: 'CHAT_UNAVAILABLE' });
  }
}

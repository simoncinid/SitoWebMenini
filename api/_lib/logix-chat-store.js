import { ChatError } from './chat-db.js';
import { discardBody, logixApiFetch } from './patient-gateway.js';

async function readJson(response) {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export function createLogixChatStore(config) {
  async function call(path, { method = 'GET', body, allow = [] } = {}) {
    let response;
    try {
      response = await logixApiFetch(config, path, {
        method,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
    } catch {
      throw new ChatError(503, 'CHAT_UNAVAILABLE');
    }

    if (response.status === 204) {
      await discardBody(response);
      return { status: 204, data: null };
    }
    if (response.ok || allow.includes(response.status)) {
      return { status: response.status, data: await readJson(response) };
    }
    await discardBody(response);
    if (response.status === 400) throw new ChatError(400, 'INVALID_CHAT');
    throw new ChatError(503, 'CHAT_UNAVAILABLE');
  }

  return {
    async getOperator(username) {
      const res = await call(`Operators/${encodeURIComponent(username)}`, { allow: [404] });
      return res.status === 404 ? null : res.data;
    },
    async createOperator(dto) {
      return call('Operators', { method: 'POST', body: dto, allow: [409] });
    },
    async updateOperator(username, dto) {
      const res = await call(`Operators/${encodeURIComponent(username)}`, { method: 'PUT', body: dto });
      return res.data;
    },
    async listOperatorSessions() {
      const res = await call('OperatorSessions');
      return Array.isArray(res.data) ? res.data : [];
    },
    async getOperatorSession(tokenHash) {
      const res = await call(`OperatorSessions/${encodeURIComponent(tokenHash)}`, { allow: [404] });
      return res.status === 404 ? null : res.data;
    },
    async createOperatorSession(dto) {
      const res = await call('OperatorSessions', { method: 'POST', body: dto });
      return res.data;
    },
    async deleteOperatorSession(tokenHash) {
      await call(`OperatorSessions/${encodeURIComponent(tokenHash)}`, { method: 'DELETE', allow: [404] });
    },
    async listThreads() {
      const res = await call('ChatThreads');
      return Array.isArray(res.data) ? res.data : [];
    },
    async getThread(patientId) {
      const res = await call(`ChatThreads/${encodeURIComponent(patientId)}`, { allow: [404] });
      return res.status === 404 ? null : res.data;
    },
    async createThread(dto) {
      return call('ChatThreads', { method: 'POST', body: dto, allow: [409] });
    },
    async updateThread(patientId, dto) {
      const res = await call(`ChatThreads/${encodeURIComponent(patientId)}`, { method: 'PUT', body: dto, allow: [404] });
      return res.status === 404 ? null : res.data;
    },
    async purgeOldThreads(days) {
      const res = await call(`ChatThreads/older-than/${encodeURIComponent(days)}`, { method: 'DELETE' });
      return res.data;
    },
    async listMessages() {
      const res = await call('ChatMessages');
      return Array.isArray(res.data) ? res.data : [];
    },
    async createMessage(dto) {
      return call('ChatMessages', { method: 'POST', body: dto, allow: [409] });
    },
    async getKnowledge() {
      const res = await call('ChatKnowledge/true', { allow: [404] });
      return res.status === 404 ? null : res.data;
    },
    async createKnowledge(dto) {
      return call('ChatKnowledge', { method: 'POST', body: dto, allow: [409] });
    },
    async updateKnowledge(dto) {
      return call('ChatKnowledge/true', { method: 'PUT', body: dto, allow: [404, 409] });
    },
    async createKnowledgeLog(dto) {
      return call('ChatKnowledgeLog', { method: 'POST', body: dto });
    },
  };
}

import { ChatError } from './chat-db.js';
import { assistantConfigured, assistantReply, clarification, courtesyReply, defaultAssistantPrompt, isTimeFollowUp, knownServiceReply, mayAskAssistant, needsOperator, openingHoursQuestion, operatorNotice } from './chat-ai.js';

const PAGE_SIZE = 60;
const defaultState = 'assistant';
const PROCESSING_WINDOW_MS = 25_000;
const knowledgeHeader = 'menini-knowledge-v1\n';

function readKnowledge(body = '') {
  if (body.startsWith(knowledgeHeader)) {
    try {
      const saved = JSON.parse(body.slice(knowledgeHeader.length));
      if (typeof saved.text === 'string' && typeof saved.prompt === 'string') {
        return { body: saved.text, prompt: saved.prompt || defaultAssistantPrompt };
      }
    } catch { /* Older records contain plain text. */ }
  }
  return { body, prompt: defaultAssistantPrompt };
}
const idPattern = /^[1-9][0-9]{0,15}$/;
export const isChatId = (value) => typeof value === 'string' && idPattern.test(value) && Number.isSafeInteger(Number(value));
const isRequestId = (value) => typeof value === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);

function messageInput(body) {
  const text = typeof body?.text === 'string' ? body.text.trim() : '';
  if (!text || text.length > 3000 || text.includes('\0') || !isRequestId(body?.requestId)) {
    throw new ChatError(400, 'INVALID_MESSAGE');
  }
  return [text, body.requestId.toLowerCase()];
}

function isExpiredProcessing(thread) {
  if (!thread || thread.State !== 'processing' || !thread.PendingUntil) return false;
  const until = Date.parse(thread.PendingUntil);
  return Number.isFinite(until) && until <= Date.now();
}

async function setState(store, patientId, state, pendingMessage = null) {
  const isProcessing = state === 'processing' && pendingMessage !== null;
  return store.updateThread(patientId, {
    State: state,
    PendingMessage: isProcessing ? Number(pendingMessage) : null,
    PendingUntil: isProcessing ? new Date(Date.now() + PROCESSING_WINDOW_MS).toISOString() : null,
  });
}

async function writeAssistantMessage(store, patientId, text) {
  await store.createMessage({
    PatientId: Number(patientId),
    Author: 'assistant',
    OperatorName: null,
    Body: text,
    RequestId: null,
  });
}

async function handoff(store, patientId) {
  await writeAssistantMessage(store, patientId, operatorNotice);
  await setState(store, patientId, 'waiting');
}

async function settleThreadIfExpired(store, thread) {
  if (!isExpiredProcessing(thread)) return thread;
  const updated = await setState(store, String(thread.PatientId), 'waiting');
  await writeAssistantMessage(store, String(thread.PatientId), operatorNotice);
  return updated ?? { ...thread, State: 'waiting', PendingMessage: null, PendingUntil: null };
}

function mapMessage(row) {
  return {
    id: String(row.Id),
    author: row.Author,
    text: row.Body ?? '',
    createdAt: row.CreatedAt,
  };
}

function messagesForPatient(allMessages, patientId) {
  return allMessages
    .filter(m => String(m.PatientId) === patientId)
    .sort((a, b) => Number(b.Id) - Number(a.Id));
}

export async function getConversation(store, patientId, before) {
  if (!isChatId(patientId) || (before !== undefined && !isChatId(before))) {
    throw new ChatError(400, 'INVALID_CHAT');
  }
  const rawThread = await store.getThread(patientId);
  const thread = await settleThreadIfExpired(store, rawThread);
  if (!thread) {
    return { state: defaultState, patientName: '', hasOlder: false, messages: [] };
  }
  const allMessages = await store.listMessages();
  const beforeNum = before !== undefined ? Number(before) : null;
  const filtered = messagesForPatient(allMessages, patientId)
    .filter(m => beforeNum === null || Number(m.Id) < beforeNum);
  const page = filtered.slice(0, PAGE_SIZE + 1);
  return {
    state: thread.State ?? defaultState,
    patientName: '',
    hasOlder: page.length > PAGE_SIZE,
    messages: page.slice(0, PAGE_SIZE).reverse().map(mapMessage),
  };
}

export async function submitPatientMessage(store, env, patientId, body) {
  if (!isChatId(patientId)) throw new ChatError(400, 'INVALID_CHAT');
  const [text, requestId] = messageInput(body);

  let thread = await store.getThread(patientId);
  if (!thread) {
    const created = await store.createThread({
      PatientId: Number(patientId),
      State: defaultState,
      PendingMessage: null,
      PendingUntil: null,
    });
    thread = created.status === 409 ? await store.getThread(patientId) : created.data;
  }
  thread = await settleThreadIfExpired(store, thread);

  const createdMsg = await store.createMessage({
    PatientId: Number(patientId),
    Author: 'patient',
    OperatorName: null,
    Body: text,
    RequestId: requestId,
  });
  if (createdMsg.status === 409) {
    if (createdMsg.data?.Author && createdMsg.data.Author !== 'patient') {
      throw new ChatError(409, 'MESSAGE_CONFLICT');
    }
    return getConversation(store, patientId);
  }

  const messageId = createdMsg.data?.Id;
  const humanOnly = Boolean(body?.humanOnly);
  const courtesy = !humanOnly && courtesyReply(text);
  if (courtesy) {
    await writeAssistantMessage(store, patientId, courtesy);
    return getConversation(store, patientId);
  }

  let question = text;
  if (!humanOnly && isTimeFollowUp(text) && Number.isSafeInteger(Number(messageId))) {
    const recent = messagesForPatient(await store.listMessages(), patientId).filter(message =>
      Number(message.Id) < Number(messageId) && message.Author === 'patient' &&
      Date.parse(message.CreatedAt) >= Date.now() - 30 * 60_000 &&
      typeof message.Body === 'string' && !courtesyReply(message.Body)
    );
    const previous = recent.find(message => !isTimeFollowUp(message.Body));
    question = openingHoursQuestion(text, previous?.Body ?? recent[0]?.Body);
    if (!question) {
      await writeAssistantMessage(store, patientId, 'Si riferisce all’orario di apertura dello studio? Per quale giorno?');
      return getConversation(store, patientId);
    }
  }
  const canRespond = !humanOnly && !needsOperator(question);
  const canUseAssistant = canRespond && Boolean(env.OPENAI_API_KEY && mayAskAssistant(question, false));
  const knowledgeRow = canRespond
    ? await store.getKnowledge()
    : null;
  const knowledge = readKnowledge(knowledgeRow?.Body ?? '');
  const known = canRespond && knownServiceReply(question, knowledge.body);
  if (known) {
    await writeAssistantMessage(store, patientId, known);
    return getConversation(store, patientId);
  }

  async function lastReplyWasClarification() {
    return messagesForPatient(await store.listMessages(), patientId)
      .find(message => Number(message.Id) < Number(messageId) && message.Author !== 'patient')?.Body === clarification;
  }

  const canAnswer = canUseAssistant && assistantConfigured(env, knowledge.body.trim());

  if (thread.State === 'waiting') {
    if (canAnswer) {
      const answer = await assistantReply(env, knowledge, question);
      if (answer && answer !== clarification && (await store.getThread(patientId))?.State === 'waiting') {
        await writeAssistantMessage(store, patientId, answer);
      }
    }
    return getConversation(store, patientId);
  }
  if (thread.State === defaultState && canRespond && !canUseAssistant &&
    text.length <= 160 && !(await lastReplyWasClarification())) {
    await writeAssistantMessage(store, patientId, clarification);
    return getConversation(store, patientId);
  }
  if (thread.State === 'processing' || !canAnswer || !Number.isSafeInteger(Number(messageId))) {
    await handoff(store, patientId);
    return getConversation(store, patientId);
  }

  await setState(store, patientId, 'processing', messageId);
  const answer = await assistantReply(env, knowledge, question);
  const latestThread = await store.getThread(patientId);
  if (latestThread && Number(latestThread.PendingMessage) === Number(messageId)) {
    if (answer && (answer !== clarification || !(await lastReplyWasClarification()))) {
      await writeAssistantMessage(store, patientId, answer);
      await setState(store, patientId, defaultState);
    } else {
      await handoff(store, patientId);
    }
  }
  return getConversation(store, patientId);
}

export async function listConversations(store, offset) {
  if (!Number.isSafeInteger(offset) || offset < 0 || offset > 100_000) throw new ChatError(400, 'INVALID_PAGE');
  const rawThreads = await store.listThreads();
  const threads = await Promise.all(rawThreads.map(t => settleThreadIfExpired(store, t)));

  threads.sort((a, b) => {
    const aWaiting = a.State === 'waiting' ? 1 : 0;
    const bWaiting = b.State === 'waiting' ? 1 : 0;
    if (aWaiting !== bWaiting) return bWaiting - aWaiting;
    const aTime = Date.parse(a.UpdatedAt) || 0;
    const bTime = Date.parse(b.UpdatedAt) || 0;
    if (aTime !== bTime) return bTime - aTime;
    return Number(a.PatientId) - Number(b.PatientId);
  });

  const waitingCount = threads.filter(t => t.State === 'waiting').length;
  const slice = threads.slice(offset, offset + PAGE_SIZE + 1);
  return {
    chats: slice.slice(0, PAGE_SIZE).map(t => ({
      patientId: String(t.PatientId),
      patientName: null,
      state: t.State ?? defaultState,
      updatedAt: t.UpdatedAt,
    })),
    hasNext: slice.length > PAGE_SIZE,
    waitingCount,
  };
}

export async function submitOperatorMessage(store, patientId, operator, body) {
  if (!isChatId(patientId) || !isChatId(body?.lastMessageId)) throw new ChatError(400, 'INVALID_CHAT');
  const [text, requestId] = messageInput(body);

  const thread = await store.getThread(patientId);
  if (!thread) throw new ChatError(404, 'CHAT_NOT_FOUND');

  const patientMessages = messagesForPatient(await store.listMessages(), patientId);
  const existing = patientMessages.find(m => typeof m.RequestId === 'string' && m.RequestId.toLowerCase() === requestId);
  if (existing) {
    if (existing.Author !== 'operator') throw new ChatError(409, 'MESSAGE_CONFLICT');
    return getConversation(store, patientId);
  }
  const latest = patientMessages[0];
  if (!latest || String(latest.Id) !== body.lastMessageId) {
    throw new ChatError(409, 'CHAT_UPDATED');
  }

  const created = await store.createMessage({
    PatientId: Number(patientId),
    Author: 'operator',
    OperatorName: operator,
    Body: text,
    RequestId: requestId,
  });
  if (created.status === 409) {
    if (created.data?.Author && created.data.Author !== 'operator') {
      throw new ChatError(409, 'MESSAGE_CONFLICT');
    }
    return getConversation(store, patientId);
  }

  await setState(store, patientId, defaultState);
  return getConversation(store, patientId);
}

export async function getKnowledge(store, env = process.env) {
  const row = await store.getKnowledge();
  const knowledge = readKnowledge(row?.Body ?? '');
  return {
    ...knowledge,
    version: Number(row?.Version ?? 0),
    updatedAt: row?.UpdatedAt ?? null,
    published: assistantConfigured(env, knowledge.body.trim()),
  };
}

export async function saveKnowledge(store, env, operator, body) {
  const version = body?.version;
  const text = typeof body?.text === 'string' ? body.text.trim() : null;
  if (text === null || text.length > 20000 || text.includes('\0') || !Number.isSafeInteger(version) || version < 0) {
    throw new ChatError(400, 'INVALID_KNOWLEDGE');
  }

  const existing = await store.getKnowledge();
  const prompt = body?.prompt === undefined
    ? readKnowledge(existing?.Body ?? '').prompt
    : typeof body.prompt === 'string' ? body.prompt.trim() : null;
  if (prompt === null || prompt.length > 2000 || prompt.includes('\0')) {
    throw new ChatError(400, 'INVALID_KNOWLEDGE');
  }
  const stored = prompt && prompt !== defaultAssistantPrompt
    ? knowledgeHeader + JSON.stringify({ text, prompt })
    : text;
  let saved;
  let action;

  if (!existing) {
    if (version !== 0) throw new ChatError(409, 'KNOWLEDGE_UPDATED');
    const created = await store.createKnowledge({ Body: stored, UpdatedBy: operator });
    if (created.status === 409) throw new ChatError(409, 'KNOWLEDGE_UPDATED');
    saved = created.data;
    action = text ? 'create' : 'clear';
  } else {
    if (Number(existing.Version) !== version) throw new ChatError(409, 'KNOWLEDGE_UPDATED');
    const updated = await store.updateKnowledge({ Body: stored, UpdatedBy: operator, Version: version });
    if (updated.status === 409 || updated.status === 404) throw new ChatError(409, 'KNOWLEDGE_UPDATED');
    saved = updated.data;
    action = text ? 'update' : 'clear';
  }

  await store.createKnowledgeLog({
    Version: Number(saved?.Version ?? version + 1),
    Body: stored,
    ChangedBy: operator,
    Action: action,
  }).catch(() => {});

  const knowledge = readKnowledge(saved?.Body ?? stored);
  return {
    ...knowledge,
    version: Number(saved?.Version ?? version + 1),
    updatedAt: saved?.UpdatedAt ?? new Date().toISOString(),
    published: assistantConfigured(env, knowledge.body.trim()),
  };
}

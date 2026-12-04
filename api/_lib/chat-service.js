import { ChatError, transaction } from './chat-db.js';
import { assistantReply, deleteKnowledge, mayAskAssistant, operatorNotice, uploadKnowledge } from './chat-ai.js';

const PAGE_SIZE = 60;
const defaultState = 'assistant';
const idPattern = /^[1-9][0-9]{0,15}$/;
export const isChatId = (value) => typeof value === 'string' && idPattern.test(value) && Number.isSafeInteger(Number(value));
const isRequestId = (value) => typeof value === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);

function messageInput(body) {
  const text = typeof body?.text === 'string' ? body.text.trim() : '';
  if (!text || text.length > 3000 || text.includes('\0') || !isRequestId(body?.requestId)) {
    throw new ChatError(400, 'INVALID_MESSAGE');
  }
  return [text, body.requestId];
}

async function setState(db, patientId, state, pending = null) {
  await db.query(`UPDATE menini_chat_threads SET state = $2, pending_message = $3,
    pending_until = CASE WHEN $3::bigint IS NOT NULL THEN clock_timestamp() + interval '25 seconds' END,
    updated_at = clock_timestamp() WHERE patient_id = $1`, [patientId, state, pending]);
}

async function addMessage(db, patientId, author, body, { requestId = null, operator = null } = {}) {
  const { rows } = await db.query(`INSERT INTO menini_chat_messages (patient_id, author, body, request_id, operator_name)
    VALUES ($1, $2, $3, $4, $5) RETURNING id`, [patientId, author, body, requestId, operator]);
  return rows[0].id;
}

async function handoff(db, patientId) {
  await addMessage(db, patientId, 'assistant', operatorNotice);
  await setState(db, patientId, 'waiting');
}

async function settleExpired(db, patientId = null) {
  await db.query(`WITH transferred AS (
    UPDATE menini_chat_threads SET state = 'waiting', pending_message = NULL, pending_until = NULL,
      updated_at = clock_timestamp()
    WHERE state = 'processing' AND pending_until <= clock_timestamp()
      AND ($1::bigint IS NULL OR patient_id = $1)
    RETURNING patient_id
  )
  INSERT INTO menini_chat_messages (patient_id, author, body)
    SELECT patient_id, 'assistant', $2 FROM transferred`, [patientId, operatorNotice]);
}

function normalizePatientName(value) {
  if (typeof value !== 'string') return '';
  const name = value.trim().replace(/\s+/g, ' ');
  return name.length <= 120 ? name : name.slice(0, 120).trim();
}

export async function getConversation(db, patientId, before) {
  if (!isChatId(patientId) || (before !== undefined && !isChatId(before))) {
    throw new ChatError(400, 'INVALID_CHAT');
  }
  await settleExpired(db, patientId);
  const { rows } = await db.query(`SELECT state, patient_name AS "patientName", ARRAY(
    SELECT json_build_object('id', id::text, 'author', author, 'text', body, 'createdAt', created_at)
    FROM menini_chat_messages WHERE patient_id = t.patient_id AND ($2::bigint IS NULL OR id < $2)
    ORDER BY id DESC LIMIT $3
  ) AS messages FROM menini_chat_threads t WHERE patient_id = $1`, [patientId, before ?? null, PAGE_SIZE + 1]);
  const messages = rows[0]?.messages ?? [];
  return {
    state: rows[0]?.state ?? defaultState,
    patientName: rows[0]?.patientName || '',
    hasOlder: messages.length > PAGE_SIZE,
    messages: messages.slice(0, PAGE_SIZE).reverse(),
  };
}

async function lockThread(db, patientId) {
  const { rows } = await db.query('SELECT state, pending_message FROM menini_chat_threads WHERE patient_id = $1 FOR UPDATE', [patientId]);
  return rows[0];
}

async function isDuplicate(db, patientId, requestId, author) {
  const { rows } = await db.query('SELECT author FROM menini_chat_messages WHERE patient_id = $1 AND request_id = $2', [patientId, requestId]);
  if (rows[0] && rows[0].author !== author) throw new ChatError(409, 'MESSAGE_CONFLICT');
  return Boolean(rows[0]);
}

export async function submitPatientMessage(db, env, patientId, body, patientName = '') {
  const [text, requestId] = messageInput(body);
  const name = normalizePatientName(patientName);
  const knowledge = env.OPENAI_API_KEY && mayAskAssistant(text, body.humanOnly)
    ? (await db.query('SELECT body, openai_file_id FROM menini_chat_knowledge WHERE singleton')).rows[0] : null;
  const claimed = await transaction(db, async (tx) => {
    await tx.query(`INSERT INTO menini_chat_threads (patient_id, patient_name) VALUES ($1, $2)
      ON CONFLICT (patient_id) DO UPDATE SET
        patient_name = CASE
          WHEN EXCLUDED.patient_name <> '' THEN EXCLUDED.patient_name
          ELSE menini_chat_threads.patient_name
        END`, [patientId, name]);
    const thread = await lockThread(tx, patientId);
    if (await isDuplicate(tx, patientId, requestId, 'patient')) return null;
    const id = await addMessage(tx, patientId, 'patient', text, { requestId });
    if (thread.state === 'waiting') {
      await setState(tx, patientId, 'waiting');
      return null;
    }
    if (thread.state === 'processing' || !knowledge?.openai_file_id) {
      await handoff(tx, patientId);
      return null;
    }
    await setState(tx, patientId, 'processing', id);
    return id;
  });

  if (claimed) {
    const answer = await assistantReply(env, knowledge, text);
    await transaction(db, async (tx) => {
      const thread = await lockThread(tx, patientId);
      if (thread?.pending_message !== claimed) return;
      if (answer) {
        await addMessage(tx, patientId, 'assistant', answer);
        await setState(tx, patientId, defaultState);
      } else {
        await handoff(tx, patientId);
      }
    });
  }
  return getConversation(db, patientId);
}

export async function listConversations(db, offset) {
  if (!Number.isSafeInteger(offset) || offset < 0 || offset > 100_000) throw new ChatError(400, 'INVALID_PAGE');
  await settleExpired(db);
  const [{ rows }, waiting] = await Promise.all([
    db.query(`SELECT patient_id::text AS "patientId",
        NULLIF(BTRIM(patient_name), '') AS "patientName",
        state, updated_at AS "updatedAt"
      FROM menini_chat_threads ORDER BY (state = 'waiting') DESC, updated_at DESC, patient_id
      LIMIT $1 OFFSET $2`, [PAGE_SIZE + 1, offset]),
    db.query(`SELECT count(*)::int AS count FROM menini_chat_threads WHERE state = 'waiting'`),
  ]);
  return {
    chats: rows.slice(0, PAGE_SIZE),
    hasNext: rows.length > PAGE_SIZE,
    waitingCount: waiting.rows[0]?.count ?? 0,
  };
}

export async function submitOperatorMessage(db, patientId, operator, body) {
  if (!isChatId(patientId) || !isChatId(body?.lastMessageId)) throw new ChatError(400, 'INVALID_CHAT');
  const [text, requestId] = messageInput(body);
  await transaction(db, async (tx) => {
    if (!await lockThread(tx, patientId)) throw new ChatError(404, 'CHAT_NOT_FOUND');
    if (await isDuplicate(tx, patientId, requestId, 'operator')) return;
    const latest = await tx.query('SELECT id FROM menini_chat_messages WHERE patient_id = $1 ORDER BY id DESC LIMIT 1', [patientId]);
    if (latest.rows[0]?.id !== body.lastMessageId) throw new ChatError(409, 'CHAT_UPDATED');
    await addMessage(tx, patientId, 'operator', text, { requestId, operator });
    await setState(tx, patientId, defaultState);
  });
  return getConversation(db, patientId);
}

export async function getKnowledge(db) {
  const { rows } = await db.query(`SELECT body, version, updated_at AS "updatedAt",
    (openai_file_id IS NOT NULL) AS published FROM menini_chat_knowledge WHERE singleton`);
  return rows[0];
}

export async function saveKnowledge(db, env, operator, body) {
  const version = body?.version;
  const text = typeof body?.text === 'string' ? body.text.trim() : null;
  if (text === null || text.length > 20000 || text.includes('\0') || !Number.isSafeInteger(version) || version < 0) {
    throw new ChatError(400, 'INVALID_KNOWLEDGE');
  }
  const previous = (await db.query('SELECT version, openai_file_id FROM menini_chat_knowledge WHERE singleton')).rows[0];
  if (previous.version !== version) throw new ChatError(409, 'KNOWLEDGE_UPDATED');
  const file = await uploadKnowledge(env, text);
  let saved;
  try {
    const { rows } = await db.query(`UPDATE menini_chat_knowledge SET body = $1, version = version + 1, openai_file_id = $2,
      updated_by = $3, updated_at = clock_timestamp() WHERE singleton AND version = $4
      RETURNING body, version, updated_at AS "updatedAt", (openai_file_id IS NOT NULL) AS published`, [text, file, operator, version]);
    saved = rows[0];
  } catch (error) {
    // Leave the new file intact if the commit status cannot be determined.
    if (file) console.warn('chat_knowledge_save_uncertain');
    throw error;
  }
  if (!saved) {
    await deleteKnowledge(env, file);
    throw new ChatError(409, 'KNOWLEDGE_UPDATED');
  }
  await deleteKnowledge(env, previous.openai_file_id);
  return saved;
}

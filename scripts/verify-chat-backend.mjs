import assert from 'node:assert/strict';
import { Writable } from 'node:stream';
import operatorHandler from '../api/operator/[resource].js';
import patientResourceHandler from '../api/patient/[resource].js';
import cronPurgeHandler from '../api/cron/purge-chat.js';
import { hashOperatorPassword } from '../api/_lib/operator-auth.js';
import { SESSION_COOKIE, createPatientCookie, getPatientApiConfig } from '../api/_lib/patient-gateway.js';

class MockResponse extends Writable {
  statusCode = 200;
  headers = {};
  body = undefined;

  status(code) { this.statusCode = code; return this; }
  setHeader(name, value) { this.headers[name.toLowerCase()] = value; return this; }
  json(body) { this.body = body; this.end(); }
  _write(_chunk, _encoding, done) { done(); }
}

const origin = 'https://example.test';
const realFetch = globalThis.fetch;
const assistantQuestions = [];
const assistantContexts = [];

const db = {
  operators: new Map(),
  sessions: new Map(),
  threads: new Map(),
  messages: [],
  nextMsgId: 1,
  knowledge: null,
  knowledgeLog: [],
  purgeCalls: [],
};

async function invoke(handler, { method = 'GET', requestOrigin = origin, resource, query = {}, body, cookie, headers = {} } = {}) {
  const response = new MockResponse();
  await handler({
    method,
    body,
    query: resource ? { resource, ...query } : query,
    headers: { origin: requestOrigin, cookie, ...headers },
  }, response);
  return response;
}

try {
  const operatorPass = 'Segreteria-Test-2026!';
  const operatorHash = await hashOperatorPassword(operatorPass);
  const operatorEmail = 'segreteria@example.test';
  const username = 'segreteria';
  const prompt = 'Usa il Lei.';
  db.operators.set(username, { Username: username, Enabled: true, FailedAttempts: 0, LockedUntil: null });

  Object.assign(process.env, {
    LOGIX_API_TOKEN: 'test-app-key',
    PATIENT_SESSION_SECRET: 'test-secret-of-at-least-32-characters',
    PATIENT_API_BASE_URL: 'https://logix.example.test/api',
    PATIENT_SITE_ORIGIN: origin,
    CHAT_OPERATOR_HASHES: JSON.stringify({ [username]: operatorHash }),
    CHAT_OPERATOR_ALIASES: JSON.stringify({ [operatorEmail]: username }),
    OPENAI_API_KEY: 'test-openai-key',
    CRON_SECRET: 'cron-secret-at-least-16-chars',
  });
  delete process.env.PATIENT_API_PROXY_SECRET;
  delete process.env.CHAT_RETENTION_DAYS;

  globalThis.fetch = async (url, options = {}) => {
    const method = (options.method || 'GET').toUpperCase();
    const body = options.body ? JSON.parse(options.body) : null;

    if (url.startsWith('https://api.openai.com/v1/responses')) {
      const userParts = body.input[0].content;
      assert.ok(userParts.some(p => p.type === 'input_text' && p.text.includes('BASE DI CONOSCENZA')));
      const question = userParts.at(-1).text.split('\n').at(-1);
      assistantQuestions.push(question);
      assistantContexts.push(userParts.at(-2).text);
      const hours = 'Orari studio: lunedi-venerdi 09:00-19:00.';
      let reply = { decision: 'answer', reply: hours, evidence: [hours] };
      const serviceQuote = 'Lo studio offre corone dentali e cure conservative.';
      if (/carie/i.test(question)) reply = { decision: 'answer', reply: 'Sì, lo studio si occupa di carie.', evidence: [serviceQuote] };
      if (/corone/i.test(question)) reply = { decision: 'answer', reply: 'Sì, lo studio realizza corone dentali.', evidence: [serviceQuote] };
      if (/grazie|^ok$|ci siete/i.test(question) && !/corone/i.test(question)) reply = { decision: 'social', reply: 'Sono a disposizione!', evidence: [] };
      assert.ok(body.instructions.includes(prompt));
      assert.deepEqual(body.tools, [{ type: 'file_search', vector_store_ids: ['vs_test'], max_num_results: 3 }]);
      assert.deepEqual(body.include, ['file_search_call.results']);
      return Response.json({
        status: 'completed',
        output: [{ type: 'file_search_call', results: [{ text: 'Orari studio: lunedi-venerdi 09:00-19:00.' }] }, {
          type: 'message',
          content: [{
            type: 'output_text',
            text: JSON.stringify(reply),
          }],
        }],
      });
    }

    assert.equal(options.headers['X-Token'], 'test-app-key');
    const path = url.replace('https://logix.example.test/api/', '');

    if (path.startsWith('Operators/')) {
      const u = decodeURIComponent(path.slice('Operators/'.length));
      if (method === 'GET') {
        const op = db.operators.get(u);
        return op ? Response.json(op) : new Response(null, { status: 404 });
      }
      if (method === 'PUT') {
        const cur = db.operators.get(u);
        if (!cur) return new Response(null, { status: 404 });
        const next = { Username: u, Enabled: body.Enabled, FailedAttempts: body.FailedAttempts, LockedUntil: body.LockedUntil };
        db.operators.set(u, next);
        return Response.json(next);
      }
    }

    if (path === 'OperatorSessions' && method === 'GET') {
      return Response.json([...db.sessions.values()]);
    }
    if (path === 'OperatorSessions' && method === 'POST') {
      db.sessions.set(body.TokenHash, body);
      return Response.json(body, { status: 201 });
    }
    if (path.startsWith('OperatorSessions/')) {
      const h = decodeURIComponent(path.slice('OperatorSessions/'.length));
      if (method === 'GET') {
        const s = db.sessions.get(h);
        return s ? Response.json(s) : new Response(null, { status: 404 });
      }
      if (method === 'DELETE') {
        db.sessions.delete(h);
        return new Response(null, { status: 204 });
      }
    }

    if (path === 'ChatKnowledge/true' && method === 'GET') {
      return db.knowledge ? Response.json(db.knowledge) : new Response(null, { status: 404 });
    }
    if (path === 'ChatKnowledge' && method === 'POST') {
      if (db.knowledge) return new Response(null, { status: 409 });
      db.knowledge = { Singleton: true, Body: body.Body, Version: 1, UpdatedBy: body.UpdatedBy, UpdatedAt: new Date().toISOString() };
      return Response.json(db.knowledge, { status: 201 });
    }
    if (path === 'ChatKnowledge/true' && method === 'PUT') {
      if (!db.knowledge) return new Response(null, { status: 404 });
      if (db.knowledge.Version !== body.Version) return new Response(null, { status: 409 });
      db.knowledge = { Singleton: true, Body: body.Body, Version: db.knowledge.Version + 1, UpdatedBy: body.UpdatedBy, UpdatedAt: new Date().toISOString() };
      return Response.json(db.knowledge);
    }
    if (path === 'ChatKnowledgeLog' && method === 'POST') {
      const row = { Id: db.knowledgeLog.length + 1, ...body, ChangedAt: new Date().toISOString() };
      db.knowledgeLog.push(row);
      return Response.json(row, { status: 201 });
    }

    if (path === 'ChatThreads' && method === 'GET') {
      return Response.json([...db.threads.values()]);
    }
    if (path === 'ChatThreads' && method === 'POST') {
      if (db.threads.has(body.PatientId)) return new Response(null, { status: 409 });
      const row = { ...body, UpdatedAt: new Date().toISOString() };
      db.threads.set(body.PatientId, row);
      return Response.json(row, { status: 201 });
    }
    if (path.startsWith('ChatThreads/older-than/') && method === 'DELETE') {
      const days = Number(path.slice('ChatThreads/older-than/'.length));
      db.purgeCalls.push(days);
      return Response.json({ deletedThreads: 2, deletedMessages: 7 });
    }
    if (path.startsWith('ChatThreads/')) {
      const pid = Number(path.slice('ChatThreads/'.length));
      if (method === 'GET') {
        const t = db.threads.get(pid);
        return t ? Response.json(t) : new Response(null, { status: 404 });
      }
      if (method === 'PUT') {
        const cur = db.threads.get(pid);
        if (!cur) return new Response(null, { status: 404 });
        const next = { PatientId: pid, State: body.State, PendingMessage: body.PendingMessage, PendingUntil: body.PendingUntil, UpdatedAt: new Date().toISOString() };
        db.threads.set(pid, next);
        return Response.json(next);
      }
    }

    if (path === 'ChatMessages' && method === 'GET') {
      return Response.json(db.messages);
    }
    if (path === 'ChatMessages' && method === 'POST') {
      if (body.RequestId) {
        const dup = db.messages.find(m => m.PatientId === body.PatientId && m.RequestId === body.RequestId);
        if (dup) return Response.json(dup, { status: 409 });
      }
      const row = { Id: db.nextMsgId++, ...body, CreatedAt: new Date().toISOString() };
      db.messages.push(row);
      const t = db.threads.get(body.PatientId);
      if (t) t.UpdatedAt = row.CreatedAt;
      return Response.json(row, { status: 201 });
    }

    throw new Error(`Unexpected fetch: ${method} ${url}`);
  };

  // 1. Operator login failure, lockout & recovery
  for (let i = 0; i < 5; i += 1) {
    const fail = await invoke(operatorHandler, { method: 'POST', resource: 'login', body: { username: operatorEmail, password: 'wrong' } });
    assert.equal(fail.statusCode, 401);
  }
  const locked = await invoke(operatorHandler, { method: 'POST', resource: 'login', body: { username: operatorEmail, password: operatorPass } });
  assert.equal(locked.statusCode, 429);

  // Unlock and login cleanly
  db.operators.get(username).LockedUntil = null;
  const login = await invoke(operatorHandler, { method: 'POST', resource: 'login', body: { username: operatorEmail.toUpperCase(), password: operatorPass } });
  assert.equal(login.statusCode, 200);
  assert.equal(login.body.username, username);
  const opCookie = login.headers['set-cookie'].split(';')[0];

  const sess = await invoke(operatorHandler, { resource: 'session', cookie: opCookie });
  assert.equal(sess.statusCode, 200);
  assert.equal(sess.body.username, username);

  // 2. Knowledge base create + update + conflict + log
  const kbEmpty = await invoke(operatorHandler, { resource: 'knowledge', cookie: opCookie });
  assert.equal(kbEmpty.statusCode, 200);
  assert.equal(kbEmpty.body.version, 0);
  assert.equal(kbEmpty.body.published, false);

  const kbCreate = await invoke(operatorHandler, {
    method: 'PUT',
    resource: 'knowledge',
    cookie: opCookie,
    body: { version: 0, text: 'Contatti via email. Lo studio offre corone dentali e cure conservative.', prompt },
  });
  assert.equal(kbCreate.statusCode, 200);
  assert.equal(kbCreate.body.version, 1);
  assert.equal(kbCreate.body.published, true);
  assert.equal(kbCreate.body.prompt, prompt);
  assert.equal((await invoke(operatorHandler, { resource: 'knowledge', cookie: opCookie })).body.prompt, prompt);
  assert.equal(db.knowledgeLog[0].Action, 'create');

  const kbConflict = await invoke(operatorHandler, {
    method: 'PUT',
    resource: 'knowledge',
    cookie: opCookie,
    body: { version: 0, text: 'Stale' },
  });
  assert.equal(kbConflict.statusCode, 409);

  // 3. Patient chat: AI grounded reply + idempotency + handoff
  process.env.OPENAI_VECTOR_STORE_ID = 'vs_test';
  const config = getPatientApiConfig();
  const patientSessionId = 'sess-1';
  const patientCookie = createPatientCookie(config, SESSION_COOKIE, {
    token: 'pt-token',
    sessionId: patientSessionId,
    patientId: '9001',
  }, Date.now() + 60_000).split(';')[0];

  const req1 = '11111111-1111-4111-8111-111111111111';
  const askAi = await invoke(patientResourceHandler, {
    method: 'POST',
    resource: 'chat',
    cookie: patientCookie,
    headers: { 'x-patient-session': patientSessionId },
    body: { text: 'Quali sono gli orari di apertura?', requestId: req1 },
  });
  assert.equal(askAi.statusCode, 200);
  assert.equal(askAi.body.state, 'assistant');
  assert.equal(askAi.body.messages.length, 2);
  assert.equal(askAi.body.messages[1].text, 'Orari studio: lunedi-venerdi 09:00-19:00.');

  // Idempotent retry
  const retryAi = await invoke(patientResourceHandler, {
    method: 'POST',
    resource: 'chat',
    cookie: patientCookie,
    headers: { 'x-patient-session': patientSessionId },
    body: { text: 'Quali sono gli orari di apertura?', requestId: req1 },
  });
  assert.equal(retryAi.statusCode, 200);
  assert.equal(retryAi.body.messages.length, 2);

  const patientMessage = (text, sequence) => invoke(patientResourceHandler, {
    method: 'POST',
    resource: 'chat',
    cookie: patientCookie,
    headers: { 'x-patient-session': patientSessionId },
    body: { text, requestId: `44444444-4444-4444-8444-${String(sequence).padStart(12, '0')}` },
  });
  const calls = assistantQuestions.length;
  for (const [sequence, text] of ['bene grazie', 'ok', 'ci siete??'].entries()) {
    const reply = await patientMessage(text, sequence);
    assert.equal(reply.body.state, 'assistant');
    assert.equal(reply.body.messages.at(-1).author, 'assistant');
    assert.doesNotMatch(reply.body.messages.at(-1).text, /inoltrato/i);
  }
  assert.equal(assistantQuestions.length, calls + 3);
  for (const [sequence, question, expected] of [[7, 'carie?', /si occupa di carie/], [8, 'ok e corone dentali?', /realizza corone dentali/]]) {
    const reply = await patientMessage(question, sequence);
    assert.equal(reply.body.state, 'assistant');
    assert.match(reply.body.messages.at(-1).text, expected);
  }
  assert.equal(assistantQuestions.length, calls + 5);

  const opening = await patientMessage('Ciao, martedì siete aperti?', 3);
  assert.equal(opening.body.state, 'assistant');
  const followUp = await patientMessage('A che ora?', 4);
  assert.equal(followUp.body.state, 'assistant');
  assert.equal(assistantQuestions.at(-1), 'A che ora?');
  assert.match(assistantContexts.at(-1), /martedì siete aperti/);

  // Personal message -> handoff to waiting
  const req2 = '22222222-2222-4222-8222-222222222222';
  const askHuman = await invoke(patientResourceHandler, {
    method: 'POST',
    resource: 'chat',
    cookie: patientCookie,
    headers: { 'x-patient-session': patientSessionId },
    body: { text: 'Ho forte dolore a un dente', requestId: req2 },
  });
  assert.equal(askHuman.statusCode, 200);
  assert.equal(askHuman.body.state, 'waiting');
  const callsBeforeCourtesy = assistantQuestions.length;
  const pendingCourtesy = await patientMessage('Perfetto, grazie!', 5);
  assert.equal(pendingCourtesy.body.state, 'waiting');
  assert.doesNotMatch(pendingCourtesy.body.messages.at(-1).text, /inoltrato/i);
  assert.equal(assistantQuestions.length, callsBeforeCourtesy + 1);
  assert.doesNotMatch(assistantContexts.at(-1), /forte dolore/);
  const pendingQuestion = await patientMessage('Quali sono gli orari?', 6);
  assert.equal(pendingQuestion.body.state, 'waiting');
  assert.equal(pendingQuestion.body.messages.at(-1).text, 'Orari studio: lunedi-venerdi 09:00-19:00.');
  const lastId = pendingQuestion.body.messages.at(-1).id;

  // 4. Operator inbox + reply + optimistic lastMessageId check
  const inbox = await invoke(operatorHandler, { resource: 'inbox', cookie: opCookie });
  assert.equal(inbox.statusCode, 200);
  assert.equal(inbox.body.waitingCount, 1);
  assert.equal(inbox.body.chats[0].patientId, '9001');

  const staleReply = await invoke(operatorHandler, {
    method: 'POST',
    resource: 'chat',
    cookie: opCookie,
    body: { patientId: '9001', lastMessageId: '1', text: 'Risposta', requestId: '33333333-3333-4333-8333-333333333333' },
  });
  assert.equal(staleReply.statusCode, 409);

  const okReply = await invoke(operatorHandler, {
    method: 'POST',
    resource: 'chat',
    cookie: opCookie,
    body: { patientId: '9001', lastMessageId: lastId, text: 'Ti richiamiamo subito.', requestId: '33333333-3333-4333-8333-333333333333' },
  });
  assert.equal(okReply.statusCode, 200);
  assert.equal(okReply.body.state, 'assistant');
  assert.equal(okReply.body.messages.at(-1).author, 'operator');

  // 5. Retention cron (default 60 days)
  const unauthCron = await invoke(cronPurgeHandler, { method: 'GET' });
  assert.equal(unauthCron.statusCode, 401);

  const authCron = await invoke(cronPurgeHandler, {
    method: 'GET',
    headers: { authorization: 'Bearer cron-secret-at-least-16-chars' },
  });
  assert.equal(authCron.statusCode, 200);
  assert.equal(authCron.body.days, 60);
  assert.deepEqual(db.purgeCalls, [60]);

  // 6. Operator logout
  const logout = await invoke(operatorHandler, { method: 'POST', resource: 'logout', cookie: opCookie });
  assert.equal(logout.statusCode, 200);
  const afterLogout = await invoke(operatorHandler, { resource: 'session', cookie: opCookie });
  assert.equal(afterLogout.statusCode, 401);

  console.log('Verifica Chat/Operatori Logix REST superata: login+lock, KB+log, AI inline, handoff, coda, cron 60gg e logout.');
} finally {
  globalThis.fetch = realFetch;
}

import { setTimeout as delay } from 'node:timers/promises';
import { createInterface } from 'node:readline';
import { assistantReply } from '../api/_lib/chat-ai.js';

const publicKnowledge = [
  'Lo Studio Dentistico Menini si trova in Via S. Gervasio 3/b, 32100 Belluno (BL).',
  'Per contattare la segreteria dello studio, scrivi a segreteria@studiomenini.it.',
].join('\n');

const [action, ...args] = process.argv.slice(2);
if (!['create', 'test'].includes(action) || args.some(arg => arg !== '--key-stdin')) {
  console.error('Uso: node scripts/chat-openai.mjs create|test [--key-stdin]');
  process.exit(1);
}
const env = { ...process.env };
if (args.includes('--key-stdin')) {
  const input = createInterface({ input: process.stdin, terminal: false });
  for await (const line of input) {
    env.OPENAI_API_KEY = line.trim();
    break;
  }
  process.stdin.pause();
}
if (!env.OPENAI_API_KEY) {
  console.error('Imposta OPENAI_API_KEY nell’ambiente.');
  process.exit(1);
}

async function request(path, { method = 'GET', body } = {}) {
  const headers = { Authorization: `Bearer ${env.OPENAI_API_KEY}` };
  if (body && !(body instanceof FormData)) headers['Content-Type'] = 'application/json';
  const response = await fetch(`https://api.openai.com/v1${path}`, {
    method, headers, body: body instanceof FormData ? body : JSON.stringify(body),
    redirect: 'error', signal: AbortSignal.timeout(15000),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(`${method} ${path} → HTTP ${response.status} (${data?.error?.code ?? 'errore API'})`);
  return data;
}

let createdStore;
let createdFile;
try {
  if (action === 'create') {
    createdStore = await request('/vector_stores', { method: 'POST', body: { name: 'Studio Menini — informazioni pubbliche' } });
    const form = new FormData();
    form.set('purpose', 'assistants');
    form.set('file', new Blob([publicKnowledge], { type: 'text/plain' }), 'studio-menini-contatti.txt');
    createdFile = await request('/files', { method: 'POST', body: form });
    const filePath = `/vector_stores/${createdStore.id}/files`;
    let indexed = await request(filePath, { method: 'POST', body: { file_id: createdFile.id } });
    for (let attempt = 0; indexed.status === 'in_progress' && attempt < 30; attempt += 1) {
      await delay(2000);
      indexed = await request(`${filePath}/${createdFile.id}`);
    }
    if (indexed.status !== 'completed') throw new Error(`Indicizzazione: ${indexed.status}`);
    env.OPENAI_VECTOR_STORE_ID = createdStore.id;
  }
  if (!env.OPENAI_VECTOR_STORE_ID) throw new Error('Imposta OPENAI_VECTOR_STORE_ID.');
  const answer = await assistantReply(env, {}, 'Qual è l’indirizzo dello studio?');
  if (!answer?.includes('S. Gervasio')) throw new Error('La risposta di prova non contiene l’indirizzo dello studio.');
  const unknown = await assistantReply(env, {}, 'Quali sono gli orari di apertura?');
  if (unknown !== null) throw new Error('La domanda sugli orari deve passare alla segreteria.');
  console.log(`OPENAI_VECTOR_STORE_ID=${env.OPENAI_VECTOR_STORE_ID}`);
  console.log('Verificati ricerca, risposta con fonte e passaggio alla segreteria per informazione assente.');
} catch (error) {
  console.error(error.message);
  for (const [path, resource] of [['/vector_stores/', createdStore], ['/files/', createdFile]]) {
    if (resource) await request(path + resource.id, { method: 'DELETE' })
      .catch(() => console.error(`Rimozione da verificare: ${resource.id}`));
  }
  process.exitCode = 1;
}

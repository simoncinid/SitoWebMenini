export class ChatApiError extends Error {
  constructor(readonly status: number, readonly code: string) { super(code); }
}

export type ChatState = 'assistant' | 'processing' | 'waiting';
export type ChatMessage = { id: string; author: 'patient' | 'assistant' | 'operator'; text: string; createdAt: string };
export type Conversation = { state: ChatState; patientName?: string; messages: ChatMessage[]; hasOlder: boolean };
export type Inbox = {
  chats: { patientId: string; patientName: string | null; state: ChatState; updatedAt: string }[];
  hasNext: boolean;
  waitingCount: number;
};
export type Knowledge = { body: string; prompt: string; version: number; published: boolean; updatedAt: string | null; openaiConfigured: boolean };

export function chatError(error: unknown, fallback: string) {
  if (error instanceof ChatApiError) {
    switch (error.code) {
      case 'CHAT_NOT_CONFIGURED': return 'Il servizio chat non è al momento disponibile. Riprova più tardi.';
      case 'RATE_LIMITED': return 'Troppi tentativi. Riprova tra qualche minuto.';
      case 'CHAT_UPDATED': return 'La conversazione è cambiata. Leggi i nuovi messaggi e riprova a inviare.';
      case 'KNOWLEDGE_UPDATED': return 'Qualcun altro ha salvato una versione più recente. Ricaricala prima di salvare.';
      case 'KNOWLEDGE_UPLOAD_FAILED': return 'OpenAI non ha accettato l’aggiornamento. Il testo salvato in precedenza resta disponibile.';
    }
  }
  return fallback;
}

async function request<T>(path: string, options: { method?: string; body?: object; session?: string; signal?: AbortSignal } = {}): Promise<T> {
  const { method = 'GET', body, session, signal } = options;
  const headers = new Headers({ Accept: 'application/json' });
  if (body) headers.set('Content-Type', 'application/json');
  if (session) headers.set('X-Patient-Session', session);
  const response = await fetch(`/api/${path}`, {
    method, headers, body: body ? JSON.stringify(body) : undefined, signal,
    credentials: 'same-origin', cache: 'no-store', redirect: 'error',
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new ChatApiError(response.status, data?.error ?? 'CHAT_UNAVAILABLE');
  return data as T;
}

function beforeParam(before: string | undefined) {
  return before ? `before=${encodeURIComponent(before)}` : '';
}

export const patientChat = {
  get: (session: string, before?: string, signal?: AbortSignal) =>
    request<Conversation>(`patient/chat?${beforeParam(before)}`, { session, signal }),
  send: (session: string, body: { text: string; humanOnly: boolean; requestId: string }, signal: AbortSignal) =>
    request<Conversation>('patient/chat', { method: 'POST', body, session, signal }),
};

export const operatorChat = {
  login: (username: string, password: string) =>
    request<{ username: string; expiresInMs: number }>('operator/login', { method: 'POST', body: { username, password } }),
  session: (signal: AbortSignal) => request<{ username: string; expiresInMs: number }>('operator/session', { signal }),
  logout: () => request<{ ok: boolean }>('operator/logout', { method: 'POST' }),
  inbox: (offset: number, signal: AbortSignal) => request<Inbox>(`operator/inbox?offset=${offset}`, { signal }),
  get: (patientId: string, before?: string, signal?: AbortSignal) =>
    request<Conversation>('operator/thread', { method: 'POST', body: { patientId, before }, signal }),
  send: (patientId: string, body: { text: string; lastMessageId: string; requestId: string }, signal: AbortSignal) =>
    request<Conversation>('operator/chat', { method: 'POST', body: { ...body, patientId }, signal }),
  knowledge: (signal: AbortSignal) => request<Knowledge>('operator/knowledge', { signal }),
  saveKnowledge: (text: string, prompt: string, version: number, signal: AbortSignal) =>
    request<Knowledge>('operator/knowledge', { method: 'PUT', body: { text, prompt, version }, signal }),
};

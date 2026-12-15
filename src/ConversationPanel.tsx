import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { ChatApiError, chatError, type ChatMessage, type ChatState, type Conversation } from './chat-api';

const labels = { patient: 'Paziente', assistant: 'Assistente', operator: 'Segreteria' };
const styles = { patient: 'patient', assistant: 'bot', operator: 'secretary' };
const time = new Intl.DateTimeFormat('it-IT', { dateStyle: 'short', timeStyle: 'short' });
type Draft = { text: string; humanOnly: boolean; requestId: string; lastMessageId: string };
type Props = {
  operator?: boolean;
  load: (before: string | undefined, signal: AbortSignal) => Promise<Conversation>;
  send: (draft: Draft, signal: AbortSignal) => Promise<Conversation>;
  onExpired: () => void;
};

export default function ConversationPanel({ operator = false, load, send, onExpired }: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [state, setState] = useState<ChatState>('assistant');
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [pendingMessage, setPendingMessage] = useState<ChatMessage | null>(null);
  const [statusError, setStatusError] = useState('');
  const [sendError, setSendError] = useState('');
  const [ready, setReady] = useState(false);
  const [hasOlder, setHasOlder] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const lifetime = useRef<AbortController | null>(null);
  const retry = useRef<Draft | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const historyPageLoaded = useRef(false);
  const lastId = messages[messages.length - 1]?.id;

  function merge(page: Conversation) {
    setMessages((old) => {
      const all = new Map(old.map((message) => [message.id, message]));
      for (const message of page.messages) all.set(message.id, message);
      return [...all.values()].sort((a, b) => Number(a.id) - Number(b.id));
    });
    setState(page.state);
    setReady(true);
  }

  useEffect(() => {
    const controller = new AbortController();
    lifetime.current = controller;
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (sending || loadingOlder) return;
    const controller = new AbortController();
    let timer: number;
    const refresh = async () => {
      try {
        const page = await load(undefined, controller.signal);
        if (controller.signal.aborted) return;
        merge(page);
        if (!historyPageLoaded.current) setHasOlder(page.hasOlder);
        setStatusError('');
      } catch (error) {
        if (controller.signal.aborted) return;
        if (error instanceof ChatApiError && error.status === 401) onExpired();
        else setStatusError(chatError(error, 'Impossibile aggiornare la conversazione. Riprovo tra poco.'));
      } finally {
        if (!controller.signal.aborted) timer = window.setTimeout(refresh, 4_000);
      }
    };
    void refresh();
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [load, sending, loadingOlder, onExpired]);

  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = scroller.current.scrollHeight;
  }, [lastId, pendingMessage]);

  async function loadEarlier() {
    const signal = lifetime.current?.signal;
    if (!signal || !messages[0] || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const page = await load(messages[0].id, signal);
      if (signal.aborted) return;
      historyPageLoaded.current = true;
      merge(page);
      setHasOlder(page.hasOlder);
    } catch (error) {
      if (!signal.aborted) {
        if (error instanceof ChatApiError && error.status === 401) onExpired();
        else setStatusError(chatError(error, 'Impossibile caricare i messaggi precedenti.'));
      }
    } finally {
      if (!signal.aborted) setLoadingOlder(false);
    }
  }

  async function submit(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    const text = draft.trim();
    const signal = lifetime.current?.signal;
    if (!text || !signal || sending || !ready || (operator && !lastId)) return;
    const previous = retry.current;
    const request = previous?.text === text
      ? previous
      : { text, humanOnly: false, requestId: crypto.randomUUID(), lastMessageId: lastId ?? '' };
    retry.current = request;
    setSendError('');
    setPendingMessage({
      id: request.requestId,
      author: operator ? 'operator' : 'patient',
      text,
      createdAt: new Date().toISOString(),
    });
    setDraft('');
    setSending(true);
    try {
      const page = await send(request, signal);
      if (signal.aborted) return;
      merge(page);
      if (!historyPageLoaded.current) setHasOlder(page.hasOlder);
      retry.current = null;
    } catch (error) {
      if (signal.aborted) return;
      if (error instanceof ChatApiError && error.status === 401) onExpired();
      else {
        setDraft(text);
        if (error instanceof ChatApiError && error.status === 409) retry.current = null;
        setSendError(chatError(error, 'Non è stato possibile confermare l’invio. Riprova.'));
      }
    } finally {
      if (!signal.aborted) {
        setPendingMessage(null);
        setSending(false);
      }
    }
  }

  function onComposerKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void submit();
    }
  }

  function resizeComposer(el: HTMLTextAreaElement) {
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }

  return (
    <div className="patient-chat-layout" role="region" aria-label={operator ? 'Conversazione con il paziente' : 'Conversazione con lo studio'}>
      {!operator && (
        <p className="patient-chat-privacy" role="note" style={{ textAlign: 'center' }}>
          Questa chat è letta da un’assistente AI: non caricare dati privati o sanitari.
          Per questioni riservate usa il mezzo di comunicazione che hai sempre usato con lo studio.
        </p>
      )}

      <div className="patient-chat-thread" ref={scroller}>
        {hasOlder && (
          <button type="button" className="patient-chat-load-older" disabled={loadingOlder} onClick={() => void loadEarlier()}>
            {loadingOlder ? 'Caricamento…' : 'Messaggi precedenti'}
          </button>
        )}
        {statusError && <p className="patient-chat-status-error" role="alert">{statusError}</p>}
        {!ready && !statusError && <p className="patient-chat-status" role="status">Caricamento conversazione…</p>}
        {ready && messages.length === 0 && !pendingMessage && <p className="patient-chat-status">Nessun messaggio. Scrivi per iniziare.</p>}
        <div role="log" aria-label="Messaggi della conversazione">
          {(pendingMessage ? [...messages, pendingMessage] : messages).map((message) => {
            const showAuthor = operator || message.author !== 'patient';
            return (
              <article
                key={message.id}
                className={`patient-chat-message patient-chat-${styles[message.author]}`}
                data-outgoing={operator ? message.author !== 'patient' : message.author === 'patient'}
              >
                {showAuthor ? <strong>{labels[message.author]}</strong> : null}
                <p>{message.text}</p>
                {message === pendingMessage
                  ? <span className="patient-chat-time">Invio in corso…</span>
                  : <time className="patient-chat-time" dateTime={message.createdAt}>{time.format(new Date(message.createdAt))}</time>}
              </article>
            );
          })}
        </div>
      </div>

      <form className="patient-chat-composer" onSubmit={(event) => void submit(event)}>
        {(state === 'waiting' || state === 'processing' || (!operator && sending)) && (
          <p className="patient-chat-typing" role="status">
            {state === 'waiting' ? 'In attesa della segreteria…' : state === 'processing' ? 'L’assistente sta rispondendo…' : 'In attesa della risposta…'}
          </p>
        )}
        <div className="patient-chat-input-shell">
          <label className="visually-hidden" htmlFor="chat-live-message">
            {operator ? 'Risposta al paziente' : 'Messaggio'}
          </label>
          <textarea
            id="chat-live-message"
            rows={1}
            maxLength={3000}
            value={draft}
            disabled={sending}
            placeholder={operator ? 'Scrivi una risposta…' : 'Scrivi un messaggio…'}
            onChange={(event) => {
              setDraft(event.target.value);
              resizeComposer(event.target);
            }}
            onKeyDown={onComposerKeyDown}
            ref={(el) => { if (el && !draft) el.style.height = 'auto'; }}
          />
          <button
            type="submit"
            className="patient-chat-send-btn"
            disabled={!ready || !draft.trim() || sending || (operator && !lastId)}
            aria-label={sending ? 'Invio in corso' : 'Invia messaggio'}
          >
            {sending ? '…' : (
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path fill="currentColor" d="M3.4 20.6 21 12 3.4 3.4 3 10.1 15 12 3 13.9z" />
              </svg>
            )}
          </button>
        </div>
        {sendError && <p className="patient-auth-error" role="alert">{sendError}</p>}
      </form>
    </div>
  );
}

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import ConversationPanel from './ConversationPanel';
import { PrivateAreaHeader, PrivateLoginLayout } from './PrivateAreaLayout';
import { ChatApiError, chatError, operatorChat, type Inbox, type Knowledge } from './chat-api';

const queueStatus = {
  assistant: { label: 'Assistente disponibile', style: 'confermato' },
  processing: { label: 'Assistente in risposta', style: 'completato' },
  waiting: { label: 'Da rispondere', style: 'da-confermare' },
};
const operatorTabs = [
  { id: 'inbox', label: 'Conversazioni', compactLabel: 'Conversazioni' },
  { id: 'knowledge', label: 'Conoscenza assistente', compactLabel: 'Conoscenza' },
] as const;
const queueDate = new Intl.DateTimeFormat('it-IT', { dateStyle: 'short', timeStyle: 'short' });
type ExpiryProps = { onExpired: () => void };

function OperatorConversation({ patientId, onExpired }: ExpiryProps & { patientId: string }) {
  const load = useCallback((before: string | undefined, signal: AbortSignal) => operatorChat.get(patientId, before, signal), [patientId]);
  return <ConversationPanel operator load={load} send={(draft, signal) => operatorChat.send(patientId, {
    text: draft.text, lastMessageId: draft.lastMessageId, requestId: draft.requestId,
  }, signal)} onExpired={onExpired} />;
}

function patientLabel(name: string | null | undefined, patientId?: string) {
  const trimmed = name?.trim();
  if (trimmed) return trimmed;
  return patientId ? `Paziente #${patientId}` : 'Paziente';
}

function OperatorInbox({ onExpired, onWaitingCount }: ExpiryProps & { onWaitingCount: (count: number) => void }) {
  const [inbox, setInbox] = useState<Inbox | null>(null);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<{ patientId: string; patientName: string | null } | null>(null);
  const [offset, setOffset] = useState(0);
  const threadTitle = useRef<HTMLHeadingElement>(null);
  const activeQueueItem = useRef<HTMLButtonElement | null>(null);
  const selectedLabel = patientLabel(selected?.patientName, selected?.patientId);

  useEffect(() => {
    if (selected) threadTitle.current?.focus();
    else activeQueueItem.current?.focus();
  }, [selected]);

  useEffect(() => {
    const controller = new AbortController();
    let timer: number;
    const refresh = async () => {
      try {
        const data = await operatorChat.inbox(offset, controller.signal);
        if (!controller.signal.aborted) {
          setInbox(data);
          setError('');
          onWaitingCount(data.waitingCount);
          setSelected((current) => {
            if (!current) return current;
            const match = data.chats.find((chat) => chat.patientId === current.patientId);
            if (!match || match.patientName === current.patientName) return current;
            return { patientId: match.patientId, patientName: match.patientName };
          });
        }
      } catch (error) {
        if (controller.signal.aborted) return;
        if (error instanceof ChatApiError && error.status === 401) onExpired();
        else setError(chatError(error, 'Impossibile aggiornare la coda delle conversazioni.'));
      } finally {
        if (!controller.signal.aborted) timer = window.setTimeout(refresh, 5_000);
      }
    };
    void refresh();
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [offset, onExpired, onWaitingCount]);

  function changePage(next: number) {
    setInbox(null);
    setOffset(next);
  }

  return (
    <div className="operator-inbox" data-thread-open={Boolean(selected)}>
      <section className="operator-queue" aria-label="Coda conversazioni">
        {error && <p className="patient-empty-state" role="alert">{error}</p>}
        {!inbox && !error && <p className="patient-empty-state" role="status">Caricamento…</p>}
        {inbox?.chats.length === 0 && <p className="patient-empty-state">Nessuna conversazione.</p>}
        <ul className="operator-queue-list">
          {inbox?.chats.map((chat) => (
            <li key={chat.patientId}>
              <button
                type="button"
                className="patient-appointment-card operator-queue-item"
                aria-pressed={selected?.patientId === chat.patientId}
                onClick={(event) => {
                  activeQueueItem.current = event.currentTarget;
                  setSelected({ patientId: chat.patientId, patientName: chat.patientName });
                }}
              >
                <strong>{patientLabel(chat.patientName, chat.patientId)}</strong>
                <time dateTime={chat.updatedAt}>{queueDate.format(new Date(chat.updatedAt))}</time>
                <span className={`patient-status-badge patient-status-${queueStatus[chat.state].style}`}>
                  {queueStatus[chat.state].label}
                </span>
              </button>
            </li>
          ))}
        </ul>
        {(offset > 0 || inbox?.hasNext) && (
          <div className="patient-appointment-actions">
            {offset > 0 && <button type="button" className="btn btn-light" onClick={() => changePage(offset - 60)}>Indietro</button>}
            {inbox?.hasNext && <button type="button" className="btn btn-light" onClick={() => changePage(offset + 60)}>Avanti</button>}
          </div>
        )}
      </section>
      {selected ? (
        <section className="operator-thread" aria-labelledby="operator-thread-title">
          <header className="operator-thread-heading">
            <span className="operator-thread-list-title" aria-hidden="true">Conversazioni</span>
            <h2 id="operator-thread-title" tabIndex={-1} ref={threadTitle}>
              <span className="operator-thread-name">{selectedLabel}</span>
              <button
                type="button"
                className="operator-back"
                aria-label={`${selectedLabel}, torna alle conversazioni`}
                onClick={() => setSelected(null)}
              >
                <span aria-hidden="true">←</span>
                <span className="operator-back-title">{selectedLabel}</span>
              </button>
            </h2>
          </header>
          <OperatorConversation key={selected.patientId} patientId={selected.patientId} onExpired={onExpired} />
        </section>
      ) : (
        <p className="patient-empty-state operator-thread-placeholder">Seleziona una conversazione per leggere i messaggi e rispondere.</p>
      )}
    </div>
  );
}

function KnowledgeEditor({ onExpired }: ExpiryProps) {
  const [knowledge, setKnowledge] = useState<Knowledge | null>(null);
  const [text, setText] = useState('');
  const [prompt, setPrompt] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [pending, setPending] = useState(false);
  const [reload, setReload] = useState(0);
  const controller = useRef<AbortController | null>(null);

  useEffect(() => {
    const current = new AbortController();
    controller.current = current;
    void operatorChat.knowledge(current.signal).then((data) => {
      if (!current.signal.aborted) { setKnowledge(data); setText(data.body); setPrompt(data.prompt); }
    }).catch((error: unknown) => {
      if (current.signal.aborted) return;
      if (error instanceof ChatApiError && error.status === 401) onExpired();
      else setError(chatError(error, 'Impossibile caricare la conoscenza.'));
    });
    return () => current.abort();
  }, [controller, onExpired, reload]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!knowledge || pending) return;
    const signal = controller.current?.signal;
    if (!signal) return;
    setPending(true);
    setError('');
    setNotice('');
    try {
      const result = await operatorChat.saveKnowledge(text, prompt, knowledge.version, signal);
      if (signal.aborted) return;
      setKnowledge(result);
      setText(result.body);
      setPrompt(result.prompt);
      setNotice(result.published ? 'Impostazioni dell’assistente pubblicate.' : 'Impostazioni salvate. Le richieste passano alla segreteria.');
    } catch (error) {
      if (signal.aborted) return;
      if (error instanceof ChatApiError && error.status === 401) onExpired();
      else setError(chatError(error, 'Impossibile salvare. Il testo inserito è ancora qui.'));
    } finally {
      if (!signal.aborted) setPending(false);
    }
  }

  const saveButton = (placement: 'desktop' | 'mobile') => (
    <button
      className={`btn btn-dark operator-knowledge-save operator-knowledge-save-${placement}`}
      disabled={!knowledge || pending}
      type="submit"
    >
      {pending ? 'Salvataggio…' : 'Salva'}
    </button>
  );

  return (
    <form className="patient-document-card operator-knowledge" onSubmit={(event) => void save(event)}>
      <header className="operator-knowledge-toolbar">
        <h1 className="offers-title" id="operator-page-title">Conoscenza assistente</h1>
        {saveButton('desktop')}
      </header>
      <p>Scrivi informazioni generali dello studio, preferibilmente come domande e risposte. Escludi nomi, conversazioni e dati dei pazienti.</p>
      {error && <p className="patient-auth-error" role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {!knowledge && !error && <p className="patient-empty-state" role="status">Caricamento…</p>}
      {knowledge && (
        <>
          <label className="patient-auth-label" htmlFor="operator-knowledge">Testo della base di conoscenza</label>
          <textarea className="patient-auth-input operator-knowledge-input" id="operator-knowledge" maxLength={20000} rows={4} value={text} disabled={pending} onChange={(event) => setText(event.target.value)} />
          <label className="patient-auth-label" htmlFor="operator-prompt">Istruzioni dell’assistente</label>
          <textarea className="patient-auth-input operator-knowledge-input" id="operator-prompt" maxLength={2000} rows={3} value={prompt} disabled={pending} onChange={(event) => setPrompt(event.target.value)} />
          {saveButton('mobile')}
          {error && (
            <button className="btn btn-light" type="button" onClick={() => { setError(''); setNotice(''); setReload((value) => value + 1); }}>
              Ricarica versione salvata
            </button>
          )}
        </>
      )}
      {!knowledge && error && <button type="button" className="btn btn-light" onClick={() => { setError(''); setReload((value) => value + 1); }}>Riprova</button>}
    </form>
  );
}

export default function OperatorArea() {
  const [username, setUsername] = useState('');
  const [expiresAt, setExpiresAt] = useState(0);
  const [loginName, setLoginName] = useState('');
  const [password, setPassword] = useState('');
  const [tab, setTab] = useState<'inbox' | 'knowledge'>('inbox');
  const [pending, setPending] = useState(true);
  const [error, setError] = useState('');
  const [waitingCount, setWaitingCount] = useState(0);
  const onExpired = useCallback(() => {
    setUsername('');
    setExpiresAt(0);
    setWaitingCount(0);
    setTab('inbox');
    setError('La sessione è terminata. Accedi di nuovo.');
  }, []);
  const onWaitingCount = useCallback((count: number) => {
    setWaitingCount(Number.isFinite(count) && count > 0 ? count : 0);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const startedAt = Date.now();
    void operatorChat.session(controller.signal).then(({ username, expiresInMs }) => {
      if (!controller.signal.aborted) { setUsername(username); setExpiresAt(startedAt + expiresInMs); }
    }).catch((error: unknown) => {
      if (!controller.signal.aborted && (!(error instanceof ChatApiError) || error.status !== 401)) {
        setError(chatError(error, 'Area operatore momentaneamente non disponibile.'));
      }
    }).finally(() => { if (!controller.signal.aborted) setPending(false); });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!expiresAt) return;
    const checkExpiry = () => { if (Date.now() >= expiresAt) onExpired(); };
    const restore = (event: PageTransitionEvent) => { if (event.persisted) onExpired(); };
    const timer = window.setTimeout(checkExpiry, Math.max(0, expiresAt - Date.now()));
    document.addEventListener('visibilitychange', checkExpiry);
    window.addEventListener('pageshow', restore);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', checkExpiry);
      window.removeEventListener('pageshow', restore);
    };
  }, [expiresAt, onExpired]);

  useEffect(() => {
    if (!username || tab === 'inbox') return;
    const controller = new AbortController();
    let timer: number;
    const refresh = async () => {
      try {
        const data = await operatorChat.inbox(0, controller.signal);
        if (!controller.signal.aborted) onWaitingCount(data.waitingCount);
      } catch (error) {
        if (controller.signal.aborted) return;
        if (error instanceof ChatApiError && error.status === 401) onExpired();
      } finally {
        if (!controller.signal.aborted) timer = window.setTimeout(refresh, 5_000);
      }
    };
    void refresh();
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [username, tab, onExpired, onWaitingCount]);

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError('');
    try {
      const startedAt = Date.now();
      const session = await operatorChat.login(loginName, password);
      setExpiresAt(startedAt + session.expiresInMs);
      setUsername(session.username);
      setLoginName('');
    } catch (error) {
      setError(error instanceof ChatApiError && error.status === 401
        ? 'Nome utente o password non corretti.' : chatError(error, 'Accesso momentaneamente non disponibile.'));
    } finally { setPassword(''); setPending(false); }
  }

  async function logout() {
    setUsername('');
    setExpiresAt(0);
    setTab('inbox');
    setPending(true);
    try {
      await operatorChat.logout();
      setError('');
    } catch {
      setError('Impossibile confermare l’uscita. Chiudi la pagina o riprova.');
    } finally { setPending(false); }
  }

  return (
    <div className={`desktop-root private-app-shell operator-area${username ? '' : ' private-login-view'}`}>
      <div className="site">
        <PrivateAreaHeader navigation={username && (
          <nav className="center-nav patient-top-nav" aria-label="Navigazione area operatore">
            {operatorTabs.map(({ id, label, compactLabel }) => {
              const waitingLabel = id === 'inbox' && waitingCount > 0
                ? `${label}, ${waitingCount} da rispondere`
                : label;
              return (
                <button
                  key={id}
                  type="button"
                  className={`patient-top-nav-button${tab === id ? ' is-active' : ''}`}
                  aria-label={waitingLabel}
                  aria-current={tab === id ? 'page' : undefined}
                  onClick={() => setTab(id)}
                >
                  <span className="patient-nav-label-full">{label}</span>
                  <span className="patient-nav-label-compact">{compactLabel}</span>
                  {id === 'inbox' && waitingCount > 0 && (
                    <span className="patient-nav-unread operator-nav-waiting" aria-hidden="true">
                      {waitingCount > 99 ? '99+' : waitingCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        )}>
          {username
            ? <button type="button" className="btn btn-dark" onClick={() => void logout()}>Esci</button>
            : <a href="/" className="btn btn-light patient-nav-button">Torna al sito</a>}
        </PrivateAreaHeader>

        {username ? (
          <main className="operator-workspace">
            <div className="patient-workspace-wrap">
              <div className="container">
                <article className="patient-workspace-panel" aria-labelledby="operator-page-title">
                  {tab === 'inbox' ? (
                    <>
                      <header className="operator-page-header">
                        <h1 className="offers-title" id="operator-page-title">Conversazioni</h1>
                      </header>
                      <OperatorInbox onExpired={onExpired} onWaitingCount={onWaitingCount} />
                    </>
                  ) : (
                    <KnowledgeEditor onExpired={onExpired} />
                  )}
                </article>
              </div>
            </div>
          </main>
        ) : (
          <PrivateLoginLayout
            eyebrow="Area riservata"
            title="Area operatore"
            description="Gestisci le conversazioni dei pazienti e aggiorna le informazioni dell’assistente dello Studio Menini."
            formDescription="Accedi con le credenziali dello studio."
          >
            <form className="patient-auth-form" onSubmit={(event) => void login(event)}>
              <label className="patient-auth-label" htmlFor="operator-user">Email o nome utente</label>
              <input className="patient-auth-input" id="operator-user" autoComplete="username" autoCapitalize="none" spellCheck={false} required maxLength={64} value={loginName} onChange={(event) => setLoginName(event.target.value)} />
              <label className="patient-auth-label" htmlFor="operator-password">Password</label>
              <input className="patient-auth-input" id="operator-password" type="password" autoComplete="current-password" required maxLength={256} value={password} onChange={(event) => setPassword(event.target.value)} />
              {error && <p className="patient-auth-error" role="alert">{error}</p>}
              <button type="submit" className="btn btn-dark patient-auth-submit" disabled={pending}>{pending ? 'Accesso in corso…' : 'Accedi'}</button>
            </form>
          </PrivateLoginLayout>
        )}
      </div>
    </div>
  );
}

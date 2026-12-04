import { useCallback } from 'react';
import ConversationPanel from './ConversationPanel';
import { patientChat } from './chat-api';

export default function PatientChat({ sessionId, onExpired }: { sessionId: string; onExpired: () => void }) {
  const load = useCallback((before: string | undefined, signal: AbortSignal) => patientChat.get(sessionId, before, signal), [sessionId]);
  return <ConversationPanel load={load} send={(draft, signal) => patientChat.send(sessionId, {
    text: draft.text, humanOnly: draft.humanOnly, requestId: draft.requestId,
  }, signal)} onExpired={onExpired} />;
}

import { lazy, Suspense } from 'react';
import { Analytics } from '@vercel/analytics/react';
import DesktopSite from './DesktopSite';

const OperatorArea = lazy(() => import('./OperatorArea'));
const LegalPage = lazy(() => import('./LegalPage'));

export default function App() {
  const path = location.pathname.replace(/\/$/, '');
  if (path === '/operatore') {
    return <Suspense fallback={<p role="status">Apertura area operatore…</p>}><OperatorArea /></Suspense>;
  }
  if (path === '/privacy-policy' || path === '/cookie-policy') {
    const kind = path === '/privacy-policy' ? 'privacy' : 'cookie';
    return (
      <>
        <Suspense fallback={<p role="status">Caricamento informativa…</p>}>
          <LegalPage kind={kind} />
        </Suspense>
        <Analytics />
      </>
    );
  }
  return (
    <>
      <DesktopSite />
      <Analytics beforeSend={(event) => document.querySelector('.private-app-shell') ? null : event} />
    </>
  );
}

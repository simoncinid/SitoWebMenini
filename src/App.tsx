import { lazy, Suspense } from 'react';
import { Analytics } from '@vercel/analytics/react';
import DesktopSite from './DesktopSite';

const OperatorArea = lazy(() => import('./OperatorArea'));

export default function App() {
  if (location.pathname.replace(/\/$/, '') === '/operatore') {
    return <Suspense fallback={<p role="status">Apertura area operatore…</p>}><OperatorArea /></Suspense>;
  }
  return (
    <>
      <DesktopSite />
      <Analytics beforeSend={(event) => document.querySelector('.private-app-shell') ? null : event} />
    </>
  );
}

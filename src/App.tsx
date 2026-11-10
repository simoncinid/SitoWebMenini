import { Analytics } from '@vercel/analytics/react';
import DesktopSite from './DesktopSite';

export default function App() {
  return (
    <>
      <DesktopSite />
      <Analytics />
    </>
  );
}

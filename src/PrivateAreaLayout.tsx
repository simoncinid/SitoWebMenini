import type { CSSProperties, ReactNode } from 'react';

const studioLogo = '/images/brand-identity/logo-svg-but-with-black-circle-color.svg';

export function PrivateAreaHeader({ id, onHome, disabled, navigation, children }: {
  id?: string;
  onHome?: () => void;
  disabled?: boolean;
  navigation?: ReactNode;
  children: ReactNode;
}) {
  const brand = <>
    <img className="brand-logo" src={studioLogo} alt="" />
    <img className="brand-wordmark" src="/images/brand-identity/studio-menini-scritta.png" alt="" />
  </>;

  return (
    <header className="topbar" id={id}>
      <div className="container">
        <div className="nav">
          {onHome
            ? <button type="button" className="brand brand-button" aria-label="Torna alla homepage" disabled={disabled} onClick={onHome}>{brand}</button>
            : <a className="brand" aria-label="Torna alla homepage" href="/">{brand}</a>}
          {navigation}
          <div className="nav-right">{children}</div>
        </div>
      </div>
    </header>
  );
}

export function PrivateLoginLayout({ id, eyebrow, title, description, formDescription, reveal, children }: {
  id?: string;
  eyebrow: string;
  title: string;
  description: ReactNode;
  formDescription: string;
  reveal?: boolean;
  children: ReactNode;
}) {
  return (
    <section className="patient-auth-wrap" id={id}>
      <div className="container">
        <div className={`patient-auth-shell${reveal ? ' reveal-on-scroll' : ''}`}>
          <div className="patient-auth-overlay" aria-hidden="true" />
          <div className="patient-auth-beam-set" aria-hidden="true">
            <span /><span /><span /><span />
          </div>
          <article className="patient-auth-side">
            <p className="patient-auth-eyebrow">{eyebrow}</p>
            <h1 className="patient-auth-title">{title}</h1>
            <p className="patient-auth-copy">{description}</p>
          </article>
          <article className="patient-auth-panel" style={{ '--stagger': '120ms' } as CSSProperties}>
            <div className="patient-auth-panel-head">
              <img className="patient-auth-logo" src={studioLogo} alt="" />
              <div>
                <h2 className="patient-auth-panel-title">Bentornato</h2>
                <p className="patient-auth-panel-copy">{formDescription}</p>
              </div>
            </div>
            {children}
          </article>
        </div>
      </div>
    </section>
  );
}

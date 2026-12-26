import { useCookieConsent } from './cookie-consent';

export default function CookieBanner() {
  const { status, accept, reject } = useCookieConsent();

  if (status !== 'unset') {
    return null;
  }

  return (
    <aside
      className="cookie-banner"
      role="dialog"
      aria-live="polite"
      aria-label="Informativa e preferenze cookie"
    >
      <button
        type="button"
        className="cookie-banner-close"
        aria-label="Chiudi e rifiuta cookie di terze parti"
        onClick={reject}
      >
        ×
      </button>
      <div className="cookie-banner-content">
        <p className="cookie-banner-title">Preferenze cookie</p>
        <p className="cookie-banner-text">
          Utilizziamo cookie tecnici necessari per l’Area Pazienti e, solo con il tuo consenso,
          contenuti di terze parti (<strong>Google Maps</strong>) per mostrare la mappa interattiva
          dello studio. Se rifiuti o chiudi questo avviso, visualizzerai comunque la mappa statica
          della posizione. Puoi modificare la scelta in ogni momento dal footer.{' '}
          <a href="/cookie-policy">Cookie Policy</a> · <a href="/privacy-policy">Privacy Policy</a>
        </p>
      </div>
      <div className="cookie-banner-actions">
        <button type="button" className="cookie-banner-btn" onClick={reject}>
          Rifiuta
        </button>
        <button type="button" className="cookie-banner-btn cookie-banner-btn-accept" onClick={accept}>
          Accetta
        </button>
      </div>
    </aside>
  );
}

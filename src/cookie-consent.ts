import { useCallback, useEffect, useState } from 'react';

export const CONSENT_STORAGE_KEY = 'menini_cookie_consent';
const CONSENT_MAX_AGE_MS = 180 * 24 * 60 * 60 * 1000; // 6 mesi (Linee guida Garante 10 giugno 2021)
const CONSENT_EVENT = 'menini:cookie-consent';

export type CookieConsentStatus = 'unset' | 'accepted' | 'rejected';

type StoredConsent = {
  maps: boolean;
  updatedAt: number;
};

export function readCookieConsent(): CookieConsentStatus {
  if (typeof window === 'undefined') return 'unset';
  try {
    const raw = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (!raw) return 'unset';
    const parsed = JSON.parse(raw) as Partial<StoredConsent>;
    if (
      typeof parsed?.maps !== 'boolean' ||
      typeof parsed?.updatedAt !== 'number' ||
      !Number.isFinite(parsed.updatedAt) ||
      Date.now() - parsed.updatedAt > CONSENT_MAX_AGE_MS
    ) {
      window.localStorage.removeItem(CONSENT_STORAGE_KEY);
      return 'unset';
    }
    return parsed.maps ? 'accepted' : 'rejected';
  } catch {
    return 'unset';
  }
}

export function writeCookieConsent(maps: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    const payload: StoredConsent = { maps, updatedAt: Date.now() };
    window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Storage non disponibile (es. navigazione privata restrittiva): mantiene la scelta in memoria.
  }
  window.dispatchEvent(new CustomEvent<CookieConsentStatus>(CONSENT_EVENT, { detail: maps ? 'accepted' : 'rejected' }));
}

export function clearCookieConsent(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(CONSENT_STORAGE_KEY);
  } catch {
    // Ignora errori storage.
  }
  window.dispatchEvent(new CustomEvent<CookieConsentStatus>(CONSENT_EVENT, { detail: 'unset' }));
}

export function useCookieConsent() {
  const [status, setStatus] = useState<CookieConsentStatus>(() => readCookieConsent());

  useEffect(() => {
    const onCustom = (event: Event) => {
      const next = (event as CustomEvent<CookieConsentStatus>).detail;
      setStatus(next ?? readCookieConsent());
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === CONSENT_STORAGE_KEY) {
        setStatus(readCookieConsent());
      }
    };
    window.addEventListener(CONSENT_EVENT, onCustom);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(CONSENT_EVENT, onCustom);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const accept = useCallback(() => {
    setStatus('accepted');
    writeCookieConsent(true);
  }, []);

  const reject = useCallback(() => {
    setStatus('rejected');
    writeCookieConsent(false);
  }, []);

  const reset = useCallback(() => {
    setStatus('unset');
    clearCookieConsent();
  }, []);

  return {
    status,
    mapsAllowed: status === 'accepted',
    accept,
    reject,
    reset,
  };
}

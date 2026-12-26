import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type FormEvent } from 'react';
import './desktopVersion.css';
import './mobileVersion.css';
import { getPatientAppointments, getPatientDocuments, loginPatient, logoutPatient, PatientApiError, type PatientAppointment, type PatientDocument } from './patient-api';
import { PrivateAreaHeader, PrivateLoginLayout } from './PrivateAreaLayout';
import CookieBanner from './CookieBanner';
import { useCookieConsent } from './cookie-consent';

const PatientPdfViewer = lazy(() => import('./PatientPdfViewer'));
const PatientChat = lazy(() => import('./PatientChat'));
const patientDate = new Intl.DateTimeFormat('it-IT', { dateStyle: 'long', timeZone: 'UTC' });

type DesktopFaqItem = {
  readonly question: string;
  readonly answer: string;
};

const DESKTOP_FAQ_ITEMS: readonly DesktopFaqItem[] = [
  {
    question: 'Cosa devo aspettarmi durante la prima visita?',
    answer:
      'Durante la prima visita viene effettuata una valutazione iniziale, con eventuali approfondimenti diagnostici e definizione del piano di trattamento più adatto.',
  },
  {
    question: 'Ogni quanto conviene fare un controllo?',
    answer:
      'La frequenza dei controlli viene definita dal dentista in base alla situazione clinica e al piano di prevenzione personale.',
  },
  {
    question: 'Quali modalità di pagamento sono disponibili?',
    answer:
      'Per conoscere le modalità di pagamento disponibili, contatta la segreteria dello studio.',
  },
  {
    question: 'Si possono fare trattamenti in gravidanza?',
    answer:
      'In gravidanza ogni trattamento viene valutato individualmente dal dentista, considerando le esigenze cliniche e il momento della gestazione.',
  },
  {
    question: 'Che tecnologie usate nei trattamenti?',
    answer:
      'Lo studio definisce strumenti e tecnologie in funzione della diagnosi e del piano di cura; durante la visita vengono illustrate le opzioni più adatte.',
  },
];

type ClinicCollageItem = {
  readonly src: string;
  readonly alt: string;
  readonly objectPosition?: string;
};

type BeforeAfterItem = {
  readonly beforeSrc: string;
  readonly afterSrc: string;
  readonly caption: string;
  readonly layout: 'wide' | 'tall' | 'large' | 'regular';
};

type ValuePanel = {
  readonly className: string;
  readonly kind: 'photo' | 'text';
  readonly tag?: string;
  readonly title?: string;
  readonly description?: string;
  readonly imageSrc?: string;
  readonly imageAlt?: string;
  readonly imagePosition?: string;
};

const CLINIC_COLLAGE_ITEMS: readonly ClinicCollageItem[] = [
  {
    src: '/images/studio/1.jpeg',
    alt: 'Reception clinica',
  },
  {
    src: '/images/studio/2.jpeg',
    alt: 'Area operativa',
  },
  {
    src: '/images/studio/3.jpeg',
    alt: 'Sala trattamenti',
  },
  {
    src: '/images/studio/16.webp',
    alt: 'Dettaglio strumenti',
  },
  {
    src: '/images/studio/14.webp',
    alt: 'Paziente in studio',
  },
  {
    src: '/images/studio/9.webp',
    alt: 'Team clinico',
  },
];

const GOOGLE_MAPS_URL =
  'https://www.google.com/maps/search/?api=1&query=Via+S.+Gervasio+3%2Fb%2C+32100+Belluno';
const GOOGLE_MAPS_EMBED_URL =
  'https://www.google.com/maps?q=Via+S.+Gervasio+3%2Fb%2C+32100+Belluno+(BL)&hl=it&z=16&output=embed';
const STUDIO_EMAIL = 'segreteria@studiomenini.it';
const STUDIO_PHONE = '0437 940495';
const STUDIO_ADDRESS = 'Via S. Gervasio 3/b, 32100 Belluno (BL)';
const BEFORE_AFTER_CASES: readonly {
  readonly caption: string;
  readonly layout: BeforeAfterItem['layout'];
}[] = [
  // Gruppo A: Estetica del sorriso su misura
  { caption: 'Sbiancamento professionale e lucidatura finale', layout: 'regular' },
  { caption: 'Faccette in ceramica su incisivi', layout: 'regular' },
  { caption: 'Allineamento invisibile e rifinitura estetica', layout: 'regular' },
  { caption: 'Chiusura diastema con faccette minimamente invasive', layout: 'regular' },
  { caption: 'Correzione forma dentale con bonding', layout: 'regular' },
  { caption: 'Rifacimento estetico sorriso anteriore', layout: 'regular' },
  // Gruppo B: Implantologia e protesi fissa
  { caption: 'Implantologia con corona su misura', layout: 'regular' },
  { caption: 'Protesi fissa su impianti multipli', layout: 'regular' },
  { caption: 'Riabilitazione funzionale arcata superiore', layout: 'regular' },
  { caption: 'Sostituzione dente mancante con impianto in titanio', layout: 'regular' },
  { caption: 'Corona in zirconia su impianto anteriore', layout: 'regular' },
  { caption: 'Rialzo del sorriso con riabilitazione protesica', layout: 'regular' },
  // Gruppo C: Prevenzione e riabilitazione
  { caption: 'Pulizia profonda e trattamento gengivale', layout: 'regular' },
  { caption: 'Sostituzione vecchie otturazioni estetiche', layout: 'regular' },
  { caption: 'Ricostruzione composita dente fratturato', layout: 'regular' },
  { caption: 'Ripristino margini usurati dei denti', layout: 'regular' },
  { caption: 'Contorno gengivale armonizzato laser', layout: 'regular' },
  { caption: 'Ricostruzione post trauma anteriore', layout: 'regular' },
];

const BEFORE_AFTER_ITEMS: readonly BeforeAfterItem[] = BEFORE_AFTER_CASES.map((item, index) => {
  const caseId = String(index + 1).padStart(2, '0');
  return {
    caption: item.caption,
    layout: item.layout,
    beforeSrc: `/images/generated/before-after/case-${caseId}-before.webp`,
    afterSrc: `/images/generated/before-after/case-${caseId}-after.webp`,
  };
});

const MOBILE_CASES_MAX_WIDTH_PX = 768;
const mobileCasesMediaQuery = `(max-width: ${MOBILE_CASES_MAX_WIDTH_PX}px)`;

function subscribeMobileCasesMQ(callback: () => void): () => void {
  const mq = window.matchMedia(mobileCasesMediaQuery);
  mq.addEventListener('change', callback);
  return () => mq.removeEventListener('change', callback);
}

function getMobileCasesSnapshot(): boolean {
  return window.matchMedia(mobileCasesMediaQuery).matches;
}

function getMobileCasesServerSnapshot(): boolean {
  return false;
}

type CaseInfoCard = {
  readonly title: string;
  readonly description: string;
};

const CASE_INFO_CARDS: readonly CaseInfoCard[] = [
  {
    title: 'Estetica del sorriso su misura',
    description:
      'Faccette, bonding e sbiancamento professionale per migliorare forma, proporzioni e luminosità in modo naturale.',
  },
  {
    title: 'Implantologia e protesi fissa',
    description:
      'Soluzioni stabili per sostituire elementi mancanti e ripristinare funzione masticatoria, comfort ed estetica.',
  },
  {
    title: 'Prevenzione e riabilitazione',
    description:
      'Igiene avanzata, terapie gengivali e piani conservativi per mantenere denti e tessuti sani nel tempo.',
  },
];

type ServiceCardItem = {
  readonly id: string;
  readonly title: string;
  readonly shortDescription: string;
  readonly modalDescription: string;
  readonly imageSrc: string;
};

const SERVICE_CARD_ITEMS: readonly ServiceCardItem[] = [
  {
    id: 'faccette-dentali',
    title: 'Faccette dentali',
    shortDescription: 'Faccette personalizzate per un sorriso armonioso e naturale.',
    modalDescription:
      'Progettiamo faccette su misura per migliorare forma, proporzioni e luminosità del sorriso mantenendo un risultato naturale. Il trattamento viene pianificato con simulazione estetica e controllo preciso delle finiture.',
    imageSrc: '/images/servizi/faccette.webp',
  },
  {
    id: 'sbiancamento-dentale',
    title: 'Sbiancamento dentale',
    shortDescription: 'Valorizza il tuo sorriso con trattamenti sbiancanti efficaci.',
    modalDescription:
      'Utilizziamo protocolli professionali in studio e, quando necessario, supporto domiciliare personalizzato. L’obiettivo è schiarire in sicurezza preservando comfort, sensibilità e uniformità cromatica.',
    imageSrc: '/images/servizi/sbiancamento.webp',
  },
  {
    id: 'corone-dentali',
    title: 'Corone dentali',
    shortDescription: 'Capsule resistenti per ripristinare estetica e funzionalità dei denti.',
    modalDescription:
      'Le corone vengono realizzate con materiali ad alta resa estetica e funzionale per proteggere denti compromessi. Ogni restauro è calibrato su occlusione, stabilità e armonia del sorriso.',
    imageSrc: '/images/servizi/corone.png',
  },
  {
    id: 'impianti-dentali',
    title: 'Impianti dentali',
    shortDescription: 'Soluzione stabile per sostituire i denti mancanti e migliorare il sorriso.',
    modalDescription:
      'Proponiamo percorsi implantari personalizzati per ripristinare funzione masticatoria ed estetica. Dalla pianificazione chirurgica alla protesi finale, ogni fase segue criteri clinici rigorosi e controlli periodici.',
    imageSrc: '/images/servizi/impianti.jpg',
  },
];

type ModalPayload = {
  readonly category: string;
  readonly title: string;
  readonly description: string;
  readonly images: readonly string[];
};

const STUDIO_MODAL_IMAGES: readonly string[] = [
  '/images/studio/1.jpeg',
  '/images/studio/2.jpeg',
  '/images/studio/3.jpeg',
  '/images/studio/4.jpeg',
  '/images/studio/5.jpeg',
  '/images/studio/6.jpeg',
  '/images/studio/7.jpeg',
  '/images/studio/8.webp',
  '/images/studio/9.webp',
  '/images/studio/10.webp',
  '/images/studio/11.webp',
  '/images/studio/12.webp',
  '/images/studio/13.webp',
  '/images/studio/14.webp',
  '/images/studio/15.webp',
  '/images/studio/16.webp',
  '/images/studio/17.jpeg',
];

function getModalImages(_seedText: string): readonly string[] {
  const shuffled = [...STUDIO_MODAL_IMAGES];

  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const randomIndex = Math.floor(Math.random() * (i + 1));
    const temporary = shuffled[i];
    shuffled[i] = shuffled[randomIndex];
    shuffled[randomIndex] = temporary;
  }

  return shuffled.slice(0, 6);
}

const CASE_GROUPS = [0, 1, 2] as const;

const VALUE_PANELS: readonly ValuePanel[] = [
  {
    className: 'value-panel-feature-photo',
    kind: 'photo',
    imageSrc: '/images/studio/10.webp',
    imageAlt: 'Paziente sorridente nello studio',
    imagePosition: 'center center',
  },
  {
    className: 'value-panel-feature-text',
    kind: 'text',
    tag: 'Valori',
    title: 'Ogni trattamento nasce da metodo, ascolto e precisione clinica',
    description:
      'Uniamo protocolli rigorosi e approccio umano per costruire piani di cura chiari, personalizzati e sostenibili nel tempo.',
  },
  {
    className: 'value-panel-photo-a',
    kind: 'photo',
    imageSrc: '/images/studio/14.webp',
    imageAlt: 'Strumenti odontoiatrici',
    imagePosition: 'center center',
  },
  {
    className: 'value-panel-text-a',
    kind: 'text',
    tag: 'Qualità',
    title: 'Standard igienici elevati',
    description:
      'Tracciabilità completa dei materiali e controllo puntuale dei protocolli in ogni fase clinica.',
  },
  {
    className: 'value-panel-photo-b',
    kind: 'photo',
    imageSrc: '/images/studio/15.webp',
    imageAlt: 'Paziente in consulto',
    imagePosition: 'center center',
  },
  {
    className: 'value-panel-text-b',
    kind: 'text',
    tag: 'Relazione',
    title: 'Ascolto del paziente',
    description:
      'Obiettivi condivisi, comunicazione trasparente e percorso terapeutico definito insieme.',
  },
];

type SiteView = 'public' | 'private-login' | 'private-dashboard';

type PrivateAreaTab = 'dashboard' | 'appointments' | 'documents' | 'chat';
// Ripristino Promemoria WA: | 'whatsapp'

type AppHistoryState = {
  readonly siteView: SiteView;
  readonly privateAreaTab: PrivateAreaTab;
  readonly modalOpen?: boolean;
  readonly documentOpen?: boolean;
};

const PATIENT_HASH_BASE = 'area-pazienti';
function patientHash(tab?: PrivateAreaTab): string {
  return tab ? `#${PATIENT_HASH_BASE}/${tab}` : `#${PATIENT_HASH_BASE}`;
}

function parseAppLocation(hash = window.location.hash): {
  siteView: SiteView;
  privateAreaTab: PrivateAreaTab;
  isPatientRoute: boolean;
} {
  const raw = hash.replace(/^#/, '');
  if (raw === PATIENT_HASH_BASE) {
    return { siteView: 'private-login', privateAreaTab: 'dashboard', isPatientRoute: true };
  }
  const privateMatch = raw.match(new RegExp(`^${PATIENT_HASH_BASE}/(dashboard|appointments|documents|chat)$`));
  if (privateMatch) {
    return {
      siteView: 'private-dashboard',
      privateAreaTab: privateMatch[1] as PrivateAreaTab,
      isPatientRoute: true,
    };
  }
  return {
    siteView: 'public',
    privateAreaTab: 'dashboard',
    isPatientRoute: false,
  };
}

function buildHistoryState(
  siteView: SiteView,
  privateAreaTab: PrivateAreaTab,
  extras: { modalOpen?: boolean; documentOpen?: boolean } = {},
): AppHistoryState {
  return {
    siteView,
    privateAreaTab,
    modalOpen: extras.modalOpen,
    documentOpen: extras.documentOpen,
  };
}

type PrivateNavItem = {
  readonly key: PrivateAreaTab;
  readonly label: string;
};

/* Promemoria WhatsApp — codice conservato per uso futuro
type WhatsappReminderRow = {
  readonly id: string;
  readonly patientName: string;
  readonly appointmentTime: string;
  readonly phoneMasked: string;
  readonly isConfirmed: boolean;
  sendReminder: boolean;
};
*/

const PRIVATE_NAV_ITEMS: readonly PrivateNavItem[] = [
  {
    key: 'dashboard',
    label: 'Dashboard',
  },
  {
    key: 'appointments',
    label: 'Appuntamenti',
  },
  {
    key: 'documents',
    label: 'Documenti',
  },
  {
    key: 'chat',
    label: 'Chat segreteria',
  },
  /* Promemoria WA — disattivato
  {
    key: 'whatsapp',
    label: 'Promemoria WA',
  },
  */
];

/* Promemoria WhatsApp — dati demo conservati
const INITIAL_WHATSAPP_ROWS: readonly WhatsappReminderRow[] = [
  {
    id: 'wa-01',
    patientName: 'Mario Rossi',
    appointmentTime: '09:30',
    phoneMasked: '+39 333 *** 1201',
    isConfirmed: true,
    sendReminder: true,
  },
  {
    id: 'wa-02',
    patientName: 'Elena De Biasi',
    appointmentTime: '10:10',
    phoneMasked: '+39 347 *** 8820',
    isConfirmed: true,
    sendReminder: true,
  },
  {
    id: 'wa-03',
    patientName: 'Luca Fontana',
    appointmentTime: '11:40',
    phoneMasked: '+39 340 *** 7793',
    isConfirmed: false,
    sendReminder: false,
  },
];
*/

/* const copyWhatsappRows = (): WhatsappReminderRow[] =>
  INITIAL_WHATSAPP_ROWS.map((row) => ({ ...row })); */

export default function DesktopSite() {
  const [siteView, setSiteView] = useState<SiteView>('public');
  const [faqOpenIndex, setFaqOpenIndex] = useState<number | null>(0);
  const [activeModal, setActiveModal] = useState<ModalPayload | null>(null);
  const [patientIdentifier, setPatientIdentifier] = useState('');
  const [patientSecret, setPatientSecret] = useState('');
  const [patientIdentifierError, setPatientIdentifierError] = useState('');
  const [patientSecretError, setPatientSecretError] = useState('');
  const [patientAuthError, setPatientAuthError] = useState('');
  const [logoutNeedsRetry, setLogoutNeedsRetry] = useState(false);
  const [isPatientAuthPending, setIsPatientAuthPending] = useState(false);
  const [patientSession, setPatientSession] = useState<{ id: string; expiresAt: number } | null>(null);
  const [patientDocuments, setPatientDocuments] = useState<PatientDocument[]>([]);
  const [documentStatus, setDocumentStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [documentsRetry, setDocumentsRetry] = useState(0);
  const [selectedDocument, setSelectedDocument] = useState<PatientDocument | null>(null);
  const documentButtonRef = useRef<HTMLButtonElement | null>(null);
  const patientChannel = useRef<BroadcastChannel | null>(null);
  const [privateAreaTab, setPrivateAreaTab] = useState<PrivateAreaTab>('dashboard');
  const [patientAppointments, setPatientAppointments] = useState<PatientAppointment[]>([]);
  const [appointmentStatus, setAppointmentStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [appointmentsRetry, setAppointmentsRetry] = useState(0);
  const [appointmentStatusFilter, setAppointmentStatusFilter] = useState('all');
  const [appointmentDateFrom, setAppointmentDateFrom] = useState('');
  const [appointmentDateTo, setAppointmentDateTo] = useState('');
  const [appointmentPage, setAppointmentPage] = useState(0);
  const [mobileApptsPerPage, setMobileApptsPerPage] = useState(20);
  const appointmentsListRef = useRef<HTMLDivElement | null>(null);
  const [documentCategoryFilter, setDocumentCategoryFilter] = useState<'all' | string>('all');
  const [documentDateFrom, setDocumentDateFrom] = useState('');
  const [documentDateTo, setDocumentDateTo] = useState('');
  const [documentPage, setDocumentPage] = useState(0);
  const [mobileDocsPerPage, setMobileDocsPerPage] = useState(4);
  const { mapsAllowed, reset: resetCookieConsent } = useCookieConsent();
  const documentsListRef = useRef<HTMLDivElement | null>(null);
  /* Promemoria WA
  const [whatsappDate, setWhatsappDate] = useState('2026-05-18');
  const [whatsappRows, setWhatsappRows] = useState<WhatsappReminderRow[]>(() => copyWhatsappRows());
  const [whatsappBatchStatus, setWhatsappBatchStatus] = useState<'idle' | 'ready' | 'sent'>('idle');
  */
  const casesGridRef = useRef<HTMLDivElement | null>(null);
  const contactsSectionRef = useRef<HTMLElement | null>(null);
  const contactsImageRef = useRef<HTMLImageElement | null>(null);
  const modalCloseButtonRef = useRef<HTMLButtonElement | null>(null);
  const heroTitleAnchorRef = useRef<HTMLSpanElement | null>(null);
  const heroCopyRef = useRef<HTMLParagraphElement | null>(null);
  const syncingFromHistory = useRef(false);
  const historyExtrasRef = useRef<{ modalOpen?: boolean; documentOpen?: boolean }>({});
  const patientSessionRef = useRef(patientSession);
  patientSessionRef.current = patientSession;
  const isMobileCasesLayout = useSyncExternalStore(
    subscribeMobileCasesMQ,
    getMobileCasesSnapshot,
    getMobileCasesServerSnapshot,
  );

  useLayoutEffect(() => {
    const anchor = heroTitleAnchorRef.current;
    const copy = heroCopyRef.current;
    if (!anchor || !copy) {
      return;
    }

    const syncWidth = () => {
      if (window.innerWidth <= 980) {
        copy.style.removeProperty('--hero-copy-max-width');
        return;
      }
      const width = anchor.offsetWidth;
      if (width > 0) {
        copy.style.setProperty('--hero-copy-max-width', `${width}px`);
      }
    };

    syncWidth();
    const observer = new ResizeObserver(syncWidth);
    observer.observe(anchor);
    window.addEventListener('resize', syncWidth);
    let cancelled = false;
    document.fonts?.ready.then(() => {
      if (!cancelled) {
        syncWidth();
      }
    });

    return () => {
      cancelled = true;
      observer.disconnect();
      window.removeEventListener('resize', syncWidth);
    };
  }, []);

  useEffect(() => {
    const section = contactsSectionRef.current;
    const image = contactsImageRef.current;
    if (!section || !image) {
      return;
    }

    const desktopQuery = window.matchMedia('(min-width: 992px)');
    let frameId = 0;

    const updateParallax = () => {
      frameId = 0;
      if (!desktopQuery.matches) {
        image.style.transform = '';
        image.style.willChange = '';
        return;
      }

      const rect = section.getBoundingClientRect();
      const viewportHeight = window.innerHeight;
      const progress = (viewportHeight - rect.top) / (viewportHeight + rect.height);
      const clampedProgress = Math.min(1, Math.max(0, progress));
      const translateY = -11 + clampedProgress * 8;

      image.style.willChange = 'transform';
      image.style.transform = `translate3d(0, ${translateY.toFixed(3)}%, 0) scale3d(1.1, 1.1, 1)`;
    };

    const queueParallaxUpdate = () => {
      if (frameId !== 0) {
        return;
      }
      frameId = window.requestAnimationFrame(updateParallax);
    };

    queueParallaxUpdate();
    window.addEventListener('scroll', queueParallaxUpdate, { passive: true });
    window.addEventListener('resize', queueParallaxUpdate);
    desktopQuery.addEventListener('change', queueParallaxUpdate);

    return () => {
      if (frameId !== 0) {
        window.cancelAnimationFrame(frameId);
      }
      window.removeEventListener('scroll', queueParallaxUpdate);
      window.removeEventListener('resize', queueParallaxUpdate);
      desktopQuery.removeEventListener('change', queueParallaxUpdate);
      image.style.transform = '';
      image.style.willChange = '';
    };
  }, []);

  useEffect(() => {
    if (!isMobileCasesLayout) {
      return;
    }

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    const grid = casesGridRef.current;
    if (!grid) {
      return;
    }

    let cancelled = false;
    let userInteracted = false;

    const stopHint = () => {
      userInteracted = true;
    };

    grid.addEventListener('touchstart', stopHint, { passive: true });
    grid.addEventListener('pointerdown', stopHint);
    grid.addEventListener('wheel', stopHint, { passive: true });

    const wait = (ms: number) =>
      new Promise<void>((resolve) => {
        window.setTimeout(resolve, ms);
      });

    const runHint = async () => {
      const distance = Math.min(84, Math.max(44, grid.clientWidth * 0.18));

      for (let i = 0; i < 2; i += 1) {
        if (cancelled || userInteracted) {
          break;
        }

        grid.scrollTo({ left: distance, behavior: 'smooth' });
        await wait(460);

        if (cancelled || userInteracted) {
          break;
        }

        grid.scrollTo({ left: 0, behavior: 'smooth' });
        await wait(520);
      }
    };

    const startTimeout = window.setTimeout(() => {
      void runHint();
    }, 420);

    return () => {
      cancelled = true;
      window.clearTimeout(startTimeout);
      grid.removeEventListener('touchstart', stopHint);
      grid.removeEventListener('pointerdown', stopHint);
      grid.removeEventListener('wheel', stopHint);
    };
  }, [isMobileCasesLayout]);

  const pushAppHistory = useCallback((
    nextView: SiteView,
    nextTab: PrivateAreaTab,
    url: string,
    extras: { modalOpen?: boolean; documentOpen?: boolean } = {},
    mode: 'push' | 'replace' = 'push',
  ) => {
    if (syncingFromHistory.current) return;
    historyExtrasRef.current = extras;
    const state = buildHistoryState(nextView, nextTab, extras);
    if (mode === 'replace') {
      window.history.replaceState(state, '', url);
    } else {
      window.history.pushState(state, '', url);
    }
  }, []);

  const closeModal = useCallback(() => {
    if (!activeModal) return;
    if (historyExtrasRef.current.modalOpen) {
      window.history.back();
      return;
    }
    setActiveModal(null);
  }, [activeModal]);

  const openModal = useCallback((payload: ModalPayload) => {
    setActiveModal(payload);
    pushAppHistory(
      siteView,
      privateAreaTab,
      `${window.location.pathname}${window.location.hash || '#top'}`,
      { modalOpen: true, documentOpen: historyExtrasRef.current.documentOpen },
    );
  }, [privateAreaTab, pushAppHistory, siteView]);

  useEffect(() => {
    if (!activeModal) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    const previouslyFocusedElement = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    document.body.style.overflow = 'hidden';
    modalCloseButtonRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeModal();
      }
    };

    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
      previouslyFocusedElement?.focus();
    };
  }, [activeModal, closeModal]);

  useEffect(() => {
    const revealElements = Array.from(
      document.querySelectorAll<HTMLElement>('.reveal-on-scroll'),
    );

    if (revealElements.length === 0) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) {
            return;
          }
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        });
      },
      {
        threshold: 0.24,
        rootMargin: '0px 0px -14% 0px',
      },
    );

    revealElements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [siteView, privateAreaTab]);

  const handleFaqClick = (index: number) => {
    setFaqOpenIndex((prev) => (prev === index ? null : index));
  };

  const clearPatientView = useCallback(() => {
    setPatientSession(null);
    setPatientIdentifier('');
    setPatientSecret('');
    setPatientIdentifierError('');
    setPatientSecretError('');
    setPrivateAreaTab('dashboard');
    setPatientAppointments([]);
    setAppointmentStatus('loading');
    setAppointmentPage(0);
    setPatientDocuments([]);
    setDocumentStatus('loading');
    setSelectedDocument(null);
    documentButtonRef.current = null;
    setAppointmentStatusFilter('all');
    setAppointmentDateFrom('');
    setAppointmentDateTo('');
    setDocumentCategoryFilter('all');
    setDocumentDateFrom('');
    setDocumentDateTo('');
    setDocumentPage(0);
  }, []);

  const expirePatientSession = useCallback(() => {
    clearPatientView();
    setPatientAuthError('La sessione è terminata. Accedi di nuovo.');
    setSiteView('private-login');
    pushAppHistory('private-login', 'dashboard', patientHash(), {}, 'replace');
  }, [clearPatientView, pushAppHistory]);

  // History browser: frecce indietro/avanti sincronizzano viste, tab, modal e PDF.
  useEffect(() => {
    const initial = parseAppLocation();
    const bootView = initial.siteView === 'private-dashboard' ? 'private-login' : initial.siteView;
    window.history.replaceState(
      buildHistoryState(bootView, initial.privateAreaTab),
      '',
      `${window.location.pathname}${window.location.hash || ''}`,
    );
    if (initial.isPatientRoute) {
      syncingFromHistory.current = true;
      setSiteView('private-login');
      setPrivateAreaTab(initial.privateAreaTab);
      syncingFromHistory.current = false;
    }

    const onPopState = (event: PopStateEvent) => {
      const state = (event.state as AppHistoryState | null) ?? null;
      const parsed = parseAppLocation();
      syncingFromHistory.current = true;

      const nextView = state?.siteView ?? parsed.siteView;
      const nextTab = state?.privateAreaTab ?? parsed.privateAreaTab;
      const modalOpen = Boolean(state?.modalOpen);
      const documentOpen = Boolean(state?.documentOpen);
      historyExtrasRef.current = { modalOpen, documentOpen };

      if (!modalOpen) setActiveModal(null);
      if (!documentOpen) {
        const button = documentButtonRef.current;
        setSelectedDocument(null);
        documentButtonRef.current = null;
        if (button) window.requestAnimationFrame(() => button.focus());
      }

      if (nextView === 'private-dashboard' && !patientSessionRef.current) {
        setSiteView('private-login');
        setPrivateAreaTab('dashboard');
      } else {
        setSiteView(nextView);
        setPrivateAreaTab(nextTab);
      }

      syncingFromHistory.current = false;
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const channel = new BroadcastChannel('menini-patient-session');
    patientChannel.current = channel;
    channel.onmessage = (event) => {
      if (event.data === 'session-changed' && siteView === 'private-dashboard') expirePatientSession();
    };
    return () => {
      patientChannel.current = null;
      channel.close();
    };
  }, [expirePatientSession, siteView]);

  useEffect(() => {
    if (!patientSession) return;
    const checkExpiry = () => {
      if (Date.now() >= patientSession.expiresAt) expirePatientSession();
    };
    const pageRestored = (event: PageTransitionEvent) => {
      if (event.persisted) expirePatientSession();
    };
    const timer = window.setTimeout(checkExpiry, Math.max(0, patientSession.expiresAt - Date.now()));
    window.addEventListener('pageshow', pageRestored);
    document.addEventListener('visibilitychange', checkExpiry);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pageshow', pageRestored);
      document.removeEventListener('visibilitychange', checkExpiry);
    };
  }, [expirePatientSession, patientSession]);

  const showAppointments = privateAreaTab === 'dashboard' || privateAreaTab === 'appointments';
  const showDocuments = privateAreaTab === 'dashboard' || privateAreaTab === 'documents';
  useEffect(() => {
    if (siteView !== 'private-dashboard' || !patientSession || !showAppointments) return;
    const controller = new AbortController();
    setAppointmentStatus('loading');
    setPatientAppointments([]);
    void getPatientAppointments(patientSession.id, controller.signal).then(({ appointments }) => {
      if (controller.signal.aborted) return;
      setPatientAppointments(appointments);
      setAppointmentStatus('ready');
    }).catch((error: unknown) => {
      if (controller.signal.aborted) return;
      if (error instanceof PatientApiError && error.status === 401) expirePatientSession();
      else setAppointmentStatus('error');
    });
    return () => controller.abort();
  }, [appointmentsRetry, expirePatientSession, patientSession, showAppointments, siteView]);

  useEffect(() => {
    if (siteView !== 'private-dashboard' || !patientSession || !showDocuments) return;
    const controller = new AbortController();
    setDocumentStatus('loading');
    setPatientDocuments([]);
    void getPatientDocuments(patientSession.id, controller.signal).then(({ documents }) => {
      if (controller.signal.aborted) return;
      setPatientDocuments(documents);
      setDocumentStatus('ready');
    }).catch((error: unknown) => {
      if (controller.signal.aborted) return;
      if (error instanceof PatientApiError && error.status === 401) expirePatientSession();
      else setDocumentStatus('error');
    });
    return () => controller.abort();
  }, [documentsRetry, expirePatientSession, patientSession, showDocuments, siteView]);

  const changePrivateTab = (tab: PrivateAreaTab) => {
    if (tab !== 'documents' && tab !== 'dashboard') {
      setSelectedDocument(null);
      documentButtonRef.current = null;
      setPatientDocuments([]);
      setDocumentStatus('loading');
    }
    if (tab !== 'documents') {
      setSelectedDocument(null);
      documentButtonRef.current = null;
    }
    setPrivateAreaTab(tab);
    pushAppHistory('private-dashboard', tab, patientHash(tab), {});
  };

  const openKpiDestination = (destination: 'appointments' | 'invoices' | 'quotes') => {
    if (destination === 'appointments') {
      setAppointmentStatusFilter('all');
      changePrivateTab('appointments');
      return;
    }
    setDocumentCategoryFilter(destination === 'invoices' ? 'Fatture' : 'Preventivi');
    setDocumentDateFrom('');
    setDocumentDateTo('');
    setDocumentPage(0);
    changePrivateTab('documents');
  };

  const handlePatientLogout = async (destination: SiteView = 'private-login') => {
    clearPatientView();
    setPatientAuthError('');
    setIsPatientAuthPending(true);
    setSiteView('private-login');
    patientChannel.current?.postMessage('session-changed');
    try {
      await logoutPatient();
      setLogoutNeedsRetry(false);
      setSiteView(destination);
      if (destination === 'public') {
        pushAppHistory('public', 'dashboard', `${window.location.pathname}#top`, {}, 'replace');
      } else {
        pushAppHistory('private-login', 'dashboard', patientHash(), {}, 'replace');
      }
    } catch {
      setLogoutNeedsRetry(true);
      setPatientAuthError('Impossibile confermare l’uscita. Riprova a uscire.');
    } finally {
      setIsPatientAuthPending(false);
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  };

  const goToPublicSite = () => {
    if (isPatientAuthPending) return;
    if (logoutNeedsRetry || siteView === 'private-dashboard') {
      void handlePatientLogout('public');
      return;
    }
    clearPatientView();
    setSiteView('public');
    pushAppHistory('public', 'dashboard', `${window.location.pathname}#top`);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const goToPatientLogin = () => {
    historyExtrasRef.current = {};
    setActiveModal(null);
    setPatientAuthError('');
    setSiteView('private-login');
    setPrivateAreaTab('dashboard');
    pushAppHistory('private-login', 'dashboard', patientHash());
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handlePatientLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isPatientAuthPending || logoutNeedsRetry) return;
    const normalizedIdentifier = patientIdentifier.trim();
    setPatientIdentifierError(normalizedIdentifier ? '' : 'Inserisci il codice paziente.');
    setPatientSecretError(patientSecret ? '' : 'Inserisci la password.');
    if (!normalizedIdentifier || !patientSecret) return;

    setPatientAuthError('');
    setIsPatientAuthPending(true);
    patientChannel.current?.postMessage('session-changed');
    try {
      const startedAt = Date.now();
      const { expiresInMs, sessionId } = await loginPatient(normalizedIdentifier, patientSecret);
      patientChannel.current?.postMessage('session-changed');
      setPatientSession({ id: sessionId, expiresAt: startedAt + expiresInMs });
      setPatientIdentifier('');
      setSiteView('private-dashboard');
      setPrivateAreaTab('dashboard');
      // replace: indietro dal dashboard torna al sito pubblico, non al form di login
      pushAppHistory('private-dashboard', 'dashboard', patientHash('dashboard'), {}, 'replace');
      window.scrollTo({ top: 0, behavior: 'auto' });
    } catch (error) {
      if (error instanceof PatientApiError && error.status === 401) {
        setPatientAuthError('Codice paziente o password non corretti.');
      } else if (error instanceof PatientApiError && error.status === 429) {
        setPatientAuthError('Troppi tentativi. Attendi qualche minuto prima di riprovare.');
      } else {
        setPatientAuthError('Accesso momentaneamente non disponibile. Riprova o contatta la segreteria.');
      }
    } finally {
      setPatientSecret('');
      setIsPatientAuthPending(false);
    }
  };

  /* Promemoria WA
  const handleWhatsappSelection = (rowId: string) => {
    setWhatsappRows((previous) =>
      previous.map((row) =>
        row.id === rowId && row.isConfirmed ? { ...row, sendReminder: !row.sendReminder } : row,
      ),
    );
  };

  const handleWhatsappPrepare = () => {
    setWhatsappBatchStatus('ready');
  };

  const handleWhatsappSend = () => {
    setWhatsappBatchStatus('sent');
  };
  */

  const openPatientDocument = (item: PatientDocument, button: HTMLButtonElement) => {
    documentButtonRef.current = button;
    setSelectedDocument(item);
    pushAppHistory(
      'private-dashboard',
      privateAreaTab,
      patientHash(privateAreaTab),
      { documentOpen: true },
    );
  };

  const closePatientDocument = () => {
    if (historyExtrasRef.current.documentOpen) {
      window.history.back();
      return;
    }
    setSelectedDocument(null);
    const button = documentButtonRef.current;
    documentButtonRef.current = null;
    window.requestAnimationFrame(() => button?.focus());
  };

  const futureAppointmentsCount = patientAppointments.length;
  const invoiceCount = patientDocuments.filter((document) => document.type === 'invoice').length;
  const quoteCount = patientDocuments.filter((document) => document.type === 'quote').length;
  // Promemoria WA: const selectedWhatsappRecipients = whatsappRows.filter((row) => row.sendReminder && row.isConfirmed).length;
  const visibleAppointments = patientAppointments.filter((appointment) => {
    const matchesStatus =
      appointmentStatusFilter === 'all' || appointment.confirmed === (appointmentStatusFilter === 'confirmed');
    const matchesFrom = appointmentDateFrom ? appointment.date >= appointmentDateFrom : true;
    const matchesTo = appointmentDateTo ? appointment.date <= appointmentDateTo : true;
    return matchesStatus && matchesFrom && matchesTo;
  });
  const mobileAppointmentPageCount = Math.max(1, Math.ceil(visibleAppointments.length / Math.max(1, mobileApptsPerPage)));
  const currentAppointmentPage = Math.min(appointmentPage, mobileAppointmentPageCount - 1);
  const pagedAppointments = isMobileCasesLayout
    ? visibleAppointments.slice(
        currentAppointmentPage * mobileApptsPerPage,
        currentAppointmentPage * mobileApptsPerPage + mobileApptsPerPage,
      )
    : visibleAppointments;
  const visibleDocuments = patientDocuments.filter((document) => {
    const matchesCategory =
      documentCategoryFilter === 'all' ? true : document.category === documentCategoryFilter;
    const matchesFrom = documentDateFrom ? (document.date ?? '') >= documentDateFrom : true;
    const matchesTo = documentDateTo ? (document.date ?? '9999') <= documentDateTo : true;
    return matchesCategory && matchesFrom && matchesTo;
  });
  const documentCategories = Array.from(new Set(patientDocuments.map((document) => document.category)));
  const mobileDocumentPageCount = Math.max(1, Math.ceil(visibleDocuments.length / Math.max(1, mobileDocsPerPage)));
  const currentDocumentPage = Math.min(documentPage, mobileDocumentPageCount - 1);
  const pagedDocuments = isMobileCasesLayout
    ? visibleDocuments.slice(
        currentDocumentPage * mobileDocsPerPage,
        currentDocumentPage * mobileDocsPerPage + mobileDocsPerPage,
      )
    : visibleDocuments;

  useEffect(() => {
    setAppointmentPage(0);
  }, [appointmentStatusFilter, appointmentDateFrom, appointmentDateTo]);

  useEffect(() => {
    setDocumentPage(0);
  }, [documentCategoryFilter, documentDateFrom, documentDateTo]);

  useLayoutEffect(() => {
    if (!isMobileCasesLayout || privateAreaTab !== 'appointments') {
      return;
    }

    const list = appointmentsListRef.current;
    if (!list) {
      return;
    }

    const parseGap = (value: string) => (value && value !== 'normal' ? Number.parseFloat(value) || 0 : 0);

    const measure = () => {
      const layout = list.parentElement;
      const filter = layout?.querySelector<HTMLElement>('.patient-filter-row-visits');
      const cards = [...list.querySelectorAll<HTMLElement>('.patient-appointment-card')];
      if (!layout || !filter || cards.length === 0) {
        return;
      }

      const layoutHeight = layout.clientHeight;
      if (layoutHeight <= 0) {
        return;
      }

      const layoutGap = parseGap(window.getComputedStyle(layout).rowGap);
      const cardGap = parseGap(window.getComputedStyle(list).rowGap);
      const filterHeight = filter.getBoundingClientRect().height;
      const pager = layout.querySelector<HTMLElement>('.patient-visits-pager');
      const pagerHeight = pager?.getBoundingClientRect().height ?? 32;
      const heights = cards.map((card) => card.getBoundingClientRect().height).filter((height) => height > 0);
      if (heights.length === 0) {
        return;
      }

      const fitCount = (reservePager: boolean) => {
        const reserved = filterHeight + layoutGap + (reservePager ? pagerHeight + layoutGap : 0);
        const available = layoutHeight - reserved;
        let used = 0;
        let count = 0;
        for (const height of heights) {
          const next = used + (count > 0 ? cardGap : 0) + height;
          if (count > 0 && next > available + 0.5) {
            break;
          }
          used = next;
          count += 1;
        }
        return Math.max(1, count);
      };

      const total = Number(list.dataset.total || '0');
      const withoutPager = fitCount(false);
      const next = total > withoutPager ? fitCount(true) : withoutPager;
      setMobileApptsPerPage((current) => (current === next ? current : next));
    };

    measure();
    const observer = new ResizeObserver(measure);
    const layout = list.parentElement;
    observer.observe(list);
    if (layout) {
      observer.observe(layout);
    }
    return () => observer.disconnect();
  }, [isMobileCasesLayout, privateAreaTab, visibleAppointments.length]);

  useLayoutEffect(() => {
    if (!isMobileCasesLayout || privateAreaTab !== 'documents') {
      return;
    }

    const list = documentsListRef.current;
    if (!list) {
      return;
    }

    const parseGap = (value: string) => (value && value !== 'normal' ? Number.parseFloat(value) || 0 : 0);

    const measure = () => {
      const layout = list.parentElement;
      const filter = layout?.querySelector<HTMLElement>('.patient-filter-row-docs');
      const card = list.querySelector<HTMLElement>('.patient-document-card');
      if (!layout || !filter || !card) {
        return;
      }

      const cardHeight = card.getBoundingClientRect().height;
      const layoutHeight = layout.clientHeight;
      if (cardHeight <= 0 || layoutHeight <= 0) {
        return;
      }

      const layoutGap = parseGap(window.getComputedStyle(layout).rowGap);
      const cardGap = parseGap(window.getComputedStyle(list).rowGap);
      const filterHeight = filter.getBoundingClientRect().height;
      const pager = layout.querySelector<HTMLElement>('.patient-docs-pager');
      const pagerHeight = pager?.getBoundingClientRect().height ?? 32;
      const total = Number(list.dataset.total || '0');

      const fitCount = (reservePager: boolean) => {
        const reserved = filterHeight + layoutGap + (reservePager ? pagerHeight + layoutGap : 0);
        const available = layoutHeight - reserved;
        if (available < cardHeight) {
          return 1;
        }
        return Math.max(1, Math.floor((available + cardGap + 0.5) / (cardHeight + cardGap)));
      };

      const withoutPager = fitCount(false);
      const next = total > withoutPager ? fitCount(true) : withoutPager;
      setMobileDocsPerPage((current) => (current === next ? current : next));
    };

    measure();
    const observer = new ResizeObserver(measure);
    const layout = list.parentElement;
    observer.observe(list);
    if (layout) {
      observer.observe(layout);
    }
    return () => observer.disconnect();
  }, [isMobileCasesLayout, privateAreaTab, visibleDocuments.length]);
  const isPrivateArea = siteView !== 'public';

  const renderCaseInfoCard = (groupIndex: number) => {
    const infoCard = CASE_INFO_CARDS[groupIndex];
    const staggerStyle = {
      ['--stagger' as string]: `${70 + groupIndex * 48}ms`,
    } as CSSProperties;

    return (
      <article
        key={`info-card-${groupIndex}`}
        className="case-card case-card-info case-card-clickable reveal-on-scroll"
        style={staggerStyle}
        onClick={() =>
          openModal({
            category: 'Approfondimento clinico',
            title: infoCard.title,
            description: infoCard.description,
            images: getModalImages(infoCard.title),
          })
        }
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            openModal({
              category: 'Approfondimento clinico',
              title: infoCard.title,
              description: infoCard.description,
              images: getModalImages(infoCard.title),
            });
          }
        }}
        role="button"
        tabIndex={0}
      >
        <h3 className="case-info-title">{infoCard.title}</h3>
        <p className="case-info-copy">{infoCard.description}</p>
      </article>
    );
  };

  const renderCasePhotoCard = (item: BeforeAfterItem, index: number) => {
    const staggerStyle = {
      ['--stagger' as string]: `${70 + (index % 8) * 28}ms`,
    } as CSSProperties;

    return (
      <article
        key={`${item.caption}-${index}`}
        className="case-card case-card-regular reveal-on-scroll"
        style={staggerStyle}
      >
        <div className="case-media">
          <figure className="case-half">
            <img src={item.beforeSrc} alt={`Prima trattamento ${index + 1}`} loading="lazy" decoding="async" />
            <figcaption className="case-label">Prima</figcaption>
          </figure>
          <figure className="case-half">
            <img src={item.afterSrc} alt={`Dopo trattamento ${index + 1}`} loading="lazy" decoding="async" />
            <figcaption className="case-label">Dopo</figcaption>
          </figure>
        </div>
        <p className="case-caption">{item.caption}</p>
      </article>
    );
  };

  return (
    <div
      className={`desktop-root${isPrivateArea ? ' private-app-shell' : ''}${
        siteView === 'private-login' ? ' private-login-view' : ''
      }`}
    >
      <div className="site">
        {siteView === 'public' ? (
          <>
        <header className="topbar" id="top">
          <div className="container">
            <div className="nav">
              <a className="brand" href="#top" aria-label="Studio Dentistico Menini">
                <img
                  className="brand-logo"
                  src="/images/brand-identity/logo-svg-but-with-black-circle-color.svg"
                  alt=""
                  aria-hidden="true"
                />
                <img
                  className="brand-wordmark"
                  src="/images/brand-identity/studio-menini-scritta.png"
                  alt=""
                  aria-hidden="true"
                />
              </a>
              <nav className="center-nav" aria-label="Navigazione principale">
                <a href="#services"><span>Servizi</span></a>
                <a href="#cases"><span>I nostri pazienti</span></a>
                <a href="#values"><span>Valori</span></a>
              </nav>
              <div className="nav-right">
                <button
                  type="button"
                  className="btn btn-light patient-nav-button"
                  onClick={goToPatientLogin}
                >
                  <span className="nav-label-full">Area pazienti</span>
                  <span className="nav-label-compact">Pazienti</span>
                </button>
                <a className="btn btn-dark" href="#contacts">
                  <span className="nav-label-full">Contattaci</span>
                  <span className="nav-label-compact">Contatti</span>
                </a>
              </div>
            </div>
          </div>
        </header>

        <section className="hero-section">
          <div className="container">
            <div className="hero-card">
              <div className="hero-content">
                <h1 className="hero-title">
                  CI PRENDIAMO
                  <br />
                  <span className="hero-title-anchor" ref={heroTitleAnchorRef}>CURA DEL</span>
                  <br />
                  TUO SORRISO
                </h1>
                <p className="hero-copy" ref={heroCopyRef}>
                  Il nostro team esperto offre una gamma completa di servizi in un ambiente accogliente, per
                  garantire che la salute del tuo sorriso resti la nostra priorità.
                </p>
              </div>
              <div className="hero-image-wrap">
                <img
                  className="hero-image"
                  src="/images/generated/hero/hero-main.webp"
                  alt="Paziente sorridente"
                  fetchPriority="high"
                  decoding="async"
                />
              </div>
            </div>
          </div>
        </section>

        <section className="offers-wrap" id="services">
          <div className="container offers-layout">
            <div className="offers-intro reveal-on-scroll">
              <p className="offers-eyebrow">I nostri servizi</p>
              <h2 className="offers-title">I servizi</h2>
              <p className="offers-copy">
                Offriamo cure personalizzate, dalla pulizia dentale ai trattamenti estetici avanzati.
                Contattaci per il percorso più adatto al tuo sorriso.
              </p>
            </div>

            {SERVICE_CARD_ITEMS.map((service, index) => {
              const staggerStyle = {
                ['--stagger' as string]: `${90 + index * 58}ms`,
              } as CSSProperties;

              return (
                <article
                  key={service.id}
                  className={`service-card service-card-photo service-card-${index + 1} service-card-clickable reveal-on-scroll`}
                  style={{
                    ...staggerStyle,
                    backgroundImage: `linear-gradient(180deg, rgba(3,6,12,.16) 0%, rgba(3,6,12,.72) 54%, rgba(0,0,0,.9) 100%), linear-gradient(90deg, rgba(0,0,0,.54) 0%, rgba(0,0,0,.18) 55%, rgba(0,0,0,.48) 100%), url(${service.imageSrc})`,
                  }}
                  onClick={() =>
                    openModal({
                      category: 'Servizio',
                      title: service.title,
                      description: service.modalDescription,
                      images: getModalImages(service.title),
                    })
                  }
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      openModal({
                        category: 'Servizio',
                        title: service.title,
                        description: service.modalDescription,
                        images: getModalImages(service.title),
                      });
                    }
                  }}
                  role="button"
                  tabIndex={0}
                >
                  <div className="service-index">/{index + 1}</div>
                  <div>
                    <h3>{service.title}</h3>
                    <p>{service.shortDescription}</p>
                  </div>
                </article>
              );
            })}

            <div
              className="service-image-main reveal-on-scroll"
              style={{ ['--stagger' as string]: '360ms' } as CSSProperties}
            >
              <img
                src="/images/studio/3.jpeg"
                alt="Ambiente dello Studio Dentistico Menini"
                loading="lazy"
                decoding="async"
              />
              <span className="service-image-arrow">↗</span>
            </div>
          </div>
        </section>

        <section className="clinic-wrap" id="clinic">
          <div className="container">
            <p className="eyebrow">Dove</p>
            <h2 className="title-xl reveal-on-scroll">La nostra clinica</h2>
            <p className="copy reveal-on-scroll" style={{ ['--stagger' as string]: '120ms' } as CSSProperties}>
              Uno spazio pensato per unire tecnologia, attenzione al paziente e precisione operativa.
            </p>

            <div className="clinic-collage">
              {CLINIC_COLLAGE_ITEMS.map((item, index) => {
                if (index === 1) {
                  return (
                    <article
                      key={item.alt}
                      className="clinic-photo clinic-photo-2 clinic-map-card reveal-on-scroll"
                      style={{ ['--stagger' as string]: `${90 + index * 45}ms` } as CSSProperties}
                    >
                      <div className="clinic-map-embed-wrap">
                        {mapsAllowed ? (
                          <iframe
                            className="clinic-map-embed"
                            src={GOOGLE_MAPS_EMBED_URL}
                            title="Mappa Studio Dentistico Menini, Via S. Gervasio 3/b, Belluno"
                            loading="lazy"
                            referrerPolicy="no-referrer-when-downgrade"
                            allowFullScreen
                          />
                        ) : (
                          <a
                            className="clinic-map-static-link"
                            href={GOOGLE_MAPS_URL}
                            target="_blank"
                            rel="noreferrer"
                            aria-label="Apri la posizione dello Studio Dentistico Menini su Google Maps"
                          >
                            <img
                              className="clinic-map-static-img"
                              src="/images/studio/mappa-studio.jpg"
                              alt="Posizione dello Studio Dentistico Menini, Via S. Gervasio 3/b, Belluno"
                              loading="lazy"
                              decoding="async"
                            />
                          </a>
                        )}
                        <a
                          className="clinic-map-open-link"
                          href={GOOGLE_MAPS_URL}
                          target="_blank"
                          rel="noreferrer"
                          aria-label="Apri la mappa dello Studio Dentistico Menini in Google Maps"
                        >
                          <span aria-hidden="true">↗</span>
                          <span>Apri la mappa</span>
                        </a>
                      </div>
                      <div className="clinic-map-details">
                        <p className="clinic-map-address">{STUDIO_ADDRESS}</p>
                        <a className="btn btn-light clinic-map-cta" href="#contacts">
                          Contattaci
                        </a>
                      </div>
                    </article>
                  );
                }

                return (
                  <figure
                    key={item.alt}
                    className={`clinic-photo clinic-photo-${index + 1} reveal-on-scroll`}
                    style={{ ['--stagger' as string]: `${90 + index * 45}ms` } as CSSProperties}
                  >
                    <img
                      src={item.src}
                      alt={item.alt}
                      loading="lazy"
                      decoding="async"
                      style={item.objectPosition ? { objectPosition: item.objectPosition } : undefined}
                    />
                  </figure>
                );
              })}
            </div>
          </div>
        </section>

        <section className="cases-wrap" id="cases">
          <div className="container">
            <p className="eyebrow">Prima e dopo</p>
            <h2 className="title-xl reveal-on-scroll">I nostri pazienti</h2>
            <p className="copy">
              Una selezione di casi trattati nello studio, organizzati a collage con
              <br />
              confronti prima/dopo e descrizioni sintetiche del trattamento eseguito.
            </p>

            <div className="cases-canvas">
              <div className="cases-scroll-hint" aria-hidden="true">
                <span>Scorri</span>
                <span className="cases-scroll-arrow">→</span>
              </div>
              <div className="cases-grid" ref={casesGridRef}>
                {isMobileCasesLayout
                  ? CASE_GROUPS.map((groupIndex) => {
                      const base = groupIndex * 6;
                      return (
                        <div key={`cases-column-${groupIndex}`} className="cases-column">
                          {renderCaseInfoCard(groupIndex)}
                          {renderCasePhotoCard(BEFORE_AFTER_ITEMS[base], base)}
                          {renderCasePhotoCard(BEFORE_AFTER_ITEMS[base + 1], base + 1)}
                        </div>
                      );
                    })
                  : CASE_GROUPS.flatMap((groupIndex) => {
                      const base = groupIndex * 6;
                      return [
                        renderCaseInfoCard(groupIndex),
                        ...BEFORE_AFTER_ITEMS.slice(base, base + 6).map((item, offset) =>
                          renderCasePhotoCard(item, base + offset),
                        ),
                      ];
                    })}
                {!isMobileCasesLayout ? (
                  <article className="case-card case-card-cta">
                    <p className="case-cta-eyebrow">Vuoi un risultato simile?</p>
                    <h3 className="case-cta-title">Prenota una valutazione personalizzata</h3>
                    <p className="case-cta-copy">
                      Ti guidiamo nella scelta del trattamento più adatto al tuo sorriso.
                    </p>
                    <a className="btn btn-dark case-cta-button" href="#contacts">
                      Contattaci
                    </a>
                  </article>
                ) : null}
              </div>
            </div>
          </div>
        </section>

        <section className="values-wrap" id="values">
          <div className="container">
            <p className="eyebrow">Identità clinica</p>
            <h2 className="title-xl reveal-on-scroll">I nostri valori</h2>
            <div className="values-editorial-grid">
              {VALUE_PANELS.map((panel, index) => {
                const staggerStyle = {
                  ['--stagger' as string]: `${70 + index * 40}ms`,
                } as CSSProperties;

                if (panel.kind === 'photo') {
                  return (
                    <figure
                      key={panel.className}
                      className={`value-photo ${panel.className} reveal-on-scroll`}
                      style={staggerStyle}
                    >
                      <img
                        src={panel.imageSrc}
                        alt={panel.imageAlt}
                        loading="lazy"
                        decoding="async"
                        style={{
                          objectPosition: panel.imagePosition ?? 'center center',
                        }}
                      />
                    </figure>
                  );
                }

                return (
                  <article
                    key={panel.className}
                    className={`value-note ${panel.className} reveal-on-scroll value-note-clickable`}
                    style={staggerStyle}
                    onClick={() =>
                      openModal({
                        category: panel.tag ?? 'Valori',
                        title: panel.title ?? 'Approfondimento',
                        description: panel.description ?? '',
                        images: getModalImages(panel.title ?? panel.tag ?? 'valori'),
                      })
                    }
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        openModal({
                          category: panel.tag ?? 'Valori',
                          title: panel.title ?? 'Approfondimento',
                          description: panel.description ?? '',
                          images: getModalImages(panel.title ?? panel.tag ?? 'valori'),
                        });
                      }
                    }}
                    role="button"
                    tabIndex={0}
                  >
                    <p className="value-note-tag">{panel.tag}</p>
                    <span className="value-note-arrow" aria-hidden="true">
                      ↗
                    </span>
                    <h3>{panel.title}</h3>
                    <p>{panel.description}</p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section className="section-faq" id="faq">
          <div className="container">
            <p className="eyebrow">FAQ</p>
            <h2 className="title-xl reveal-on-scroll">Hai domande?</h2>

            <div className="faq-box reveal-on-scroll">
              {DESKTOP_FAQ_ITEMS.map((item, index) => (
                <div
                  key={item.question}
                  className={`faq-item${faqOpenIndex === index ? ' open' : ''}`}
                >
                  <button
                    type="button"
                    className="faq-question"
                    onClick={() => handleFaqClick(index)}
                    aria-expanded={faqOpenIndex === index}
                    aria-controls={`faq-answer-${index}`}
                  >
                    <span>{item.question}</span>
                    <span className="faq-icon">+</span>
                  </button>
                  <div id={`faq-answer-${index}`} className="faq-answer">
                    {item.answer}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="book-wrap" id="contacts" ref={contactsSectionRef}>
          <div className="container">
            <div className="book-image">
              <img
                ref={contactsImageRef}
                src="/images/studio/5.jpeg"
                alt="Interno dello Studio Dentistico Menini"
                loading="lazy"
                decoding="async"
              />
            </div>
            <div className="book-panel">
              <h2 className="book-title">Contatti</h2>
              <div className="contact-box">
                <div className="contact-list">
                  <article className="contact-pill">
                    <p className="contact-pill-label">E-mail studio</p>
                    <a className="contact-pill-value" href={`mailto:${STUDIO_EMAIL}`}>
                      {STUDIO_EMAIL}
                    </a>
                  </article>
                  <article className="contact-pill">
                    <p className="contact-pill-label">Telefono</p>
                    <a className="contact-pill-value" href="tel:0437940495">
                      {STUDIO_PHONE}
                    </a>
                  </article>
                  <article className="contact-pill">
                    <p className="contact-pill-label">Indirizzo</p>
                    <span className="contact-pill-value">{STUDIO_ADDRESS}</span>
                  </article>
                </div>
                <a className="submit contact-cta" href={GOOGLE_MAPS_URL} target="_blank" rel="noreferrer">
                  Indicazioni Google Maps
                </a>
              </div>
            </div>
          </div>
        </section>

        <footer className="footer" id="footer">
          <div className="container">
            <div className="footer-top">
              <div className="footer-col">
                <h4>Contatti studio</h4>
                <a href={`mailto:${STUDIO_EMAIL}`}>{STUDIO_EMAIL}</a>
                <a href="tel:0437940495">{STUDIO_PHONE}</a>
                <p>{STUDIO_ADDRESS}</p>
              </div>

              <div className="footer-col">
                <h4>Mappa sezioni</h4>
                <a href="#top">Home</a>
                <a href="#services">Servizi</a>
                <a href="#clinic">La clinica</a>
                <a href="#cases">I nostri pazienti</a>
                <a href="#values">I nostri valori</a>
                <a href="#faq">FAQ</a>
                <a href="#contacts">Contatti</a>
              </div>

              <div className="footer-col">
                <h4>Informative</h4>
                <a href="/privacy-policy">Privacy Policy</a>
                <a href="/cookie-policy">Cookie Policy</a>
                <button type="button" className="footer-link-btn" onClick={resetCookieConsent}>
                  Preferenze cookie
                </button>
              </div>
            </div>

            <div className="footer-bottom">
              <div>© Studio Dentistico Dr. Italo e Dr. Francesco Menini — P.IVA 00663490258</div>
              <div>Tutti i diritti riservati</div>
            </div>
          </div>
        </footer>

        {activeModal ? (
          <div className="site-modal-overlay" onClick={closeModal} role="presentation">
            <div
              className="site-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="site-modal-title"
              aria-describedby="site-modal-description"
              onClick={(event) => event.stopPropagation()}
            >
              <button
                type="button"
                className="site-modal-close"
                aria-label="Chiudi modale"
                onClick={closeModal}
                ref={modalCloseButtonRef}
              >
                ×
              </button>
              <p className="site-modal-eyebrow">{activeModal.category}</p>
              <h3 id="site-modal-title" className="site-modal-title">
                {activeModal.title}
              </h3>
              <p id="site-modal-description" className="site-modal-copy">
                {activeModal.description}
              </p>
              <div className="site-modal-mosaic" aria-hidden="true">
                {activeModal.images.map((image, index) => (
                  <figure
                    key={`${activeModal.title}-${image}`}
                    className={`site-modal-mosaic-item site-modal-mosaic-item-${index + 1}`}
                  >
                    <img src={image} alt="" loading="lazy" />
                  </figure>
                ))}
              </div>
            </div>
          </div>
        ) : null}
        <CookieBanner />
          </>
        ) : (
          <>
            <PrivateAreaHeader
              id="patient-top"
              onHome={goToPublicSite}
              disabled={isPatientAuthPending}
              navigation={siteView === 'private-dashboard' && (
                <nav className="center-nav patient-top-nav" aria-label="Navigazione area pazienti">
                  {PRIVATE_NAV_ITEMS.map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      className={`patient-top-nav-button${privateAreaTab === item.key ? ' is-active' : ''}`}
                      onClick={() => changePrivateTab(item.key)}
                      aria-current={privateAreaTab === item.key ? 'page' : undefined}
                    >
                      <span className="patient-nav-label-full">{item.label}</span>
                      <span className="patient-nav-label-compact">
                        {item.key === 'dashboard' ? 'Home' : item.key === 'appointments' ? 'Visite' : item.key === 'documents' ? 'Docs' : 'Chat'}
                      </span>
                    </button>
                  ))}
                </nav>
              )}
            >
              {siteView === 'private-dashboard' ? (
                <button type="button" className="btn btn-dark" onClick={() => void handlePatientLogout()}>Logout</button>
              ) : (
                <button type="button" className="btn btn-light patient-nav-button" disabled={isPatientAuthPending} onClick={goToPublicSite}>
                  Torna al sito
                </button>
              )}
            </PrivateAreaHeader>

            {siteView === 'private-login' ? (
              <PrivateLoginLayout
                id="patient-home"
                eyebrow="Area riservata"
                title="Cura e tecnologia per il tuo sorriso."
                description={<>Accesso dedicato ai pazienti dello Studio Menini.<br />Le credenziali sono fornite dalla segreteria: nessuna registrazione online.</>}
                formDescription="Inserisci le credenziali ricevute in studio e premi Login."
                reveal
              >
                <form className="patient-auth-form" onSubmit={handlePatientLogin} noValidate>
                  <label className="patient-auth-label" htmlFor="patient-code">
                    Codice paziente
                  </label>
                  <input
                    id="patient-code"
                    className={`patient-auth-input${patientIdentifierError ? ' is-error' : ''}`}
                    value={patientIdentifier}
                    onChange={(event) => {
                      setPatientIdentifier(event.target.value);
                      if (patientIdentifierError) {
                        setPatientIdentifierError('');
                      }
                    }}
                    placeholder="Es. MENINI-001"
                    maxLength={128}
                    autoComplete="username"
                    aria-invalid={patientIdentifierError ? 'true' : 'false'}
                    aria-describedby={patientIdentifierError ? 'patient-code-error' : undefined}
                  />
                  {patientIdentifierError ? (
                    <p id="patient-code-error" className="patient-auth-error">
                      {patientIdentifierError}
                    </p>
                  ) : null}

                  <label className="patient-auth-label" htmlFor="patient-password">
                    Password
                  </label>
                  <input
                    id="patient-password"
                    className={`patient-auth-input${patientSecretError ? ' is-error' : ''}`}
                    value={patientSecret}
                    onChange={(event) => {
                      setPatientSecret(event.target.value);
                      if (patientSecretError) {
                        setPatientSecretError('');
                      }
                    }}
                    placeholder="********"
                    type="password"
                    maxLength={256}
                    autoComplete="current-password"
                    aria-invalid={patientSecretError ? 'true' : 'false'}
                    aria-describedby={patientSecretError ? 'patient-password-error' : undefined}
                  />
                  {patientSecretError ? (
                    <p id="patient-password-error" className="patient-auth-error">
                      {patientSecretError}
                    </p>
                  ) : null}

                  {patientAuthError ? <p className="patient-auth-error" role="alert">{patientAuthError}</p> : null}

                  <button type="submit" className="btn btn-dark patient-auth-submit" disabled={isPatientAuthPending || logoutNeedsRetry}>
                    {isPatientAuthPending ? 'Accesso in corso…' : 'Login'}
                  </button>

                  {logoutNeedsRetry && (
                    <button type="button" className="btn btn-light" disabled={isPatientAuthPending} onClick={() => void handlePatientLogout()}>
                      Riprova a uscire
                    </button>
                  )}
                  <p className="patient-auth-assist">
                    Problemi di accesso?{' '}
                    <a className="patient-auth-assist-link" href={`mailto:${STUDIO_EMAIL}`}>
                      Contatta la segreteria.
                    </a>
                    <br />
                    Consulta la{' '}
                    <a className="patient-auth-assist-link" href="/privacy-policy">
                      Privacy Policy
                    </a>{' '}
                    e la{' '}
                    <a className="patient-auth-assist-link" href="/cookie-policy">
                      Cookie Policy
                    </a>
                    .
                  </p>
                </form>
              </PrivateLoginLayout>
            ) : (
              <>
                {privateAreaTab === 'dashboard' ? (
                  <section className="patient-dashboard-hero" id="patient-home">
                    <div className="container patient-dashboard-hero-grid">
                      <article className="patient-dashboard-card reveal-on-scroll">
                        <p className="offers-eyebrow">Area pazienti</p>
                        <h1 className="offers-title patient-dashboard-title">
                          <span className="patient-dashboard-title-line patient-dashboard-title-lead">Benvenuto nella tua</span>
                          <span className="patient-dashboard-title-line patient-dashboard-title-accent">area riservata</span>
                        </h1>
                        <p className="offers-copy">
                          Consulta i prossimi appuntamenti e i documenti,<br className="patient-dashboard-copy-break" /> oppure scrivi alla segreteria.
                        </p>
                      </article>
                      <div className="patient-kpi-grid">
                        <button
                          type="button"
                          className="patient-kpi-card reveal-on-scroll"
                          style={{ ['--stagger' as string]: '80ms' } as CSSProperties}
                          onClick={() => openKpiDestination('appointments')}
                        >
                          <p>
                            <span className="patient-kpi-label-full">Appuntamenti futuri</span>
                            <span className="patient-kpi-label-mobile">Appuntamenti</span>
                          </p>
                          <strong>{appointmentStatus === 'ready' ? futureAppointmentsCount : '—'}</strong>
                        </button>
                        <button
                          type="button"
                          className="patient-kpi-card reveal-on-scroll"
                          style={{ ['--stagger' as string]: '120ms' } as CSSProperties}
                          onClick={() => openKpiDestination('invoices')}
                        >
                          <p>
                            <span className="patient-kpi-label-full">Fatture</span>
                            <span className="patient-kpi-label-mobile">Fatture</span>
                          </p>
                          <strong>{documentStatus === 'ready' ? invoiceCount : '—'}</strong>
                        </button>
                        <button
                          type="button"
                          className="patient-kpi-card reveal-on-scroll"
                          style={{ ['--stagger' as string]: '160ms' } as CSSProperties}
                          onClick={() => openKpiDestination('quotes')}
                        >
                          <p>
                            <span className="patient-kpi-label-full">Preventivi</span>
                            <span className="patient-kpi-label-mobile">Preventivi</span>
                          </p>
                          <strong>{documentStatus === 'ready' ? quoteCount : '—'}</strong>
                        </button>
                      </div>
                    </div>
                  </section>
                ) : null}

                <main className={`patient-main patient-main-${privateAreaTab}`}>
                  <section className="patient-workspace-wrap" id="patient-services">
                    <div className="container">
                      <article className="patient-workspace-panel reveal-on-scroll" style={{ ['--stagger' as string]: '90ms' } as CSSProperties}>
                      {privateAreaTab === 'dashboard' ? (
                        <div className="patient-panel-grid">
                          <article className="patient-feature-card patient-feature-card-chat">
                            <img src="/images/generated/hero/hero-main.webp" alt="" aria-hidden="true" />
                            <div className="patient-feature-overlay patient-feature-overlay-chat" />
                            <div className="patient-feature-content">
                              <p className="patient-feature-tag patient-feature-tag-chat">Comunicazione</p>
                              <h3>Scrivi allo studio</h3>
                              <p className="patient-feature-copy-single-line">Fai una domanda o contatta la segreteria.</p>
                              <button type="button" className="patient-flow-button patient-flow-button-green" onClick={() => changePrivateTab('chat')}>
                                <svg className="patient-flow-arrow patient-flow-arrow-left" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                                  <path d="M5 12h14m-5-5 5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                </svg>
                                <span className="patient-flow-label">Vai ai messaggi</span>
                                <span className="patient-flow-orb" aria-hidden="true" />
                                <svg className="patient-flow-arrow patient-flow-arrow-right" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                                  <path d="M5 12h14m-5-5 5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                </svg>
                              </button>
                            </div>
                          </article>
                          <article className="patient-feature-card patient-feature-card-docs">
                            <img src="/images/generated/values/value-01.webp" alt="" aria-hidden="true" />
                            <div className="patient-feature-overlay patient-feature-overlay-docs" />
                            <div className="patient-feature-content">
                              <p className="patient-feature-tag patient-feature-tag-docs">Documenti</p>
                              <h3>I tuoi documenti</h3>
                              <p className="patient-feature-copy-single-line">
                                Consulta fatture, preventivi e certificati sanitari.
                              </p>
                              <button type="button" className="patient-flow-button patient-flow-button-blue" onClick={() => changePrivateTab('documents')}>
                                <svg className="patient-flow-arrow patient-flow-arrow-left" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                                  <path d="M5 12h14m-5-5 5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                </svg>
                                <span className="patient-flow-label">Vai ai documenti</span>
                                <span className="patient-flow-orb" aria-hidden="true" />
                                <svg className="patient-flow-arrow patient-flow-arrow-right" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                                  <path d="M5 12h14m-5-5 5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                </svg>
                              </button>
                            </div>
                          </article>
                        </div>
                      ) : null}

                      {privateAreaTab === 'appointments' ? (
                        <div className="patient-appointments-layout">
                          <div className="patient-filter-row patient-filter-row-visits">
                            <label>
                              Stato
                              <select
                                value={appointmentStatusFilter}
                                onChange={(event) =>
                                  setAppointmentStatusFilter(event.target.value)
                                }
                              >
                                <option value="all">Tutti</option>
                                <option value="confirmed">Confermato</option>
                                <option value="pending">Da confermare</option>
                              </select>
                            </label>
                            <label>
                              Dal
                              <input
                                type="date"
                                value={appointmentDateFrom}
                                onChange={(event) => setAppointmentDateFrom(event.target.value)}
                              />
                            </label>
                            <label>
                              Al
                              <input
                                type="date"
                                value={appointmentDateTo}
                                onChange={(event) => setAppointmentDateTo(event.target.value)}
                              />
                            </label>
                          </div>
                          <div className="patient-appointments-list" ref={appointmentsListRef} data-total={visibleAppointments.length}>
                            {appointmentStatus === 'loading' && <p className="patient-empty-state" role="status">Caricamento appuntamenti…</p>}
                            {appointmentStatus === 'error' && (
                              <div className="patient-empty-state">
                                <p role="alert">Impossibile caricare gli appuntamenti.</p>
                                <button className="btn btn-light" type="button" onClick={() => setAppointmentsRetry((attempt) => attempt + 1)}>Riprova</button>
                              </div>
                            )}
                            {pagedAppointments.map((appointment) => (
                              <article key={appointment.id} className="patient-appointment-card">
                                <div className="patient-appointment-head">
                                  <h3>{appointment.treatment ?? 'Appuntamento'}</h3>
                                  <span className={`patient-status-badge patient-status-${appointment.confirmed ? 'confermato' : 'da-confermare'}`}>
                                    {appointment.confirmed ? 'Confermato' : 'Da confermare'}
                                  </span>
                                </div>
                                <p className="patient-appointment-when">
                                  <time dateTime={appointment.date}>{patientDate.format(new Date(appointment.date))}</time>
                                  {appointment.startsAt && ` · ${appointment.startsAt}${appointment.endsAt ? `–${appointment.endsAt}` : ''}`}
                                </p>
                                {appointment.doctor && <div className="patient-appointment-meta"><p>{appointment.doctor}</p></div>}
                              </article>
                            ))}
                            {appointmentStatus === 'ready' && visibleAppointments.length === 0 && (
                              <p className="patient-empty-state">{patientAppointments.length ? 'Nessun appuntamento nel filtro selezionato.' : 'Non hai appuntamenti in programma.'}</p>
                            )}
                          </div>
                          {isMobileCasesLayout && visibleAppointments.length > mobileApptsPerPage ? (
                            <nav className="patient-visits-pager" aria-label="Pagine visite">
                              <button
                                type="button"
                                onClick={() => setAppointmentPage(Math.max(0, currentAppointmentPage - 1))}
                                disabled={currentAppointmentPage === 0}
                              >
                                Indietro
                              </button>
                              <span>
                                {currentAppointmentPage + 1} / {mobileAppointmentPageCount}
                              </span>
                              <button
                                type="button"
                                onClick={() => setAppointmentPage(Math.min(mobileAppointmentPageCount - 1, currentAppointmentPage + 1))}
                                disabled={currentAppointmentPage >= mobileAppointmentPageCount - 1}
                              >
                                Avanti
                              </button>
                            </nav>
                          ) : null}
                        </div>
                      ) : null}

                      {privateAreaTab === 'documents' ? (
                        <div className={`patient-documents-layout${selectedDocument ? ' is-previewing' : ''}`}>
                          <div className="patient-filter-row patient-filter-row-docs">
                            <label>
                              Categoria
                              <select
                                value={documentCategoryFilter}
                                onChange={(event) => setDocumentCategoryFilter(event.target.value)}
                              >
                                <option value="all">Tutte</option>
                                {documentCategories.map((category) => (
                                  <option key={category} value={category}>
                                    {category}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label>
                              Dal
                              <input
                                type="date"
                                value={documentDateFrom}
                                onChange={(event) => setDocumentDateFrom(event.target.value)}
                              />
                            </label>
                            <label>
                              Al
                              <input
                                type="date"
                                value={documentDateTo}
                                onChange={(event) => setDocumentDateTo(event.target.value)}
                              />
                            </label>
                          </div>
                          <div className="patient-documents-list" ref={documentsListRef} data-total={visibleDocuments.length}>
                            {documentStatus === 'loading' && <p role="status">Caricamento documenti…</p>}
                            {documentStatus === 'error' && (
                              <div className="patient-empty-state">
                                <p role="alert">Impossibile caricare i documenti.</p>
                                <button type="button" className="btn btn-light" onClick={() => setDocumentsRetry((value) => value + 1)}>Riprova</button>
                              </div>
                            )}
                            {documentStatus === 'ready' && pagedDocuments.map((item) => (
                              <article key={`${item.type}-${item.id}`} className="patient-document-card">
                                <p className="value-note-tag">{item.category}</p>
                                <h3>{item.title}</h3>
                                <div className="patient-document-meta">
                                  {item.date && <p>{patientDate.format(new Date(item.date))}</p>}
                                  {item.hasPdf ? (
                                    <button
                                      type="button"
                                      className="btn btn-light"
                                      aria-label={`Apri PDF: ${item.title}`}
                                      onClick={(event) => openPatientDocument(item, event.currentTarget)}
                                    >
                                      Apri PDF
                                    </button>
                                  ) : <p>PDF non disponibile</p>}
                                </div>
                              </article>
                            ))}
                            {documentStatus === 'ready' && visibleDocuments.length === 0 && (
                              <p className="patient-empty-state">
                                {patientDocuments.length ? 'Nessun documento nel filtro selezionato.' : 'Nessun documento disponibile.'}
                              </p>
                            )}
                          </div>
                          {selectedDocument && patientSession && (
                            <Suspense fallback={<p className="patient-pdf-loading" role="status">Apertura lettore PDF…</p>}>
                              <PatientPdfViewer
                                key={`${selectedDocument.type}-${selectedDocument.id}`}
                                document={selectedDocument}
                                sessionId={patientSession.id}
                                onClose={closePatientDocument}
                                onExpired={expirePatientSession}
                              />
                            </Suspense>
                          )}
                          {isMobileCasesLayout && visibleDocuments.length > mobileDocsPerPage ? (
                            <nav className="patient-docs-pager" aria-label="Pagine documenti">
                              <button
                                type="button"
                                onClick={() => setDocumentPage(Math.max(0, currentDocumentPage - 1))}
                                disabled={currentDocumentPage === 0}
                              >
                                Indietro
                              </button>
                              <span>
                                {currentDocumentPage + 1} / {mobileDocumentPageCount}
                              </span>
                              <button
                                type="button"
                                onClick={() => setDocumentPage(Math.min(mobileDocumentPageCount - 1, currentDocumentPage + 1))}
                                disabled={currentDocumentPage >= mobileDocumentPageCount - 1}
                              >
                                Avanti
                              </button>
                            </nav>
                          ) : null}
                        </div>
                      ) : null}

                      {privateAreaTab === 'chat' && patientSession && (
                        <Suspense fallback={<p role="status">Apertura chat…</p>}>
                          <PatientChat sessionId={patientSession.id} onExpired={expirePatientSession} />
                        </Suspense>
                      )}

                      {/* Promemoria WA — pagina disattivata
                      {privateAreaTab === 'whatsapp' ? (
                        <div className="patient-whatsapp-layout">
                          <div className="patient-whatsapp-controls">
                            <label htmlFor="whatsapp-date">Data appuntamenti confermati</label>
                            <input
                              id="whatsapp-date"
                              type="date"
                              value={whatsappDate}
                              onChange={(event) => setWhatsappDate(event.target.value)}
                            />
                            <div className="patient-whatsapp-actions">
                              <button type="button" className="btn btn-light" onClick={handleWhatsappPrepare}>
                                Carica lista promemoria
                              </button>
                              <button type="button" className="btn btn-dark" onClick={handleWhatsappSend}>
                                Avvia invio WhatsApp
                              </button>
                            </div>
                            <p>
                              Stato batch: {whatsappBatchStatus === 'idle' ? 'in attesa' : whatsappBatchStatus === 'ready' ? 'pronto all invio' : 'invio simulato completato'}.
                              Destinatari selezionati: {selectedWhatsappRecipients}.
                            </p>
                          </div>
                          <div className="patient-whatsapp-table">
                            {whatsappRows.map((row) => (
                              <div key={row.id} className="patient-whatsapp-row">
                                <div>
                                  <strong>{row.patientName}</strong>
                                  <p>{row.appointmentTime} - {row.phoneMasked}</p>
                                </div>
                                <span className={`patient-status-badge ${row.isConfirmed ? 'patient-status-confermato' : 'patient-status-da-confermare'}`}>
                                  {row.isConfirmed ? 'Confermato' : 'Non confermato'}
                                </span>
                                <label className="patient-whatsapp-toggle">
                                  <input
                                    type="checkbox"
                                    checked={row.sendReminder}
                                    disabled={!row.isConfirmed}
                                    onChange={() => handleWhatsappSelection(row.id)}
                                  />
                                  <span>Invia promemoria</span>
                                </label>
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : null}
                      */}
                      </article>
                    </div>
                  </section>

                </main>
              </>
            )}

          </>
        )}
      </div>
    </div>
  );
}

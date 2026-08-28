import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type FormEvent } from 'react';
import './desktopVersion.css';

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
      'La frequenza dipende dalla situazione clinica, ma questa area è già pronta per accogliere le risposte definitive dello studio.',
  },
  {
    question: 'Quali modalità di pagamento sono disponibili?',
    answer:
      "Inserirai qui le modalità reali. L'accordion riproduce l'organizzazione visiva del sito di riferimento.",
  },
  {
    question: 'Si possono fare trattamenti in gravidanza?',
    answer: 'Placeholder pronto per essere sostituito con il testo clinico corretto e validato dallo studio.',
  },
  {
    question: 'Che tecnologie usate nei trattamenti?',
    answer: 'Sezione già impostata per un layout desktop pulito, ordinato e coerente con la reference.',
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
    src: '/images/studio/16.png',
    alt: 'Dettaglio strumenti',
  },
  {
    src: '/images/studio/14.png',
    alt: 'Paziente in studio',
  },
  {
    src: '/images/studio/9.png',
    alt: 'Team clinico',
  },
];

const GOOGLE_MAPS_URL =
  'https://maps.google.com/maps?vet=10CAAQoqAOahcKEwjInP2_nfyTAxUAAAAAHQAAAAAQCA..i&rlz=1C5CHFA_enIT1188IT1188&pvq=CgsvZy8xdGs4bWY3MCIbChVzdHVkaW8gbWVuaW5pIGJlbGx1bm8QAhgD&lqi=ChVzdHVkaW8gbWVuaW5pIGJlbGx1bm9I4OmmlOaAgIAIWisQABABEAIYARgCIhVzdHVkaW8gbWVuaW5pIGJlbGx1bm8qCAgCEAAQARACkgEHZGVudGlzdA&fvr=1&cs=0&um=1&ie=UTF-8&fb=1&gl=it&sa=X&ftid=0x477907aa56eff2ad:0xae3ee2b007e87a2b';
const GOOGLE_MAPS_EMBED_URL =
  'https://www.google.com/maps?q=Studio+Dentistico+Menini+Belluno&output=embed';
const BEFORE_AFTER_CASES: readonly {
  readonly caption: string;
  readonly layout: BeforeAfterItem['layout'];
}[] = [
  { caption: 'Sbiancamento professionale e lucidatura finale', layout: 'large' },
  { caption: 'Faccette in ceramica su incisivi', layout: 'wide' },
  { caption: 'Allineamento invisibile e rifinitura estetica', layout: 'regular' },
  { caption: 'Ricostruzione composita dente fratturato', layout: 'wide' },
  { caption: 'Implantologia con corona su misura', layout: 'regular' },
  { caption: 'Chiusura diastema con faccette minimamente invasive', layout: 'wide' },
  { caption: 'Pulizia profonda e trattamento gengivale', layout: 'regular' },
  { caption: 'Correzione forma dentale con bonding', layout: 'regular' },
  { caption: 'Sostituzione vecchie otturazioni estetiche', layout: 'regular' },
  { caption: 'Rialzo del sorriso con riabilitazione', layout: 'large' },
  { caption: 'Ripristino margini usurati dei denti', layout: 'wide' },
  { caption: 'Contorno gengivale armonizzato laser', layout: 'regular' },
  { caption: 'Riabilitazione funzionale arcata superiore', layout: 'wide' },
  { caption: 'Sbiancamento combinato studio e domiciliare', layout: 'regular' },
  { caption: 'Correzione rotazioni con allineatori', layout: 'wide' },
  { caption: 'Faccette additive senza limatura estesa', layout: 'regular' },
  { caption: 'Protesi fissa su impianti multipli', layout: 'regular' },
  { caption: 'Rifacimento estetico sorriso anteriore', layout: 'wide' },
  { caption: 'Chiusura spazi interdentali con composito', layout: 'regular' },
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
      'Faccette, bonding e sbiancamento professionale per migliorare forma, proporzioni e luminosita` in modo naturale.',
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
      'Progettiamo faccette su misura per migliorare forma, proporzioni e luminosita` del sorriso mantenendo un risultato naturale. Il trattamento viene pianificato con simulazione estetica e controllo preciso delle finiture.',
    imageSrc: '/images/servizi/faccette.webp',
  },
  {
    id: 'sbiancamento-dentale',
    title: 'Sbiancamento dentale',
    shortDescription: 'Valorizza il tuo sorriso con trattamenti sbiancanti efficaci.',
    modalDescription:
      'Utilizziamo protocolli professionali in studio e, quando necessario, supporto domiciliare personalizzato. L obiettivo e` schiarire in sicurezza preservando comfort, sensibilita` e uniformita` cromatica.',
    imageSrc: '/images/servizi/sbiancamento.png',
  },
  {
    id: 'corone-dentali',
    title: 'Corone dentali',
    shortDescription: 'Capsule resistenti per ripristinare estetica e funzionalita` dei denti.',
    modalDescription:
      'Le corone vengono realizzate con materiali ad alta resa estetica e funzionale per proteggere denti compromessi. Ogni restauro e` calibrato su occlusione, stabilita` e armonia del sorriso.',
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
  '/images/studio/8.png',
  '/images/studio/9.png',
  '/images/studio/10.png',
  '/images/studio/11.png',
  '/images/studio/12.png',
  '/images/studio/13.png',
  '/images/studio/14.png',
  '/images/studio/15.png',
  '/images/studio/16.png',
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

const DESKTOP_CASE_INFO_INDEX_BY_ITEM = new Map<number, number>([
  [2, 0],
  [5, 1],
  [8, 2],
  [11, 1],
  [14, 2],
  [15, 0],
  [17, 1],
]);

const MOBILE_CASE_INFO_INDEX_BY_ITEM = new Map<number, number>([
  [0, 0],
  [4, 1],
  [8, 2],
  [10, 1],
  [14, 2],
]);

const VALUE_PANELS: readonly ValuePanel[] = [
  {
    className: 'value-panel-feature-photo',
    kind: 'photo',
    imageSrc: '/images/studio/10.png',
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
    imageSrc: '/images/studio/14.png',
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
    imageSrc: '/images/studio/15.png',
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

type PrivateNavItem = {
  readonly key: PrivateAreaTab;
  readonly label: string;
};

type AppointmentStatus = 'Confermato' | 'Da confermare' | 'Annullato' | 'Completato';

type PatientAppointment = {
  readonly id: string;
  readonly treatment: string;
  readonly dateISO: string;
  readonly dateLabel: string;
  readonly timeLabel: string;
  readonly doctor: string;
  readonly location: string;
  readonly notes: string;
  status: AppointmentStatus;
};

type PatientDocument = {
  readonly id: string;
  readonly title: string;
  readonly category: string;
  readonly updatedAtISO: string;
  readonly updatedAt: string;
  readonly fileType: string;
  readonly fileSize: string;
};

type ChatAuthor = 'patient' | 'secretary' | 'bot';

type ChatMessage = {
  readonly id: string;
  readonly author: ChatAuthor;
  readonly timestamp: string;
  readonly body: string;
};

type PatientActivity = {
  readonly id: string;
  readonly timestamp: string;
  readonly description: string;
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

const INITIAL_PATIENT_APPOINTMENTS: readonly PatientAppointment[] = [
  {
    id: 'apt-01',
    treatment: 'Controllo periodico e stato igiene',
    dateISO: '2026-05-18',
    dateLabel: 'Lunedi` 18 maggio 2026',
    timeLabel: '10:30',
    doctor: 'Dr. Francesco Menini',
    location: 'Studio Menini - Belluno',
    notes: 'Porta eventuali radiografie esterne eseguite negli ultimi 6 mesi.',
    status: 'Da confermare',
  },
  {
    id: 'apt-02',
    treatment: 'Igiene professionale',
    dateISO: '2026-06-04',
    dateLabel: 'Giovedi` 4 giugno 2026',
    timeLabel: '09:00',
    doctor: 'Dr. Italo Menini',
    location: 'Studio Menini - Belluno',
    notes: 'Seduta gia` pianificata nel piano di mantenimento annuale.',
    status: 'Confermato',
  },
  {
    id: 'apt-03',
    treatment: 'Valutazione estetica sorriso',
    dateISO: '2026-04-21',
    dateLabel: 'Martedi` 21 aprile 2026',
    timeLabel: '16:15',
    doctor: 'Dr. Francesco Menini',
    location: 'Studio Menini - Belluno',
    notes: 'Incontro concluso. Report disponibile nella sezione documenti.',
    status: 'Completato',
  },
];

const PATIENT_DOCUMENTS: readonly PatientDocument[] = [
  {
    id: 'doc-01',
    title: 'Piano di cura personalizzato',
    category: 'Piano cure',
    updatedAtISO: '2026-04-30',
    updatedAt: 'Aggiornato il 30 aprile 2026',
    fileType: 'PDF',
    fileSize: '1.8 MB',
  },
  {
    id: 'doc-02',
    title: 'Referto visita diagnostica',
    category: 'Referti',
    updatedAtISO: '2026-04-21',
    updatedAt: 'Aggiornato il 21 aprile 2026',
    fileType: 'PDF',
    fileSize: '640 KB',
  },
  {
    id: 'doc-03',
    title: 'Consenso informato trattamenti',
    category: 'Documenti firmati',
    updatedAtISO: '2026-04-14',
    updatedAt: 'Aggiornato il 14 aprile 2026',
    fileType: 'PDF',
    fileSize: '420 KB',
  },
  {
    id: 'doc-04',
    title: 'Istruzioni post trattamento',
    category: 'Indicazioni',
    updatedAtISO: '2026-05-02',
    updatedAt: 'Aggiornato il 2 maggio 2026',
    fileType: 'PDF',
    fileSize: '310 KB',
  },
];

const INITIAL_CHAT_MESSAGES: readonly ChatMessage[] = [
  {
    id: 'chat-01',
    author: 'secretary',
    timestamp: '08:42',
    body: 'Buongiorno, trovi il riepilogo dei prossimi appuntamenti nella dashboard.',
  },
  {
    id: 'chat-02',
    author: 'patient',
    timestamp: '08:47',
    body: 'Perfetto, grazie. Posso confermare qui la visita del 18 maggio?',
  },
  {
    id: 'chat-03',
    author: 'secretary',
    timestamp: '08:49',
    body: 'Si`, puoi confermare o annullare direttamente dalla sezione appuntamenti.',
  },
];

const INITIAL_PATIENT_ACTIVITY: readonly PatientActivity[] = [
  {
    id: 'activity-01',
    timestamp: '08:49',
    description: 'Segreteria: inviata indicazione su gestione appuntamenti.',
  },
  {
    id: 'activity-02',
    timestamp: '09:05',
    description: 'Sistema: piano di cura aggiornato e sincronizzato.',
  },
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

const copyAppointments = (): PatientAppointment[] =>
  INITIAL_PATIENT_APPOINTMENTS.map((appointment) => ({ ...appointment }));

const copyChatMessages = (): ChatMessage[] => INITIAL_CHAT_MESSAGES.map((message) => ({ ...message }));

const copyPatientActivity = (): PatientActivity[] =>
  INITIAL_PATIENT_ACTIVITY.map((activity) => ({ ...activity }));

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
  const [privateAreaTab, setPrivateAreaTab] = useState<PrivateAreaTab>('dashboard');
  const [patientAppointments, setPatientAppointments] = useState<PatientAppointment[]>(() =>
    copyAppointments(),
  );
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(() => copyChatMessages());
  const [chatDraft, setChatDraft] = useState('');
  const [chatUnreadCount, setChatUnreadCount] = useState(0);
  const [, setPatientActivity] = useState<PatientActivity[]>(() => copyPatientActivity());
  const [appointmentStatusFilter, setAppointmentStatusFilter] = useState<'all' | AppointmentStatus>('all');
  const [appointmentDateFrom, setAppointmentDateFrom] = useState('');
  const [appointmentDateTo, setAppointmentDateTo] = useState('');
  const [documentCategoryFilter, setDocumentCategoryFilter] = useState<'all' | string>('all');
  const [documentDateFrom, setDocumentDateFrom] = useState('');
  const [documentDateTo, setDocumentDateTo] = useState('');
  /* Promemoria WA
  const [whatsappDate, setWhatsappDate] = useState('2026-05-18');
  const [whatsappRows, setWhatsappRows] = useState<WhatsappReminderRow[]>(() => copyWhatsappRows());
  const [whatsappBatchStatus, setWhatsappBatchStatus] = useState<'idle' | 'ready' | 'sent'>('idle');
  */
  const chatReplyTimeoutRef = useRef<number | null>(null);
  const chatThreadRef = useRef<HTMLDivElement | null>(null);
  const casesGridRef = useRef<HTMLDivElement | null>(null);
  const contactsSectionRef = useRef<HTMLElement | null>(null);
  const contactsImageRef = useRef<HTMLImageElement | null>(null);
  const isMobileCasesLayout = useSyncExternalStore(
    subscribeMobileCasesMQ,
    getMobileCasesSnapshot,
    getMobileCasesServerSnapshot,
  );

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

  useEffect(() => {
    if (!activeModal) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setActiveModal(null);
      }
    };

    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [activeModal]);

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

  useEffect(() => {
    return () => {
      if (chatReplyTimeoutRef.current) {
        window.clearTimeout(chatReplyTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (privateAreaTab !== 'chat') {
      return;
    }
    setChatUnreadCount(0);
  }, [privateAreaTab]);

  useEffect(() => {
    if (privateAreaTab !== 'chat') {
      return;
    }
    const thread = chatThreadRef.current;
    if (!thread) {
      return;
    }
    thread.scrollTop = thread.scrollHeight;
  }, [chatMessages, privateAreaTab]);

  const handleFaqClick = (index: number) => {
    setFaqOpenIndex((prev) => (prev === index ? null : index));
  };

  const openModal = (payload: ModalPayload) => {
    setActiveModal(payload);
  };

  const getCurrentTimeLabel = () =>
    new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });

  const registerPatientActivity = (description: string) => {
    setPatientActivity((previous) => [
      {
        id: `activity-${Date.now()}`,
        timestamp: getCurrentTimeLabel(),
        description,
      },
      ...previous,
    ]);
  };

  const goToPatientLogin = () => {
    setActiveModal(null);
    setPatientIdentifierError('');
    setPatientSecretError('');
    setSiteView('private-login');
    setPrivateAreaTab('dashboard');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const goToPublicSite = () => {
    setSiteView('public');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handlePatientLogin = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalizedIdentifier = patientIdentifier.trim();
    let isValid = true;

    if (!normalizedIdentifier) {
      setPatientIdentifierError('Inserisci il codice paziente.');
      isValid = false;
    } else {
      setPatientIdentifierError('');
    }

    if (!patientSecret) {
      setPatientSecretError('Inserisci la password.');
      isValid = false;
    } else {
      setPatientSecretError('');
    }

    if (!isValid) {
      return;
    }

    setPatientIdentifier(normalizedIdentifier);
    setSiteView('private-dashboard');
    setPrivateAreaTab('dashboard');
    registerPatientActivity('Accesso area riservata effettuato.');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handlePatientLogout = () => {
    setPatientSecret('');
    setPatientIdentifierError('');
    setPatientSecretError('');
    setPrivateAreaTab('dashboard');
    setPatientAppointments(copyAppointments());
    setChatMessages(copyChatMessages());
    setChatDraft('');
    setChatUnreadCount(0);
    setAppointmentStatusFilter('all');
    setAppointmentDateFrom('');
    setAppointmentDateTo('');
    setDocumentCategoryFilter('all');
    setDocumentDateFrom('');
    setDocumentDateTo('');
    setPatientActivity(copyPatientActivity());
    /* Promemoria WA: setWhatsappRows(copyWhatsappRows()); setWhatsappBatchStatus('idle'); */
    setSiteView('private-login');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const updateAppointmentStatus = (appointmentId: string, status: AppointmentStatus) => {
    setPatientAppointments((previous) =>
      previous.map((appointment) =>
        appointment.id === appointmentId ? { ...appointment, status } : appointment,
      ),
    );
    const actionLabel = status === 'Confermato' ? 'confermato' : status === 'Annullato' ? 'annullato' : 'aggiornato';
    registerPatientActivity(`Appuntamento ${actionLabel} dal paziente.`);
  };

  const sendChatMessage = (body: string, author: ChatAuthor = 'patient') => {
    const trimmed = body.trim();
    if (!trimmed) {
      return;
    }

    setChatMessages((previous) => [
      ...previous,
      {
        id: `chat-${Date.now()}`,
        author,
        timestamp: getCurrentTimeLabel(),
        body: trimmed,
      },
    ]);

    if (author !== 'patient' && privateAreaTab !== 'chat') {
      setChatUnreadCount((previous) => previous + 1);
    }
  };

  const handleChatSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const payload = chatDraft.trim();
    if (!payload) {
      return;
    }

    sendChatMessage(payload, 'patient');
    registerPatientActivity('Messaggio inviato alla segreteria dalla chat interna.');
    setChatDraft('');

    chatReplyTimeoutRef.current = window.setTimeout(() => {
      sendChatMessage(
        'Risponditore automatico: abbiamo ricevuto il tuo messaggio. Se la segreteria non e` disponibile, risponderemo appena possibile.',
        'bot',
      );
      registerPatientActivity('Risponditore automatico: inviato feedback in chat.');
    }, 700);
  };

  const handleChatAttachment = (attachmentType: 'documento' | 'immagine') => {
    sendChatMessage(`Allegato ${attachmentType} inviato in chat.`, 'patient');
    registerPatientActivity(`Allegato ${attachmentType} inviato al canale segreteria.`);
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
    registerPatientActivity(`Lista promemoria WhatsApp preparata per il ${whatsappDate}.`);
  };

  const handleWhatsappSend = () => {
    setWhatsappBatchStatus('sent');
    registerPatientActivity(`Invio promemoria WhatsApp avviato per il ${whatsappDate}.`);
  };
  */

  const openPatientDocument = (document: PatientDocument) => {
    registerPatientActivity(`Documento aperto: ${document.title}.`);
    openModal({
      category: document.category,
      title: document.title,
      description: `${document.updatedAt} - ${document.fileType} (${document.fileSize})`,
      images: getModalImages(document.title),
    });
  };

  const confirmedAppointments = patientAppointments.filter((appointment) => appointment.status === 'Confermato');
  const pendingAppointments = patientAppointments.filter((appointment) => appointment.status === 'Da confermare');
  const carePlanCompletedCount = 1;
  // Promemoria WA: const selectedWhatsappRecipients = whatsappRows.filter((row) => row.sendReminder && row.isConfirmed).length;
  const visibleAppointments = patientAppointments.filter((appointment) => {
    const matchesStatus =
      appointmentStatusFilter === 'all' ? true : appointment.status === appointmentStatusFilter;
    const matchesFrom = appointmentDateFrom ? appointment.dateISO >= appointmentDateFrom : true;
    const matchesTo = appointmentDateTo ? appointment.dateISO <= appointmentDateTo : true;
    return matchesStatus && matchesFrom && matchesTo;
  });
  const visibleDocuments = PATIENT_DOCUMENTS.filter((document) => {
    const matchesCategory =
      documentCategoryFilter === 'all' ? true : document.category === documentCategoryFilter;
    const matchesFrom = documentDateFrom ? document.updatedAtISO >= documentDateFrom : true;
    const matchesTo = documentDateTo ? document.updatedAtISO <= documentDateTo : true;
    return matchesCategory && matchesFrom && matchesTo;
  });
  const documentCategories = Array.from(new Set(PATIENT_DOCUMENTS.map((document) => document.category)));
  const isPrivateArea = siteView !== 'public';

  const visibleCaseItems = isMobileCasesLayout ? BEFORE_AFTER_ITEMS.slice(0, 15) : BEFORE_AFTER_ITEMS;
  const mobileCaseColumns = isMobileCasesLayout
    ? Array.from({ length: Math.ceil(visibleCaseItems.length / 3) }, (_, columnIndex) =>
        visibleCaseItems.slice(columnIndex * 3, columnIndex * 3 + 3),
      )
    : [];

  const renderCaseCard = (item: BeforeAfterItem, index: number) => {
    const caseLayout = index >= 10 ? 'regular' : item.layout;
    const staggerStyle = {
      ['--stagger' as string]: `${70 + (index % 8) * 28}ms`,
    } as CSSProperties;
    const infoCardIndex = isMobileCasesLayout
      ? MOBILE_CASE_INFO_INDEX_BY_ITEM.get(index)
      : DESKTOP_CASE_INFO_INDEX_BY_ITEM.get(index);

    if (typeof infoCardIndex === 'number') {
      const infoCard = CASE_INFO_CARDS[infoCardIndex];
      return (
        <article
          key={`info-card-${index}`}
          className={`case-card case-card-${caseLayout} case-card-info case-card-clickable reveal-on-scroll`}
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
    }

    return (
      <article
        key={`${item.caption}-${index}`}
        className={`case-card case-card-${caseLayout} reveal-on-scroll`}
        style={staggerStyle}
      >
        <div className="case-media">
          <figure className="case-half">
            <img src={item.beforeSrc} alt={`Prima trattamento ${index + 1}`} />
            <figcaption className="case-label">Prima</figcaption>
          </figure>
          <figure className="case-half">
            <img src={item.afterSrc} alt={`Dopo trattamento ${index + 1}`} />
            <figcaption className="case-label">Dopo</figcaption>
          </figure>
        </div>
        <p className="case-caption">{item.caption}</p>
      </article>
    );
  };

  return (
    <div className={`desktop-root${isPrivateArea ? ' private-app-shell' : ''}`}>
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
              <nav className="center-nav">
                <a href="#services">Servizi</a>
                <a href="#cases">Cosa facciamo</a>
                <a href="#values">Valori</a>
              </nav>
              <div className="nav-right">
                <button type="button" className="btn btn-light patient-nav-button" onClick={goToPatientLogin}>
                  Area pazienti
                </button>
                <a className="btn btn-dark" href="#contacts">
                  Contattaci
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
                  CURA DEL
                  <br />
                  TUO SORRISO
                </h1>
                <p className="hero-copy">
                  Il nostro team esperto offre una gamma completa di servizi in un ambiente accogliente, per
                  garantire che la salute del tuo sorriso resti la nostra priorità.
                </p>
                <a className="btn btn-dark" href="#contacts">
                  CONTATTACI
                </a>
              </div>
              <div className="hero-image-wrap">
                <img
                  className="hero-image"
                  src="/images/generated/hero/hero-main.webp"
                  alt="Hero"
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
                alt="Servizi"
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
              <br />
              Anche qui la struttura riprende il reference con un collage fotografico dinamico e call to action sovrapposta.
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
                        <iframe
                          className="clinic-map-embed"
                          title="Mappa Studio Dentistico Menini"
                          src={GOOGLE_MAPS_EMBED_URL}
                          loading="lazy"
                          referrerPolicy="no-referrer-when-downgrade"
                        />
                      </div>
                      <div className="clinic-map-details">
                        <p className="clinic-map-address">Via S. Gervasio, 3, 32100 Belluno BL</p>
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
            <h2 className="title-xl reveal-on-scroll">Cosa facciamo</h2>
            <p className="copy">
              Una selezione di casi trattati nello studio, organizzati a collage con confronti prima/dopo
              <br />
              e descrizioni sintetiche del trattamento eseguito.
            </p>

            <div className="cases-canvas">
              <div className="cases-scroll-hint" aria-hidden="true">
                <span>Scorri</span>
                <span className="cases-scroll-arrow">→</span>
              </div>
              <div className="cases-grid" ref={casesGridRef}>
                {isMobileCasesLayout
                  ? mobileCaseColumns.map((columnItems, columnIndex) => (
                      <div key={`cases-column-${columnIndex}`} className="cases-column">
                        {columnItems.map((item, rowIndex) =>
                          renderCaseCard(item, columnIndex * 3 + rowIndex),
                        )}
                      </div>
                    ))
                  : visibleCaseItems.map((item, index) => renderCaseCard(item, index))}
                {!isMobileCasesLayout ? (
                  <article className="case-card case-card-cta">
                    <p className="case-cta-eyebrow">Vuoi un risultato simile?</p>
                    <h3 className="case-cta-title">Prenota una valutazione personalizzata</h3>
                    <p className="case-cta-copy">
                      Ti guidiamo nella scelta del trattamento piu` adatto al tuo sorriso.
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
                  >
                    <span>{item.question}</span>
                    <span className="faq-icon">+</span>
                  </button>
                  <div className="faq-answer">{item.answer}</div>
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
                alt="Contatti studio"
              />
            </div>
            <div className="book-panel">
              <h2 className="book-title">Contatti</h2>
              <div className="contact-box">
                <div className="contact-list">
                  <article className="contact-pill">
                    <p className="contact-pill-label">Centralino</p>
                    <a className="contact-pill-value" href="tel:+390000000000">
                      +39 000 0000000
                    </a>
                  </article>
                  <article className="contact-pill">
                    <p className="contact-pill-label">E-mail studio</p>
                    <a className="contact-pill-value" href="mailto:info@studiodentisticomenini.it">
                      info@studiodentisticomenini.it
                    </a>
                  </article>
                  <article className="contact-pill">
                    <p className="contact-pill-label">Indirizzo</p>
                    <span className="contact-pill-value">Studio Dentistico Menini, Belluno</span>
                  </article>
                </div>
                <a className="submit contact-cta" href={GOOGLE_MAPS_URL} target="_blank" rel="noreferrer">
                  Ottieni indicazioni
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
                <p>Centralino</p>
                <a href="tel:+390000000000">+39 000 0000000</a>
                <p>E-mail studio</p>
                <a href="mailto:info@studiodentisticomenini.it">info@studiodentisticomenini.it</a>
                <p>Studio Dentistico Menini, Belluno</p>
              </div>

              <div className="footer-col">
                <h4>Mappa pagine</h4>
                <a href="#top">Home</a>
                <a href="#services">Servizi</a>
                <a href="#clinic">La clinica</a>
                <a href="#cases">Cosa facciamo</a>
                <a href="#values">I nostri valori</a>
                <a href="#faq">FAQ</a>
                <a href="#contacts">Contatti</a>
              </div>

              <div className="footer-col">
                <h4>Policy</h4>
                <a href="#">Privacy policy</a>
                <a href="#">T&amp;C</a>
                <a href="#">Cookie policy</a>
              </div>
            </div>

            <div className="footer-bottom">
              <div>© Studio Dentistico Menini</div>
              <div>Tutti i diritti riservati</div>
            </div>
          </div>
        </footer>

        {activeModal ? (
          <div className="site-modal-overlay" onClick={() => setActiveModal(null)} role="presentation">
            <div
              className="site-modal"
              role="dialog"
              aria-modal="true"
              aria-label={activeModal.title}
              onClick={(event) => event.stopPropagation()}
            >
              <button
                type="button"
                className="site-modal-close"
                aria-label="Chiudi modale"
                onClick={() => setActiveModal(null)}
              >
                ×
              </button>
              <p className="site-modal-eyebrow">{activeModal.category}</p>
              <h3 className="site-modal-title">{activeModal.title}</h3>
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
              <p className="site-modal-copy">{activeModal.description}</p>
            </div>
          </div>
        ) : null}
          </>
        ) : (
          <>
            <header className="topbar" id="patient-top">
              <div className="container">
                <div className="nav">
                  <button
                    type="button"
                    className="brand brand-button"
                    aria-label="Torna alla homepage"
                    onClick={goToPublicSite}
                  >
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
                  </button>
                  <nav className="center-nav patient-top-nav">
                    {PRIVATE_NAV_ITEMS.map((item) => (
                      <button
                        key={item.key}
                        type="button"
                        className={`patient-top-nav-button${privateAreaTab === item.key ? ' is-active' : ''}`}
                        onClick={() => setPrivateAreaTab(item.key)}
                      >
                        {item.label}
                      </button>
                    ))}
                  </nav>
                  <div className="nav-right">
                    {siteView === 'private-dashboard' ? (
                      <>
                        <button
                          type="button"
                          className="patient-bell-button"
                          aria-label="Apri chat segreteria"
                          onClick={() => {
                            setPrivateAreaTab('chat');
                            setChatUnreadCount(0);
                          }}
                        >
                          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                            <path
                              d="M15 17h5l-1.4-1.4a2 2 0 0 1-.6-1.42V11a6 6 0 1 0-12 0v3.18a2 2 0 0 1-.6 1.42L4 17h5m6 0H9m6 0a3 3 0 1 1-6 0"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.8"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                          {chatUnreadCount > 0 ? <span className="patient-bell-badge">{chatUnreadCount}</span> : null}
                        </button>
                        <button type="button" className="btn btn-dark" onClick={handlePatientLogout}>
                          Logout
                        </button>
                      </>
                    ) : (
                      <button type="button" className="btn btn-light patient-nav-button" onClick={goToPublicSite}>
                        Torna al sito
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </header>

            {siteView === 'private-login' ? (
              <>
                <section className="patient-auth-wrap" id="patient-home">
                  <div className="container">
                    <div className="patient-auth-shell reveal-on-scroll">
                      <div className="patient-auth-overlay" aria-hidden="true" />
                      <div className="patient-auth-beam-set" aria-hidden="true">
                        <span />
                        <span />
                        <span />
                        <span />
                      </div>

                      <article className="patient-auth-side">
                        <p className="patient-auth-eyebrow">Area riservata</p>
                        <h1 className="patient-auth-title">Cura e tecnologia per il tuo sorriso.</h1>
                        <p className="patient-auth-copy">
                          Accesso dedicato ai pazienti dello Studio Menini.
                          <br />
                          Le credenziali sono fornite dalla segreteria: nessuna registrazione online.
                        </p>
                      </article>

                      <article className="patient-auth-panel" style={{ ['--stagger' as string]: '120ms' } as CSSProperties}>
                        <div className="patient-auth-panel-head">
                          <img
                            className="patient-auth-logo"
                            src="/images/brand-identity/logo-svg-but-with-black-circle-color.svg"
                            alt=""
                            aria-hidden="true"
                          />
                          <div>
                            <h2 className="patient-auth-panel-title">Bentornato</h2>
                            <p className="patient-auth-panel-copy">
                              Inserisci le credenziali ricevute in studio e premi Login.
                            </p>
                          </div>
                        </div>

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
                            autoComplete="current-password"
                            aria-invalid={patientSecretError ? 'true' : 'false'}
                            aria-describedby={patientSecretError ? 'patient-password-error' : undefined}
                          />
                          {patientSecretError ? (
                            <p id="patient-password-error" className="patient-auth-error">
                              {patientSecretError}
                            </p>
                          ) : null}

                          <button type="submit" className="btn btn-dark patient-auth-submit">
                            Login
                          </button>

                          <p className="patient-auth-assist">Problemi di accesso? Contatta la segreteria.</p>
                        </form>
                      </article>
                    </div>
                  </div>
                </section>
              </>
            ) : (
              <>
                {privateAreaTab === 'dashboard' ? (
                  <section className="patient-dashboard-hero" id="patient-home">
                    <div className="container patient-dashboard-hero-grid">
                      <article className="patient-dashboard-card reveal-on-scroll">
                        <p className="offers-eyebrow">Area paziente attiva</p>
                        <h1 className="offers-title patient-dashboard-title">Benvenuto nella tua area riservata</h1>
                        <p className="offers-copy">
                          Tutte le informazioni cliniche principali sono centralizzate: appuntamenti, piano cure,
                          documenti e comunicazioni con la segreteria.
                        </p>
                      </article>
                      <div className="patient-kpi-grid">
                        <article className="patient-kpi-card reveal-on-scroll" style={{ ['--stagger' as string]: '80ms' } as CSSProperties}>
                          <p>Appuntamenti confermati</p>
                          <strong>{confirmedAppointments.length}</strong>
                        </article>
                        <article className="patient-kpi-card reveal-on-scroll" style={{ ['--stagger' as string]: '120ms' } as CSSProperties}>
                          <p>Da confermare</p>
                          <strong>{pendingAppointments.length}</strong>
                        </article>
                        <article className="patient-kpi-card reveal-on-scroll" style={{ ['--stagger' as string]: '160ms' } as CSSProperties}>
                          <p>Step piano cure completati</p>
                          <strong>{carePlanCompletedCount}/3</strong>
                        </article>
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
                              <h3>
                                Chat segreteria
                                <br />
                                attiva
                              </h3>
                              <p className="patient-feature-copy-single-line">Chat in tempo reale con risposta automatica.</p>
                              <button type="button" className="patient-flow-button patient-flow-button-green" onClick={() => setPrivateAreaTab('chat')}>
                                <svg className="patient-flow-arrow patient-flow-arrow-left" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                                  <path d="M5 12h14m-5-5 5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                </svg>
                                <span className="patient-flow-label">Apri chat</span>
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
                              <h3>Archivio clinico disponibile</h3>
                              <p className="patient-feature-copy-single-line">{PATIENT_DOCUMENTS.length} documenti pronti: referti e istruzioni.</p>
                              <button type="button" className="patient-flow-button patient-flow-button-blue" onClick={() => setPrivateAreaTab('documents')}>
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
                          <div className="patient-filter-row">
                            <label>
                              Stato
                              <select
                                value={appointmentStatusFilter}
                                onChange={(event) =>
                                  setAppointmentStatusFilter(event.target.value as 'all' | AppointmentStatus)
                                }
                              >
                                <option value="all">Tutti</option>
                                <option value="Confermato">Confermato</option>
                                <option value="Da confermare">Da confermare</option>
                                <option value="Completato">Completato</option>
                                <option value="Annullato">Annullato</option>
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
                          {visibleAppointments.map((appointment) => (
                            <article key={appointment.id} className="patient-appointment-card">
                              <div className="patient-appointment-head">
                                <h3>{appointment.treatment}</h3>
                                <span className={`patient-status-badge patient-status-${appointment.status.toLowerCase().replace(/\s+/g, '-')}`}>
                                  {appointment.status}
                                </span>
                              </div>
                              <p>{appointment.dateLabel} alle {appointment.timeLabel}</p>
                              <p>{appointment.doctor}</p>
                              <p>{appointment.location}</p>
                              <p>{appointment.notes}</p>
                              {(appointment.status === 'Da confermare' || appointment.status === 'Confermato') ? (
                                <div className="patient-appointment-actions">
                                  {appointment.status !== 'Confermato' ? (
                                    <button
                                      type="button"
                                      className="btn btn-dark"
                                      onClick={() => updateAppointmentStatus(appointment.id, 'Confermato')}
                                    >
                                      Conferma appuntamento
                                    </button>
                                  ) : null}
                                  <button
                                    type="button"
                                    className="btn btn-light"
                                    onClick={() => updateAppointmentStatus(appointment.id, 'Annullato')}
                                  >
                                    Annulla appuntamento
                                  </button>
                                </div>
                              ) : null}
                            </article>
                          ))}
                          {visibleAppointments.length === 0 ? (
                            <p className="patient-empty-state">Nessun appuntamento nel filtro selezionato.</p>
                          ) : null}
                        </div>
                      ) : null}

                      {privateAreaTab === 'documents' ? (
                        <div className="patient-documents-layout">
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
                          {visibleDocuments.map((document) => (
                            <article
                              key={document.id}
                              className="patient-document-card patient-document-clickable"
                              role="button"
                              tabIndex={0}
                              onClick={() => openPatientDocument(document)}
                              onKeyDown={(event) => {
                                if (event.key === 'Enter' || event.key === ' ') {
                                  event.preventDefault();
                                  openPatientDocument(document);
                                }
                              }}
                            >
                              <button
                                type="button"
                                className="patient-document-open-icon"
                                aria-label={`Apri ${document.title}`}
                                onClick={(event) => {
                                  event.stopPropagation();
                                  openPatientDocument(document);
                                }}
                              >
                                ↗
                              </button>
                              <p className="value-note-tag">{document.category}</p>
                              <h3>{document.title}</h3>
                              <p>{document.updatedAt}</p>
                              <p>{document.fileType} - {document.fileSize}</p>
                            </article>
                          ))}
                          {visibleDocuments.length === 0 ? (
                            <p className="patient-empty-state">Nessun documento nel filtro selezionato.</p>
                          ) : null}
                        </div>
                      ) : null}

                      {privateAreaTab === 'chat' ? (
                        <div className="patient-chat-layout">
                          <div className="patient-chat-thread" ref={chatThreadRef}>
                            {chatMessages.map((message) => (
                              <article
                                key={message.id}
                                className={`patient-chat-message patient-chat-${message.author}`}
                              >
                                <p>{message.body}</p>
                                <span>{message.timestamp}</span>
                              </article>
                            ))}
                          </div>
                          <div className="patient-chat-composer">
                            <form className="patient-chat-form" onSubmit={handleChatSubmit}>
                              <div className="patient-chat-input-shell">
                                <div className="patient-chat-tools" aria-label="Azioni chat">
                                  <button type="button" className="patient-chat-icon-btn" onClick={() => handleChatAttachment('documento')} aria-label="Allega documento" title="Allega documento">
                                    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                                      <path
                                        d="M21.44 11.05l-8.49 8.49a6 6 0 0 1-8.49-8.49l8.49-8.49a4 4 0 0 1 5.66 5.66L10.8 16.02a2 2 0 1 1-2.83-2.83l7.07-7.07"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="1.8"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                      />
                                    </svg>
                                  </button>
                                  <button type="button" className="patient-chat-icon-btn" onClick={() => handleChatAttachment('immagine')} aria-label="Allega immagine" title="Allega immagine">
                                    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                                      <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
                                      <circle cx="9" cy="10" r="1.5" fill="currentColor" />
                                      <path d="M4.5 16l5-4 3.5 3 2.5-2 4 3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                                    </svg>
                                  </button>
                                </div>
                                <textarea
                                  value={chatDraft}
                                  onChange={(event) => setChatDraft(event.target.value)}
                                  rows={1}
                                  placeholder="Scrivi un messaggio per la segreteria..."
                                />
                                <button type="submit" className="patient-chat-send-btn" aria-label="Invia messaggio" title="Invia messaggio">
                                  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                                    <path
                                      d="M3 20l18-8L3 4v6l11 2-11 2v6z"
                                      fill="none"
                                      stroke="currentColor"
                                      strokeWidth="1.8"
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                    />
                                  </svg>
                                </button>
                              </div>
                            </form>
                          </div>
                        </div>
                      ) : null}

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

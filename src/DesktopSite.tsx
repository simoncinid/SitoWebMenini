import { Fragment, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type FormEvent } from 'react';
import './desktopVersion.css';
import './mobileVersion.css';
import { getPatientPortal, loginPatient, logoutPatient, PatientApiError } from './patient-api';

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
const STUDIO_ADDRESS = 'Via S. Gervasio 3/b, 32100 Belluno (BL)';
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

function escapePdfText(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function createDemoPatientPdfBlob(document: PatientDocument): Blob {
  const lines = [
    'STUDIO DENTISTICO MENINI',
    'DOCUMENTO DEMO',
    '',
    document.title,
    `Categoria: ${document.category}`,
    document.updatedAt,
    `${document.fileType} - ${document.fileSize}`,
    '',
    'Questo file e solo dimostrativo.',
    'Non contiene dati clinici reali.',
    'Nella versione collegata all API dello studio',
    'qui si aprira il documento autorizzato.',
  ];

  const contentLines = [
    'BT',
    '/F1 18 Tf',
    '50 750 Td',
    '16 TL',
    ...lines.map((line, index) => `${index === 0 ? '' : 'T* '}(${escapePdfText(line)}) Tj`),
    'ET',
  ];
  const stream = contentLines.join('\n');
  const objects = [
    '1 0 obj<< /Type /Catalog /Pages 2 0 R >>endobj\n',
    '2 0 obj<< /Type /Pages /Kids [3 0 R] /Count 1 >>endobj\n',
    '3 0 obj<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources<< /Font<< /F1 5 0 R >> >> >>endobj\n',
    `4 0 obj<< /Length ${stream.length} >>stream\n${stream}\nendstream\nendobj\n`,
    '5 0 obj<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>endobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const object of objects) {
    offsets.push(pdf.length);
    pdf += object;
  }

  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let index = 1; index <= objects.length; index += 1) {
    pdf += `${String(offsets[index]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer<< /Size ${objects.length + 1} /Root 1 0 R >>\n`;
  pdf += `startxref\n${xrefStart}\n%%EOF`;

  return new Blob([pdf], { type: 'application/pdf' });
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

type ChatAttachment = {
  readonly kind: 'image' | 'document';
  readonly name: string;
  readonly url: string;
  readonly mimeType: string;
  readonly sizeLabel: string;
};

type ChatMessage = {
  readonly id: string;
  readonly author: ChatAuthor;
  readonly timestamp: string;
  readonly body: string;
  readonly attachment?: ChatAttachment;
  isUnread?: boolean;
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
    dateLabel: 'Lunedì 18 maggio 2026',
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
    dateLabel: 'Giovedì 4 giugno 2026',
    timeLabel: '09:00',
    doctor: 'Dr. Italo Menini',
    location: 'Studio Menini - Belluno',
    notes: 'Seduta già pianificata nel piano di mantenimento annuale.',
    status: 'Confermato',
  },
  {
    id: 'apt-03',
    treatment: 'Valutazione estetica sorriso',
    dateISO: '2026-04-21',
    dateLabel: 'Martedì 21 aprile 2026',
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
    body: 'Sì, puoi confermare o annullare direttamente dalla sezione appuntamenti.',
    isUnread: true,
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
  const [patientAuthError, setPatientAuthError] = useState('');
  const [isPatientAuthPending, setIsPatientAuthPending] = useState(false);
  const [isPatientDemo, setIsPatientDemo] = useState(false);
  const [privateAreaTab, setPrivateAreaTab] = useState<PrivateAreaTab>('dashboard');
  const [patientAppointments, setPatientAppointments] = useState<PatientAppointment[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatDraft, setChatDraft] = useState('');
  const [chatAttachmentError, setChatAttachmentError] = useState('');
  const [chatUnreadMarkerId, setChatUnreadMarkerId] = useState<string | null>(null);
  const [, setPatientActivity] = useState<PatientActivity[]>([]);
  const [appointmentStatusFilter, setAppointmentStatusFilter] = useState<'all' | AppointmentStatus>('all');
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
  const documentsListRef = useRef<HTMLDivElement | null>(null);
  /* Promemoria WA
  const [whatsappDate, setWhatsappDate] = useState('2026-05-18');
  const [whatsappRows, setWhatsappRows] = useState<WhatsappReminderRow[]>(() => copyWhatsappRows());
  const [whatsappBatchStatus, setWhatsappBatchStatus] = useState<'idle' | 'ready' | 'sent'>('idle');
  */
  const chatReplyTimeoutRef = useRef<number | null>(null);
  const demoDocumentUrlsRef = useRef<string[]>([]);
  const chatThreadRef = useRef<HTMLDivElement | null>(null);
  const chatInputRef = useRef<HTMLTextAreaElement | null>(null);
  const chatDocumentInputRef = useRef<HTMLInputElement | null>(null);
  const chatImageInputRef = useRef<HTMLInputElement | null>(null);
  const chatAttachmentUrlsRef = useRef<string[]>([]);
  const privateAreaTabRef = useRef(privateAreaTab);
  const chatMessagesRef = useRef(chatMessages);
  privateAreaTabRef.current = privateAreaTab;
  chatMessagesRef.current = chatMessages;
  const casesGridRef = useRef<HTMLDivElement | null>(null);
  const contactsSectionRef = useRef<HTMLElement | null>(null);
  const contactsImageRef = useRef<HTMLImageElement | null>(null);
  const modalCloseButtonRef = useRef<HTMLButtonElement | null>(null);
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
    const previouslyFocusedElement = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    document.body.style.overflow = 'hidden';
    modalCloseButtonRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setActiveModal(null);
      }
    };

    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
      previouslyFocusedElement?.focus();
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
      chatAttachmentUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
      demoDocumentUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  useEffect(() => {
    if (privateAreaTab !== 'chat') {
      setChatUnreadMarkerId(null);
      return;
    }

    const firstUnread = chatMessagesRef.current.find((message) => message.isUnread);
    if (!firstUnread) {
      return;
    }

    setChatUnreadMarkerId(firstUnread.id);
    setChatMessages((messages) =>
      messages.some((message) => message.isUnread)
        ? messages.map((message) => (message.isUnread ? { ...message, isUnread: false } : message))
        : messages,
    );
  }, [privateAreaTab]);

  useLayoutEffect(() => {
    const input = chatInputRef.current;
    if (!input) {
      return;
    }
    input.style.height = 'auto';
    input.style.height = `${input.scrollHeight}px`;
  }, [chatDraft, privateAreaTab]);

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

  const goToPublicSite = () => {
    setSiteView('public');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const goToPatientLogin = () => {
    setActiveModal(null);
    setPatientAuthError('');
    setPatientIdentifierError('');
    setPatientSecretError('');
    setSiteView('private-login');
    setPrivateAreaTab('dashboard');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const enterPatientDemoMode = () => {
    setPatientAuthError('');
    setPatientIdentifierError('');
    setPatientSecretError('');
    setPatientAppointments(copyAppointments());
    setChatMessages(copyChatMessages());
    setPatientActivity(copyPatientActivity());
    setIsPatientDemo(true);
    setPatientIdentifier('demo');
    setPatientSecret('');
    setSiteView('private-dashboard');
    setPrivateAreaTab('dashboard');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handlePatientLogin = async (event: FormEvent<HTMLFormElement>) => {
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

    // Compatibilità locale: demo/demo apre ancora i dati fittizi.
    if (normalizedIdentifier.toLowerCase() === 'demo' && patientSecret === 'demo') {
      enterPatientDemoMode();
      return;
    }

    setPatientAuthError('');
    setIsPatientAuthPending(true);

    try {
      await loginPatient(normalizedIdentifier, patientSecret);
      await getPatientPortal();
      setPatientAppointments([]);
      setChatMessages([]);
      setPatientActivity([]);
      setIsPatientDemo(false);

      setPatientIdentifier(normalizedIdentifier);
      setPatientSecret('');
      setSiteView('private-dashboard');
      setPrivateAreaTab('dashboard');
      window.scrollTo({ top: 0, behavior: 'auto' });
    } catch (error) {
      if (error instanceof PatientApiError && error.code === 'PATIENT_API_NOT_CONFIGURED') {
        setPatientAuthError('L’area pazienti è in fase di attivazione. Per assistenza, contatta la segreteria.');
      } else if (error instanceof PatientApiError && error.status === 401) {
        setPatientAuthError('Codice paziente o password non corretti.');
      } else {
        setPatientAuthError('Non è possibile accedere in questo momento. Riprova più tardi o contatta la segreteria.');
      }
    } finally {
      setIsPatientAuthPending(false);
    }
  };

  const handlePatientLogout = async () => {
    if (!isPatientDemo) {
      try {
        await logoutPatient();
      } catch {
        // La rimozione dello stato locale deve comunque consentire l'uscita dall'interfaccia.
      }
    }
    setPatientSecret('');
    setPatientAuthError('');
    setPatientIdentifierError('');
    setPatientSecretError('');
    setPrivateAreaTab('dashboard');
    setPatientAppointments([]);
    chatAttachmentUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    chatAttachmentUrlsRef.current = [];
    setChatMessages([]);
    setChatDraft('');
    setChatAttachmentError('');
    setChatUnreadMarkerId(null);
    setAppointmentStatusFilter('all');
    setAppointmentDateFrom('');
    setAppointmentDateTo('');
    setDocumentCategoryFilter('all');
    setDocumentDateFrom('');
    setDocumentDateTo('');
    setPatientActivity([]);
    setIsPatientDemo(false);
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

  const sendChatMessage = (body: string, author: ChatAuthor = 'patient', attachment?: ChatAttachment) => {
    const trimmed = body.trim();
    if (!trimmed && !attachment) {
      return;
    }

    setChatMessages((previous) => [
      ...previous,
      {
        id: `chat-${Date.now()}`,
        author,
        timestamp: getCurrentTimeLabel(),
        body: trimmed,
        attachment,
        isUnread: author !== 'patient' && privateAreaTabRef.current !== 'chat',
      },
    ]);
  };

  const formatChatFileSize = (bytes: number) => {
    if (bytes < 1024) {
      return `${bytes} B`;
    }
    if (bytes < 1024 * 1024) {
      return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const handleChatAttachmentPick = (kind: 'image' | 'document', file: File | undefined) => {
    if (!file) {
      return;
    }

    const extension = file.name.includes('.') ? file.name.split('.').pop()?.toLowerCase() ?? '' : '';
    const imageExtensions = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif', 'heic', 'heif']);
    const documentExtensions = new Set(['pdf', 'doc', 'docx', 'txt', 'rtf', 'odt']);
    const isSafeImage = (file.type === 'image/jpeg' || file.type === 'image/png' || file.type === 'image/webp' || file.type === 'image/gif' || file.type === 'image/heic' || file.type === 'image/heif' || (file.type === '' && imageExtensions.has(extension))) && extension !== 'svg';
    const isDocument = documentExtensions.has(extension) || file.type === 'application/pdf' || file.type === 'text/plain' || file.type === 'application/msword' || file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' || file.type === 'application/rtf' || file.type === 'application/vnd.oasis.opendocument.text';
    const maxBytes = 8 * 1024 * 1024;

    if (kind === 'image' && !isSafeImage) {
      setChatAttachmentError('Seleziona una foto JPG, PNG, WEBP o GIF.');
      return;
    }
    if (kind === 'document' && !isDocument) {
      setChatAttachmentError('Seleziona un PDF o un documento di testo.');
      return;
    }
    if (file.size <= 0 || file.size > maxBytes) {
      setChatAttachmentError('Il file deve pesare meno di 8 MB.');
      return;
    }

    const url = URL.createObjectURL(file);
    chatAttachmentUrlsRef.current.push(url);
    setChatAttachmentError('');
    sendChatMessage('', 'patient', {
      kind,
      name: file.name,
      url,
      mimeType: file.type || (kind === 'image' ? 'image/jpeg' : 'application/octet-stream'),
      sizeLabel: formatChatFileSize(file.size),
    });
    registerPatientActivity(kind === 'image' ? `Immagine inviata in chat: ${file.name}.` : `Documento inviato in chat: ${file.name}.`);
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
        'Risponditore automatico: abbiamo ricevuto il tuo messaggio. Se la segreteria non è disponibile, risponderemo appena possibile.',
        'bot',
      );
      registerPatientActivity('Risponditore automatico: inviato feedback in chat.');
    }, 700);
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

  const openPatientDocument = (patientDocument: PatientDocument) => {
    registerPatientActivity(`Documento aperto: ${patientDocument.title}.`);

    if (isPatientDemo) {
      const blob = createDemoPatientPdfBlob(patientDocument);
      const url = URL.createObjectURL(blob);
      demoDocumentUrlsRef.current.push(url);
      const opened = window.open(url, '_blank', 'noopener,noreferrer');
      if (!opened) {
        const link = window.document.createElement('a');
        link.href = url;
        link.download = `${patientDocument.id}-demo.pdf`;
        link.rel = 'noopener';
        window.document.body.appendChild(link);
        link.click();
        link.remove();
      }
      return;
    }

    openModal({
      category: patientDocument.category,
      title: patientDocument.title,
      description: `${patientDocument.updatedAt} - ${patientDocument.fileType} (${patientDocument.fileSize})`,
      images: getModalImages(patientDocument.title),
    });
  };

  const confirmedAppointments = patientAppointments.filter((appointment) => appointment.status === 'Confermato');
  const pendingAppointments = patientAppointments.filter((appointment) => appointment.status === 'Da confermare');
  const carePlanCompletedCount = isPatientDemo ? 1 : 0;
  const chatUnreadCount = chatMessages.reduce((count, message) => count + (message.isUnread ? 1 : 0), 0);
  const unreadDividerIndex = chatUnreadMarkerId
    ? chatMessages.findIndex((message) => message.id === chatUnreadMarkerId)
    : chatMessages.findIndex((message) => message.isUnread);
  // Promemoria WA: const selectedWhatsappRecipients = whatsappRows.filter((row) => row.sendReminder && row.isConfirmed).length;
  const visibleAppointments = patientAppointments.filter((appointment) => {
    const matchesStatus =
      appointmentStatusFilter === 'all' ? true : appointment.status === appointmentStatusFilter;
    const matchesFrom = appointmentDateFrom ? appointment.dateISO >= appointmentDateFrom : true;
    const matchesTo = appointmentDateTo ? appointment.dateISO <= appointmentDateTo : true;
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
  const visibleDocuments = PATIENT_DOCUMENTS.filter((document) => {
    const matchesCategory =
      documentCategoryFilter === 'all' ? true : document.category === documentCategoryFilter;
    const matchesFrom = documentDateFrom ? document.updatedAtISO >= documentDateFrom : true;
    const matchesTo = documentDateTo ? document.updatedAtISO <= documentDateTo : true;
    return matchesCategory && matchesFrom && matchesTo;
  });
  const documentCategories = Array.from(new Set(PATIENT_DOCUMENTS.map((document) => document.category)));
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
                <a href="#cases"><span>Cosa facciamo</span></a>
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
                        <iframe
                          className="clinic-map-embed"
                          src={GOOGLE_MAPS_EMBED_URL}
                          title="Mappa Studio Dentistico Menini, Via S. Gervasio 3/b, Belluno"
                          loading="lazy"
                          referrerPolicy="no-referrer-when-downgrade"
                          allowFullScreen
                        />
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
                    <p className="contact-pill-label">Indirizzo</p>
                    <span className="contact-pill-value">{STUDIO_ADDRESS}</span>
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
                <p>E-mail studio</p>
                <a href={`mailto:${STUDIO_EMAIL}`}>{STUDIO_EMAIL}</a>
                <p>{STUDIO_ADDRESS}</p>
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
                <h4>Informative</h4>
                <p>Privacy e cookie policy saranno pubblicate prima della messa online.</p>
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
              aria-labelledby="site-modal-title"
              aria-describedby="site-modal-description"
              onClick={(event) => event.stopPropagation()}
            >
              <button
                type="button"
                className="site-modal-close"
                aria-label="Chiudi modale"
                onClick={() => setActiveModal(null)}
                ref={modalCloseButtonRef}
              >
                ×
              </button>
              <p className="site-modal-eyebrow">{activeModal.category}</p>
              <h3 id="site-modal-title" className="site-modal-title">
                {activeModal.title}
              </h3>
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
              <p id="site-modal-description" className="site-modal-copy">
                {activeModal.description}
              </p>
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
                  <nav className="center-nav patient-top-nav" aria-label="Navigazione area pazienti">
                    {PRIVATE_NAV_ITEMS.map((item) => (
                      <button
                        key={item.key}
                        type="button"
                        className={`patient-top-nav-button${privateAreaTab === item.key ? ' is-active' : ''}`}
                        onClick={() => setPrivateAreaTab(item.key)}
                        aria-current={privateAreaTab === item.key ? 'page' : undefined}
                      >
                        <span className="patient-nav-label-full">{item.label}</span>
                        <span className="patient-nav-label-compact">
                          {item.key === 'dashboard'
                            ? 'Home'
                            : item.key === 'appointments'
                              ? 'Visite'
                              : item.key === 'documents'
                                ? 'Docs'
                                : 'Chat'}
                        </span>
                        {item.key === 'chat' && chatUnreadCount > 0 ? (
                          <span className="patient-nav-unread">{chatUnreadCount}</span>
                        ) : null}
                      </button>
                    ))}
                  </nav>
                  <div className="nav-right">
                    {siteView === 'private-dashboard' ? (
                      <button type="button" className="btn btn-dark" onClick={handlePatientLogout}>
                        Logout
                      </button>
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

                          {patientAuthError ? <p className="patient-auth-error" role="alert">{patientAuthError}</p> : null}

                          <button type="submit" className="btn btn-dark patient-auth-submit" disabled={isPatientAuthPending}>
                            {isPatientAuthPending ? 'Accesso in corso…' : 'Login'}
                          </button>

                          <button
                            type="button"
                            className="btn patient-auth-demo"
                            onClick={enterPatientDemoMode}
                            disabled={isPatientAuthPending}
                          >
                            Accedi con dati demo
                          </button>

                          <p className="patient-auth-assist">
                            I dati demo sono fittizi e non clinici. Problemi di accesso? Contatta la segreteria.
                          </p>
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
                        <p className="offers-eyebrow">{isPatientDemo ? 'Anteprima con dati demo' : 'Area paziente attiva'}</p>
                        <h1 className="offers-title patient-dashboard-title">
                          <span className="patient-dashboard-title-line patient-dashboard-title-lead">Benvenuto nella tua</span>
                          <span className="patient-dashboard-title-line patient-dashboard-title-accent">area riservata</span>
                        </h1>
                        <p className="offers-copy">
                          Appuntamenti, piano cure, documenti e comunicazioni con la segreteria saranno mostrati qui
                          attraverso il collegamento sicuro con i sistemi dello studio.
                        </p>
                      </article>
                      <div className="patient-kpi-grid">
                        <article className="patient-kpi-card reveal-on-scroll" style={{ ['--stagger' as string]: '80ms' } as CSSProperties}>
                          <p>
                            <span className="patient-kpi-label-full">Appuntamenti confermati</span>
                            <span className="patient-kpi-label-mobile">Appuntamenti</span>
                          </p>
                          <strong>{confirmedAppointments.length}</strong>
                        </article>
                        <article className="patient-kpi-card reveal-on-scroll" style={{ ['--stagger' as string]: '120ms' } as CSSProperties}>
                          <p>
                            <span className="patient-kpi-label-full">Da confermare</span>
                            <span className="patient-kpi-label-mobile">Da confermare</span>
                          </p>
                          <strong>{pendingAppointments.length}</strong>
                        </article>
                        <article className="patient-kpi-card reveal-on-scroll" style={{ ['--stagger' as string]: '160ms' } as CSSProperties}>
                          <p>
                            <span className="patient-kpi-label-full">Step piano cure completati</span>
                            <span className="patient-kpi-label-mobile">Piano cure</span>
                          </p>
                          <strong>{isPatientDemo ? `${carePlanCompletedCount}/3` : '—'}</strong>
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
                                {isPatientDemo ? 'Chat segreteria' : 'Comunicazioni'}
                                <br />
                                {isPatientDemo ? 'attiva' : 'in attivazione'}
                              </h3>
                              <p className="patient-feature-copy-single-line">
                                {isPatientDemo
                                  ? 'Chat in tempo reale con risposta automatica.'
                                  : 'Il collegamento ai messaggi sarà disponibile con la sincronizzazione dei dati.'}
                              </p>
                              <button type="button" className="patient-flow-button patient-flow-button-green" onClick={() => setPrivateAreaTab('chat')}>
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
                              <h3>{isPatientDemo ? 'Archivio clinico disponibile' : 'Documenti in attivazione'}</h3>
                              <p className="patient-feature-copy-single-line">
                                {isPatientDemo
                                  ? `${PATIENT_DOCUMENTS.length} documenti pronti: referti e istruzioni.`
                                  : 'Referti e istruzioni appariranno qui al termine della sincronizzazione.'}
                              </p>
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
                          <div className="patient-filter-row patient-filter-row-visits">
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
                          <div className="patient-appointments-list" ref={appointmentsListRef} data-total={visibleAppointments.length}>
                            {pagedAppointments.map((appointment) => (
                              <article key={appointment.id} className="patient-appointment-card">
                                <div className="patient-appointment-head">
                                  <h3>{appointment.treatment}</h3>
                                  <span className={`patient-status-badge patient-status-${appointment.status.toLowerCase().replace(/\s+/g, '-')}`}>
                                    {appointment.status}
                                  </span>
                                </div>
                                <p className="patient-appointment-when">{appointment.dateLabel} alle {appointment.timeLabel}</p>
                                <div className="patient-appointment-meta">
                                  <p>{appointment.doctor}</p>
                                  <p>{appointment.location}</p>
                                </div>
                                <p className="patient-appointment-notes">{appointment.notes}</p>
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
                          <div className="patient-documents-list" ref={documentsListRef} data-total={visibleDocuments.length}>
                            {pagedDocuments.map((document) => (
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
                                <div className="patient-document-meta">
                                  <p>{document.updatedAt}</p>
                                  <p>{document.fileType} - {document.fileSize}</p>
                                </div>
                              </article>
                            ))}
                            {visibleDocuments.length === 0 ? (
                              <p className="patient-empty-state">Nessun documento nel filtro selezionato.</p>
                            ) : null}
                          </div>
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

                      {privateAreaTab === 'chat' ? (
                        <div className="patient-chat-layout">
                          <div className="patient-chat-thread" ref={chatThreadRef}>
                            {chatMessages.map((message, index) => (
                              <Fragment key={message.id}>
                                {index === unreadDividerIndex ? (
                                  <div className="patient-chat-unread" role="separator">
                                    <span>Da leggere</span>
                                  </div>
                                ) : null}
                                <article
                                  className={`patient-chat-message patient-chat-${message.author}`}
                                >
                                  {message.attachment?.kind === 'image' ? (
                                    <a className="patient-chat-image-link" href={message.attachment.url} target="_blank" rel="noreferrer">
                                      <img src={message.attachment.url} alt={message.attachment.name} />
                                    </a>
                                  ) : null}
                                  {message.attachment?.kind === 'document' ? (
                                    <a
                                      className="patient-chat-file"
                                      href={message.attachment.url}
                                      download={message.attachment.name}
                                      target="_blank"
                                      rel="noreferrer"
                                    >
                                      <span className="patient-chat-file-name">{message.attachment.name}</span>
                                      <span className="patient-chat-file-size">{message.attachment.sizeLabel}</span>
                                    </a>
                                  ) : null}
                                  {message.body ? <p>{message.body}</p> : null}
                                  <span className="patient-chat-time">{message.timestamp}</span>
                                </article>
                              </Fragment>
                            ))}
                          </div>
                          <div className="patient-chat-composer">
                            <form className="patient-chat-form" onSubmit={handleChatSubmit}>
                              <div className="patient-chat-input-shell">
                                <div className="patient-chat-tools" aria-label="Azioni chat">
                                  <input
                                    ref={chatDocumentInputRef}
                                    className="patient-chat-file-input"
                                    type="file"
                                    accept=".pdf,.doc,.docx,.txt,.rtf,.odt,application/pdf,text/plain"
                                    onChange={(event) => {
                                      const file = event.target.files?.[0];
                                      event.target.value = '';
                                      handleChatAttachmentPick('document', file);
                                    }}
                                  />
                                  <input
                                    ref={chatImageInputRef}
                                    className="patient-chat-file-input"
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif"
                                    onChange={(event) => {
                                      const file = event.target.files?.[0];
                                      event.target.value = '';
                                      handleChatAttachmentPick('image', file);
                                    }}
                                  />
                                  <button type="button" className="patient-chat-icon-btn" onClick={() => chatDocumentInputRef.current?.click()} aria-label="Allega documento" title="Allega documento">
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
                                  <button type="button" className="patient-chat-icon-btn" onClick={() => chatImageInputRef.current?.click()} aria-label="Allega immagine" title="Allega immagine">
                                    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                                      <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
                                      <circle cx="9" cy="10" r="1.5" fill="currentColor" />
                                      <path d="M4.5 16l5-4 3.5 3 2.5-2 4 3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                                    </svg>
                                  </button>
                                </div>
                                <textarea
                                  ref={chatInputRef}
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
                              {chatAttachmentError ? (
                                <p className="patient-chat-attachment-error" role="alert">{chatAttachmentError}</p>
                              ) : null}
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

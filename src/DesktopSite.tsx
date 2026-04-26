import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react';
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

export default function DesktopSite() {
  const [faqOpenIndex, setFaqOpenIndex] = useState<number | null>(0);
  const [activeModal, setActiveModal] = useState<ModalPayload | null>(null);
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
  }, []);

  const handleFaqClick = (index: number) => {
    setFaqOpenIndex((prev) => (prev === index ? null : index));
  };

  const openModal = (payload: ModalPayload) => {
    setActiveModal(payload);
  };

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
    <div className="desktop-root">
      <div className="site">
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
                    backgroundImage: `linear-gradient(180deg, rgba(14,18,25,.32) 0%, rgba(14,18,25,.62) 100%), url(${service.imageSrc})`,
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
      </div>
    </div>
  );
}

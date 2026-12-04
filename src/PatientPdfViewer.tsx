import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnnotationMode, GlobalWorkerOptions, getDocument, type PDFDocumentLoadingTask, type PDFDocumentProxy, type RenderTask } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { getPatientPdf, PatientApiError, type PatientDocument } from './patient-api';

GlobalWorkerOptions.workerSrc = workerUrl;

function PdfPage({
  pdf,
  pageNumber,
  fit = 'contain',
}: {
  pdf: PDFDocumentProxy;
  pageNumber: number;
  fit?: 'contain' | 'cover-width';
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    let active = true;
    let rendering: RenderTask | undefined;
    let frame = 0;
    let lastW = 0;
    let lastH = 0;

    const paint = () => {
      void (async () => {
        try {
          const page = await pdf.getPage(pageNumber);
          if (!active) return;
          const natural = page.getViewport({ scale: 1 });
          const availW = Math.max(1, wrap.clientWidth);
          const availH = Math.max(1, wrap.clientHeight);
          const dpr = Math.min(3, window.devicePixelRatio || 1);
          if (availW < 40 || availH < 40) return;
          if (Math.abs(availW - lastW) < 2 && Math.abs(availH - lastH) < 2 && canvas.width > 0) {
            if (active) setStatus('ready');
            return;
          }
          lastW = availW;
          lastH = availH;
          const cssScale = fit === 'cover-width'
            ? Math.min(3, availW / natural.width)
            : Math.min(3, availW / natural.width, availH / natural.height);
          const scale = Math.max(0.2, cssScale);
          const viewport = page.getViewport({ scale });
          const outputScale = dpr;
          rendering?.cancel();
          canvas.width = Math.ceil(viewport.width * outputScale);
          canvas.height = Math.ceil(viewport.height * outputScale);
          canvas.style.width = `${Math.floor(viewport.width)}px`;
          canvas.style.height = `${Math.floor(viewport.height)}px`;
          const ctx = canvas.getContext('2d');
          if (!ctx) throw new Error('canvas');
          const transform = outputScale !== 1
            ? [outputScale, 0, 0, outputScale, 0, 0] as [number, number, number, number, number, number]
            : undefined;
          rendering = page.render({
            canvas,
            canvasContext: ctx,
            viewport,
            transform,
            annotationMode: AnnotationMode.DISABLE,
          });
          await rendering.promise;
          if (active) setStatus('ready');
        } catch {
          if (active) setStatus('error');
        }
      })();
    };

    setStatus('loading');
    paint();
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(paint);
    });
    observer.observe(wrap);

    return () => {
      active = false;
      cancelAnimationFrame(frame);
      observer.disconnect();
      rendering?.cancel();
      canvas.width = 0;
      canvas.height = 0;
    };
  }, [fit, pageNumber, pdf]);

  return (
    <div className="patient-pdf-page-stage" ref={wrapRef}>
      {status === 'loading' && <p role="status">Caricamento pagina…</p>}
      {status === 'error' && <p role="alert">Impossibile visualizzare questa pagina.</p>}
      <canvas
        ref={canvasRef}
        hidden={status !== 'ready'}
        role="img"
        aria-label={`Pagina ${pageNumber} del documento`}
      />
    </div>
  );
}

export default function PatientPdfViewer({ document: patientDocument, sessionId, onClose, onExpired }: {
  document: PatientDocument;
  sessionId: string;
  onClose: () => void;
  onExpired: () => void;
}) {
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');
  const [fullscreen, setFullscreen] = useState(false);
  const backRef = useRef<HTMLButtonElement>(null);
  const closeFullscreenRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    backRef.current?.focus();
  }, []);

  useEffect(() => {
    if (fullscreen) closeFullscreenRef.current?.focus();
  }, [fullscreen]);

  useEffect(() => {
    const controller = new AbortController();
    let task: PDFDocumentLoadingTask | undefined;

    void (async () => {
      try {
        const data = await getPatientPdf(patientDocument, sessionId, controller.signal);
        if (controller.signal.aborted) return;
        task = getDocument({
          data,
          enableXfa: false,
          useWasm: false,
          useWorkerFetch: false,
          maxImageSize: 24_000_000,
        });
        const result = await task.promise;
        if (!controller.signal.aborted) setPdf(result);
      } catch (caught) {
        if (controller.signal.aborted) return;
        if (caught instanceof PatientApiError && caught.status === 401) {
          onExpired();
          return;
        }
        setError('Il PDF non è disponibile al momento. Riprova più tardi o contatta la segreteria.');
      }
    })();

    return () => {
      controller.abort();
      void task?.destroy().catch(() => {});
    };
  }, [onExpired, patientDocument, sessionId]);

  useEffect(() => {
    if (!fullscreen) return;
    const previousOverflow = window.document.body.style.overflow;
    window.document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setFullscreen(false);
      if (!pdf) return;
      if (event.key === 'ArrowLeft' && page > 1) setPage((value) => value - 1);
      if (event.key === 'ArrowRight' && page < pdf.numPages) setPage((value) => value + 1);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [fullscreen, page, pdf]);

  const totalPages = pdf?.numPages ?? 0;
  const canPrev = page > 1;
  const canNext = Boolean(pdf) && page < totalPages;

  const renderPageControls = (extraClass = '') => (
    <nav className={`patient-pdf-pager${extraClass ? ` ${extraClass}` : ''}`} aria-label="Pagine PDF">
      <button
        type="button"
        className="patient-pdf-nav patient-pdf-nav-prev"
        disabled={!canPrev}
        aria-label="Pagina precedente"
        onClick={() => setPage((value) => Math.max(1, value - 1))}
      >
        &lt;
      </button>
      <p className="patient-pdf-page-indicator" aria-live="polite">
        {totalPages > 1 ? `Pagina ${page} di ${totalPages}` : 'Pagina 1'}
      </p>
      <button
        type="button"
        className="patient-pdf-nav patient-pdf-nav-next"
        disabled={!canNext}
        aria-label="Pagina successiva"
        onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
      >
        &gt;
      </button>
    </nav>
  );

  const fullscreenOverlay = fullscreen && pdf ? (
    <div className="patient-pdf-fullscreen" role="dialog" aria-modal="true" aria-label={patientDocument.title}>
      <button
        ref={closeFullscreenRef}
        type="button"
        className="patient-pdf-fullscreen-close"
        aria-label="Chiudi anteprima a tutto schermo"
        onClick={() => setFullscreen(false)}
      >
        ×
      </button>
      <div className="patient-pdf-fullscreen-stage">
        <PdfPage key={`full-${page}`} pdf={pdf} pageNumber={page} fit="contain" />
      </div>
      {renderPageControls('patient-pdf-pager-full')}
    </div>
  ) : null;

  return (
    <section className="patient-pdf-viewer" aria-labelledby="patient-pdf-title">
      <header className="patient-pdf-toolbar">
        <button
          ref={backRef}
          type="button"
          className="patient-pdf-back"
          onClick={onClose}
          aria-label={`Torna all'elenco documenti: ${patientDocument.title}`}
        >
          <span className="patient-pdf-back-arrow" aria-hidden="true">←</span>
          <h2 id="patient-pdf-title">{patientDocument.title}</h2>
        </button>
      </header>

      {error && <p className="patient-pdf-status" role="alert">{error}</p>}
      {!error && !pdf && <p className="patient-pdf-status" role="status">Apertura documento…</p>}

      {pdf && (
        <div className="patient-pdf-preview-shell">
          <button
            type="button"
            className="patient-pdf-preview"
            onClick={() => setFullscreen(true)}
            aria-label={`Apri ${patientDocument.title} a tutto schermo, pagina ${page} di ${totalPages}`}
          >
            <PdfPage key={`preview-${page}`} pdf={pdf} pageNumber={page} fit="contain" />
            <span className="patient-pdf-preview-hint">Tocca per ingrandire</span>
          </button>
          {renderPageControls()}
        </div>
      )}

      {fullscreenOverlay ? createPortal(fullscreenOverlay, window.document.body) : null}
    </section>
  );
}

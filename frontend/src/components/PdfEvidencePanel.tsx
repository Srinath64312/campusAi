import { useEffect, useRef, useState } from "react";
import * as pdfjsLib from "pdfjs-dist";
import pdfjsWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import {
  ChevronLeft,
  ChevronRight,
  FileText,
  Maximize2,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { getDocumentPdfUrl } from "../api";
import { cn } from "../lib/utils";
import type { Citation, DocumentItem } from "../types";
import { Button, Skeleton } from "./ui/Primitives";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

interface PdfEvidencePanelProps {
  doc: DocumentItem | null;
  documents: DocumentItem[];
  onSelectDoc: (docId: string) => void;
  targetPage: number;
  activeCitation: Citation | null;
  onClearCitation: () => void;
  onPageChange: (page: number) => void;
  onClose: () => void;
  widthPx: number;
}

function highlightMatchingSpans(
  container: HTMLDivElement,
  excerpt: string
) {
  const spans = Array.from(container.querySelectorAll("span"));
  if (spans.length === 0) return;

  const cleanExcerpt = excerpt
    .replace(/\.{3}$/, "")
    .toLowerCase()
    .replace(/[^a-z0-9.\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleanExcerpt) return;

  const words = cleanExcerpt.split(" ").filter((w) => w.length >= 3);
  if (words.length === 0) return;

  // Build exact 4-word consecutive phrases from the cited excerpt
  const phrases: string[] = [];
  for (let i = 0; i <= words.length - 4; i++) {
    phrases.push(words.slice(i, i + 4).join(" "));
  }
  const fallbackPhrases: string[] = [];
  for (let i = 0; i <= words.length - 2; i++) {
    fallbackPhrases.push(words.slice(i, i + 2).join(" "));
  }

  let firstMatchEl: HTMLElement | null = null;

  // Highlight only spans whose text actually overlaps a matched phrase from the excerpt
  for (let i = 0; i < spans.length; i++) {
    const windowSpans = spans.slice(i, i + 3);
    const windowText = windowSpans
      .map((s) => s.textContent ?? "")
      .join(" ")
      .toLowerCase()
      .replace(/[^a-z0-9.\s-]/g, " ")
      .replace(/\s+/g, " ");

    const matched = phrases.length
      ? phrases.some((p) => windowText.includes(p))
      : fallbackPhrases.some((p) => windowText.includes(p));

    if (matched) {
      for (const s of windowSpans) {
        const st = (s.textContent ?? "")
          .toLowerCase()
          .replace(/[^a-z0-9.\s-]/g, " ")
          .replace(/\s+/g, " ")
          .trim();
        if (st && cleanExcerpt.includes(st)) {
          s.classList.add("pdf-citation-match");
          if (!firstMatchEl) firstMatchEl = s;
        }
      }
    }
  }

  if (firstMatchEl) {
    firstMatchEl.scrollIntoView({ block: "center", behavior: "smooth" });
  }
}

export function PdfEvidencePanel({
  doc,
  documents,
  onSelectDoc,
  targetPage,
  activeCitation,
  onClearCitation,
  onPageChange,
  onClose,
  widthPx,
}: PdfEvidencePanelProps) {
  const viewportContainerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const textLayerRef = useRef<HTMLDivElement>(null);
  const renderTaskRef = useRef<pdfjsLib.RenderTask | null>(null);

  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [containerWidth, setContainerWidth] = useState(440);
  const [zoomMode, setZoomMode] = useState<"fit" | "manual">("fit");
  const [manualScale, setManualScale] = useState(1.0);
  const [effectiveScale, setEffectiveScale] = useState(1.0);
  const [isLoadingDoc, setIsLoadingDoc] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Measure available container width for Fit-to-Width auto scaling
  useEffect(() => {
    const el = viewportContainerRef.current;
    if (!el) return;
    const updateWidth = () => {
      const w = el.clientWidth;
      if (w > 0) setContainerWidth(w);
    };
    updateWidth();
    const ro = new ResizeObserver(updateWidth);
    ro.observe(el);
    return () => ro.disconnect();
  }, [doc?.id]);

  // Load PDF document when doc.id changes
  useEffect(() => {
    if (!doc) {
      setPdfDoc(null);
      setNumPages(0);
      return;
    }

    let cancelled = false;
    let loadedDoc: pdfjsLib.PDFDocumentProxy | null = null;
    setIsLoadingDoc(true);
    setLoadError(null);

    const loadingTask = pdfjsLib.getDocument(getDocumentPdfUrl(doc.id));
    loadingTask.promise
      .then((proxy) => {
        if (cancelled) {
          void proxy.destroy();
          return;
        }
        loadedDoc = proxy;
        setPdfDoc(proxy);
        setNumPages(proxy.numPages);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setLoadError(
            err instanceof Error ? err.message : "Failed to load PDF document."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingDoc(false);
      });

    return () => {
      cancelled = true;
      if (loadedDoc) void loadedDoc.destroy();
    };
  }, [doc?.id]);

  // Render active page + text layer + in-page citation highlights
  useEffect(() => {
    if (!pdfDoc || !canvasRef.current || !textLayerRef.current) return;
    const safePage = Math.min(Math.max(1, targetPage), pdfDoc.numPages);
    let cancelled = false;

    const renderPage = async () => {
      try {
        renderTaskRef.current?.cancel();
        const page = await pdfDoc.getPage(safePage);
        if (cancelled || !canvasRef.current || !textLayerRef.current) return;

        const baseViewport = page.getViewport({ scale: 1 });
        const availableW = Math.max(240, containerWidth - 32);
        const computedScale =
          zoomMode === "fit"
            ? Math.min(1.75, Math.max(0.45, availableW / baseViewport.width))
            : manualScale;

        setEffectiveScale(computedScale);

        const dpr = window.devicePixelRatio || 1;
        const viewport = page.getViewport({ scale: computedScale });
        const canvas = canvasRef.current;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const task = page.render({ canvas, canvasContext: ctx, viewport });
        renderTaskRef.current = task;
        await task.promise;

        if (cancelled || !textLayerRef.current) return;
        const textContainer = textLayerRef.current;
        textContainer.innerHTML = "";
        textContainer.style.width = `${Math.floor(viewport.width)}px`;
        textContainer.style.height = `${Math.floor(viewport.height)}px`;
        textContainer.style.setProperty("--scale-factor", String(computedScale));

        const textContent = await page.getTextContent();
        if (cancelled) return;
        const textLayer = new pdfjsLib.TextLayer({
          textContentSource: textContent,
          container: textContainer,
          viewport,
        });
        await textLayer.render();

        if (
          !cancelled &&
          activeCitation &&
          activeCitation.doc_id === doc?.id &&
          activeCitation.page_number === safePage
        ) {
          highlightMatchingSpans(textContainer, activeCitation.excerpt);
        }
      } catch (err: unknown) {
        if (
          err &&
          typeof err === "object" &&
          "name" in err &&
          err.name === "RenderingCancelledException"
        ) {
          return;
        }
      }
    };

    void renderPage();

    return () => {
      cancelled = true;
      renderTaskRef.current?.cancel();
    };
  }, [pdfDoc, targetPage, zoomMode, manualScale, containerWidth, activeCitation, doc?.id]);

  const totalPages = numPages || doc?.page_count || 1;

  return (
    <aside
      aria-label="PDF evidence viewer"
      style={{ width: `${widthPx}px` }}
      className="glass-panel fixed inset-0 z-30 flex h-full shrink-0 flex-col border-l border-[var(--color-border)] bg-[var(--color-surface)] lg:static max-lg:!w-full"
    >
      {/* Inspector Header */}
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-[var(--color-border)] px-3">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <FileText className="size-4 shrink-0 text-[var(--color-accent-text)]" />
          {documents.length > 1 && doc ? (
            <select
              aria-label="Select document to inspect"
              value={doc.id}
              onChange={(e) => onSelectDoc(e.target.value)}
              className="min-w-0 flex-1 truncate rounded-md border border-[var(--color-border)] bg-[var(--color-bg)] px-2 py-1 text-xs font-medium text-[var(--color-text-primary)] focus:border-[var(--color-primary)] focus:outline-none"
            >
              {documents.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          ) : (
            <span className="truncate text-xs font-semibold text-[var(--color-text-primary)]">
              {doc ? doc.name : "PDF Evidence Viewer"}
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {doc && (
            <>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => onPageChange(Math.max(1, targetPage - 1))}
                disabled={targetPage <= 1}
                aria-label="Previous page"
                className="size-7"
              >
                <ChevronLeft className="size-4" />
              </Button>
              <span className="min-w-[44px] text-center font-mono text-[11px] font-medium text-[var(--color-text-primary)]">
                {targetPage}/{totalPages}
              </span>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => onPageChange(Math.min(totalPages, targetPage + 1))}
                disabled={targetPage >= totalPages}
                aria-label="Next page"
                className="size-7"
              >
                <ChevronRight className="size-4" />
              </Button>

              <div className="mx-0.5 h-4 w-px bg-[var(--color-border)]" />

              <Button
                variant="ghost"
                size="icon"
                onClick={() => {
                  setZoomMode("manual");
                  setManualScale(Math.max(0.5, +(effectiveScale - 0.15).toFixed(2)));
                }}
                aria-label="Zoom out"
                className="size-7"
              >
                <ZoomOut className="size-3.5" />
              </Button>
              <button
                type="button"
                onClick={() => setZoomMode("fit")}
                title="Fit page to panel width"
                className={cn(
                  "rounded px-1.5 py-0.5 font-mono text-[10px] font-medium transition-colors cursor-pointer",
                  zoomMode === "fit"
                    ? "bg-[var(--color-primary-subtle)] text-[var(--color-primary)] dark:text-indigo-300"
                    : "text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-elevated)]"
                )}
              >
                {zoomMode === "fit" ? "Fit" : `${Math.round(effectiveScale * 100)}%`}
              </button>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => {
                  setZoomMode("manual");
                  setManualScale(Math.min(2.2, +(effectiveScale + 0.15).toFixed(2)));
                }}
                aria-label="Zoom in"
                className="size-7"
              >
                <ZoomIn className="size-3.5" />
              </Button>
            </>
          )}

          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Close evidence panel"
            className="size-7"
          >
            <X className="size-4" />
          </Button>
        </div>
      </div>

      {/* Cited Excerpt Verification Card */}
      {activeCitation && (
        <div className="shrink-0 border-b border-[var(--color-accent)]/30 bg-[var(--color-accent-subtle)] px-4 py-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[11px] font-semibold text-[var(--color-accent-text)]">
              Cited Evidence [{activeCitation.index}] · Page {activeCitation.page_number}
            </span>
            <button
              type="button"
              onClick={onClearCitation}
              aria-label="Clear active citation highlight"
              className="rounded p-0.5 text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] cursor-pointer"
            >
              <X className="size-3.5" />
            </button>
          </div>
          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--color-text-primary)]">
            “{activeCitation.excerpt}”
          </p>
        </div>
      )}

      {/* PDF Canvas Viewport */}
      <div
        ref={viewportContainerRef}
        className="flex-1 overflow-auto bg-transparent p-4"
      >
        {!doc ? (
          <div className="flex h-full flex-col items-center justify-center px-6 text-center">
            <div className="mb-3 flex size-10 items-center justify-center rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-secondary)]">
              <Maximize2 className="size-4" />
            </div>
            <p className="text-sm font-medium text-[var(--color-text-primary)]">
              No PDF selected
            </p>
            <p className="mt-1 max-w-[30ch] text-xs leading-relaxed text-[var(--color-text-secondary)]">
              Choose a document from the left rail or click any citation badge in
              chat to inspect the exact source page.
            </p>
          </div>
        ) : isLoadingDoc ? (
          <div className="mx-auto flex max-w-md flex-col gap-3 pt-4">
            <Skeleton className="h-5 w-1/3" />
            <Skeleton className="h-[480px] w-full rounded-xl" />
          </div>
        ) : loadError ? (
          <div
            role="alert"
            className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-xs text-red-600 dark:text-red-400"
          >
            {loadError}
          </div>
        ) : (
          <div className="mx-auto flex w-fit justify-center">
            <div
              className={cn(
                "relative overflow-hidden rounded-lg border bg-white shadow-sm",
                activeCitation &&
                  activeCitation.doc_id === doc.id &&
                  activeCitation.page_number === targetPage
                  ? "border-[var(--color-accent)] ring-2 ring-[var(--color-accent)]/60"
                  : "border-[var(--color-border)]"
              )}
            >
              <canvas ref={canvasRef} className="block" />
              <div ref={textLayerRef} className="textLayer" />
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}

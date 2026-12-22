import { useCallback, useEffect, useRef, useState } from "react";
import {
  deleteConversation,
  deleteDocument,
  fetchConversationDetail,
  fetchConversations,
  fetchDocuments,
  loadSampleHandbook,
  sendChatQuery,
  uploadPdf,
} from "./api";
import { ChatPane } from "./components/ChatPane";
import { PdfEvidencePanel } from "./components/PdfEvidencePanel";
import { Sidebar } from "./components/Sidebar";
import { THEMES, type ThemeId, getThemeMeta } from "./lib/themes";
import type {
  Citation,
  ConversationSummary,
  DocumentItem,
  Message,
} from "./types";

const STORAGE_KEY = "campusrule-theme-v2";

function AmbientGlassBackdrop({ isDark }: { isDark: boolean }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      <div
        className="absolute -left-24 -top-24 size-[540px] rounded-full blur-[95px]"
        style={{
          background: isDark
            ? "radial-gradient(circle, rgba(99,102,241,0.34) 0%, rgba(99,102,241,0) 70%)"
            : "radial-gradient(circle, rgba(79,70,229,0.24) 0%, rgba(79,70,229,0) 70%)",
        }}
      />
      <div
        className="absolute right-[10%] top-[18%] size-[480px] rounded-full blur-[100px]"
        style={{
          background: isDark
            ? "radial-gradient(circle, rgba(20,184,166,0.26) 0%, rgba(20,184,166,0) 70%)"
            : "radial-gradient(circle, rgba(20,184,166,0.22) 0%, rgba(20,184,166,0) 70%)",
        }}
      />
      <div
        className="absolute -bottom-28 left-[32%] size-[520px] rounded-full blur-[105px]"
        style={{
          background: isDark
            ? "radial-gradient(circle, rgba(56,189,248,0.18) 0%, rgba(56,189,248,0) 70%)"
            : "radial-gradient(circle, rgba(168,85,247,0.14) 0%, rgba(168,85,247,0) 70%)",
        }}
      />
    </div>
  );
}

export default function App() {
  const [theme, setTheme] = useState<ThemeId>(() => {
    const saved = localStorage.getItem(STORAGE_KEY) as ThemeId | null;
    if (saved && THEMES.some((t) => t.id === saved)) return saved;
    return "liquid-light";
  });

  const [isSidebarOpen, setIsSidebarOpen] = useState(
    () => typeof window === "undefined" || window.innerWidth >= 1024
  );
  const [isPdfOpen, setIsPdfOpen] = useState(false);
  const [pdfWidthPx, setPdfWidthPx] = useState(500);

  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [activePdfDocId, setActivePdfDocId] = useState<string | null>(null);
  const [targetPage, setTargetPage] = useState(1);
  const [activeCitation, setActiveCitation] = useState<Citation | null>(null);

  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(
    null
  );
  const [messages, setMessages] = useState<Message[]>([]);

  const [isUploading, setIsUploading] = useState(false);
  const [isChatLoading, setIsChatLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const uploadInputRef = useRef<HTMLInputElement>(null);
  const composerInputRef = useRef<HTMLTextAreaElement>(null);
  const isResizingRef = useRef(false);

  const themeMeta = getThemeMeta(theme);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-theme", theme);
    if (themeMeta.isDark) root.classList.add("dark");
    else root.classList.remove("dark");
    localStorage.setItem(STORAGE_KEY, theme);
  }, [theme, themeMeta.isDark]);

  // Global keyboard shortcuts: Cmd/Ctrl+K (focus composer), Cmd/Ctrl+B (sidebar), Cmd/Ctrl+\ (PDF panel)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey)) return;
      const key = e.key.toLowerCase();
      if (key === "k") {
        e.preventDefault();
        composerInputRef.current?.focus();
      } else if (key === "b") {
        e.preventDefault();
        setIsSidebarOpen((o) => !o);
      } else if (e.key === "\\") {
        e.preventDefault();
        setIsPdfOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const refreshLists = useCallback(async () => {
    try {
      const [docs, convs] = await Promise.all([
        fetchDocuments(),
        fetchConversations(),
      ]);
      setDocuments(docs);
      setConversations(convs);
      if (docs.length > 0) {
        setActivePdfDocId((prev) => prev ?? docs[0].id);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load workspace.");
    }
  }, []);

  useEffect(() => {
    void refreshLists();
  }, [refreshLists]);

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (!isResizingRef.current) return;
      const next = Math.min(760, Math.max(340, window.innerWidth - e.clientX));
      setPdfWidthPx(next);
    };
    const onMouseUp = () => {
      isResizingRef.current = false;
    };
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };
  }, []);

  const handleUploadPdf = async (file: File) => {
    setError(null);
    setIsUploading(true);
    try {
      const doc = await uploadPdf(file);
      setDocuments((prev) => [doc, ...prev]);
      setSelectedDocIds((prev) => [...prev, doc.id]);
      setActivePdfDocId(doc.id);
      setTargetPage(1);
      setActiveCitation(null);
      setIsPdfOpen(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to upload PDF.");
    } finally {
      setIsUploading(false);
    }
  };

  const handleLoadSample = async () => {
    setError(null);
    setIsUploading(true);
    try {
      const doc = await loadSampleHandbook();
      setDocuments((prev) =>
        prev.some((d) => d.id === doc.id) ? prev : [doc, ...prev]
      );
      setSelectedDocIds((prev) =>
        prev.includes(doc.id) ? prev : [...prev, doc.id]
      );
      setActivePdfDocId(doc.id);
      setTargetPage(1);
      setActiveCitation(null);
      setIsPdfOpen(true);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Failed to load sample handbook."
      );
    } finally {
      setIsUploading(false);
    }
  };

  const handleDeleteDoc = async (docId: string) => {
    setError(null);
    try {
      await deleteDocument(docId);
      setDocuments((prev) => prev.filter((d) => d.id !== docId));
      setSelectedDocIds((prev) => prev.filter((id) => id !== docId));
      if (activePdfDocId === docId) {
        setActivePdfDocId(null);
        setActiveCitation(null);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to delete document.");
    }
  };

  const handleSelectConversation = async (convId: string) => {
    setError(null);
    try {
      const detail = await fetchConversationDetail(convId);
      setActiveConversationId(detail.id);
      setMessages(detail.messages);
      if (window.innerWidth < 1024) setIsSidebarOpen(false);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Failed to load conversation."
      );
    }
  };

  const handleDeleteConversation = async (convId: string) => {
    setError(null);
    try {
      await deleteConversation(convId);
      setConversations((prev) => prev.filter((c) => c.id !== convId));
      if (activeConversationId === convId) {
        setActiveConversationId(null);
        setMessages([]);
      }
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Failed to delete conversation."
      );
    }
  };

  const handleSendQuery = async (query: string) => {
    setError(null);
    setIsChatLoading(true);
    try {
      const res = await sendChatQuery({
        query,
        conversation_id: activeConversationId,
        doc_ids: selectedDocIds,
      });
      setActiveConversationId(res.conversation_id);
      setMessages((prev) => [...prev, res.user_message, res.assistant_message]);
      const convs = await fetchConversations();
      setConversations(convs);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Chat request failed.");
    } finally {
      setIsChatLoading(false);
    }
  };

  const handleCitationClick = (citation: Citation) => {
    setActiveCitation(citation);
    setActivePdfDocId(citation.doc_id);
    setTargetPage(citation.page_number);
    setIsPdfOpen(true);
  };

  const handleInspectDoc = (docId: string) => {
    setActivePdfDocId(docId);
    setTargetPage(1);
    setActiveCitation(null);
    setIsPdfOpen(true);
  };

  const activePdfDoc =
    documents.find((d) => d.id === activePdfDocId) ?? documents[0] ?? null;

  return (
    <div className="relative flex h-screen w-screen overflow-hidden bg-[var(--color-bg)] text-[var(--color-text-primary)]">
      {themeMeta.isGlass && <AmbientGlassBackdrop isDark={themeMeta.isDark} />}
      <input
        ref={uploadInputRef}
        type="file"
        accept=".pdf,application/pdf"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            void handleUploadPdf(file);
            e.target.value = "";
          }
        }}
      />

      <Sidebar
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        theme={theme}
        onSetTheme={setTheme}
        documents={documents}
        selectedDocIds={selectedDocIds}
        activePdfDocId={activePdfDoc?.id ?? null}
        onToggleDocSelection={(id) =>
          setSelectedDocIds((prev) =>
            prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
          )
        }
        onSelectAllDocs={() =>
          setSelectedDocIds((prev) =>
            prev.length === documents.length ? [] : documents.map((d) => d.id)
          )
        }
        onInspectDoc={handleInspectDoc}
        onUploadPdf={handleUploadPdf}
        onLoadSample={handleLoadSample}
        onDeleteDoc={handleDeleteDoc}
        isUploading={isUploading}
        conversations={conversations}
        activeConversationId={activeConversationId}
        onSelectConversation={(id) => void handleSelectConversation(id)}
        onNewChat={() => {
          setActiveConversationId(null);
          setMessages([]);
          setActiveCitation(null);
          setError(null);
          composerInputRef.current?.focus();
        }}
        onDeleteConversation={handleDeleteConversation}
      />

      <ChatPane
        theme={theme}
        onSelectTheme={setTheme}
        messages={messages}
        isLoading={isChatLoading}
        error={error}
        documents={documents}
        selectedDocIds={selectedDocIds}
        isSidebarOpen={isSidebarOpen}
        onOpenSidebar={() => setIsSidebarOpen(true)}
        isPdfOpen={isPdfOpen}
        onTogglePdf={() => setIsPdfOpen((o) => !o)}
        onSendQuery={handleSendQuery}
        onCitationClick={handleCitationClick}
        onInspectDoc={handleInspectDoc}
        onLoadSample={handleLoadSample}
        onUploadPdf={handleUploadPdf}
        onUploadClick={() => uploadInputRef.current?.click()}
        activeCitationId={activeCitation?.chunk_id ?? null}
        composerInputRef={composerInputRef}
      />

      {isPdfOpen && (
        <>
          <div
            role="separator"
            tabIndex={0}
            aria-orientation="vertical"
            aria-label="Resize PDF evidence panel"
            aria-valuenow={pdfWidthPx}
            aria-valuemin={340}
            aria-valuemax={760}
            onMouseDown={() => {
              isResizingRef.current = true;
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowLeft")
                setPdfWidthPx((w) => Math.min(760, w + 24));
              if (e.key === "ArrowRight")
                setPdfWidthPx((w) => Math.max(340, w - 24));
            }}
            className="hidden lg:block w-1 cursor-col-resize bg-transparent transition-colors hover:bg-[var(--color-primary)]/50 focus:bg-[var(--color-primary)] focus:outline-none"
          />
          <PdfEvidencePanel
            doc={activePdfDoc}
            documents={documents}
            onSelectDoc={handleInspectDoc}
            targetPage={targetPage}
            activeCitation={activeCitation}
            onClearCitation={() => setActiveCitation(null)}
            onPageChange={setTargetPage}
            onClose={() => setIsPdfOpen(false)}
            widthPx={pdfWidthPx}
          />
        </>
      )}
    </div>
  );
}

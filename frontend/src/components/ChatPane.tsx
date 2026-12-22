import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { motion } from "motion/react";
import {
  ArrowUp,
  BookOpen,
  Check,
  Copy,
  FileCheck2,
  FileSearch,
  FileText,
  Layers,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  ShieldCheck,
  Sparkles,
  Upload,
} from "lucide-react";
import type { ThemeId } from "../lib/themes";
import { cn } from "../lib/utils";
import type { Citation, DocumentItem, Message } from "../types";
import { ThemeSwitcher } from "./ThemeSwitcher";
import { Badge, Button, Kbd, Skeleton } from "./ui/Primitives";

interface ChatPaneProps {
  theme: ThemeId;
  onSelectTheme: (theme: ThemeId) => void;
  messages: Message[];
  isLoading: boolean;
  error: string | null;
  documents: DocumentItem[];
  selectedDocIds: string[];
  isSidebarOpen: boolean;
  onOpenSidebar: () => void;
  isPdfOpen: boolean;
  onTogglePdf: () => void;
  onSendQuery: (query: string) => Promise<void>;
  onCitationClick: (citation: Citation) => void;
  onInspectDoc: (docId: string) => void;
  onLoadSample: () => Promise<void>;
  onUploadPdf: (file: File) => Promise<void>;
  onUploadClick: () => void;
  activeCitationId: string | null;
  composerInputRef: React.RefObject<HTMLTextAreaElement | null>;
}

const SUGGESTED_INQUIRIES = [
  {
    category: "Academic Standing",
    question: "What is the minimum cumulative GPA for Good Academic Standing?",
  },
  {
    category: "Attendance & Condonation",
    question: "What is the minimum attendance requirement and condonation rule?",
  },
  {
    category: "Course Registration",
    question: "What are the add/drop deadlines and credit load limits per semester?",
  },
  {
    category: "Appeals & Integrity",
    question: "What is the process for grade appeals and plagiarism penalties?",
  },
];

function renderWithCitations(
  text: string,
  citations: Citation[],
  onCitationClick: (citation: Citation) => void,
  activeCitationId: string | null
) {
  const parts = text.split(/(\[\d+\])/g);
  return parts.map((part, i) => {
    const match = /^\[(\d+)\]$/.exec(part);
    if (!match) return part;
    const idx = Number(match[1]);
    const cit = citations.find((c) => c.index === idx);
    if (!cit) return part;
    const isActive = activeCitationId === cit.chunk_id;

    return (
      <button
        key={`${cit.chunk_id}-${i}`}
        type="button"
        onClick={() => onCitationClick(cit)}
        title={`Jump to ${cit.doc_name}, Page ${cit.page_number}`}
        className={cn(
          "mx-0.5 inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-mono text-[11px] font-medium align-baseline transition-all cursor-pointer",
          isActive
            ? "bg-[var(--color-accent)] text-slate-950 ring-2 ring-[var(--color-accent)]/40"
            : "bg-[var(--color-accent-subtle)] text-[var(--color-accent-text)] hover:bg-[var(--color-accent)]/25"
        )}
      >
        <span>{cit.index}</span>
        <span className="opacity-70">·p.{cit.page_number}</span>
      </button>
    );
  });
}

function renderMarkdownChildren(
  children: React.ReactNode,
  citations: Citation[],
  onCitationClick: (citation: Citation) => void,
  activeCitationId: string | null
) {
  if (typeof children === "string") {
    return renderWithCitations(children, citations, onCitationClick, activeCitationId);
  }
  if (Array.isArray(children)) {
    return children.map((child, idx) =>
      typeof child === "string" ? (
        <span key={idx}>
          {renderWithCitations(child, citations, onCitationClick, activeCitationId)}
        </span>
      ) : (
        <span key={idx}>{child}</span>
      )
    );
  }
  return children;
}

export function ChatPane({
  theme,
  onSelectTheme,
  messages,
  isLoading,
  error,
  documents,
  selectedDocIds,
  isSidebarOpen,
  onOpenSidebar,
  isPdfOpen,
  onTogglePdf,
  onSendQuery,
  onCitationClick,
  onInspectDoc,
  onLoadSample,
  onUploadPdf,
  onUploadClick,
  activeCitationId,
  composerInputRef,
}: ChatPaneProps) {
  const [input, setInput] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isDraggingEmpty, setIsDraggingEmpty] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  // Auto-resize composer textarea
  useEffect(() => {
    const el = composerInputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input, composerInputRef]);

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isLoading) return;
    setInput("");
    await onSendQuery(trimmed);
  };

  const handleCopy = async (msg: Message) => {
    await navigator.clipboard.writeText(msg.content);
    setCopiedId(msg.id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const scopedDocs =
    selectedDocIds.length > 0
      ? documents.filter((d) => selectedDocIds.includes(d.id))
      : documents;

  return (
    <main className="relative z-10 flex min-w-0 flex-1 flex-col bg-transparent">
      {/* Context Header Bar */}
      <header className="glass-panel relative z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[var(--color-border)] bg-[var(--color-surface)] px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          {!isSidebarOpen && (
            <Button
              variant="ghost"
              size="icon"
              onClick={onOpenSidebar}
              aria-label="Open sidebar"
              title="Open sidebar (⌘B)"
            >
              <PanelLeftOpen className="size-4" />
            </Button>
          )}
          <div className="flex min-w-0 items-center gap-2">
            <h1 className="truncate text-sm font-semibold tracking-tight text-[var(--color-text-primary)]">
              Policy Research
            </h1>
            <div className="hidden md:flex items-center gap-1.5 overflow-hidden">
              {scopedDocs.slice(0, 2).map((doc) => (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => onInspectDoc(doc.id)}
                  title={`Open ${doc.name} in Evidence Panel`}
                  className="inline-flex max-w-[180px] items-center gap-1 rounded-md border border-[var(--color-border)] bg-[var(--color-bg)] px-2 py-0.5 text-[11px] text-[var(--color-text-secondary)] hover:border-[var(--color-primary)] hover:text-[var(--color-text-primary)] cursor-pointer"
                >
                  <FileText className="size-3 shrink-0 text-[var(--color-primary)]" />
                  <span className="truncate">{doc.name}</span>
                </button>
              ))}
              {scopedDocs.length > 2 && (
                <Badge tone="neutral">+{scopedDocs.length - 2}</Badge>
              )}
              {scopedDocs.length === 0 && (
                <Badge tone="neutral">No documents loaded</Badge>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <ThemeSwitcher
            theme={theme}
            onSelectTheme={onSelectTheme}
            align="right"
            compact
          />
          <Button
            variant={isPdfOpen ? "secondary" : "primary"}
            size="sm"
            onClick={onTogglePdf}
            aria-label={isPdfOpen ? "Hide PDF evidence panel" : "Show PDF evidence panel"}
          >
            {isPdfOpen ? (
              <>
                <PanelRightClose className="size-3.5" />
                <span className="hidden sm:inline">Hide Evidence</span>
              </>
            ) : (
              <>
                <PanelRightOpen className="size-3.5" />
                <span className="hidden sm:inline">Evidence Panel</span>
              </>
            )}
            <Kbd className={!isPdfOpen ? "border-white/25 bg-white/15 text-white" : ""}>
              ⌘\
            </Kbd>
          </Button>
        </div>
      </header>

      {/* Editorial Research Stream */}
      <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
        <div className="mx-auto max-w-[740px]">
          {messages.length === 0 && !isLoading ? (
            <div className="py-6 sm:py-10 flex flex-col gap-8">
              {/* Hero / Scholarly Framing */}
              <div className="flex flex-col gap-3">
                <div className="glass-pill inline-flex w-fit items-center gap-1.5 rounded-full border border-[var(--color-border)] px-3 py-1 text-xs font-medium text-[var(--color-text-secondary)]">
                  <ShieldCheck className="size-3.5 text-[var(--color-accent-text)]" />
                  Citation-Verified Academic Workspace
                </div>
                <h2 className="font-[var(--font-heading)] text-2xl sm:text-3xl font-bold tracking-tight text-[var(--color-text-primary)]">
                  Ask across campus rules with page-level proof.
                </h2>
                <p className="max-w-[60ch] text-sm leading-relaxed text-[var(--color-text-secondary)]">
                  Every answer combines hybrid BM25 + semantic retrieval and maps
                  each claim directly to its source page in the interactive PDF
                  evidence viewer.
                </p>
              </div>

              {documents.length === 0 ? (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDraggingEmpty(true);
                  }}
                  onDragLeave={() => setIsDraggingEmpty(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDraggingEmpty(false);
                    const file = e.dataTransfer.files?.[0];
                    if (file && file.name.toLowerCase().endsWith(".pdf")) {
                      void onUploadPdf(file);
                    }
                  }}
                  className={cn(
                    "glass-card rounded-2xl border border-dashed p-6 sm:p-8 transition-colors",
                    isDraggingEmpty
                      ? "border-[var(--color-primary)] bg-[var(--color-primary-subtle)]"
                      : "border-[var(--color-border-strong)]"
                  )}
                >
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-3.5">
                      <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-primary-subtle)] text-[var(--color-primary)]">
                        <BookOpen className="size-5" />
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold text-[var(--color-text-primary)]">
                          Start by indexing a PDF document
                        </h3>
                        <p className="mt-1 text-xs leading-relaxed text-[var(--color-text-secondary)]">
                          Drop a university handbook, regulation PDF, or course
                          syllabus here—or explore immediately with the built-in
                          sample handbook.
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-2.5">
                      <Button variant="primary" onClick={onUploadClick}>
                        <Upload className="size-4" />
                        Upload PDF
                      </Button>
                      <Button
                        variant="secondary"
                        onClick={() => void onLoadSample()}
                      >
                        <Sparkles className="size-4 text-[var(--color-accent-text)]" />
                        Load Sample Handbook
                      </Button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[var(--color-text-secondary)]">
                      Suggested Inquiries
                    </span>
                    <span className="font-mono text-[11px] text-[var(--color-text-muted)]">
                      Searching {scopedDocs.length}{" "}
                      {scopedDocs.length === 1 ? "document" : "documents"}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {SUGGESTED_INQUIRIES.map((item) => (
                      <button
                        key={item.question}
                        type="button"
                        onClick={() => void onSendQuery(item.question)}
                        className="glass-card group flex flex-col justify-between gap-2 rounded-xl border border-[var(--color-border)] p-4 text-left transition-all hover:border-[var(--color-primary)] cursor-pointer"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[10px] font-medium text-[var(--color-accent-text)]">
                            {item.category}
                          </span>
                          <FileSearch className="size-3.5 text-[var(--color-text-muted)] transition-colors group-hover:text-[var(--color-primary)]" />
                        </div>
                        <span className="text-[13px] font-medium leading-snug text-[var(--color-text-primary)]">
                          {item.question}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Architecture Guarantees (No fake stats) */}
              <div className="grid grid-cols-1 gap-3 border-t border-[var(--color-border)] pt-6 sm:grid-cols-3">
                <div className="flex items-start gap-2.5">
                  <Layers className="mt-0.5 size-4 shrink-0 text-[var(--color-primary)]" />
                  <div>
                    <div className="text-xs font-semibold text-[var(--color-text-primary)]">
                      Hybrid RRF Retrieval
                    </div>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--color-text-secondary)]">
                      Combines BM25 keyword precision with semantic similarity.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <FileCheck2 className="mt-0.5 size-4 shrink-0 text-[var(--color-accent-text)]" />
                  <div>
                    <div className="text-xs font-semibold text-[var(--color-text-primary)]">
                      Verified Page Proof
                    </div>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--color-text-secondary)]">
                      Every citation links directly to the PDF page and excerpt.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <ShieldCheck className="mt-0.5 size-4 shrink-0 text-[var(--color-primary)]" />
                  <div>
                    <div className="text-xs font-semibold text-[var(--color-text-primary)]">
                      Citation Pruning
                    </div>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--color-text-secondary)]">
                      Strict validation ensures no fabricated source indices.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-8 pb-6">
              {messages.map((msg) =>
                msg.role === "user" ? (
                  <div
                    key={msg.id}
                    className="border-b border-[var(--color-border)] pb-3 pt-2"
                  >
                    <div className="mb-1 flex items-center gap-2 font-mono text-[11px] text-[var(--color-text-muted)]">
                      <span>QUERY</span>
                    </div>
                    <h2 className="font-[var(--font-heading)] text-lg sm:text-xl font-semibold tracking-tight text-[var(--color-text-primary)]">
                      {msg.content}
                    </h2>
                  </div>
                ) : (
                  <motion.article
                    key={msg.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.18 }}
                    className="flex flex-col gap-4"
                  >
                    {/* Perplexity-style Sources Verified Deck at Top */}
                    {msg.citations.length > 0 && (
                      <section aria-label="Verified sources">
                        <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[var(--color-text-secondary)]">
                          <FileCheck2 className="size-3.5 text-[var(--color-accent-text)]" />
                          Sources ({msg.citations.length})
                        </div>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                          {msg.citations.map((cit) => {
                            const isActive = activeCitationId === cit.chunk_id;
                            return (
                              <button
                                key={cit.chunk_id}
                                type="button"
                                onClick={() => onCitationClick(cit)}
                                className={cn(
                                  "glass-card flex flex-col justify-between gap-1.5 rounded-xl border p-2.5 text-left transition-all cursor-pointer",
                                  isActive
                                    ? "border-[var(--color-accent)] ring-1 ring-[var(--color-accent)]"
                                    : "border-[var(--color-border)] hover:border-[var(--color-accent)]"
                                )}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="truncate text-[11px] font-medium text-[var(--color-text-primary)]">
                                    {cit.doc_name}
                                  </span>
                                  <span className="shrink-0 rounded bg-[var(--color-surface-elevated)] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[var(--color-accent-text)]">
                                    [{cit.index}] p.{cit.page_number}
                                  </span>
                                </div>
                                <p className="line-clamp-2 text-[11px] leading-snug text-[var(--color-text-secondary)]">
                                  {cit.excerpt}
                                </p>
                              </button>
                            );
                          })}
                        </div>
                      </section>
                    )}

                    {/* Clean Editorial Synthesis Body */}
                    <div className="glass-card rounded-2xl border border-[var(--color-border)] p-5 sm:p-6">
                      <div className="prose prose-sm dark:prose-invert max-w-none flex flex-col gap-3 text-[15px] leading-[1.65] text-[var(--color-text-primary)] [&_ul]:flex [&_ul]:flex-col [&_ul]:gap-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_strong]:font-semibold [&_table]:w-full [&_table]:border-collapse [&_th]:border [&_th]:border-[var(--color-border)] [&_th]:bg-[var(--color-surface-elevated)] [&_th]:px-3 [&_th]:py-2 [&_th]:text-left [&_th]:text-xs [&_td]:border [&_td]:border-[var(--color-border)] [&_td]:px-3 [&_td]:py-2 [&_td]:text-xs">
                        <ReactMarkdown
                          remarkPlugins={[remarkGfm]}
                          components={{
                            p: ({ children }) => (
                              <p>
                                {renderMarkdownChildren(
                                  children,
                                  msg.citations,
                                  onCitationClick,
                                  activeCitationId
                                )}
                              </p>
                            ),
                            li: ({ children }) => (
                              <li>
                                {renderMarkdownChildren(
                                  children,
                                  msg.citations,
                                  onCitationClick,
                                  activeCitationId
                                )}
                              </li>
                            ),
                          }}
                        >
                          {msg.content}
                        </ReactMarkdown>
                      </div>

                      {/* Footer Action Bar */}
                      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-border)] pt-3">
                        <div className="flex items-center gap-2">
                          {msg.citations[0] && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => onCitationClick(msg.citations[0])}
                              className="h-7 px-2 text-xs text-[var(--color-accent-text)]"
                            >
                              <FileSearch className="size-3.5" />
                              Inspect Page {msg.citations[0].page_number}
                            </Button>
                          )}
                        </div>

                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => void handleCopy(msg)}
                          aria-label="Copy response"
                          className="h-7 px-2 text-xs"
                        >
                          {copiedId === msg.id ? (
                            <>
                              <Check className="size-3.5 text-[var(--color-accent-text)]" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="size-3.5" />
                              Copy
                            </>
                          )}
                        </Button>
                      </div>
                    </div>
                  </motion.article>
                )
              )}

              {/* Skeleton Loader */}
              {isLoading && (
                <div
                  aria-label="Searching documents and synthesizing answer"
                  className="flex flex-col gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
                >
                  <div className="flex items-center gap-2 font-mono text-[11px] text-[var(--color-accent-text)]">
                    <span className="size-2 animate-ping rounded-full bg-[var(--color-accent)]" />
                    Retrieving passages &amp; validating citations...
                  </div>
                  <Skeleton className="h-4 w-2/5" />
                  <Skeleton className="h-3.5 w-full" />
                  <Skeleton className="h-3.5 w-5/6" />
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-400"
                >
                  {error}
                </div>
              )}
              <div ref={bottomRef} />
            </div>
          )}
        </div>
      </div>

      {/* Floating Command Composer */}
      <div className="shrink-0 px-4 pb-4 pt-2 sm:px-8">
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="glass-panel mx-auto max-w-[740px] rounded-2xl border border-[var(--color-border)] p-2 transition-colors focus-within:border-[var(--color-primary)]"
        >
          <textarea
            ref={composerInputRef}
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (
                e.key !== "Enter" ||
                e.shiftKey ||
                e.ctrlKey ||
                e.metaKey ||
                e.altKey
              ) {
                return;
              }
              e.preventDefault();
              if (e.nativeEvent.isComposing) return;
              void handleSubmit();
            }}
            placeholder={
              documents.length === 0
                ? "Upload a PDF or load the sample handbook..."
                : "Ask about campus policies, GPA, or rules..."
            }
            aria-label="Ask a policy question"
            className="max-h-40 min-h-[40px] w-full resize-none bg-transparent px-2.5 py-2 text-sm leading-snug text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] focus:outline-none"
          />

          <div className="mt-1 flex items-center justify-between px-1.5 pt-1">
            <div className="flex items-center gap-2 text-[11px] text-[var(--color-text-muted)]">
              <Kbd>⌘K</Kbd>
              <span className="hidden sm:inline">focus</span>
              <span>·</span>
              <span className="font-mono">
                {scopedDocs.length}{" "}
                {scopedDocs.length === 1 ? "source" : "sources"}
              </span>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="icon"
              disabled={!input.trim() || isLoading}
              aria-label="Send question"
              className="size-8 rounded-xl"
            >
              <ArrowUp className="size-4" />
            </Button>
          </div>
        </form>
      </div>
    </main>
  );
}

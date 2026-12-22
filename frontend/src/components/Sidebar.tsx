import { useRef, useState } from "react";
import {
  BookOpenCheck,
  Check,
  Eye,
  FileText,
  MessageSquare,
  PanelLeftClose,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { THEMES, type ThemeId } from "../lib/themes";
import { cn } from "../lib/utils";
import type { ConversationSummary, DocumentItem } from "../types";
import { Badge, Button, Kbd } from "./ui/Primitives";

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  theme: ThemeId;
  onSetTheme: (theme: ThemeId) => void;
  documents: DocumentItem[];
  selectedDocIds: string[];
  activePdfDocId: string | null;
  onToggleDocSelection: (docId: string) => void;
  onSelectAllDocs: () => void;
  onInspectDoc: (docId: string) => void;
  onUploadPdf: (file: File) => Promise<void>;
  onLoadSample: () => Promise<void>;
  onDeleteDoc: (docId: string) => Promise<void>;
  isUploading: boolean;
  conversations: ConversationSummary[];
  activeConversationId: string | null;
  onSelectConversation: (convId: string) => void;
  onNewChat: () => void;
  onDeleteConversation: (convId: string) => Promise<void>;
}

export function Sidebar({
  isOpen,
  onClose,
  theme,
  onSetTheme,
  documents,
  selectedDocIds,
  activePdfDocId,
  onToggleDocSelection,
  onSelectAllDocs,
  onInspectDoc,
  onUploadPdf,
  onLoadSample,
  onDeleteDoc,
  isUploading,
  conversations,
  activeConversationId,
  onSelectConversation,
  onNewChat,
  onDeleteConversation,
}: SidebarProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  if (!isOpen) return null;

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.name.toLowerCase().endsWith(".pdf")) {
      void onUploadPdf(file);
    }
  };

  return (
    <>
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 z-30 bg-black/45 backdrop-blur-[1px] lg:hidden"
      />
      <aside
        aria-label="Workspace navigation"
        className="glass-panel fixed inset-y-0 left-0 z-40 flex h-full w-[296px] shrink-0 flex-col border-r border-[var(--color-border)] bg-[var(--color-surface)] lg:static"
      >
        {/* Top Brand Bar */}
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-[var(--color-border)] px-4">
          <div className="flex items-center gap-2.5">
            <div className="flex size-8 items-center justify-center rounded-lg bg-[var(--color-primary)] text-white shadow-xs">
              <BookOpenCheck className="size-4" strokeWidth={2} />
            </div>
            <div className="leading-tight">
              <div className="font-[var(--font-heading)] text-sm font-bold tracking-tight text-[var(--color-text-primary)]">
                CampusRule AI
              </div>
              <div className="text-[11px] text-[var(--color-text-secondary)]">
                Academic Policy Engine
              </div>
            </div>
          </div>

          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Collapse sidebar"
            title="Collapse sidebar (⌘B)"
          >
            <PanelLeftClose className="size-4" />
          </Button>
        </div>

        {/* New Session + Drag & Drop Upload Zone */}
        <div className="flex flex-col gap-2.5 border-b border-[var(--color-border)] p-3.5">
          <Button
            variant="primary"
            onClick={onNewChat}
            className="w-full justify-between px-3"
          >
            <span className="flex items-center gap-2">
              <Plus className="size-4" />
              New Inquiry
            </span>
            <Kbd className="border-white/25 bg-white/15 text-white">N</Kbd>
          </Button>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={cn(
              "rounded-xl border border-dashed p-2.5 transition-colors",
              isDragging
                ? "border-[var(--color-primary)] bg-[var(--color-primary-subtle)]"
                : "border-[var(--color-border-strong)] bg-[var(--color-bg)]"
            )}
          >
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={isUploading}
                onClick={() => fileInputRef.current?.click()}
                className="w-full"
              >
                <Upload className="size-3.5" />
                {isUploading ? "Indexing..." : "Upload PDF"}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={isUploading}
                onClick={() => void onLoadSample()}
                className="w-full"
              >
                <Sparkles className="size-3.5 text-[var(--color-accent-text)]" />
                Sample PDF
              </Button>
            </div>
            <p className="mt-2 text-center text-[11px] text-[var(--color-text-muted)]">
              or drag &amp; drop any policy PDF here
            </p>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                void onUploadPdf(file);
                e.target.value = "";
              }
            }}
          />
        </div>

        {/* Sources & Threads Scroll Area */}
        <div className="flex-1 overflow-y-auto px-3 py-4 flex flex-col gap-6">
          {/* Indexed Sources */}
          <section aria-label="Source documents">
            <div className="mb-2 flex items-center justify-between px-1">
              <h2 className="text-xs font-semibold tracking-tight text-[var(--color-text-secondary)]">
                Sources ({documents.length})
              </h2>
              {documents.length > 1 && (
                <button
                  type="button"
                  onClick={onSelectAllDocs}
                  className="text-[11px] font-medium text-[var(--color-primary)] hover:underline cursor-pointer"
                >
                  {selectedDocIds.length === documents.length
                    ? "Use all"
                    : "Select all"}
                </button>
              )}
            </div>

            {documents.length === 0 ? (
              <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3.5 text-xs leading-relaxed text-[var(--color-text-secondary)]">
                No documents indexed yet. Upload a university rulebook or load
                the sample handbook to start verifying rules.
              </div>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {documents.map((doc) => {
                  const isInScope =
                    selectedDocIds.length === 0 ||
                    selectedDocIds.includes(doc.id);
                  const isExplicitlyChecked = selectedDocIds.includes(doc.id);
                  const isInspecting = activePdfDocId === doc.id;

                  return (
                    <li
                      key={doc.id}
                      className={cn(
                        "glass-card group relative rounded-xl border p-2.5 transition-colors",
                        isInspecting
                          ? "border-[var(--color-accent)] ring-1 ring-[var(--color-accent)]/40"
                          : "border-[var(--color-border)] hover:border-[var(--color-border-strong)]"
                      )}
                    >
                      <div className="flex items-start gap-2.5">
                        <button
                          type="button"
                          onClick={() => onToggleDocSelection(doc.id)}
                          aria-label={
                            isExplicitlyChecked
                              ? `Exclude ${doc.name} from search`
                              : `Include ${doc.name} in search`
                          }
                          title={
                            isExplicitlyChecked
                              ? "Included in search filter"
                              : "Click to filter search to this document"
                          }
                          className={cn(
                            "mt-0.5 flex size-4 shrink-0 items-center justify-center rounded border transition-colors cursor-pointer",
                            isExplicitlyChecked
                              ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-white"
                              : "border-[var(--color-border-strong)] bg-[var(--color-surface)] hover:border-[var(--color-primary)]"
                          )}
                        >
                          {isExplicitlyChecked && <Check className="size-3" strokeWidth={2.5} />}
                        </button>

                        <button
                          type="button"
                          onClick={() => onInspectDoc(doc.id)}
                          className="min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <div className="flex items-center gap-1.5">
                            <FileText className="size-3.5 shrink-0 text-[var(--color-primary)]" />
                            <span className="truncate text-xs font-medium text-[var(--color-text-primary)]">
                              {doc.name}
                            </span>
                          </div>
                          <div className="mt-1.5 flex items-center gap-1.5">
                            <Badge tone="neutral" className="px-1.5 py-0 text-[10px]">
                              {doc.page_count}p
                            </Badge>
                            <Badge tone="neutral" className="px-1.5 py-0 text-[10px]">
                              {doc.chunk_count} chunks
                            </Badge>
                            {isInScope && !isExplicitlyChecked && (
                              <span className="text-[10px] text-[var(--color-text-muted)]">
                                in scope
                              </span>
                            )}
                          </div>
                        </button>

                        <div className="flex items-center gap-0.5">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => onInspectDoc(doc.id)}
                            aria-label={`Preview ${doc.name}`}
                            title="Open in PDF viewer"
                            className="size-6 opacity-70 group-hover:opacity-100"
                          >
                            <Eye className="size-3.5" />
                          </Button>
                          <Button
                            variant="danger"
                            size="icon"
                            onClick={() => void onDeleteDoc(doc.id)}
                            aria-label={`Delete ${doc.name}`}
                            title="Remove document"
                            className="size-6 opacity-0 group-hover:opacity-100 focus:opacity-100"
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Research Threads */}
          <section aria-label="Recent sessions">
            <div className="mb-2 px-1">
              <h2 className="text-xs font-semibold tracking-tight text-[var(--color-text-secondary)]">
                Threads ({conversations.length})
              </h2>
            </div>

            {conversations.length === 0 ? (
              <p className="px-1 text-xs text-[var(--color-text-muted)]">
                Saved Q&amp;A threads appear here automatically.
              </p>
            ) : (
              <ul className="flex flex-col gap-1">
                {conversations.map((conv) => {
                  const active = conv.id === activeConversationId;
                  return (
                    <li
                      key={conv.id}
                      className={cn(
                        "group flex items-center justify-between rounded-lg px-2.5 py-2 text-xs transition-colors",
                        active
                          ? "bg-[var(--color-surface-elevated)] font-medium text-[var(--color-text-primary)]"
                          : "text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-elevated)]/60 hover:text-[var(--color-text-primary)]"
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectConversation(conv.id)}
                        className="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
                      >
                        <MessageSquare
                          className={cn(
                            "size-3.5 shrink-0",
                            active
                              ? "text-[var(--color-primary)]"
                              : "text-[var(--color-text-muted)]"
                          )}
                        />
                        <span className="truncate">{conv.title}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeleteConversation(conv.id)}
                        aria-label={`Delete session ${conv.title}`}
                        className="rounded p-1 text-[var(--color-text-muted)] opacity-0 transition-opacity hover:text-red-500 group-hover:opacity-100 focus:opacity-100 cursor-pointer"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        {/* Footer: Multi-Theme Quick Swatches */}
        <div className="flex items-center justify-between border-t border-[var(--color-border)] px-3.5 py-2.5">
          <div className="flex items-center gap-1.5 text-[11px] text-[var(--color-text-secondary)]">
            <span className="size-2 rounded-full bg-[var(--color-accent)]" />
            <span>RAG Ready</span>
          </div>

          <div
            role="group"
            aria-label="Quick theme swatches"
            className="glass-pill inline-flex items-center gap-1 rounded-full border border-[var(--color-border)] px-1.5 py-1"
          >
            {THEMES.map((t) => {
              const active = t.id === theme;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSetTheme(t.id)}
                  title={`${t.name} — ${t.subtitle}`}
                  aria-label={`Select ${t.name} theme`}
                  aria-pressed={active}
                  className={cn(
                    "size-4 rounded-full border transition-transform cursor-pointer",
                    active
                      ? "scale-115 border-[var(--color-primary)] ring-2 ring-[var(--color-primary)]/40"
                      : "border-black/15 dark:border-white/25 hover:scale-110"
                  )}
                  style={{ background: t.previewBg }}
                />
              );
            })}
          </div>
        </div>
      </aside>
    </>
  );
}

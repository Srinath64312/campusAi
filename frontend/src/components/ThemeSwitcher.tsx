import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Palette, Sparkles } from "lucide-react";
import { THEMES, type ThemeId, getThemeMeta } from "../lib/themes";
import { cn } from "../lib/utils";

interface ThemeSwitcherProps {
  theme: ThemeId;
  onSelectTheme: (theme: ThemeId) => void;
  align?: "left" | "right";
  compact?: boolean;
}

export function ThemeSwitcher({
  theme,
  onSelectTheme,
  align = "right",
  compact = false,
}: ThemeSwitcherProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const current = getThemeMeta(theme);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Choose workspace theme"
        className={cn(
          "glass-pill inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-text-primary)] transition-all hover:border-[var(--color-border-strong)] cursor-pointer",
          compact ? "h-8" : "h-8"
        )}
      >
        <span
          className="size-3.5 shrink-0 rounded-full border border-black/15 dark:border-white/25"
          style={{ background: current.previewBg }}
        />
        <span className={cn(compact && "hidden sm:inline")}>{current.name}</span>
        <ChevronDown
          className={cn(
            "size-3.5 text-[var(--color-text-secondary)] transition-transform",
            open && "rotate-180"
          )}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Available themes"
          className={cn(
            "glass-panel absolute z-50 mt-2 w-64 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-1.5 shadow-xl",
            align === "right" ? "right-0" : "left-0 bottom-full mb-2 mt-0"
          )}
        >
          <div className="flex items-center justify-between px-2.5 py-1.5">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--color-text-secondary)]">
              <Palette className="size-3.5" />
              Workspace Theme
            </span>
            {current.isGlass && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-accent-subtle)] px-1.5 py-0.5 font-mono text-[9px] font-medium text-[var(--color-accent-text)]">
                <Sparkles className="size-2.5" />
                Glass
              </span>
            )}
          </div>

          <div className="mt-1 flex flex-col gap-0.5">
            {THEMES.map((item) => {
              const selected = item.id === theme;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    onSelectTheme(item.id);
                    setOpen(false);
                  }}
                  className={cn(
                    "flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors cursor-pointer",
                    selected
                      ? "bg-[var(--color-primary-subtle)] text-[var(--color-text-primary)]"
                      : "hover:bg-[var(--color-surface-elevated)]/80 text-[var(--color-text-primary)]"
                  )}
                >
                  <span
                    className="relative flex size-7 shrink-0 items-center justify-center rounded-lg border border-black/10 dark:border-white/20 shadow-2xs"
                    style={{ background: item.previewBg }}
                  >
                    <span
                      className="size-2 rounded-full"
                      style={{ backgroundColor: item.previewAccent }}
                    />
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold">{item.name}</span>
                      {item.isGlass && (
                        <span className="rounded bg-[var(--color-surface-elevated)] px-1 py-0.5 font-mono text-[9px] text-[var(--color-text-secondary)]">
                          Liquid
                        </span>
                      )}
                    </div>
                    <div className="truncate text-[11px] text-[var(--color-text-secondary)]">
                      {item.subtitle}
                    </div>
                  </div>

                  {selected && (
                    <Check className="size-4 shrink-0 text-[var(--color-primary)]" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

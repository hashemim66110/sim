import { ArrowRight, LogOut, Moon, RefreshCw, Sun } from 'lucide-react';

interface NavbarProps {
  studentName: string;
  isDark: boolean;
  isRefreshing: boolean;
  onToggleTheme: () => void;
  onRefresh: () => void;
  onLogout: () => void;
  onBack?: () => void;
}

export function Navbar({
  studentName,
  isDark,
  isRefreshing,
  onToggleTheme,
  onRefresh,
  onLogout,
  onBack,
}: NavbarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--surface)]/92 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--raised)] px-2.5 text-[13px] font-medium text-[var(--text)] transition-colors hover:border-[var(--border-strong)] active:scale-[0.98]"
            >
              <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
              <span>بازگشت</span>
            </button>
          )}

          <div className="flex min-w-0 items-center gap-2.5">
            <span
              aria-hidden="true"
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[var(--text)] text-[13px] font-semibold text-[var(--surface)]"
            >
              ا
            </span>
            <div className="flex min-w-0 items-baseline gap-2">
              <span className="text-[15px] font-semibold text-[var(--text)]">المس</span>
              <span className="hidden h-3 w-px bg-[var(--border-strong)] sm:inline-block" />
              <span className="hidden truncate text-[13px] text-[var(--text-secondary)] sm:inline">
                <bdi>{studentName}</bdi>
              </span>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            title="بروزرسانی"
            aria-label="بروزرسانی"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-transparent text-[var(--text-secondary)] transition-colors hover:bg-[var(--raised)] hover:text-[var(--text)] disabled:opacity-50"
          >
            <RefreshCw
              className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`}
              strokeWidth={1.5}
            />
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            title={isDark ? 'حالت روشن' : 'حالت تاریک'}
            aria-label={isDark ? 'حالت روشن' : 'حالت تاریک'}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-transparent text-[var(--text-secondary)] transition-colors hover:bg-[var(--raised)] hover:text-[var(--text)]"
          >
            {isDark ? (
              <Sun className="h-4 w-4" strokeWidth={1.5} />
            ) : (
              <Moon className="h-4 w-4" strokeWidth={1.5} />
            )}
          </button>

          <button
            type="button"
            onClick={onLogout}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-transparent px-2.5 text-[13px] font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--danger-border)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"
          >
            <LogOut className="h-4 w-4 -scale-x-100" strokeWidth={1.5} />
            <span className="hidden sm:inline">خروج</span>
          </button>
        </div>
      </div>
    </header>
  );
}

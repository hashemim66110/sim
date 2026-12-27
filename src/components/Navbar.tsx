import { ArrowRight, LogOut, Moon, Sun, User } from 'lucide-react';

interface NavbarProps {
  studentName: string;
  isDark: boolean;
  onToggleTheme: () => void;
  onLogout: () => void;
  onBack?: () => void;
  onOpenProfile?: () => void;
}

export function Navbar({
  studentName,
  isDark,
  onToggleTheme,
  onLogout,
  onBack,
  onOpenProfile,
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
              س
            </span>
            <span className="text-[15px] font-semibold text-[var(--text)]">سیم</span>
            <span className="hidden h-3 w-px bg-[var(--border-strong)] md:inline-block" />
            <span className="hidden truncate text-[13px] text-[var(--text-secondary)] md:inline">
              دانشگاه ملی مهارت واحد استانی خراسان رضوی
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {onOpenProfile ? (
            <button
              type="button"
              onClick={onOpenProfile}
              title={studentName}
              aria-label={`پروفایل ${studentName}`}
              className="inline-flex h-8 max-w-[160px] items-center gap-1.5 rounded-lg border border-[var(--border)] bg-transparent px-2.5 text-[13px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--raised)] hover:text-[var(--text)] sm:max-w-[220px]"
            >
              <User className="h-4 w-4 shrink-0" strokeWidth={1.5} />
              <span className="truncate">
                <bdi>{studentName}</bdi>
              </span>
            </button>
          ) : (
            <span className="hidden max-w-[200px] items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--raised)] px-2.5 py-1 text-[13px] font-medium text-[var(--text)] sm:inline-flex">
              <User className="h-4 w-4 shrink-0 text-[var(--text-muted)]" strokeWidth={1.5} />
              <span className="truncate">
                <bdi>{studentName}</bdi>
              </span>
            </span>
          )}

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

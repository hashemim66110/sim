import { ArrowRight, LogOut, Moon, Sun, User } from 'lucide-react';
import { getSelectedProvince } from '../config/provinces';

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
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              aria-label="بازگشت"
              title="بازگشت"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--raised)] text-[13px] font-medium text-[var(--text)] transition-colors hover:border-[var(--border-strong)] active:scale-[0.98] sm:w-auto sm:px-2.5"
            >
              <ArrowRight className="h-4 w-4 shrink-0" strokeWidth={1.5} />
              <span className="hidden sm:inline">بازگشت</span>
            </button>
          ) : (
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
                دانشگاه ملی مهارت واحد استانی {getSelectedProvince().name}
              </span>
            </div>
          )}
        </div>

        <div className="flex min-w-0 shrink items-center gap-1.5">
          {onOpenProfile ? (
            <button
              type="button"
              onClick={onOpenProfile}
              title={studentName}
              aria-label={`پروفایل ${studentName}`}
              className="inline-flex h-8 min-w-0 max-w-[160px] items-center gap-1.5 rounded-lg border border-[var(--border)] bg-transparent px-2.5 text-[13px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--raised)] hover:text-[var(--text)] sm:max-w-[220px]"
            >
              <User className="h-4 w-4 shrink-0" strokeWidth={1.5} />
              <span className="truncate">
                <bdi>{studentName}</bdi>
              </span>
            </button>
          ) : (
            <span className="inline-flex h-8 min-w-0 max-w-[160px] items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--raised)] px-2.5 text-[13px] font-medium text-[var(--text)] sm:max-w-[220px]">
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
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-transparent text-[var(--text-secondary)] transition-colors hover:bg-[var(--raised)] hover:text-[var(--text)]"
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
            aria-label="خروج"
            title="خروج"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[var(--border)] bg-transparent text-[13px] font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--danger-border)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)] sm:w-auto sm:px-2.5"
          >
            <LogOut className="h-4 w-4 shrink-0 -scale-x-100" strokeWidth={1.5} />
            <span className="hidden sm:inline">خروج</span>
          </button>
        </div>
      </div>
    </header>
  );
}

import { useState, type FormEvent } from 'react';
import { AlertCircle, Eye, EyeOff, Loader2, Moon, Sun } from 'lucide-react';

interface LoginPageProps {
  isDark: boolean;
  onToggleTheme: () => void;
  onLogin: (username: string, password: string) => Promise<void>;
}

export function LoginPage({ isDark, onToggleTheme, onLogin }: LoginPageProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setError('نام کاربری و رمز عبور را وارد کنید');
      return;
    }

    setError(null);
    setIsLoading(true);
    try {
      await onLogin(username, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در برقراری ارتباط با سامانه');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-[var(--bg)] px-4 py-12">
      <button
        type="button"
        onClick={onToggleTheme}
        title={isDark ? 'حالت روشن' : 'حالت تاریک'}
        aria-label={isDark ? 'حالت روشن' : 'حالت تاریک'}
        className="absolute top-4 end-4 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--raised)] hover:text-[var(--text)]"
      >
        {isDark ? (
          <Sun className="h-4 w-4" strokeWidth={1.5} />
        ) : (
          <Moon className="h-4 w-4" strokeWidth={1.5} />
        )}
      </button>

      <div className="animate-enter w-full max-w-[400px] rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[0_8px_24px_rgba(0,0,0,0.05)] sm:p-8 dark:shadow-none">
        <div className="mb-8 flex flex-col items-start">
          <div className="mb-4 flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--text)] text-[15px] font-semibold text-[var(--surface)]"
            >
              ا
            </span>
            <span className="text-[18px] font-semibold text-[var(--text)]">المس</span>
          </div>
          <h1 className="text-[22px] font-medium text-[var(--text)]">ورود به حساب دانشجویی</h1>
          <p className="mt-1.5 text-[14px] text-[var(--text-secondary)]">
            اتصال مستقیم به سامانه آموزش مجازی دانشگاه ملی مهارت
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="username"
              className="mb-1.5 block text-[13px] font-medium text-[var(--text-secondary)]"
            >
              نام کاربری
            </label>
            <input
              id="username"
              name="username"
              type="text"
              dir="ltr"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="05121055705000"
              disabled={isLoading}
              className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--raised)] px-3 text-end font-mono text-[14px] text-[var(--text)] tabular-nums outline-none transition-colors placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:bg-[var(--surface)] disabled:opacity-60"
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="mb-1.5 block text-[13px] font-medium text-[var(--text-secondary)]"
            >
              رمز عبور
            </label>
            <div className="relative">
              <input
                id="password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                dir="ltr"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="رمز عبور"
                disabled={isLoading}
                className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--raised)] ps-10 pe-3 text-end text-[14px] text-[var(--text)] outline-none transition-colors placeholder:text-start placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:bg-[var(--surface)] disabled:opacity-60"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'مخفی کردن رمز' : 'نمایش رمز'}
                className="absolute start-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] transition-colors hover:text-[var(--text)]"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" strokeWidth={1.5} />
                ) : (
                  <Eye className="h-4 w-4" strokeWidth={1.5} />
                )}
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-[var(--danger-border)] bg-[var(--danger-soft)] px-3 py-2.5 text-[13px] text-[var(--danger)]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="mt-2 flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent)] text-[14px] font-medium text-[var(--accent-ink)] transition-[background-color,transform] hover:bg-[var(--accent-hover)] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
                <span>در حال ورود</span>
              </>
            ) : (
              <span>ورود</span>
            )}
          </button>
        </form>

        <p className="mt-6 border-t border-[var(--border)] pt-4 text-[12px] leading-relaxed text-[var(--text-muted)]">
          درخواست‌ها از طریق پراکسی به{' '}
          <bdi dir="ltr" className="font-mono text-[var(--text-secondary)]">
            lms14.tvu.ac.ir
          </bdi>{' '}
          ارسال می‌شوند و اطلاعات ورود شما ذخیره نمی‌گردد.
        </p>
      </div>
    </div>
  );
}

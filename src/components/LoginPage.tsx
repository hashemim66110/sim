import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ChevronDown,
  Eye,
  EyeOff,
  Loader2,
  Moon,
  Sun,
  Trash2,
  User,
} from 'lucide-react';
import { getProvinceById, PROVINCES } from '../config/provinces';
import type { SavedAccountMeta } from '../utils/secureAccountStorage';

interface LoginPageProps {
  isDark: boolean;
  provinceId: string;
  savedAccount: SavedAccountMeta | null;
  onChangeProvince: (provinceId: string) => void;
  onToggleTheme: () => void;
  onLogin: (username: string, password: string, provinceId: string) => Promise<void>;
  onQuickLogin: () => Promise<void>;
  onClearSavedAccount: () => Promise<void>;
}

export function LoginPage({
  isDark,
  provinceId,
  savedAccount,
  onChangeProvince,
  onToggleTheme,
  onLogin,
  onQuickLogin,
  onClearSavedAccount,
}: LoginPageProps) {
  const [useManualForm, setUseManualForm] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const showingQuickLogin = Boolean(savedAccount) && !useManualForm;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setError('نام کاربری و رمز عبور را وارد کنید');
      return;
    }

    setError(null);
    setIsLoading(true);
    try {
      await onLogin(username, password, provinceId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در برقراری ارتباط با سامانه');
    } finally {
      setIsLoading(false);
    }
  };

  const handleQuickLoginClick = async () => {
    setError(null);
    setIsLoading(true);
    try {
      await onQuickLogin();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در ورود سریع');
      if (savedAccount) {
        setUsername(savedAccount.username);
        setUseManualForm(true);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgetClick = async () => {
    setError(null);
    await onClearSavedAccount();
    setUsername('');
    setPassword('');
    setUseManualForm(false);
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
          <div className="mb-3 flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--text)] text-[15px] font-semibold text-[var(--surface)]"
            >
              س
            </span>
            <h1 className="text-[22px] font-semibold text-[var(--text)]">سیم</h1>
          </div>
          <p className="text-[14px] text-[var(--text-secondary)]">سامانه یادگیری مدرن</p>
        </div>

        {showingQuickLogin && savedAccount ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--raised)] p-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--text-secondary)]">
                <User className="h-4 w-4" strokeWidth={1.5} />
              </div>
              <div className="min-w-0">
                <p className="truncate text-[15px] font-medium text-[var(--text)]">
                  <bdi>{savedAccount.profileName}</bdi>
                </p>
                <p className="text-[12px] text-[var(--text-muted)]">
                  <bdi dir="ltr" className="font-mono tabular-nums">
                    {savedAccount.username}
                  </bdi>
                  <span className="mx-1.5 opacity-50">·</span>
                  <span>{getProvinceById(savedAccount.provinceId).name}</span>
                </p>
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
              type="button"
              onClick={() => void handleQuickLoginClick()}
              disabled={isLoading}
              className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent)] text-[14px] font-medium text-[var(--accent-ink)] transition-[background-color,transform] hover:bg-[var(--accent-hover)] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
                  <span>در حال ورود</span>
                </>
              ) : (
                <>
                  <span>ورود به حساب {savedAccount.profileName}</span>
                  <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
                </>
              )}
            </button>

            <div className="flex items-center justify-between pt-1 text-[13px]">
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setUseManualForm(true);
                }}
                className="text-[var(--text-secondary)] transition-colors hover:text-[var(--text)]"
              >
                ورود با حساب دیگر
              </button>

              <button
                type="button"
                onClick={() => void handleForgetClick()}
                className="inline-flex items-center gap-1 text-[var(--text-muted)] transition-colors hover:text-[var(--danger)]"
              >
                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>حذف حساب</span>
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="province"
                className="mb-1.5 block text-[13px] font-medium text-[var(--text-secondary)]"
              >
                استان
              </label>
              <div className="relative">
                <select
                  id="province"
                  name="province"
                  value={provinceId}
                  onChange={(e) => {
                    setError(null);
                    onChangeProvince(e.target.value);
                  }}
                  disabled={isLoading}
                  className="h-10 w-full appearance-none rounded-lg border border-[var(--border-strong)] bg-[var(--raised)] pe-9 ps-3 text-start text-[14px] text-[var(--text)] outline-none transition-colors focus:border-[var(--accent)] focus:bg-[var(--surface)] disabled:opacity-60"
                >
                  {PROVINCES.map((province) => (
                    <option key={province.id} value={province.id}>
                      {province.name}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute end-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                  strokeWidth={1.5}
                />
              </div>
            </div>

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
                className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--raised)] px-3 text-left font-mono text-[14px] text-[var(--text)] tabular-nums outline-none transition-colors placeholder:text-left placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:bg-[var(--surface)] disabled:opacity-60"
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
                  placeholder="••••••••"
                  disabled={isLoading}
                  className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--raised)] pl-3 pr-10 text-left font-mono text-[14px] text-[var(--text)] outline-none transition-colors placeholder:text-left placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:bg-[var(--surface)] disabled:opacity-60"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'مخفی کردن رمز' : 'نمایش رمز'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] transition-colors hover:text-[var(--text)]"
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

            {savedAccount && (
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setUseManualForm(false);
                }}
                className="w-full pt-1 text-center text-[13px] text-[var(--text-secondary)] transition-colors hover:text-[var(--text)]"
              >
                بازگشت به ورود سریع ({savedAccount.profileName})
              </button>
            )}
          </form>
        )}

        <p className="mt-6 border-t border-[var(--border)] pt-4 text-[12px] leading-relaxed text-[var(--text-muted)]">
          اطلاعات ورود شما فقط به‌صورت رمزنگاری‌شده روی همین مرورگر ذخیره می‌شود و به هیچ سرور
          جانبی ارسال نمی‌گردد.
        </p>
      </div>
    </div>
  );
}

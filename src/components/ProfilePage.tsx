import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Eye, EyeOff, Loader2, Upload, User } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import {
  AuthError,
  changeStudentPassword,
  getStudentProfile,
  updateStudentProfile,
} from '../services/lmsApi';
import type { StudentProfile } from '../types/lms';
import { AnimatedTabs } from './AnimatedTabs';
import { Navbar } from './Navbar';

type ProfileTab = 'info' | 'password';

interface ProfilePageProps {
  studentName: string;
  isDark: boolean;
  onToggleTheme: () => void;
  onBack: () => void;
  onLogout: () => void;
  onSessionExpired: () => void;
  onProfileUpdated: (fullName: string) => void;
  onPasswordChanged: (newPassword: string) => Promise<void>;
}

const MAX_AVATAR_BYTES = 200 * 1024; // 200KB limit from Samyad

export function ProfilePage({
  studentName,
  isDark,
  onToggleTheme,
  onBack,
  onLogout,
  onSessionExpired,
  onProfileUpdated,
  onPasswordChanged,
}: ProfilePageProps) {
  const { showError, showSuccess } = useToast();
  const [activeTab, setActiveTab] = useState<ProfileTab>('info');
  const [tabDirection, setTabDirection] = useState<'next' | 'prev'>('next');

  const [isLoading, setIsLoading] = useState(true);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [profile, setProfile] = useState<StudentProfile>({
    firstName: '',
    lastName: '',
    nationCode: '',
    mobile: '',
    email: '',
    fatherName: '',
    issuedFrom: '',
  });

  // Password form state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [isSavingPassword, setIsSavingPassword] = useState(false);

  const loadProfile = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await getStudentProfile();
      setProfile(data);
    } catch (err) {
      if (err instanceof AuthError) {
        onSessionExpired();
        return;
      }
      showError(err instanceof Error ? err.message : 'خطا در دریافت اطلاعات پروفایل');
    } finally {
      setIsLoading(false);
    }
  }, [onSessionExpired, showError]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  useEffect(() => {
    return () => {
      if (avatarPreview) URL.revokeObjectURL(avatarPreview);
    };
  }, [avatarPreview]);

  const handleAvatarChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > MAX_AVATAR_BYTES) {
      showError('حجم تصویر پروفایل نباید بیشتر از ۲۰۰ کیلوبایت باشد');
      e.target.value = '';
      return;
    }

    if (avatarPreview) URL.revokeObjectURL(avatarPreview);
    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
  };

  const handleProfileSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setIsSavingProfile(true);
    try {
      const result = await updateStudentProfile(
        {
          firstName: profile.firstName,
          lastName: profile.lastName,
          nationCode: profile.nationCode,
          mobile: profile.mobile,
          email: profile.email,
          fatherName: profile.fatherName,
          issuedFrom: profile.issuedFrom,
        },
        avatarFile ?? undefined
      );
      setProfile(result.profile);
      setAvatarFile(null);
      const fullName = `${result.profile.firstName} ${result.profile.lastName}`.trim();
      if (fullName) onProfileUpdated(fullName);
      showSuccess(result.message);
    } catch (err) {
      if (err instanceof AuthError) {
        onSessionExpired();
        return;
      }
      showError(err instanceof Error ? err.message : 'خطا در ذخیره اطلاعات پروفایل');
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handlePasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!currentPassword || !newPassword || !confirmPassword) {
      showError('تمام فیلدهای رمز عبور را وارد کنید');
      return;
    }
    if (newPassword !== confirmPassword) {
      showError('رمز عبور جدید و تکرار آن مطابقت ندارند');
      return;
    }

    setIsSavingPassword(true);
    try {
      const message = await changeStudentPassword(currentPassword, newPassword, confirmPassword);
      await onPasswordChanged(newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      showSuccess(message);
    } catch (err) {
      if (err instanceof AuthError) {
        onSessionExpired();
        return;
      }
      showError(err instanceof Error ? err.message : 'خطا در تغییر رمز عبور');
    } finally {
      setIsSavingPassword(false);
    }
  };

  const inputClass =
    'h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--raised)] px-3 text-[14px] text-[var(--text)] outline-none transition-colors placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:bg-[var(--surface)] disabled:opacity-60';

  const displayedAvatar = avatarPreview || profile.avatarUrl;

  return (
    <div className="min-h-screen bg-[var(--bg)]">
      <Navbar
        studentName={studentName}
        isDark={isDark}
        onToggleTheme={onToggleTheme}
        onLogout={onLogout}
        onBack={onBack}
      />

      <main className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
        <div className="mb-6">
          <h1 className="text-[24px] font-medium text-[var(--text)]">پروفایل</h1>
          <p className="mt-1 text-[14px] text-[var(--text-secondary)]">
            ویرایش مشخصات دانشجویی و تنظیم رمز عبور حساب
          </p>
        </div>

        <AnimatedTabs
          ariaLabel="بخش‌های پروفایل"
          activeId={activeTab}
          onChange={(next) => {
            setTabDirection(next === 'password' ? 'next' : 'prev');
            setActiveTab(next);
          }}
          tabs={[
            { id: 'info', label: 'اطلاعات پروفایل' },
            { id: 'password', label: 'تغییر رمز عبور' },
          ]}
        />

        <div
          key={activeTab}
          className={`mt-6 ${tabDirection === 'next' ? 'animate-tab-next' : 'animate-tab-prev'}`}
        >
          {activeTab === 'info' ? (
            isLoading ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] py-16">
                <Loader2
                  className="h-5 w-5 animate-spin text-[var(--text-muted)]"
                  strokeWidth={1.5}
                />
                <p className="mt-3 text-[13px] text-[var(--text-secondary)]">
                  در حال دریافت اطلاعات پروفایل
                </p>
              </div>
            ) : (
              <form
                onSubmit={handleProfileSubmit}
                className="space-y-5 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6"
              >
                {/* Avatar */}
                <div className="flex flex-wrap items-center gap-4 border-b border-[var(--border)] pb-5">
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--raised)] text-[var(--text-muted)]">
                    {displayedAvatar ? (
                      <img
                        src={displayedAvatar}
                        alt={studentName}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <User className="h-6 w-6" strokeWidth={1.5} />
                    )}
                  </div>

                  <div>
                    <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--raised)] px-3 text-[13px] font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface)]">
                      <Upload className="h-4 w-4" strokeWidth={1.5} />
                      <span>انتخاب تصویر جدید</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={handleAvatarChange}
                      />
                    </label>
                    <p className="mt-1.5 text-[12px] text-[var(--text-muted)]">
                      حداکثر ۲۰۰ کیلوبایت
                    </p>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="first_name"
                      className="mb-1.5 block text-[13px] font-medium text-[var(--text-secondary)]"
                    >
                      نام
                    </label>
                    <input
                      id="first_name"
                      type="text"
                      value={profile.firstName}
                      onChange={(e) => setProfile((p) => ({ ...p, firstName: e.target.value }))}
                      disabled={isSavingProfile}
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="last_name"
                      className="mb-1.5 block text-[13px] font-medium text-[var(--text-secondary)]"
                    >
                      نام خانوادگی
                    </label>
                    <input
                      id="last_name"
                      type="text"
                      value={profile.lastName}
                      onChange={(e) => setProfile((p) => ({ ...p, lastName: e.target.value }))}
                      disabled={isSavingProfile}
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="nation_code"
                      className="mb-1.5 block text-[13px] font-medium text-[var(--text-secondary)]"
                    >
                      کد ملی
                    </label>
                    <input
                      id="nation_code"
                      type="text"
                      dir="ltr"
                      value={profile.nationCode}
                      onChange={(e) => setProfile((p) => ({ ...p, nationCode: e.target.value }))}
                      disabled={isSavingProfile}
                      className={`${inputClass} text-left font-mono tabular-nums`}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="mobile"
                      className="mb-1.5 block text-[13px] font-medium text-[var(--text-secondary)]"
                    >
                      شماره موبایل
                    </label>
                    <input
                      id="mobile"
                      type="tel"
                      dir="ltr"
                      value={profile.mobile}
                      onChange={(e) => setProfile((p) => ({ ...p, mobile: e.target.value }))}
                      disabled={isSavingProfile}
                      className={`${inputClass} text-left font-mono tabular-nums`}
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="email"
                      className="mb-1.5 block text-[13px] font-medium text-[var(--text-secondary)]"
                    >
                      ایمیل
                    </label>
                    <input
                      id="email"
                      type="email"
                      dir="ltr"
                      value={profile.email}
                      onChange={(e) => setProfile((p) => ({ ...p, email: e.target.value }))}
                      disabled={isSavingProfile}
                      className={`${inputClass} text-left`}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="father_name"
                      className="mb-1.5 block text-[13px] font-medium text-[var(--text-secondary)]"
                    >
                      نام پدر (اختیاری)
                    </label>
                    <input
                      id="father_name"
                      type="text"
                      value={profile.fatherName}
                      onChange={(e) => setProfile((p) => ({ ...p, fatherName: e.target.value }))}
                      disabled={isSavingProfile}
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="issued_from"
                      className="mb-1.5 block text-[13px] font-medium text-[var(--text-secondary)]"
                    >
                      محل صدور (اختیاری)
                    </label>
                    <input
                      id="issued_from"
                      type="text"
                      value={profile.issuedFrom}
                      onChange={(e) => setProfile((p) => ({ ...p, issuedFrom: e.target.value }))}
                      disabled={isSavingProfile}
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="flex justify-end border-t border-[var(--border)] pt-4">
                  <button
                    type="submit"
                    disabled={isSavingProfile}
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-5 text-[14px] font-medium text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-hover)] active:scale-[0.98] disabled:opacity-60"
                  >
                    {isSavingProfile && (
                      <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
                    )}
                    <span>ذخیره تغییرات</span>
                  </button>
                </div>
              </form>
            )
          ) : (
            <form
              onSubmit={handlePasswordSubmit}
              className="space-y-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6"
            >
              <div>
                <label
                  htmlFor="current_password"
                  className="mb-1.5 block text-[13px] font-medium text-[var(--text-secondary)]"
                >
                  رمز عبور فعلی
                </label>
                <div className="relative">
                  <input
                    id="current_password"
                    type={showCurrent ? 'text' : 'password'}
                    dir="ltr"
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    disabled={isSavingPassword}
                    className={`${inputClass} pl-3 pr-10 text-left font-mono`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrent((p) => !p)}
                    aria-label={showCurrent ? 'مخفی کردن رمز' : 'نمایش رمز'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] transition-colors hover:text-[var(--text)]"
                  >
                    {showCurrent ? (
                      <EyeOff className="h-4 w-4" strokeWidth={1.5} />
                    ) : (
                      <Eye className="h-4 w-4" strokeWidth={1.5} />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="new_password"
                  className="mb-1.5 block text-[13px] font-medium text-[var(--text-secondary)]"
                >
                  رمز عبور جدید
                </label>
                <div className="relative">
                  <input
                    id="new_password"
                    type={showNew ? 'text' : 'password'}
                    dir="ltr"
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    disabled={isSavingPassword}
                    className={`${inputClass} pl-3 pr-10 text-left font-mono`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowNew((p) => !p)}
                    aria-label={showNew ? 'مخفی کردن رمز' : 'نمایش رمز'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] transition-colors hover:text-[var(--text)]"
                  >
                    {showNew ? (
                      <EyeOff className="h-4 w-4" strokeWidth={1.5} />
                    ) : (
                      <Eye className="h-4 w-4" strokeWidth={1.5} />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="confirm_new_password"
                  className="mb-1.5 block text-[13px] font-medium text-[var(--text-secondary)]"
                >
                  تکرار رمز عبور جدید
                </label>
                <div className="relative">
                  <input
                    id="confirm_new_password"
                    type={showConfirm ? 'text' : 'password'}
                    dir="ltr"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    disabled={isSavingPassword}
                    className={`${inputClass} pl-3 pr-10 text-left font-mono`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((p) => !p)}
                    aria-label={showConfirm ? 'مخفی کردن رمز' : 'نمایش رمز'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] transition-colors hover:text-[var(--text)]"
                  >
                    {showConfirm ? (
                      <EyeOff className="h-4 w-4" strokeWidth={1.5} />
                    ) : (
                      <Eye className="h-4 w-4" strokeWidth={1.5} />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex justify-end border-t border-[var(--border)] pt-4">
                <button
                  type="submit"
                  disabled={isSavingPassword}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-5 text-[14px] font-medium text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-hover)] active:scale-[0.98] disabled:opacity-60"
                >
                  {isSavingPassword && (
                    <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
                  )}
                  <span>تغییر رمز عبور</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}

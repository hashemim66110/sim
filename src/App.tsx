import { useCallback, useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { Loader2 } from 'lucide-react';
import { AutoJoinDock } from './components/AutoJoinDock';
import { CourseDetailPage } from './components/CourseDetailPage';
import { DashboardPage } from './components/DashboardPage';
import { Footer } from './components/Footer';
import { LoginPage } from './components/LoginPage';
import { ProfilePage } from './components/ProfilePage';
import { AutoJoinProvider } from './context/AutoJoinContext';
import { ToastProvider } from './context/ToastContext';
import {
  DEFAULT_PROVINCE_ID,
  getSelectedProvinceId,
  setSelectedProvinceId,
} from './config/provinces';
import { AuthError, getCourses, loginToLms, logoutFromLms } from './services/lmsApi';
import type { Course, CoursesResponse } from './types/lms';
import { lmsCache } from './utils/lmsCache';
import {
  clearSavedAccount,
  getSavedAccountMeta,
  loadSavedAccountCredentials,
  saveAccountCredentials,
  type SavedAccountMeta,
} from './utils/secureAccountStorage';

type ViewTransitionDocument = Document & {
  startViewTransition?: (callback: () => void) => void;
};

function runWithViewTransition(update: () => void): void {
  const doc = document as ViewTransitionDocument;
  if (typeof doc.startViewTransition === 'function') {
    doc.startViewTransition(() => {
      flushSync(update);
    });
  } else {
    update();
  }
}

export default function App() {
  const [isDark, setIsDark] = useState(() =>
    document.documentElement.classList.contains('dark')
  );
  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [sessionData, setSessionData] = useState<CoursesResponse | null>(null);
  const [provinceId, setProvinceIdState] = useState<string>(() =>
    getSelectedProvinceId()
  );
  const [savedAccount, setSavedAccount] = useState<SavedAccountMeta | null>(() =>
    getSavedAccountMeta()
  );
  const [isProfileOpen, setIsProfileOpen] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('view') === 'profile';
  });
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [selectedTermId, setSelectedTermId] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('term');
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [dashboardTab, setDashboardTab] = useState<'courses' | 'sessions'>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('tab') === 'sessions' ? 'sessions' : 'courses';
  });

  const toggleTheme = useCallback(() => {
    setIsDark((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle('dark', next);
      localStorage.setItem('elemes-theme', next ? 'dark' : 'light');
      return next;
    });
  }, []);

  const restoreSession = useCallback(async () => {
    try {
      const params = new URLSearchParams(window.location.search);
      const urlTermId = params.get('term') ?? undefined;
      const data = await getCourses(urlTermId);
      const effectiveTermId = urlTermId ?? data.selectedTermId;
      lmsCache.setCourses(effectiveTermId, data);
      setSessionData(data);

      const courseId = params.get('course');
      const isProfile = params.get('view') === 'profile';
      setIsProfileOpen(isProfile);
      if (courseId && !isProfile) {
        const matched = data.courses.find((c) => c.id === courseId);
        if (matched) {
          setSelectedCourse(matched);
        } else {
          window.history.replaceState({ view: 'dashboard', tab: 'courses' }, '', '/');
        }
      }
    } catch (err) {
      if (!(err instanceof AuthError)) {
        // Silent fail on initial check; show login screen
      }
      lmsCache.clear();
      setSessionData(null);
    } finally {
      setIsCheckingSession(false);
    }
  }, []);

  useEffect(() => {
    void restoreSession();
  }, [restoreSession]);

  // Sync in-app navigation with browser/mobile Back & Forward buttons
  useEffect(() => {
    const handlePopState = () => {
      const params = new URLSearchParams(window.location.search);
      const isProfile = params.get('view') === 'profile';
      const courseId = params.get('course');
      const tab = params.get('tab') === 'sessions' ? 'sessions' : 'courses';

      runWithViewTransition(() => {
        setIsProfileOpen(isProfile);
        setDashboardTab(tab);
        if (courseId && !isProfile && sessionData) {
          const allCourses = [
            ...sessionData.courses,
            ...(lmsCache.getCourses(selectedTermId)?.courses ?? []),
          ];
          const matched = allCourses.find((c) => c.id === courseId) ?? null;
          setSelectedCourse(matched);
        } else {
          setSelectedCourse(null);
        }
      });
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [selectedTermId, sessionData]);

  const handleChangeProvince = useCallback((nextProvinceId: string) => {
    setSelectedProvinceId(nextProvinceId);
    setProvinceIdState(nextProvinceId);
  }, []);

  const handleLogin = useCallback(
    async (username: string, password: string, targetProvinceId?: string) => {
      const effectiveProvinceId = targetProvinceId ?? provinceId;
      setSelectedProvinceId(effectiveProvinceId);
      setProvinceIdState(effectiveProvinceId);
      lmsCache.clear();
      await loginToLms(username, password);
      const data = await getCourses();
      lmsCache.setCourses(data.selectedTermId, data);

      try {
        await saveAccountCredentials({
          username,
          password,
          profileName: data.studentName,
          provinceId: effectiveProvinceId,
        });
        setSavedAccount({
          username: username.trim(),
          profileName: data.studentName,
          provinceId: effectiveProvinceId,
        });
      } catch {
        // Saving credentials is best-effort; login still succeeds
      }

      window.history.replaceState({ view: 'dashboard', tab: 'courses' }, '', '/');
      setDashboardTab('courses');
      setSelectedTermId(data.selectedTermId);
      setSearchQuery('');
      setIsProfileOpen(false);
      setSelectedCourse(null);
      setSessionData(data);
    },
    [provinceId]
  );

  const handleQuickLogin = useCallback(async () => {
    const creds = await loadSavedAccountCredentials();
    if (!creds) {
      throw new Error('اطلاعات ورود ذخیره‌شده قابل بازیابی نبود؛ لطفاً دوباره وارد شوید');
    }
    await handleLogin(creds.username, creds.password, creds.provinceId ?? DEFAULT_PROVINCE_ID);
  }, [handleLogin]);

  const handleClearSavedAccount = useCallback(async () => {
    await clearSavedAccount();
    setSavedAccount(null);
  }, []);

  const handleLogout = useCallback(async () => {
    await logoutFromLms();
    lmsCache.clear();
    window.history.replaceState(null, '', '/');
    setDashboardTab('courses');
    setSelectedTermId(null);
    setSearchQuery('');
    setIsProfileOpen(false);
    setSelectedCourse(null);
    setSessionData(null);
  }, []);

  const handleSessionExpired = useCallback(() => {
    lmsCache.clear();
    window.history.replaceState(null, '', '/');
    setDashboardTab('courses');
    setSelectedTermId(null);
    setSearchQuery('');
    setIsProfileOpen(false);
    setSelectedCourse(null);
    setSessionData(null);
  }, []);

  const handleOpenProfile = useCallback(() => {
    const params = new URLSearchParams(window.location.search);
    params.set('view', 'profile');
    window.history.pushState({ view: 'profile' }, '', `/?${params.toString()}`);

    runWithViewTransition(() => {
      setIsProfileOpen(true);
    });
  }, []);

  const handleCloseProfile = useCallback(() => {
    const state = window.history.state as { view?: string } | null;
    if (state?.view === 'profile') {
      window.history.back();
      return;
    }

    const params = new URLSearchParams(window.location.search);
    params.delete('view');
    const nextUrl = params.toString() ? `/?${params.toString()}` : '/';
    window.history.replaceState({ view: selectedCourse ? 'course' : 'dashboard' }, '', nextUrl);

    runWithViewTransition(() => {
      setIsProfileOpen(false);
    });
  }, [selectedCourse]);

  const handleProfileUpdated = useCallback((fullName: string) => {
    setSessionData((prev) => (prev ? { ...prev, studentName: fullName } : prev));
    setSavedAccount((prev) => (prev ? { ...prev, profileName: fullName } : prev));
  }, []);

  const handlePasswordChanged = useCallback(async (newPassword: string) => {
    if (!savedAccount) return;
    try {
      await saveAccountCredentials({
        username: savedAccount.username,
        password: newPassword,
        profileName: savedAccount.profileName,
        provinceId: savedAccount.provinceId ?? DEFAULT_PROVINCE_ID,
      });
    } catch {
      // Best-effort sync with Quick Login storage
    }
  }, [savedAccount]);

  const handleSelectCourse = useCallback((course: Course, termId?: string) => {
    const params = new URLSearchParams(window.location.search);
    params.set('course', course.id);
    window.history.pushState({ view: 'course', courseId: course.id }, '', `/?${params.toString()}`);

    runWithViewTransition(() => {
      if (termId) setSelectedTermId(termId);
      setSelectedCourse(course);
    });
  }, []);

  const handleTermChange = useCallback((termId: string) => {
    setSelectedTermId(termId);
    const params = new URLSearchParams(window.location.search);
    if (sessionData?.selectedTermId && termId === sessionData.selectedTermId) {
      params.delete('term');
    } else {
      params.set('term', termId);
    }
    const nextUrl = params.toString() ? `/?${params.toString()}` : '/';
    window.history.replaceState(window.history.state, '', nextUrl);
  }, [sessionData]);

  const handleTabChange = useCallback((tab: 'courses' | 'sessions') => {
    const params = new URLSearchParams();
    if (tab === 'sessions') {
      params.set('tab', 'sessions');
    }
    if (selectedTermId && selectedTermId !== sessionData?.selectedTermId) {
      params.set('term', selectedTermId);
    }
    const nextUrl = params.toString() ? `/?${params.toString()}` : '/';
    if (`${window.location.pathname}${window.location.search}` !== nextUrl) {
      window.history.pushState({ view: 'dashboard', tab }, '', nextUrl);
    }
    setDashboardTab(tab);
  }, [selectedTermId, sessionData?.selectedTermId]);

  const handleBackToDashboard = useCallback(() => {
    const state = window.history.state as { view?: string } | null;
    if (state?.view === 'course') {
      window.history.back();
      return;
    }

    const params = new URLSearchParams();
    if (dashboardTab === 'sessions') params.set('tab', 'sessions');
    const nextUrl = params.toString() ? `/?${params.toString()}` : '/';
    window.history.replaceState({ view: 'dashboard', tab: dashboardTab }, '', nextUrl);

    runWithViewTransition(() => {
      setSelectedCourse(null);
    });
  }, [dashboardTab]);

  if (isCheckingSession) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--bg)]">
        <Loader2
          className="h-5 w-5 animate-spin text-[var(--text-muted)]"
          strokeWidth={1.5}
        />
        <p className="mt-3 text-[13px] text-[var(--text-secondary)]">در حال بررسی نشست</p>
      </div>
    );
  }

  if (!sessionData) {
    return (
      <LoginPage
        isDark={isDark}
        provinceId={provinceId}
        savedAccount={savedAccount}
        onChangeProvince={handleChangeProvince}
        onToggleTheme={toggleTheme}
        onLogin={handleLogin}
        onQuickLogin={handleQuickLogin}
        onClearSavedAccount={handleClearSavedAccount}
      />
    );
  }

  return (
    <ToastProvider>
      <AutoJoinProvider>
        <div className="flex min-h-screen flex-col">
          <div className="flex-1">
            {isProfileOpen ? (
              <ProfilePage
                studentName={sessionData.studentName}
                isDark={isDark}
                onToggleTheme={toggleTheme}
                onBack={handleCloseProfile}
                onLogout={handleLogout}
                onSessionExpired={handleSessionExpired}
                onProfileUpdated={handleProfileUpdated}
                onPasswordChanged={handlePasswordChanged}
              />
            ) : selectedCourse ? (
              <CourseDetailPage
                course={selectedCourse}
                termId={selectedTermId ?? sessionData.selectedTermId}
                studentName={sessionData.studentName}
                isDark={isDark}
                onToggleTheme={toggleTheme}
                onBack={handleBackToDashboard}
                onOpenProfile={handleOpenProfile}
                onLogout={handleLogout}
                onSessionExpired={handleSessionExpired}
              />
            ) : (
              <DashboardPage
                initialStudentName={sessionData.studentName}
                initialTerms={sessionData.terms}
                initialTermId={selectedTermId ?? sessionData.selectedTermId}
                initialCourses={sessionData.courses}
                activeTab={dashboardTab}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                onTabChange={handleTabChange}
                onTermChange={handleTermChange}
                isDark={isDark}
                onToggleTheme={toggleTheme}
                onSelectCourse={handleSelectCourse}
                onOpenProfile={handleOpenProfile}
                onLogout={handleLogout}
                onSessionExpired={handleSessionExpired}
              />
            )}
          </div>
          <Footer />
        </div>
        <AutoJoinDock />
      </AutoJoinProvider>
    </ToastProvider>
  );
}

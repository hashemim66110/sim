import { useCallback, useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { Loader2 } from 'lucide-react';
import { AutoJoinDock } from './components/AutoJoinDock';
import { CourseDetailPage } from './components/CourseDetailPage';
import { DashboardPage } from './components/DashboardPage';
import { LoginPage } from './components/LoginPage';
import { AutoJoinProvider } from './context/AutoJoinContext';
import { AuthError, getCourses, loginToLms, logoutFromLms } from './services/lmsApi';
import type { Course, CoursesResponse } from './types/lms';
import { lmsCache } from './utils/lmsCache';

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
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [selectedTermId, setSelectedTermId] = useState<string | null>(null);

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
      const data = await getCourses();
      lmsCache.setCourses(data.selectedTermId, data);
      setSessionData(data);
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

  const handleLogin = useCallback(async (username: string, password: string) => {
    lmsCache.clear();
    await loginToLms(username, password);
    const data = await getCourses();
    lmsCache.setCourses(data.selectedTermId, data);
    setSelectedCourse(null);
    setSessionData(data);
  }, []);

  const handleLogout = useCallback(async () => {
    await logoutFromLms();
    lmsCache.clear();
    setSelectedCourse(null);
    setSessionData(null);
  }, []);

  const handleSessionExpired = useCallback(() => {
    lmsCache.clear();
    setSelectedCourse(null);
    setSessionData(null);
  }, []);

  const handleSelectCourse = useCallback((course: Course, termId?: string) => {
    runWithViewTransition(() => {
      if (termId) setSelectedTermId(termId);
      setSelectedCourse(course);
    });
  }, []);

  const handleBackToDashboard = useCallback(() => {
    runWithViewTransition(() => {
      setSelectedCourse(null);
    });
  }, []);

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
      <LoginPage isDark={isDark} onToggleTheme={toggleTheme} onLogin={handleLogin} />
    );
  }

  return (
    <AutoJoinProvider>
      {selectedCourse ? (
        <CourseDetailPage
          course={selectedCourse}
          termId={selectedTermId ?? sessionData.selectedTermId}
          studentName={sessionData.studentName}
          isDark={isDark}
          onToggleTheme={toggleTheme}
          onBack={handleBackToDashboard}
          onLogout={handleLogout}
          onSessionExpired={handleSessionExpired}
        />
      ) : (
        <DashboardPage
          initialStudentName={sessionData.studentName}
          initialTerms={sessionData.terms}
          initialTermId={sessionData.selectedTermId}
          initialCourses={sessionData.courses}
          isDark={isDark}
          onToggleTheme={toggleTheme}
          onSelectCourse={handleSelectCourse}
          onLogout={handleLogout}
          onSessionExpired={handleSessionExpired}
        />
      )}
      <AutoJoinDock />
    </AutoJoinProvider>
  );
}

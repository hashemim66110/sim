import { useCallback, useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { Loader2 } from 'lucide-react';
import { CourseDetailPage } from './components/CourseDetailPage';
import { DashboardPage } from './components/DashboardPage';
import { LoginPage } from './components/LoginPage';
import { AuthError, getCourses, loginToLms, logoutFromLms } from './services/lmsApi';
import type { Course, CoursesResponse } from './types/lms';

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
      setSessionData(data);
    } catch (err) {
      if (!(err instanceof AuthError)) {
        // Silent fail on initial check; show login screen
      }
      setSessionData(null);
    } finally {
      setIsCheckingSession(false);
    }
  }, []);

  useEffect(() => {
    void restoreSession();
  }, [restoreSession]);

  const handleLogin = useCallback(async (username: string, password: string) => {
    await loginToLms(username, password);
    const data = await getCourses();
    setSelectedCourse(null);
    setSessionData(data);
  }, []);

  const handleLogout = useCallback(async () => {
    await logoutFromLms();
    setSelectedCourse(null);
    setSessionData(null);
  }, []);

  const handleSessionExpired = useCallback(() => {
    setSelectedCourse(null);
    setSessionData(null);
  }, []);

  const handleSelectCourse = useCallback((course: Course) => {
    runWithViewTransition(() => {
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
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 dark:bg-slate-950">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-600 dark:text-indigo-400" />
        <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
          در حال بررسی وضعیت نشست...
        </p>
      </div>
    );
  }

  if (!sessionData) {
    return (
      <LoginPage isDark={isDark} onToggleTheme={toggleTheme} onLogin={handleLogin} />
    );
  }

  if (selectedCourse) {
    return (
      <CourseDetailPage
        course={selectedCourse}
        studentName={sessionData.studentName}
        isDark={isDark}
        onToggleTheme={toggleTheme}
        onBack={handleBackToDashboard}
        onLogout={handleLogout}
        onSessionExpired={handleSessionExpired}
      />
    );
  }

  return (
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
  );
}

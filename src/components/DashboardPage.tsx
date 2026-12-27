import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CalendarClock,
  Layers,
  Loader2,
  Search,
} from 'lucide-react';
import { AuthError, getCourses, getQuizzes, getSessions } from '../services/lmsApi';
import type { ClassSession, Course, CourseQuiz, Term } from '../types/lms';
import { CourseCard } from './CourseCard';
import { Navbar } from './Navbar';
import { SessionList } from './SessionList';

type ActiveTab = 'courses' | 'sessions';

interface DashboardPageProps {
  initialStudentName: string;
  initialTerms: Term[];
  initialTermId: string | null;
  initialCourses: Course[];
  isDark: boolean;
  onToggleTheme: () => void;
  onSelectCourse: (course: Course) => void;
  onLogout: () => void;
  onSessionExpired: () => void;
}

export function DashboardPage({
  initialStudentName,
  initialTerms,
  initialTermId,
  initialCourses,
  isDark,
  onToggleTheme,
  onSelectCourse,
  onLogout,
  onSessionExpired,
}: DashboardPageProps) {
  const [studentName, setStudentName] = useState(initialStudentName);
  const [terms, setTerms] = useState<Term[]>(initialTerms);
  const [selectedTermId, setSelectedTermId] = useState<string>(initialTermId ?? '');
  const [activeTab, setActiveTab] = useState<ActiveTab>('courses');

  const [courses, setCourses] = useState<Course[]>(initialCourses);
  const [sessions, setSessions] = useState<ClassSession[]>([]);
  const [quizzes, setQuizzes] = useState<CourseQuiz[]>([]);
  const [statusLoadedForTerm, setStatusLoadedForTerm] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(
    async (tab: ActiveTab, termId: string, force = false) => {
      if (tab === 'sessions' && !force && statusLoadedForTerm === termId) {
        return;
      }
      setIsLoading(true);
      setError(null);
      try {
        if (tab === 'courses') {
          const data = await getCourses(termId || undefined);
          setStudentName(data.studentName);
          if (data.terms.length > 0) setTerms(data.terms);
          setCourses(data.courses);
        } else {
          const data = await getSessions(termId || undefined);
          setStudentName(data.studentName);
          if (data.terms.length > 0) setTerms(data.terms);
          setSessions(data.sessions);
        }
      } catch (err) {
        if (err instanceof AuthError) {
          onSessionExpired();
          return;
        }
        setError(err instanceof Error ? err.message : 'خطا در دریافت اطلاعات از سامانه.');
      } finally {
        setIsLoading(false);
      }
    },
    [onSessionExpired, statusLoadedForTerm]
  );

  // Silently fetch sessions & quizzes in the background to highlight and prioritize live courses
  useEffect(() => {
    if (statusLoadedForTerm === selectedTermId) return;
    let cancelled = false;

    void (async () => {
      try {
        const [sessionsData, quizzesData] = await Promise.all([
          getSessions(selectedTermId || undefined),
          getQuizzes(selectedTermId || undefined),
        ]);
        if (cancelled) return;
        setSessions(sessionsData.sessions);
        setQuizzes(quizzesData.quizzes);
        setStatusLoadedForTerm(selectedTermId);
      } catch (err) {
        if (cancelled) return;
        if (err instanceof AuthError) {
          onSessionExpired();
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [onSessionExpired, selectedTermId, statusLoadedForTerm]);

  const liveSessionByCourseId = useMemo(() => {
    const map = new Map<string, ClassSession>();
    for (const s of sessions) {
      if (s.status === 'live' && s.courseId && !map.has(s.courseId)) {
        map.set(s.courseId, s);
      }
    }
    return map;
  }, [sessions]);

  const liveQuizByCourseId = useMemo(() => {
    const map = new Map<string, CourseQuiz>();
    for (const q of quizzes) {
      if (q.status === 'live' && q.courseId && !map.has(q.courseId)) {
        map.set(q.courseId, q);
      }
    }
    return map;
  }, [quizzes]);

  const handleTermChange = async (termId: string) => {
    setSelectedTermId(termId);
    setStatusLoadedForTerm(null);
    await loadData(activeTab, termId, true);
  };

  const handleRefresh = async () => {
    await loadData(activeTab, selectedTermId, true);
    setStatusLoadedForTerm(null);
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredCourses = useMemo(() => {
    const matched = !normalizedQuery
      ? courses
      : courses.filter(
          (c) =>
            c.title.toLowerCase().includes(normalizedQuery) ||
            c.instructor.toLowerCase().includes(normalizedQuery) ||
            c.code.toLowerCase().includes(normalizedQuery)
        );

    return [...matched].sort((a, b) => {
      const aLiveScore =
        (liveSessionByCourseId.has(a.id) ? 2 : 0) + (liveQuizByCourseId.has(a.id) ? 1 : 0);
      const bLiveScore =
        (liveSessionByCourseId.has(b.id) ? 2 : 0) + (liveQuizByCourseId.has(b.id) ? 1 : 0);
      return bLiveScore - aLiveScore;
    });
  }, [courses, liveQuizByCourseId, liveSessionByCourseId, normalizedQuery]);

  const filteredSessions = useMemo(() => {
    if (!normalizedQuery) return sessions;
    return sessions.filter(
      (s) =>
        s.courseName.toLowerCase().includes(normalizedQuery) ||
        s.title.toLowerCase().includes(normalizedQuery) ||
        s.courseCode.toLowerCase().includes(normalizedQuery) ||
        s.dateLabel.toLowerCase().includes(normalizedQuery)
    );
  }, [sessions, normalizedQuery]);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <Navbar
        studentName={studentName}
        isDark={isDark}
        isRefreshing={isLoading}
        onToggleTheme={onToggleTheme}
        onRefresh={handleRefresh}
        onLogout={onLogout}
      />

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        {/* Header & controls */}
        <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-xl font-extrabold text-slate-900 sm:text-2xl dark:text-white">
              {activeTab === 'courses' ? 'لیست دروس' : 'برنامه کلاس‌های آنلاین'}
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {activeTab === 'courses'
                ? `${courses.length} درس در ترم انتخاب‌شده`
                : `${sessions.length} جلسه ثبت‌شده در ترم انتخاب‌شده`}
            </p>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            {terms.length > 0 && (
              <div className="relative">
                <Layers className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <select
                  value={selectedTermId}
                  onChange={(e) => void handleTermChange(e.target.value)}
                  disabled={isLoading}
                  className="h-10 w-full appearance-none rounded-xl border border-slate-200 bg-white pr-9 pl-8 text-sm font-medium text-slate-700 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 disabled:opacity-60 sm:w-auto dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  {terms.map((term) => (
                    <option key={term.id} value={term.id}>
                      ترم {term.label} {term.isCurrent ? '(جاری)' : ''}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="relative">
              <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={activeTab === 'courses' ? 'جستجوی درس یا استاد...' : 'جستجوی جلسه...'}
                className="h-10 w-full rounded-xl border border-slate-200 bg-white pr-9 pl-3 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 sm:w-64 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="mb-6 inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => {
              setActiveTab('courses');
              void loadData('courses', selectedTermId, false);
            }}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition ${
              activeTab === 'courses'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white'
            }`}
          >
            <BookOpen className="h-4 w-4" />
            <span>دروس من</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('sessions')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition ${
              activeTab === 'sessions'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white'
            }`}
          >
            <CalendarClock className="h-4 w-4" />
            <span>برنامه کلاسی</span>
          </button>
        </div>

        {/* Error banner */}
        {error && (
          <div className="mb-6 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Content */}
        {isLoading ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200/80 bg-white py-20 dark:border-slate-800 dark:bg-slate-900">
            <Loader2 className="h-8 w-8 animate-spin text-indigo-600 dark:text-indigo-400" />
            <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">در حال دریافت اطلاعات...</p>
          </div>
        ) : activeTab === 'courses' ? (
          filteredCourses.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center dark:border-slate-700 dark:bg-slate-900">
              <BookOpen className="mx-auto mb-3 h-10 w-10 text-slate-300 dark:text-slate-600" />
              <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
                {searchQuery ? 'درسی مطابق با جستجوی شما پیدا نشد.' : 'در این ترم درسی ثبت نشده است.'}
              </p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredCourses.map((course) => (
                <CourseCard
                  key={course.id}
                  course={course}
                  liveSession={liveSessionByCourseId.get(course.id)}
                  liveQuiz={liveQuizByCourseId.get(course.id)}
                  onSelect={onSelectCourse}
                  onJoinError={(msg) => setError(msg)}
                />
              ))}
            </div>
          )
        ) : (
          <SessionList sessions={filteredSessions} />
        )}
      </main>
    </div>
  );
}

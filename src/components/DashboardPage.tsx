import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, ChevronDown, Loader2, Search } from 'lucide-react';
import { useAutoJoinContext } from '../context/AutoJoinContext';
import { useToast } from '../context/ToastContext';
import { makeSessionKey } from '../hooks/useAutoJoin';
import { AuthError, getCourses, getQuizzes, getSessions } from '../services/lmsApi';
import type { ClassSession, Course, CourseQuiz, Term } from '../types/lms';
import { formatFaNumber } from '../utils/format';
import { isSessionStartingSoon } from '../utils/jalaliTime';
import { lmsCache } from '../utils/lmsCache';
import { AnimatedTabs } from './AnimatedTabs';
import { CourseCard, type CourseSummary } from './CourseCard';
import { Navbar } from './Navbar';
import { PullToRefresh } from './PullToRefresh';
import { SessionList } from './SessionList';

type ActiveTab = 'courses' | 'sessions';

interface DashboardPageProps {
  initialStudentName: string;
  initialTerms: Term[];
  initialTermId: string | null;
  initialCourses: Course[];
  activeTab: ActiveTab;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onTabChange: (tab: ActiveTab) => void;
  onTermChange: (termId: string) => void;
  isDark: boolean;
  onToggleTheme: () => void;
  onSelectCourse: (course: Course, termId?: string) => void;
  onOpenProfile: () => void;
  onLogout: () => void;
  onSessionExpired: () => void;
}

export function DashboardPage({
  initialStudentName,
  initialTerms,
  initialTermId,
  initialCourses,
  activeTab,
  searchQuery,
  onSearchChange,
  onTabChange,
  onTermChange,
  isDark,
  onToggleTheme,
  onSelectCourse,
  onOpenProfile,
  onLogout,
  onSessionExpired,
}: DashboardPageProps) {
  const [studentName, setStudentName] = useState(initialStudentName);
  const [terms, setTerms] = useState<Term[]>(initialTerms);
  const initialTerm = initialTermId ?? '';
  const [selectedTermId, setSelectedTermId] = useState<string>(initialTerm);

  const [courses, setCourses] = useState<Course[]>(
    () => lmsCache.getCourses(initialTerm)?.courses ?? initialCourses
  );
  const [sessions, setSessions] = useState<ClassSession[]>(
    () => lmsCache.getSessions(initialTerm)?.sessions ?? []
  );
  const [quizzes, setQuizzes] = useState<CourseQuiz[]>(
    () => lmsCache.getQuizzes(initialTerm)?.quizzes ?? []
  );
  const [statusLoadedForTerm, setStatusLoadedForTerm] = useState<string | null>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const {
    nowMs,
    entries: autoJoinEntries,
    setLiveSessions,
    scheduleAutoJoin,
    cancelAutoJoin,
  } = useAutoJoinContext();
  const { showError } = useToast();

  const loadData = useCallback(
    async (tab: ActiveTab, termId: string, force = false) => {
      if (tab === 'sessions' && !force && statusLoadedForTerm === termId) {
        return;
      }
      setIsLoading(true);
      setError(null);
      try {
        if (tab === 'courses') {
          const cached = lmsCache.getCourses(termId);
          if (cached && !force) {
            setCourses(cached.courses);
            setIsLoading(false);
          }
          const data = await getCourses(termId || undefined);
          lmsCache.setCourses(termId, data);
          setStudentName(data.studentName);
          if (data.terms.length > 0) setTerms(data.terms);
          setCourses(data.courses);
        } else {
          const cached = lmsCache.getSessions(termId);
          if (cached && !force) {
            setSessions(cached.sessions);
            setIsLoading(false);
          }
          const data = await getSessions(termId || undefined);
          lmsCache.setSessions(termId, data);
          setStudentName(data.studentName);
          if (data.terms.length > 0) setTerms(data.terms);
          setSessions(data.sessions);
        }
      } catch (err) {
        if (err instanceof AuthError) {
          onSessionExpired();
          return;
        }
        setError(err instanceof Error ? err.message : 'خطا در دریافت اطلاعات از سامانه');
      } finally {
        setIsLoading(false);
      }
    },
    [onSessionExpired, statusLoadedForTerm]
  );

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
        lmsCache.setSessions(selectedTermId, sessionsData);
        lmsCache.setQuizzes(selectedTermId, quizzesData);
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

  useEffect(() => {
    setLiveSessions(sessions);
  }, [sessions, setLiveSessions]);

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

  const soonSessionByCourseId = useMemo(() => {
    const map = new Map<string, ClassSession>();
    for (const s of sessions) {
      if (
        s.status === 'upcoming' &&
        s.courseId &&
        isSessionStartingSoon(s.startsAtMs, nowMs)
      ) {
        const existing = map.get(s.courseId);
        if (
          !existing ||
          (typeof s.startsAtMs === 'number' &&
            typeof existing.startsAtMs === 'number' &&
            s.startsAtMs < existing.startsAtMs)
        ) {
          map.set(s.courseId, s);
        }
      }
    }
    return map;
  }, [nowMs, sessions]);

  const autoJoinByCourseId = useMemo(() => {
    const map = new Map<string, (typeof autoJoinEntries)[string]>();
    for (const entry of Object.values(autoJoinEntries)) {
      if (!map.has(entry.courseId)) {
        map.set(entry.courseId, entry);
      }
    }
    return map;
  }, [autoJoinEntries]);

  const summaryByCourseId = useMemo(() => {
    const map = new Map<string, CourseSummary>();
    const ensure = (courseId: string): CourseSummary => {
      let existing = map.get(courseId);
      if (!existing) {
        existing = { totalSessions: 0, endedSessions: 0, upcomingSessions: 0, totalQuizzes: 0 };
        map.set(courseId, existing);
      }
      return existing;
    };

    for (const s of sessions) {
      if (!s.courseId) continue;
      const entry = ensure(s.courseId);
      entry.totalSessions++;
      if (s.status === 'ended') entry.endedSessions++;
      else if (s.status === 'upcoming') entry.upcomingSessions++;
    }

    for (const q of quizzes) {
      if (!q.courseId) continue;
      const entry = ensure(q.courseId);
      entry.totalQuizzes++;
    }

    return map;
  }, [quizzes, sessions]);

  const liveCount = useMemo(() => {
    const ids = new Set<string>();
    for (const id of liveSessionByCourseId.keys()) ids.add(id);
    for (const id of liveQuizByCourseId.keys()) ids.add(id);
    return ids.size;
  }, [liveQuizByCourseId, liveSessionByCourseId]);

  const soonCount = useMemo(() => {
    let count = 0;
    for (const id of soonSessionByCourseId.keys()) {
      if (!liveSessionByCourseId.has(id) && !liveQuizByCourseId.has(id)) {
        count++;
      }
    }
    return count;
  }, [liveQuizByCourseId, liveSessionByCourseId, soonSessionByCourseId]);

  const handleTermChange = async (termId: string) => {
    setSelectedTermId(termId);
    onTermChange(termId);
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
        (liveSessionByCourseId.has(a.id) ? 8 : 0) +
        (liveQuizByCourseId.has(a.id) ? 4 : 0) +
        (soonSessionByCourseId.has(a.id) ? 2 : 0) +
        (autoJoinByCourseId.has(a.id) ? 1 : 0);
      const bLiveScore =
        (liveSessionByCourseId.has(b.id) ? 8 : 0) +
        (liveQuizByCourseId.has(b.id) ? 4 : 0) +
        (soonSessionByCourseId.has(b.id) ? 2 : 0) +
        (autoJoinByCourseId.has(b.id) ? 1 : 0);
      return bLiveScore - aLiveScore;
    });
  }, [
    autoJoinByCourseId,
    courses,
    liveQuizByCourseId,
    liveSessionByCourseId,
    normalizedQuery,
    soonSessionByCourseId,
  ]);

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
    <div className="min-h-screen bg-[var(--bg)]">
      <Navbar
        studentName={studentName}
        isDark={isDark}
        onToggleTheme={onToggleTheme}
        onLogout={onLogout}
        onOpenProfile={onOpenProfile}
      />

      <PullToRefresh onRefresh={handleRefresh} isRefreshing={isLoading}>
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {/* Page header */}
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="text-[24px] font-medium text-[var(--text)]">
              {activeTab === 'courses' ? 'دروس' : 'برنامه کلاسی'}
            </h1>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-[14px] text-[var(--text-secondary)] tabular-nums">
              {activeTab === 'courses' ? (
                <span>{formatFaNumber(courses.length)} درس</span>
              ) : (
                <span>{formatFaNumber(sessions.length)} جلسه</span>
              )}
              {liveCount > 0 && (
                <>
                  <span aria-hidden="true" className="text-[var(--text-muted)]">
                    ·
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[var(--live-class)]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--live-class)]" />
                    {formatFaNumber(liveCount)} در حال برگزاری
                  </span>
                </>
              )}
              {soonCount > 0 && (
                <>
                  <span aria-hidden="true" className="text-[var(--text-muted)]">
                    ·
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[var(--live-quiz)]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--live-quiz)]" />
                    {formatFaNumber(soonCount)} نزدیک به شروع
                  </span>
                </>
              )}
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            {terms.length > 0 && (
              <div className="relative">
                <select
                  value={selectedTermId}
                  onChange={(e) => void handleTermChange(e.target.value)}
                  disabled={isLoading}
                  aria-label="انتخاب ترم"
                  className="h-9 w-full appearance-none rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] ps-3 pe-8 text-[13px] font-medium text-[var(--text)] outline-none transition-colors focus:border-[var(--accent)] disabled:opacity-60 sm:w-auto"
                >
                  {terms.map((term) => (
                    <option key={term.id} value={term.id}>
                      ترم {term.label} {term.isCurrent ? '(جاری)' : ''}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute end-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                  strokeWidth={1.5}
                />
              </div>
            )}

            <div className="relative">
              <Search
                className="pointer-events-none absolute start-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                strokeWidth={1.5}
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="جستجو"
                aria-label="جستجو"
                className="h-9 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] ps-8 pe-3 text-[13px] text-[var(--text)] outline-none transition-colors placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] sm:w-56"
              />
            </div>
          </div>
        </div>

        {/* Animated underline tabs */}
        <AnimatedTabs
          ariaLabel="نمایش"
          className="mt-6"
          activeId={activeTab}
          onChange={(tab) => {
            if (tab === 'courses') {
              onTabChange('courses');
              void loadData('courses', selectedTermId, false);
            } else {
              onTabChange('sessions');
            }
          }}
          tabs={[
            { id: 'courses', label: 'دروس من' },
            { id: 'sessions', label: 'برنامه کلاسی' },
          ]}
        />

        {/* Error banner */}
        {error && (
          <div
            role="alert"
            className="mt-6 flex items-center gap-2 rounded-lg border border-[var(--danger-border)] bg-[var(--danger-soft)] px-4 py-3 text-[13px] text-[var(--danger)]"
          >
            <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={1.5} />
            <span>{error}</span>
          </div>
        )}

        {/* Content */}
        <div
          key={activeTab}
          className={`mt-6 ${activeTab === 'sessions' ? 'animate-tab-next' : 'animate-tab-prev'}`}
        >
          {isLoading ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] py-20">
              <Loader2
                className="h-5 w-5 animate-spin text-[var(--text-muted)]"
                strokeWidth={1.5}
              />
              <p className="mt-3 text-[13px] text-[var(--text-secondary)]">در حال دریافت اطلاعات</p>
            </div>
          ) : activeTab === 'courses' ? (
            filteredCourses.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--surface)] px-6 py-16 text-center">
                <p className="text-[14px] text-[var(--text-secondary)]">
                  {searchQuery ? 'درسی مطابق جستجو پیدا نشد' : 'در این ترم درسی ثبت نشده است'}
                </p>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {filteredCourses.map((course) => {
                  const soonSession = soonSessionByCourseId.get(course.id);
                  const autoJoin =
                    (soonSession &&
                      autoJoinEntries[makeSessionKey(course.id, soonSession.sessionId)]) ||
                    autoJoinByCourseId.get(course.id);

                  return (
                    <CourseCard
                      key={course.id}
                      course={course}
                      nowMs={nowMs}
                      summary={
                        statusLoadedForTerm === selectedTermId
                          ? (summaryByCourseId.get(course.id) ?? {
                              totalSessions: 0,
                              endedSessions: 0,
                              upcomingSessions: 0,
                              totalQuizzes: 0,
                            })
                          : summaryByCourseId.get(course.id)
                      }
                      liveSession={liveSessionByCourseId.get(course.id)}
                      liveQuiz={liveQuizByCourseId.get(course.id)}
                      soonSession={soonSession}
                      autoJoin={autoJoin}
                      onSelect={(c) => onSelectCourse(c, selectedTermId)}
                      onScheduleAutoJoin={(session) => {
                        if (typeof session.startsAtMs === 'number') {
                          scheduleAutoJoin(
                            course.id,
                            session.sessionId,
                            session.title,
                            session.startsAtMs
                          );
                        }
                      }}
                      onCancelAutoJoin={cancelAutoJoin}
                      onJoinError={showError}
                    />
                  );
                })}
              </div>
            )
          ) : (
            <SessionList
              sessions={filteredSessions}
              onJoinError={showError}
            />
          )}
        </div>
      </main>
      </PullToRefresh>
    </div>
  );
}

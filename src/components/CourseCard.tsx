import { useState, type MouseEvent } from 'react';
import { BookOpen, ClipboardCheck, Hash, Loader2, User, Video } from 'lucide-react';
import { joinSession } from '../services/lmsApi';
import type { ClassSession, Course, CourseQuiz } from '../types/lms';
import { getCourseGradient } from '../utils/courseTheme';

interface CourseCardProps {
  course: Course;
  liveSession?: ClassSession;
  liveQuiz?: CourseQuiz;
  onSelect: (course: Course) => void;
  onJoinError?: (message: string) => void;
}

export function CourseCard({
  course,
  liveSession,
  liveQuiz,
  onSelect,
  onJoinError,
}: CourseCardProps) {
  const [isJoining, setIsJoining] = useState(false);
  const gradient = getCourseGradient(course.id);

  const hasLiveClass = Boolean(liveSession);
  const hasLiveQuiz = Boolean(liveQuiz);
  const isLive = hasLiveClass || hasLiveQuiz;

  const handleJoinClick = async (e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (!liveSession || isJoining) return;

    setIsJoining(true);
    try {
      const url = await joinSession(course.id, liveSession.sessionId);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'مشکل در ورود به جلسه؛ مجدد تلاش کنید.';
      onJoinError?.(message);
    } finally {
      setIsJoining(false);
    }
  };

  const highlightClass = hasLiveClass
    ? 'border-emerald-400 ring-2 ring-emerald-500/35 shadow-lg shadow-emerald-500/15 bg-emerald-50/40 dark:border-emerald-500/80 dark:bg-emerald-950/20 dark:ring-emerald-500/30'
    : hasLiveQuiz
      ? 'border-violet-400 ring-2 ring-violet-500/35 shadow-lg shadow-violet-500/15 bg-violet-50/40 dark:border-violet-500/80 dark:bg-violet-950/20 dark:ring-violet-500/30'
      : 'border-slate-200/80 bg-white shadow-sm hover:border-indigo-200 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-800/70';

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={() => onSelect(course)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(course);
        }
      }}
      style={{ viewTransitionName: `course-hero-${course.id}` }}
      className={`group flex cursor-pointer flex-col overflow-hidden rounded-2xl border text-right transition hover:-translate-y-0.5 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 ${highlightClass}`}
    >
      <div className={`relative h-24 bg-gradient-to-l ${gradient} p-4`}>
        <div className="flex h-full flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center rounded-lg bg-white/20 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-sm">
                {course.type}
              </span>
              {isLive && (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold text-white shadow-sm backdrop-blur-sm ${
                    hasLiveClass ? 'bg-emerald-600/95' : 'bg-violet-600/95'
                  }`}
                >
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-white" />
                  </span>
                  {hasLiveClass && hasLiveQuiz
                    ? 'کلاس و آزمون زنده'
                    : hasLiveClass
                      ? 'کلاس در حال برگزاری'
                      : 'آزمون در حال برگزاری'}
                </span>
              )}
            </div>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white backdrop-blur-sm transition group-hover:scale-105">
              <BookOpen className="h-4 w-4" />
            </div>
          </div>
          {course.code && (
            <div className="flex items-center gap-1 text-xs font-medium text-white/90">
              <Hash className="h-3 w-3" />
              <span dir="ltr">{course.code}</span>
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-between p-4">
        <h3 className="text-base font-bold text-slate-900 transition group-hover:text-indigo-600 dark:text-white dark:group-hover:text-indigo-400">
          {course.title}
        </h3>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-3 dark:border-slate-800">
          <div className="flex min-w-0 items-center gap-2 text-sm text-slate-600 dark:text-slate-400">
            <User className="h-4 w-4 shrink-0 text-slate-400" />
            <span className="truncate">{course.instructor}</span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {liveSession && (
              <button
                type="button"
                onClick={handleJoinClick}
                disabled={isJoining}
                title={`ورود مستقیم به جلسه: ${liveSession.title}`}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white shadow-sm shadow-emerald-600/25 transition hover:bg-emerald-700 disabled:opacity-60"
              >
                {isJoining ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Video className="h-3.5 w-3.5" />
                )}
                <span>ورود به کلاس</span>
              </button>
            )}

            {liveQuiz && liveQuiz.url && (
              <a
                href={liveQuiz.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                title={`ورود مستقیم به آزمون: ${liveQuiz.title}`}
                className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-2.5 py-1 text-xs font-semibold text-white shadow-sm shadow-violet-600/25 transition hover:bg-violet-700"
              >
                <ClipboardCheck className="h-3.5 w-3.5" />
                <span>ورود به آزمون</span>
              </a>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

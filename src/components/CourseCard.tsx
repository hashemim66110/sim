import { useState, type MouseEvent } from 'react';
import { ClipboardCheck, Loader2, Video } from 'lucide-react';
import { joinSession } from '../services/lmsApi';
import type { ClassSession, Course, CourseQuiz } from '../types/lms';
import { getCourseBarColor } from '../utils/courseTheme';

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
  const barColor = getCourseBarColor(course.id);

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
        err instanceof Error ? err.message : 'مشکل در ورود به جلسه؛ مجدد تلاش کنید';
      onJoinError?.(message);
    } finally {
      setIsJoining(false);
    }
  };

  const cardSurfaceClass = hasLiveClass
    ? 'border-[var(--live-class-border)] bg-[var(--live-class-soft)] hover:border-[var(--live-class)]'
    : hasLiveQuiz
      ? 'border-[var(--live-quiz-border)] bg-[var(--live-quiz-soft)] hover:border-[var(--live-quiz)]'
      : 'border-[var(--border)] bg-[var(--surface)] hover:border-[var(--border-strong)]';

  const topStripeClass = hasLiveClass
    ? 'bg-[var(--live-class)]'
    : hasLiveQuiz
      ? 'bg-[var(--live-quiz)]'
      : barColor;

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
      className={`group flex cursor-pointer flex-col overflow-hidden rounded-xl border text-start transition-[border-color,background-color] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/40 ${cardSurfaceClass}`}
    >
      {/* Signature tonal identity bar */}
      <div className={`h-1.5 w-full ${topStripeClass}`} />

      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2 text-[12px] text-[var(--text-muted)]">
              {course.code && (
                <bdi dir="ltr" className="font-mono tabular-nums text-[var(--text-secondary)]">
                  {course.code}
                </bdi>
              )}
              {course.code && <span aria-hidden="true">·</span>}
              <span>{course.type}</span>
            </div>

            {isLive && (
              <span
                className={`inline-flex shrink-0 items-center gap-1.5 text-[12px] font-medium ${
                  hasLiveClass ? 'text-[var(--live-class)]' : 'text-[var(--live-quiz)]'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    hasLiveClass ? 'bg-[var(--live-class)]' : 'bg-[var(--live-quiz)]'
                  }`}
                />
                {hasLiveClass && hasLiveQuiz
                  ? 'کلاس و آزمون زنده'
                  : hasLiveClass
                    ? 'در حال برگزاری'
                    : 'آزمون زنده'}
              </span>
            )}
          </div>

          <h3 className="mt-2.5 text-[16px] font-medium text-[var(--text)] transition-colors group-hover:text-[var(--accent)]">
            <bdi>{course.title}</bdi>
          </h3>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3.5">
          <span className="min-w-0 truncate text-[13px] text-[var(--text-secondary)]">
            <bdi>{course.instructor}</bdi>
          </span>

          <div className="flex shrink-0 items-center gap-1.5">
            {liveSession && (
              <button
                type="button"
                onClick={handleJoinClick}
                disabled={isJoining}
                className="inline-flex h-7 items-center gap-1.5 rounded-md bg-[var(--live-class)] px-2.5 text-[12px] font-medium text-white transition-opacity hover:opacity-90 active:scale-[0.98] disabled:opacity-60"
              >
                {isJoining ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.5} />
                ) : (
                  <Video className="h-3.5 w-3.5" strokeWidth={1.5} />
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
                className="inline-flex h-7 items-center gap-1.5 rounded-md bg-[var(--live-quiz)] px-2.5 text-[12px] font-medium text-white transition-opacity hover:opacity-90 active:scale-[0.98]"
              >
                <ClipboardCheck className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>ورود به آزمون</span>
              </a>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

import { useState, type MouseEvent } from 'react';
import { ClipboardCheck, Clock, ExternalLink, Loader2, Video, X } from 'lucide-react';
import type { AutoJoinEntry } from '../hooks/useAutoJoin';
import { joinSession } from '../services/lmsApi';
import type { ClassSession, Course, CourseQuiz } from '../types/lms';
import { getCourseBarColor } from '../utils/courseTheme';
import { formatFaNumber } from '../utils/format';
import { formatCountdownFa, formatRelativeStartFa } from '../utils/jalaliTime';

export interface CourseSummary {
  totalSessions: number;
  endedSessions: number;
  upcomingSessions: number;
  totalQuizzes: number;
}

interface CourseCardProps {
  course: Course;
  nowMs: number;
  summary?: CourseSummary;
  liveSession?: ClassSession;
  liveQuiz?: CourseQuiz;
  soonSession?: ClassSession;
  autoJoin?: AutoJoinEntry;
  onSelect: (course: Course) => void;
  onScheduleAutoJoin?: (session: ClassSession) => void;
  onCancelAutoJoin?: (courseId: string, sessionId: string) => void;
  onJoinError?: (message: string) => void;
}

export function CourseCard({
  course,
  nowMs,
  summary,
  liveSession,
  liveQuiz,
  soonSession,
  autoJoin,
  onSelect,
  onScheduleAutoJoin,
  onCancelAutoJoin,
  onJoinError,
}: CourseCardProps) {
  const [isJoining, setIsJoining] = useState(false);
  const barColor = getCourseBarColor(course.id);

  const hasLiveClass = Boolean(liveSession);
  const hasLiveQuiz = Boolean(liveQuiz);
  const hasSoonClass = !hasLiveClass && Boolean(soonSession);
  const hasActiveAutoJoin =
    autoJoin?.phase === 'waiting' ||
    autoJoin?.phase === 'retrying' ||
    autoJoin?.phase === 'joining';

  const remainingMs =
    soonSession && typeof soonSession.startsAtMs === 'number'
      ? soonSession.startsAtMs - nowMs
      : null;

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

  const handleAutoJoinClick = (e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (!soonSession) return;
    onScheduleAutoJoin?.(soonSession);
  };

  const handleCancelClick = (e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (!autoJoin) return;
    onCancelAutoJoin?.(autoJoin.courseId, autoJoin.sessionId);
  };

  const cardSurfaceClass = hasLiveClass
    ? 'border-[var(--live-class-border)] bg-[var(--live-class-soft)] hover:border-[var(--live-class)]'
    : hasLiveQuiz || hasSoonClass || hasActiveAutoJoin
      ? 'border-[var(--live-quiz-border)] bg-[var(--live-quiz-soft)] hover:border-[var(--live-quiz)]'
      : 'border-[var(--border)] bg-[var(--surface)] hover:border-[var(--border-strong)]';

  const topStripeClass = hasLiveClass
    ? 'bg-[var(--live-class)]'
    : hasLiveQuiz || hasSoonClass || hasActiveAutoJoin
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

            {hasLiveClass || hasLiveQuiz ? (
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
            ) : hasSoonClass && remainingMs !== null ? (
              <span className="inline-flex shrink-0 items-center gap-1 text-[12px] font-medium text-[var(--live-quiz)] tabular-nums">
                <Clock className="h-3.5 w-3.5" strokeWidth={1.5} />
                {formatRelativeStartFa(remainingMs)}
              </span>
            ) : null}
          </div>

          <h3 className="mt-2.5 text-[16px] font-medium text-[var(--text)] transition-colors group-hover:text-[var(--accent)]">
            <bdi>{course.title}</bdi>
          </h3>

          {summary && (
            <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-[var(--text-muted)] tabular-nums">
              {summary.totalSessions === 0 && summary.totalQuizzes === 0 ? (
                <span>بدون جلسه یا آزمون ثبت‌شده</span>
              ) : (
                <>
                  {summary.totalSessions > 0 && (
                    <span>
                      {formatFaNumber(summary.totalSessions)} جلسه
                      {summary.endedSessions > 0
                        ? ` (${formatFaNumber(summary.endedSessions)} برگزارشده)`
                        : summary.upcomingSessions > 0
                          ? ` (${formatFaNumber(summary.upcomingSessions)} پیش‌رو)`
                          : ''}
                    </span>
                  )}
                  {summary.totalSessions > 0 && summary.totalQuizzes > 0 && (
                    <span aria-hidden="true">·</span>
                  )}
                  {summary.totalQuizzes > 0 && (
                    <span>{formatFaNumber(summary.totalQuizzes)} آزمون</span>
                  )}
                </>
              )}
            </p>
          )}
        </div>

        <div className="mt-5 space-y-2.5 border-t border-[var(--border)] pt-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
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

              {!liveSession && soonSession && !hasActiveAutoJoin && (
                <button
                  type="button"
                  onClick={handleAutoJoinClick}
                  className="inline-flex h-7 items-center gap-1.5 rounded-md bg-[var(--live-quiz)] px-2.5 text-[12px] font-medium text-white transition-opacity hover:opacity-90 active:scale-[0.98]"
                >
                  <Clock className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>ورود خودکار</span>
                </button>
              )}

              {hasActiveAutoJoin && (
                <button
                  type="button"
                  onClick={handleCancelClick}
                  className="inline-flex h-7 items-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 text-[12px] font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--danger-border)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"
                >
                  <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>لغو</span>
                </button>
              )}
            </div>
          </div>

          {autoJoin && (
            <div
              onClick={(e) => e.stopPropagation()}
              className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-[12px] ${
                autoJoin.phase === 'opened'
                  ? 'border-[var(--live-class-border)] bg-[var(--surface)] text-[var(--live-class)]'
                  : autoJoin.phase === 'error'
                    ? 'border-[var(--danger-border)] bg-[var(--danger-soft)] text-[var(--danger)]'
                    : 'border-[var(--live-quiz-border)] bg-[var(--surface)] text-[var(--live-quiz)]'
              }`}
            >
              <div className="flex items-center gap-1.5">
                {(autoJoin.phase === 'joining' || autoJoin.phase === 'retrying') && (
                  <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" strokeWidth={1.5} />
                )}
                {autoJoin.phase === 'waiting' && (
                  <span className="tabular-nums">
                    ورود خودکار تا{' '}
                    <bdi dir="ltr" className="font-mono font-medium">
                      {formatCountdownFa(Math.max(0, autoJoin.startsAtMs - nowMs))}
                    </bdi>
                  </span>
                )}
                {autoJoin.phase === 'joining' && <span>در حال دریافت لینک</span>}
                {autoJoin.phase === 'retrying' && <span>{autoJoin.message}</span>}
                {autoJoin.phase === 'opened' && <span>{autoJoin.message}</span>}
                {autoJoin.phase === 'error' && <span>{autoJoin.message}</span>}
              </div>

              {autoJoin.joinUrl && (
                <a
                  href={autoJoin.joinUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium underline"
                >
                  <span>باز کردن</span>
                  <ExternalLink className="h-3 w-3" strokeWidth={1.5} />
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

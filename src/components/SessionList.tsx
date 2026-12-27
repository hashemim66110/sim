import { useMemo, useState } from 'react';
import { Clock, ExternalLink, Loader2, Video, X } from 'lucide-react';
import { useAutoJoinContext } from '../context/AutoJoinContext';
import { makeSessionKey } from '../hooks/useAutoJoin';
import { joinSession } from '../services/lmsApi';
import type { ClassSession, SessionStatus } from '../types/lms';
import {
  canScheduleAutoJoin,
  formatCountdownFa,
  formatRelativeStartFa,
  isSessionStartingSoon,
} from '../utils/jalaliTime';

interface SessionListProps {
  sessions: ClassSession[];
  onJoinError?: (message: string) => void;
}

const STATUS_DOT: Record<SessionStatus, string> = {
  live: 'bg-[var(--live-class)]',
  upcoming: 'bg-[var(--live-quiz)]',
  ended: 'bg-[var(--text-muted)]/50',
  unknown: 'bg-[var(--text-muted)]/50',
};

const STATUS_TEXT: Record<SessionStatus, string> = {
  live: 'text-[var(--live-class)] font-medium',
  upcoming: 'text-[var(--live-quiz)]',
  ended: 'text-[var(--text-muted)]',
  unknown: 'text-[var(--text-muted)]',
};

export function SessionList({ sessions, onJoinError }: SessionListProps) {
  const [joiningKey, setJoiningKey] = useState<string | null>(null);
  const { nowMs, entries: autoJoinEntries, scheduleAutoJoin, cancelAutoJoin } =
    useAutoJoinContext();

  const sortedSessions = useMemo(() => {
    return [...sessions].sort((a, b) => {
      const score = (s: ClassSession): number => {
        if (s.status === 'live') return 4;
        if (isSessionStartingSoon(s.startsAtMs, nowMs)) return 3;
        if (autoJoinEntries[makeSessionKey(s.courseId, s.sessionId)]) return 2;
        return 0;
      };
      return score(b) - score(a);
    });
  }, [autoJoinEntries, nowMs, sessions]);

  const handleAction = async (session: ClassSession) => {
    if (!session.courseId || !session.sessionId) return;
    const isFuture =
      session.status === 'upcoming' &&
      typeof session.startsAtMs === 'number' &&
      session.startsAtMs > Date.now();

    if (isFuture && typeof session.startsAtMs === 'number') {
      scheduleAutoJoin(session.courseId, session.sessionId, session.title, session.startsAtMs);
      return;
    }

    const key = makeSessionKey(session.courseId, session.sessionId);
    setJoiningKey(key);
    try {
      const url = await joinSession(session.courseId, session.sessionId);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      onJoinError?.(err instanceof Error ? err.message : 'مشکل در ورود به جلسه');
    } finally {
      setJoiningKey(null);
    }
  };

  if (sessions.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--surface)] px-6 py-14 text-center">
        <p className="text-[14px] text-[var(--text-secondary)]">جلسه‌ای برای نمایش پیدا نشد</p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)]">
      <div className="overflow-x-auto">
        <table className="w-full text-start text-[14px]">
          <thead className="border-b border-[var(--border)] bg-[var(--raised)]/60 text-[12px] font-medium text-[var(--text-muted)]">
            <tr>
              <th className="px-4 py-3 text-start">درس</th>
              <th className="px-4 py-3 text-start">عنوان جلسه</th>
              <th className="px-4 py-3 text-start">زمان</th>
              <th className="px-4 py-3 text-end">مدت</th>
              <th className="px-4 py-3 text-start">وضعیت</th>
              <th className="px-4 py-3 text-end">عملیات</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {sortedSessions.map((session) => {
              const key = makeSessionKey(session.courseId, session.sessionId);
              const isLive = session.status === 'live';
              const isSoon = !isLive && isSessionStartingSoon(session.startsAtMs, nowMs);
              const remainingMs =
                typeof session.startsAtMs === 'number' ? session.startsAtMs - nowMs : null;
              const isFuture =
                session.status === 'upcoming' &&
                typeof session.startsAtMs === 'number' &&
                session.startsAtMs > nowMs;
              const isAutoJoinAllowed =
                isFuture && canScheduleAutoJoin(session.startsAtMs, nowMs);
              const autoJoin = autoJoinEntries[key];
              const hasActiveAutoJoin =
                autoJoin &&
                (autoJoin.phase === 'waiting' ||
                  autoJoin.phase === 'retrying' ||
                  autoJoin.phase === 'joining');
              const showActionButton =
                Boolean(session.courseId && session.sessionId) &&
                session.status !== 'ended' &&
                (!isFuture || isAutoJoinAllowed || Boolean(hasActiveAutoJoin));
              const isJoining = joiningKey === key;

              const rowClass = isLive
                ? 'bg-[var(--live-class-soft)]'
                : isSoon || autoJoin?.phase === 'waiting' || autoJoin?.phase === 'retrying'
                  ? 'bg-[var(--live-quiz-soft)]'
                  : 'hover:bg-[var(--raised)]/50';

              return (
                <tr key={key} className={`transition-colors ${rowClass}`}>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <div className="font-medium text-[var(--text)]">
                      <bdi>{session.courseName}</bdi>
                    </div>
                    {session.courseCode && (
                      <div className="mt-0.5 text-[12px] text-[var(--text-muted)]">
                        <bdi dir="ltr" className="font-mono tabular-nums">
                          {session.courseCode}
                        </bdi>
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-[var(--text-secondary)]">
                    <div className="flex flex-wrap items-center gap-2">
                      <bdi>{session.title}</bdi>
                      {isSoon && remainingMs !== null && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-[var(--live-quiz-border)] bg-[var(--surface)] px-2 py-0.5 text-[12px] font-medium text-[var(--live-quiz)] tabular-nums">
                          <Clock className="h-3.5 w-3.5" strokeWidth={1.5} />
                          {formatRelativeStartFa(remainingMs)}
                        </span>
                      )}
                    </div>
                    {autoJoin && (
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[12px] text-[var(--live-quiz)] tabular-nums">
                        {autoJoin.phase === 'waiting' && (
                          <span>
                            انتظار برای ورود خودکار:{' '}
                            <bdi dir="ltr" className="font-mono font-medium">
                              {formatCountdownFa(Math.max(0, autoJoin.startsAtMs - nowMs))}
                            </bdi>
                          </span>
                        )}
                        {autoJoin.phase === 'joining' && <span>در حال دریافت لینک</span>}
                        {autoJoin.phase === 'retrying' && <span>{autoJoin.message}</span>}
                        {autoJoin.phase === 'opened' && (
                          <span className="text-[var(--live-class)]">{autoJoin.message}</span>
                        )}
                        {autoJoin.phase === 'error' && (
                          <span className="text-[var(--danger)]">{autoJoin.message}</span>
                        )}
                        {autoJoin.joinUrl && (
                          <a
                            href={autoJoin.joinUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 underline"
                          >
                            <span>باز کردن</span>
                            <ExternalLink className="h-3 w-3" strokeWidth={1.5} />
                          </a>
                        )}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-[13px] text-[var(--text-secondary)] tabular-nums">
                    {session.dateLabel}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-end text-[13px] text-[var(--text-secondary)]">
                    <bdi dir="ltr" className="font-mono tabular-nums">
                      {session.duration}
                    </bdi>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center gap-1.5 text-[13px] ${STATUS_TEXT[session.status]}`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${STATUS_DOT[session.status]}`} />
                      {session.statusLabel}
                    </span>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-end">
                    {showActionButton &&
                      (hasActiveAutoJoin ? (
                        <button
                          type="button"
                          onClick={() => cancelAutoJoin(session.courseId, session.sessionId)}
                          className="inline-flex h-7 items-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 text-[12px] font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--danger-border)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"
                        >
                          <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                          <span>لغو</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleAction(session)}
                          disabled={isJoining}
                          className={`inline-flex h-7 items-center gap-1 rounded-md px-2.5 text-[12px] font-medium transition-colors disabled:opacity-60 ${
                            isLive
                              ? 'bg-[var(--live-class)] text-white hover:opacity-90'
                              : isSoon
                                ? 'bg-[var(--live-quiz)] text-white hover:opacity-90'
                                : 'border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--raised)]'
                          }`}
                        >
                          {isJoining ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.5} />
                          ) : isFuture ? (
                            <Clock className="h-3.5 w-3.5" strokeWidth={1.5} />
                          ) : (
                            <Video className="h-3.5 w-3.5" strokeWidth={1.5} />
                          )}
                          <span>{isFuture ? 'ورود خودکار' : 'ورود'}</span>
                        </button>
                      ))}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

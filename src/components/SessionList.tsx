import type { ClassSession, SessionStatus } from '../types/lms';

interface SessionListProps {
  sessions: ClassSession[];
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

export function SessionList({ sessions }: SessionListProps) {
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
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {sessions.map((session) => (
              <tr
                key={`${session.courseId}-${session.sessionId}`}
                className="transition-colors hover:bg-[var(--raised)]/50"
              >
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
                  <bdi>{session.title}</bdi>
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
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

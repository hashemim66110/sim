import { Calendar, Clock, Hash, Video } from 'lucide-react';
import type { ClassSession, SessionStatus } from '../types/lms';

interface SessionListProps {
  sessions: ClassSession[];
}

const STATUS_STYLES: Record<SessionStatus, string> = {
  live: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900/60',
  upcoming:
    'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900/60',
  ended:
    'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700',
  unknown:
    'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700',
};

export function SessionList({ sessions }: SessionListProps) {
  if (sessions.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center dark:border-slate-700 dark:bg-slate-900">
        <Video className="mx-auto mb-3 h-10 w-10 text-slate-300 dark:text-slate-600" />
        <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
          جلسه‌ای برای نمایش پیدا نشد.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="overflow-x-auto">
        <table className="w-full text-right text-sm">
          <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
            <tr>
              <th className="px-4 py-3">درس</th>
              <th className="px-4 py-3">عنوان جلسه</th>
              <th className="px-4 py-3">زمان برگزاری</th>
              <th className="px-4 py-3">مدت</th>
              <th className="px-4 py-3">وضعیت</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {sessions.map((session) => (
              <tr
                key={`${session.courseId}-${session.sessionId}`}
                className="transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
              >
                <td className="px-4 py-3.5 whitespace-nowrap">
                  <div className="font-semibold text-slate-900 dark:text-white">
                    {session.courseName}
                  </div>
                  {session.courseCode && (
                    <div className="mt-0.5 flex items-center gap-1 text-xs text-slate-400">
                      <Hash className="h-3 w-3" />
                      <span dir="ltr">{session.courseCode}</span>
                    </div>
                  )}
                </td>
                <td className="px-4 py-3.5 text-slate-700 dark:text-slate-300">
                  {session.title}
                </td>
                <td className="px-4 py-3.5 whitespace-nowrap text-slate-600 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-slate-400" />
                    {session.dateLabel}
                  </span>
                </td>
                <td className="px-4 py-3.5 whitespace-nowrap text-slate-600 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1.5" dir="ltr">
                    <Clock className="h-3.5 w-3.5 text-slate-400" />
                    {session.duration}
                  </span>
                </td>
                <td className="px-4 py-3.5 whitespace-nowrap">
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLES[session.status]}`}
                  >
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

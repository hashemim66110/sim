import { useEffect, useState } from 'react';
import { Clock, ExternalLink, Loader2, X } from 'lucide-react';
import { useAutoJoinContext } from '../context/AutoJoinContext';
import type { AutoJoinEntry } from '../hooks/useAutoJoin';
import { formatCountdownFa } from '../utils/jalaliTime';

const EXIT_MS = 300;

export function AutoJoinDock() {
  const { nowMs, entries, cancelAutoJoin } = useAutoJoinContext();
  const list = Object.values(entries);

  const [renderedList, setRenderedList] = useState<AutoJoinEntry[]>(list);
  const [isExiting, setIsExiting] = useState(false);

  useEffect(() => {
    if (list.length > 0) {
      setIsExiting(false);
      setRenderedList(list);
      return;
    }

    if (renderedList.length > 0) {
      setIsExiting(true);
      const timer = window.setTimeout(() => {
        setRenderedList([]);
        setIsExiting(false);
      }, EXIT_MS);
      return () => window.clearTimeout(timer);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entries]);

  if (renderedList.length === 0) return null;

  return (
    <aside
      aria-label="ورود خودکار فعال"
      className={`fixed inset-x-0 bottom-4 z-50 mx-auto max-w-2xl px-4 ${
        isExiting ? 'animate-dock-out' : 'animate-dock-in'
      }`}
    >
      <div className="divide-y divide-[var(--border)] overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] shadow-[0_8px_28px_rgba(0,0,0,0.12)] dark:shadow-[0_8px_28px_rgba(0,0,0,0.45)]">
        {renderedList.map((entry) => {
          const isOpened = entry.phase === 'opened';
          const isError = entry.phase === 'error';
          const isBusy = entry.phase === 'joining' || entry.phase === 'retrying';

          const accentText = isOpened
            ? 'text-[var(--live-class)]'
            : isError
              ? 'text-[var(--danger)]'
              : 'text-[var(--live-quiz)]';

          const dotClass = isOpened
            ? 'bg-[var(--live-class)]'
            : isError
              ? 'bg-[var(--danger)]'
              : 'bg-[var(--live-quiz)]';

          return (
            <div
              key={entry.key}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-[13px]"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                {isBusy ? (
                  <Loader2
                    className={`h-4 w-4 shrink-0 animate-spin ${accentText}`}
                    strokeWidth={1.5}
                  />
                ) : (
                  <span className={`h-2 w-2 shrink-0 rounded-full ${dotClass}`} />
                )}

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="max-w-[260px] truncate font-medium text-[var(--text)] sm:max-w-xs">
                      <bdi>{entry.title}</bdi>
                    </span>
                    <span className={`inline-flex items-center gap-1 tabular-nums ${accentText}`}>
                      {entry.phase === 'waiting' && (
                        <>
                          <Clock className="h-3.5 w-3.5" strokeWidth={1.5} />
                          <bdi dir="ltr" className="font-mono font-medium">
                            {formatCountdownFa(Math.max(0, entry.startsAtMs - nowMs))}
                          </bdi>
                        </>
                      )}
                      {entry.phase === 'joining' && <span>در حال دریافت لینک</span>}
                      {entry.phase === 'retrying' && <span>تلاش مجدد برای ورود</span>}
                      {entry.phase === 'opened' && <span>لینک کلاس باز شد</span>}
                      {entry.phase === 'error' && <span>{entry.message || 'خطا در ورود'}</span>}
                    </span>
                  </div>
                  {entry.phase === 'waiting' && (
                    <p className="text-[12px] text-[var(--text-muted)]">
                      ورود خودکار فعال است — تا زمان شروع این تب را باز نگه دارید
                    </p>
                  )}
                  {entry.phase === 'retrying' && entry.message && (
                    <p className="text-[12px] text-[var(--text-muted)]">{entry.message}</p>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {entry.joinUrl && (
                  <a
                    href={entry.joinUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-7 items-center gap-1 rounded-md bg-[var(--live-class)] px-2.5 text-[12px] font-medium text-white transition-opacity hover:opacity-90"
                  >
                    <span>باز کردن کلاس</span>
                    <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </a>
                )}

                <button
                  type="button"
                  onClick={() => cancelAutoJoin(entry.courseId, entry.sessionId)}
                  aria-label={isOpened || isError ? 'بستن' : 'لغو ورود خودکار'}
                  className="inline-flex h-7 items-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--raised)] px-2 text-[12px] font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--danger-border)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"
                >
                  <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>{isOpened || isError ? 'بستن' : 'لغو'}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
}

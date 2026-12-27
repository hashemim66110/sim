import { useCallback, useEffect, useRef, useState } from 'react';
import { joinSession } from '../services/lmsApi';

export type AutoJoinPhase = 'waiting' | 'joining' | 'retrying' | 'opened' | 'error';

export interface AutoJoinEntry {
  key: string;
  courseId: string;
  sessionId: string;
  title: string;
  startsAtMs: number;
  phase: AutoJoinPhase;
  attempt: number;
  joinUrl?: string;
  popupBlocked?: boolean;
  message?: string;
}

const MAX_RETRY_ATTEMPTS = 30; // ~5 minutes at 10s interval
const RETRY_INTERVAL_MS = 10_000;

export function makeSessionKey(courseId: string, sessionId: string): string {
  return `${courseId}:${sessionId}`;
}

export function useAutoJoin() {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [entries, setEntries] = useState<Record<string, AutoJoinEntry>>({});
  const timersRef = useRef<Map<string, number>>(new Map());
  const entriesRef = useRef<Record<string, AutoJoinEntry>>({});

  entriesRef.current = entries;

  const clearTimer = useCallback((key: string) => {
    const id = timersRef.current.get(key);
    if (typeof id === 'number') {
      window.clearTimeout(id);
      timersRef.current.delete(key);
    }
  }, []);

  // Tick every second for crisp countdown display
  useEffect(() => {
    const interval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  // Cleanup all scheduled timers on unmount
  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      timers.clear();
    };
  }, []);

  const attemptJoin = useCallback(
    async (key: string) => {
      const entry = entriesRef.current[key];
      if (!entry) return;

      const nextAttempt = entry.attempt + 1;
      setEntries((prev) => ({
        ...prev,
        [key]: {
          ...entry,
          phase: 'joining',
          attempt: nextAttempt,
          message: undefined,
        },
      }));

      try {
        const url = await joinSession(entry.courseId, entry.sessionId);
        clearTimer(key);

        // Try opening in a new tab first; if the browser blocks the async popup,
        // navigate the current tab directly (never blocked by popup blockers).
        const popup = window.open(url, '_blank', 'noopener,noreferrer');
        const wasBlocked = !popup || popup.closed || typeof popup.closed === 'undefined';

        setEntries((prev) => ({
          ...prev,
          [key]: {
            ...entry,
            phase: 'opened',
            attempt: nextAttempt,
            joinUrl: url,
            popupBlocked: wasBlocked,
            message: wasBlocked
              ? 'مرورگر پنجره جدید را مسدود کرد؛ در حال انتقال به کلاس'
              : 'لینک کلاس باز شد',
          },
        }));

        if (wasBlocked) {
          window.location.assign(url);
        }
      } catch (err) {
        const errorText = err instanceof Error ? err.message : 'مشکل در ورود به جلسه';
        const isNotStartedYet =
          errorText.includes('هنوز شروع نشده') || errorText.includes('شروع نشده');

        if (isNotStartedYet && nextAttempt < MAX_RETRY_ATTEMPTS) {
          setEntries((prev) => ({
            ...prev,
            [key]: {
              ...entry,
              phase: 'retrying',
              attempt: nextAttempt,
              message: 'سرور هنوز کلاس را باز نکرده؛ تلاش مجدد تا ۱۰ ثانیه دیگر',
            },
          }));
          const timerId = window.setTimeout(() => {
            void attemptJoin(key);
          }, RETRY_INTERVAL_MS);
          timersRef.current.set(key, timerId);
        } else {
          clearTimer(key);
          setEntries((prev) => ({
            ...prev,
            [key]: {
              ...entry,
              phase: 'error',
              attempt: nextAttempt,
              message: errorText,
            },
          }));
        }
      }
    },
    [clearTimer]
  );

  const scheduleAutoJoin = useCallback(
    (courseId: string, sessionId: string, title: string, startsAtMs: number) => {
      const key = makeSessionKey(courseId, sessionId);
      clearTimer(key);

      const delay = Math.max(0, startsAtMs - Date.now());
      const newEntry: AutoJoinEntry = {
        key,
        courseId,
        sessionId,
        title,
        startsAtMs,
        phase: delay === 0 ? 'joining' : 'waiting',
        attempt: 0,
      };

      setEntries((prev) => ({ ...prev, [key]: newEntry }));
      entriesRef.current = { ...entriesRef.current, [key]: newEntry };

      if (delay === 0) {
        void attemptJoin(key);
        return;
      }

      // Cap setTimeout at 2^31 - 1 ms just in case a session is far in the future
      const safeDelay = Math.min(delay, 2_147_483_647);
      const timerId = window.setTimeout(() => {
        if (Date.now() < startsAtMs) {
          scheduleAutoJoin(courseId, sessionId, title, startsAtMs);
          return;
        }
        void attemptJoin(key);
      }, safeDelay);
      timersRef.current.set(key, timerId);
    },
    [attemptJoin, clearTimer]
  );

  const cancelAutoJoin = useCallback(
    (courseId: string, sessionId: string) => {
      const key = makeSessionKey(courseId, sessionId);
      clearTimer(key);
      setEntries((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    },
    [clearTimer]
  );

  return {
    nowMs,
    entries,
    scheduleAutoJoin,
    cancelAutoJoin,
  };
}

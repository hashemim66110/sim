import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  BookOpen,
  ClipboardCheck,
  Clock,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  Paperclip,
  Send,
  Video,
  X,
} from 'lucide-react';
import { useAutoJoinContext } from '../context/AutoJoinContext';
import { makeSessionKey } from '../hooks/useAutoJoin';
import {
  AuthError,
  getCourseChats,
  getCourseDetail,
  joinSession,
  postCourseChat,
} from '../services/lmsApi';
import type {
  Course,
  CourseChatMessage,
  CourseDetail,
  CourseDetailItem,
  CourseItemType,
} from '../types/lms';
import { getCourseBarColor } from '../utils/courseTheme';
import { formatFaNumber } from '../utils/format';
import {
  formatCountdownFa,
  formatRelativeStartFa,
  isSessionStartingSoon,
} from '../utils/jalaliTime';
import { lmsCache } from '../utils/lmsCache';
import { Navbar } from './Navbar';
import { PullToRefresh } from './PullToRefresh';

type DetailTab = 'all' | CourseItemType | 'chat';

interface CourseDetailPageProps {
  course: Course;
  termId?: string | null;
  studentName: string;
  isDark: boolean;
  onToggleTheme: () => void;
  onBack: () => void;
  onLogout: () => void;
  onSessionExpired: () => void;
}

function buildSeededDetail(course: Course, termId?: string | null): CourseDetail | null {
  const cached = lmsCache.getCourseDetail(course.id);
  if (cached) return cached;

  const seededItems: CourseDetailItem[] = [];
  const sessions = lmsCache.getSessions(termId)?.sessions ?? [];
  const quizzes = lmsCache.getQuizzes(termId)?.quizzes ?? [];

  sessions
    .filter((s) => s.courseId === course.id)
    .forEach((s, idx) => {
      seededItems.push({
        id: s.sessionId,
        order: idx,
        type: 'session',
        title: s.title,
        dateLabel: s.dateLabel,
        duration: s.duration,
        statusLabel: s.statusLabel,
        status: s.status,
        startsAtMs: s.startsAtMs,
      });
    });

  quizzes
    .filter((q) => q.courseId === course.id)
    .forEach((q, idx) => {
      seededItems.push({
        id: q.quizId,
        order: idx,
        type: 'quiz',
        title: q.title,
        url: q.url,
        dateLabel: q.dateLabel,
        duration: q.duration,
        statusLabel: q.statusLabel,
        status: q.status,
      });
    });

  if (seededItems.length === 0) return null;

  return {
    courseId: course.id,
    title: course.title,
    code: course.code,
    items: seededItems,
  };
}

const ITEM_META: Record<CourseItemType, { label: string; icon: typeof Video }> = {
  session: { label: 'جلسه', icon: Video },
  quiz: { label: 'آزمون', icon: ClipboardCheck },
  homework: { label: 'تمرین', icon: BookOpen },
  file: { label: 'فایل', icon: FileText },
};

export function CourseDetailPage({
  course,
  termId,
  studentName,
  isDark,
  onToggleTheme,
  onBack,
  onLogout,
  onSessionExpired,
}: CourseDetailPageProps) {
  const [detail, setDetail] = useState<CourseDetail | null>(() =>
    buildSeededDetail(course, termId)
  );
  const [isLoading, setIsLoading] = useState<boolean>(
    () => !buildSeededDetail(course, termId)
  );
  const [isRevalidating, setIsRevalidating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<DetailTab>('all');

  const [joiningSessionId, setJoiningSessionId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const { nowMs, entries: autoJoinEntries, scheduleAutoJoin, cancelAutoJoin } =
    useAutoJoinContext();

  const [chats, setChats] = useState<CourseChatMessage[]>(
    () => lmsCache.getCourseChats(course.id) ?? []
  );
  const [chatLoaded, setChatLoaded] = useState(false);
  const [isLoadingChats, setIsLoadingChats] = useState(false);
  const [chatMessage, setChatMessage] = useState('');
  const [chatFile, setChatFile] = useState<File | null>(null);
  const [isSendingChat, setIsSendingChat] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const barColor = getCourseBarColor(course.id);

  const loadDetail = useCallback(async () => {
    const hasExisting = Boolean(detail);
    if (hasExisting) {
      setIsRevalidating(true);
    } else {
      setIsLoading(true);
    }
    setError(null);
    try {
      const data = await getCourseDetail(course.id);
      lmsCache.setCourseDetail(course.id, data);
      setDetail(data);
    } catch (err) {
      if (err instanceof AuthError) {
        onSessionExpired();
        return;
      }
      if (!hasExisting) {
        setError(err instanceof Error ? err.message : 'خطا در دریافت جزئیات درس');
      }
    } finally {
      setIsLoading(false);
      setIsRevalidating(false);
    }
  }, [course.id, detail, onSessionExpired]);

  const loadChats = useCallback(async () => {
    const hasCached = Boolean(lmsCache.getCourseChats(course.id));
    if (!hasCached) setIsLoadingChats(true);
    setChatError(null);
    try {
      const data = await getCourseChats(course.id);
      lmsCache.setCourseChats(course.id, data);
      setChats(data);
      setChatLoaded(true);
    } catch (err) {
      if (!hasCached) {
        setChatError(err instanceof Error ? err.message : 'خطا در دریافت پیام‌ها');
      }
    } finally {
      setIsLoadingChats(false);
    }
  }, [course.id]);

  useEffect(() => {
    void loadDetail();
    // Only run when switching course
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [course.id]);

  useEffect(() => {
    if (activeTab === 'chat' && !chatLoaded) {
      void loadChats();
    }
  }, [activeTab, chatLoaded, loadChats]);

  const handleJoinSession = async (item: CourseDetailItem) => {
    setActionError(null);

    const isFutureSession =
      item.status === 'upcoming' &&
      typeof item.startsAtMs === 'number' &&
      item.startsAtMs > Date.now();

    if (isFutureSession && typeof item.startsAtMs === 'number') {
      scheduleAutoJoin(course.id, item.id, item.title, item.startsAtMs);
      return;
    }

    setJoiningSessionId(item.id);
    try {
      const url = await joinSession(course.id, item.id);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'مشکل در ورود به جلسه');
    } finally {
      setJoiningSessionId(null);
    }
  };

  const handleSendChat = async (e: FormEvent) => {
    e.preventDefault();
    if (!chatMessage.trim()) {
      setChatError('متن پیام را وارد کنید');
      return;
    }

    setIsSendingChat(true);
    setChatError(null);
    try {
      await postCourseChat(course.id, chatMessage.trim(), chatFile ?? undefined);
      setChatMessage('');
      setChatFile(null);
      await loadChats();
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'خطا در ارسال پیام');
    } finally {
      setIsSendingChat(false);
    }
  };

  const counts = useMemo(() => {
    const items = detail?.items ?? [];
    return {
      all: items.length,
      session: items.filter((i) => i.type === 'session').length,
      quiz: items.filter((i) => i.type === 'quiz').length,
      homework: items.filter((i) => i.type === 'homework').length,
      file: items.filter((i) => i.type === 'file').length,
    };
  }, [detail]);

  const visibleItems = useMemo(() => {
    const items = detail?.items ?? [];
    const filtered =
      activeTab === 'all' || activeTab === 'chat'
        ? items
        : items.filter((item) => item.type === activeTab);

    return [...filtered].sort((a, b) => {
      const score = (item: CourseDetailItem): number => {
        if (item.type !== 'session') return 0;
        if (item.status === 'live') return 4;
        if (isSessionStartingSoon(item.startsAtMs, nowMs)) return 3;
        if (autoJoinEntries[makeSessionKey(course.id, item.id)]) return 2;
        return 0;
      };
      return score(b) - score(a);
    });
  }, [activeTab, autoJoinEntries, course.id, detail, nowMs]);

  const renderItem = (item: CourseDetailItem) => {
    const meta = ITEM_META[item.type];
    const Icon = meta.icon;
    const isJoining = joiningSessionId === item.id;
    const isLive = item.status === 'live';
    const isSoon =
      item.type === 'session' && !isLive && isSessionStartingSoon(item.startsAtMs, nowMs);
    const remainingMs =
      typeof item.startsAtMs === 'number' ? item.startsAtMs - nowMs : null;
    const autoJoin =
      item.type === 'session'
        ? autoJoinEntries[makeSessionKey(course.id, item.id)]
        : undefined;
    const isFutureSession =
      item.type === 'session' &&
      item.status === 'upcoming' &&
      typeof item.startsAtMs === 'number' &&
      item.startsAtMs > nowMs;

    const rowSurfaceClass = isLive
      ? 'bg-[var(--live-class-soft)]'
      : isSoon || autoJoin?.phase === 'waiting' || autoJoin?.phase === 'retrying'
        ? 'bg-[var(--live-quiz-soft)]'
        : 'hover:bg-[var(--raised)]/40';

    return (
      <div
        key={`${item.type}-${item.id}`}
        className={`flex flex-col gap-3 px-4 py-4 transition-colors sm:px-5 ${rowSurfaceClass}`}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <div
              className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
                isLive
                  ? 'border-[var(--live-class-border)] bg-[var(--surface)] text-[var(--live-class)]'
                  : isSoon
                    ? 'border-[var(--live-quiz-border)] bg-[var(--surface)] text-[var(--live-quiz)]'
                    : 'border-[var(--border)] bg-[var(--raised)] text-[var(--text-muted)]'
              }`}
            >
              <Icon className="h-4 w-4" strokeWidth={1.5} />
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-[15px] font-medium text-[var(--text)]">
                  <bdi>{item.title}</bdi>
                </h3>
                {isSoon && remainingMs !== null && (
                  <span className="inline-flex items-center gap-1 rounded-md border border-[var(--live-quiz-border)] bg-[var(--surface)] px-2 py-0.5 text-[12px] font-medium text-[var(--live-quiz)] tabular-nums">
                    <Clock className="h-3.5 w-3.5" strokeWidth={1.5} />
                    {formatRelativeStartFa(remainingMs)}
                  </span>
                )}
              </div>

              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-[var(--text-secondary)]">
                <span className="text-[var(--text-muted)]">{meta.label}</span>

                {item.fileExt && (
                  <>
                    <span aria-hidden="true" className="text-[var(--border-strong)]">
                      ·
                    </span>
                    <bdi dir="ltr" className="font-mono text-[12px] text-[var(--text-muted)]">
                      {item.fileExt}
                    </bdi>
                  </>
                )}

                {item.fileSize && (
                  <>
                    <span aria-hidden="true" className="text-[var(--border-strong)]">
                      ·
                    </span>
                    <bdi dir="ltr" className="font-mono text-[12px] tabular-nums">
                      {item.fileSize}
                    </bdi>
                  </>
                )}

                {item.dateLabel && (
                  <>
                    <span aria-hidden="true" className="text-[var(--border-strong)]">
                      ·
                    </span>
                    <span className="tabular-nums">{item.dateLabel}</span>
                  </>
                )}

                {item.duration && (
                  <>
                    <span aria-hidden="true" className="text-[var(--border-strong)]">
                      ·
                    </span>
                    <bdi dir="ltr" className="font-mono text-[12px] tabular-nums">
                      {item.duration}
                    </bdi>
                  </>
                )}

                {item.submissionStatus && (
                  <>
                    <span aria-hidden="true" className="text-[var(--border-strong)]">
                      ·
                    </span>
                    <span>{item.submissionStatus}</span>
                  </>
                )}

                {item.gradeStatus && (
                  <>
                    <span aria-hidden="true" className="text-[var(--border-strong)]">
                      ·
                    </span>
                    <span>نمره: {item.gradeStatus}</span>
                  </>
                )}

                {item.statusLabel && item.type !== 'file' && (
                  <>
                    <span aria-hidden="true" className="text-[var(--border-strong)]">
                      ·
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 ${
                        isLive
                          ? 'font-medium text-[var(--live-class)]'
                          : isSoon || item.status === 'upcoming'
                            ? 'text-[var(--live-quiz)]'
                            : 'text-[var(--text-muted)]'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          isLive
                            ? 'bg-[var(--live-class)]'
                            : isSoon || item.status === 'upcoming'
                              ? 'bg-[var(--live-quiz)]'
                              : 'bg-[var(--text-muted)]/50'
                        }`}
                      />
                      {item.statusLabel}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:ms-3">
            {item.type === 'session' &&
              (autoJoin &&
              (autoJoin.phase === 'waiting' ||
                autoJoin.phase === 'retrying' ||
                autoJoin.phase === 'joining') ? (
                <button
                  type="button"
                  onClick={() => cancelAutoJoin(course.id, item.id)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[13px] font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--danger-border)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"
                >
                  <X className="h-4 w-4" strokeWidth={1.5} />
                  <span>لغو ورود خودکار</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleJoinSession(item)}
                  disabled={isJoining}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[13px] font-medium transition-colors active:scale-[0.98] disabled:opacity-60 ${
                    isLive
                      ? 'bg-[var(--live-class)] text-white hover:opacity-90'
                      : isSoon
                        ? 'bg-[var(--live-quiz)] text-white hover:opacity-90'
                        : 'border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--raised)]'
                  }`}
                >
                  {isJoining ? (
                    <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
                  ) : isFutureSession ? (
                    <Clock className="h-4 w-4" strokeWidth={1.5} />
                  ) : (
                    <Video className="h-4 w-4" strokeWidth={1.5} />
                  )}
                  <span>{isFutureSession ? 'ورود خودکار' : 'ورود'}</span>
                </button>
              ))}

            {item.type === 'file' && item.url && (
              <a
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[13px] font-medium text-[var(--text)] transition-colors hover:bg-[var(--raised)]"
              >
                <Download className="h-4 w-4" strokeWidth={1.5} />
                <span>دانلود</span>
              </a>
            )}

            {(item.type === 'quiz' || item.type === 'homework') && item.url && (
              <a
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[13px] font-medium text-[var(--text)] transition-colors hover:bg-[var(--raised)]"
              >
                <ExternalLink className="h-4 w-4" strokeWidth={1.5} />
                <span>مشاهده</span>
              </a>
            )}
          </div>
        </div>

        {/* Auto-join inline status bar */}
        {autoJoin && (
          <div
            className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-[13px] ${
              autoJoin.phase === 'opened'
                ? 'border-[var(--live-class-border)] bg-[var(--surface)] text-[var(--live-class)]'
                : autoJoin.phase === 'error'
                  ? 'border-[var(--danger-border)] bg-[var(--danger-soft)] text-[var(--danger)]'
                  : 'border-[var(--live-quiz-border)] bg-[var(--surface)] text-[var(--live-quiz)]'
            }`}
          >
            <div className="flex items-center gap-2">
              {(autoJoin.phase === 'joining' || autoJoin.phase === 'retrying') && (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin" strokeWidth={1.5} />
              )}
              {autoJoin.phase === 'waiting' && (
                <span className="tabular-nums">
                  ورود خودکار فعال است —{' '}
                  <bdi dir="ltr" className="font-mono font-medium">
                    {formatCountdownFa(Math.max(0, autoJoin.startsAtMs - nowMs))}
                  </bdi>{' '}
                  تا شروع کلاس (این تب را باز نگه دارید)
                </span>
              )}
              {autoJoin.phase === 'joining' && <span>در حال دریافت لینک ورود از سرور</span>}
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
                <span>باز کردن لینک کلاس</span>
                <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} />
              </a>
            )}
          </div>
        )}
      </div>
    );
  };

  const tabs: Array<{ id: DetailTab; label: string; count?: number }> = [
    { id: 'all', label: 'همه', count: counts.all },
    { id: 'session', label: 'جلسات', count: counts.session },
    { id: 'quiz', label: 'آزمون‌ها', count: counts.quiz },
    { id: 'homework', label: 'تکالیف', count: counts.homework },
    { id: 'file', label: 'فایل‌ها', count: counts.file },
    { id: 'chat', label: 'گفتگو با استاد' },
  ];

  return (
    <div className="min-h-screen bg-[var(--bg)]">
      <Navbar
        studentName={studentName}
        isDark={isDark}
        onToggleTheme={onToggleTheme}
        onLogout={onLogout}
        onBack={onBack}
      />

      <PullToRefresh
        onRefresh={() => (activeTab === 'chat' ? loadChats() : loadDetail())}
        isRefreshing={isLoading || isRevalidating || isLoadingChats}
      >
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {/* Wide Hero Header sharing viewTransitionName with CourseCard */}
        <section
          style={{ viewTransitionName: `course-hero-${course.id}` }}
          className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]"
        >
          <div className={`h-2 w-full ${barColor}`} />

          <div className="flex flex-col gap-6 p-6 sm:flex-row sm:items-end sm:justify-between sm:p-8">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-[13px] text-[var(--text-muted)]">
                {(course.code || detail?.code) && (
                  <bdi dir="ltr" className="font-mono tabular-nums text-[var(--text-secondary)]">
                    {course.code || detail?.code}
                  </bdi>
                )}
                {(course.code || detail?.code) && <span aria-hidden="true">·</span>}
                <span>{course.type}</span>
              </div>

              <h1 className="mt-2 text-[24px] font-medium text-[var(--text)] sm:text-[28px]">
                <bdi>{detail?.title || course.title}</bdi>
              </h1>

              <p className="mt-2 flex flex-wrap items-center gap-2 text-[14px] text-[var(--text-secondary)]">
                <span>
                  استاد: <bdi>{course.instructor}</bdi>
                </span>
                {isRevalidating && (
                  <>
                    <span aria-hidden="true" className="text-[var(--border-strong)]">
                      ·
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-[12px] text-[var(--text-muted)]">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.5} />
                      <span>در حال همگام‌سازی</span>
                    </span>
                  </>
                )}
              </p>
            </div>

            <dl className="grid grid-cols-4 gap-4 border-t border-[var(--border)] pt-4 sm:gap-6 sm:border-t-0 sm:pt-0">
              {[
                { label: 'جلسه', value: counts.session },
                { label: 'آزمون', value: counts.quiz },
                { label: 'تمرین', value: counts.homework },
                { label: 'فایل', value: counts.file },
              ].map((stat) => (
                <div key={stat.label} className="text-start">
                  <dd className="text-[20px] font-medium text-[var(--text)] tabular-nums">
                    {formatFaNumber(stat.value)}
                  </dd>
                  <dt className="text-[12px] text-[var(--text-muted)]">{stat.label}</dt>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* Underline tabs */}
        <nav
          aria-label="بخش‌های درس"
          className="mt-6 flex gap-6 overflow-x-auto border-b border-[var(--border)]"
        >
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`relative -mb-px flex shrink-0 items-center gap-1.5 pb-3 text-[14px] font-medium transition-colors ${
                activeTab === tab.id
                  ? 'border-b-2 border-[var(--text)] text-[var(--text)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
              }`}
            >
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && (
                <span className="text-[12px] text-[var(--text-muted)] tabular-nums">
                  {formatFaNumber(tab.count)}
                </span>
              )}
            </button>
          ))}
        </nav>

        {/* Action error */}
        {actionError && (
          <div
            role="alert"
            className="mt-5 flex items-center gap-2 rounded-lg border border-[var(--danger-border)] bg-[var(--danger-soft)] px-4 py-3 text-[13px] text-[var(--danger)]"
          >
            <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={1.5} />
            <span>{actionError}</span>
          </div>
        )}

        {/* Body */}
        <div className="mt-6">
          {activeTab === 'chat' ? (
            <section className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)]">
              <div className="max-h-[420px] min-h-[220px] space-y-3 overflow-y-auto p-5">
                {isLoadingChats ? (
                  <div className="flex flex-col items-center justify-center py-12 text-[var(--text-muted)]">
                    <Loader2 className="h-5 w-5 animate-spin" strokeWidth={1.5} />
                    <span className="mt-2 text-[13px]">در حال دریافت پیام‌ها</span>
                  </div>
                ) : chats.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-12 text-center">
                    <p className="text-[14px] text-[var(--text-secondary)]">
                      هنوز پیامی ثبت نشده است
                    </p>
                  </div>
                ) : (
                  chats.map((msg) => (
                    <div
                      key={msg.id}
                      className={`max-w-xl rounded-xl px-4 py-3 text-[14px] ${
                        msg.isMine
                          ? 'ms-auto border border-[var(--border)] bg-[var(--raised)] text-[var(--text)]'
                          : 'me-auto border border-[var(--border)] bg-[var(--surface)] text-[var(--text)]'
                      }`}
                    >
                      <div className="mb-1 text-[12px] font-medium text-[var(--text-muted)]">
                        {msg.author}
                      </div>
                      <p className="whitespace-pre-wrap leading-relaxed">
                        <bdi>{msg.text}</bdi>
                      </p>
                      {msg.fileUrl && (
                        <a
                          href={msg.fileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-2 inline-flex items-center gap-1.5 text-[13px] text-[var(--accent)] hover:underline dark:text-blue-400"
                        >
                          <Paperclip className="h-4 w-4" strokeWidth={1.5} />
                          <span>{msg.fileName}</span>
                        </a>
                      )}
                    </div>
                  ))
                )}
              </div>

              <form
                onSubmit={handleSendChat}
                className="border-t border-[var(--border)] bg-[var(--raised)]/50 p-4"
              >
                {chatError && (
                  <div
                    role="alert"
                    className="mb-3 flex items-center gap-2 rounded-lg border border-[var(--danger-border)] bg-[var(--danger-soft)] px-3 py-2 text-[13px] text-[var(--danger)]"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                    <span>{chatError}</span>
                  </div>
                )}

                <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                  <textarea
                    rows={2}
                    value={chatMessage}
                    onChange={(e) => setChatMessage(e.target.value)}
                    placeholder="متن پیام"
                    disabled={isSendingChat}
                    className="flex-1 resize-none rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2.5 text-[14px] text-[var(--text)] outline-none transition-colors placeholder:text-[var(--text-muted)] focus:border-[var(--accent)]"
                  />
                  <div className="flex items-center gap-2">
                    <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[13px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--raised)] hover:text-[var(--text)]">
                      <Paperclip className="h-4 w-4" strokeWidth={1.5} />
                      <span className="max-w-[120px] truncate">
                        {chatFile ? chatFile.name : 'پیوست'}
                      </span>
                      <input
                        type="file"
                        className="sr-only"
                        onChange={(e) => setChatFile(e.target.files?.[0] ?? null)}
                      />
                    </label>
                    <button
                      type="submit"
                      disabled={isSendingChat}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 text-[13px] font-medium text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-hover)] active:scale-[0.98] disabled:opacity-60"
                    >
                      {isSendingChat ? (
                        <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
                      ) : (
                        <Send className="h-4 w-4 -scale-x-100" strokeWidth={1.5} />
                      )}
                      <span>ارسال</span>
                    </button>
                  </div>
                </div>
              </form>
            </section>
          ) : isLoading ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] py-20">
              <Loader2
                className="h-5 w-5 animate-spin text-[var(--text-muted)]"
                strokeWidth={1.5}
              />
              <p className="mt-3 text-[13px] text-[var(--text-secondary)]">
                در حال دریافت جزئیات درس
              </p>
            </div>
          ) : error ? (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-soft)] px-4 py-4 text-[13px] text-[var(--danger)]"
            >
              <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={1.5} />
              <span>{error}</span>
            </div>
          ) : visibleItems.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--surface)] px-6 py-16 text-center">
              <p className="text-[14px] text-[var(--text-secondary)]">
                موردی در این بخش ثبت نشده است
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[var(--border)] overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)]">
              {visibleItems.map(renderItem)}
            </div>
          )}
        </div>
      </main>
      </PullToRefresh>
    </div>
  );
}

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Calendar,
  ClipboardCheck,
  Clock,
  Download,
  ExternalLink,
  FileText,
  Hash,
  Loader2,
  MessageSquare,
  Paperclip,
  Send,
  User,
  Video,
} from 'lucide-react';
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
import { getCourseGradient } from '../utils/courseTheme';
import { Navbar } from './Navbar';

type DetailTab = 'all' | CourseItemType | 'chat';

interface CourseDetailPageProps {
  course: Course;
  studentName: string;
  isDark: boolean;
  onToggleTheme: () => void;
  onBack: () => void;
  onLogout: () => void;
  onSessionExpired: () => void;
}

const ITEM_META: Record<
  CourseItemType,
  { label: string; badgeClass: string; icon: typeof Video }
> = {
  session: {
    label: 'جلسه',
    badgeClass:
      'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-900/60',
    icon: Video,
  },
  quiz: {
    label: 'آزمون',
    badgeClass:
      'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/50 dark:text-violet-300 dark:border-violet-900/60',
    icon: ClipboardCheck,
  },
  homework: {
    label: 'تمرین',
    badgeClass:
      'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900/60',
    icon: BookOpen,
  },
  file: {
    label: 'فایل',
    badgeClass:
      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900/60',
    icon: FileText,
  },
};

export function CourseDetailPage({
  course,
  studentName,
  isDark,
  onToggleTheme,
  onBack,
  onLogout,
  onSessionExpired,
}: CourseDetailPageProps) {
  const [detail, setDetail] = useState<CourseDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<DetailTab>('all');

  const [joiningSessionId, setJoiningSessionId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Chat state
  const [chats, setChats] = useState<CourseChatMessage[]>([]);
  const [chatLoaded, setChatLoaded] = useState(false);
  const [isLoadingChats, setIsLoadingChats] = useState(false);
  const [chatMessage, setChatMessage] = useState('');
  const [chatFile, setChatFile] = useState<File | null>(null);
  const [isSendingChat, setIsSendingChat] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const gradient = getCourseGradient(course.id);

  const loadDetail = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await getCourseDetail(course.id);
      setDetail(data);
    } catch (err) {
      if (err instanceof AuthError) {
        onSessionExpired();
        return;
      }
      setError(err instanceof Error ? err.message : 'خطا در دریافت جزئیات درس.');
    } finally {
      setIsLoading(false);
    }
  }, [course.id, onSessionExpired]);

  const loadChats = useCallback(async () => {
    setIsLoadingChats(true);
    setChatError(null);
    try {
      const data = await getCourseChats(course.id);
      setChats(data);
      setChatLoaded(true);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'خطا در دریافت گفتگوها.');
    } finally {
      setIsLoadingChats(false);
    }
  }, [course.id]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  useEffect(() => {
    if (activeTab === 'chat' && !chatLoaded) {
      void loadChats();
    }
  }, [activeTab, chatLoaded, loadChats]);

  const handleJoinSession = async (sessionId: string) => {
    setActionError(null);
    setJoiningSessionId(sessionId);
    try {
      const url = await joinSession(course.id, sessionId);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'مشکل در ورود به جلسه.');
    } finally {
      setJoiningSessionId(null);
    }
  };

  const handleSendChat = async (e: FormEvent) => {
    e.preventDefault();
    if (!chatMessage.trim()) {
      setChatError('متن پیام باید حداقل ۱ کاراکتر باشد.');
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
      setChatError(err instanceof Error ? err.message : 'خطا در ارسال پیام.');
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
    if (activeTab === 'all' || activeTab === 'chat') return items;
    return items.filter((item) => item.type === activeTab);
  }, [activeTab, detail]);

  const renderItem = (item: CourseDetailItem) => {
    const meta = ITEM_META[item.type];
    const Icon = meta.icon;
    const isJoining = joiningSessionId === item.id;

    return (
      <div
        key={`${item.type}-${item.id}`}
        className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition hover:border-slate-300 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
      >
        <div className="flex min-w-0 items-start gap-3">
          <div
            className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${meta.badgeClass}`}
          >
            <Icon className="h-4 w-4" />
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${meta.badgeClass}`}
              >
                {meta.label}
              </span>
              {item.fileExt && (
                <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-mono font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {item.fileExt}
                </span>
              )}
              {item.statusLabel && item.type !== 'file' && (
                <span
                  className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium ${
                    item.status === 'live'
                      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : item.status === 'upcoming'
                        ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                        : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                  }`}
                >
                  {item.statusLabel}
                </span>
              )}
            </div>

            <h4 className="mt-1.5 text-sm font-bold text-slate-900 sm:text-base dark:text-white">
              {item.title}
            </h4>

            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
              {item.dateLabel && (
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" />
                  {item.dateLabel}
                </span>
              )}
              {item.duration && (
                <span className="inline-flex items-center gap-1" dir="ltr">
                  <Clock className="h-3.5 w-3.5" />
                  {item.duration}
                </span>
              )}
              {item.fileSize && <span>حجم: {item.fileSize}</span>}
              {item.submissionStatus && (
                <span className="rounded bg-slate-100 px-1.5 py-0.5 dark:bg-slate-800">
                  {item.submissionStatus}
                </span>
              )}
              {item.gradeStatus && (
                <span className="rounded bg-slate-100 px-1.5 py-0.5 dark:bg-slate-800">
                  نمره: {item.gradeStatus}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:mr-2">
          {item.type === 'session' && (
            <button
              type="button"
              onClick={() => void handleJoinSession(item.id)}
              disabled={isJoining}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition disabled:opacity-60 ${
                item.status === 'live'
                  ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/25 hover:bg-emerald-700'
                  : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {isJoining ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Video className="h-3.5 w-3.5" />
              )}
              <span>پیوستن به جلسه</span>
            </button>
          )}

          {item.type === 'file' && item.url && (
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm shadow-emerald-600/20 transition hover:bg-emerald-700"
            >
              <Download className="h-3.5 w-3.5" />
              <span>دانلود فایل</span>
            </a>
          )}

          {(item.type === 'quiz' || item.type === 'homework') && item.url && (
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>مشاهده در سمیاد</span>
            </a>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <Navbar
        studentName={studentName}
        isDark={isDark}
        isRefreshing={isLoading || isLoadingChats}
        onToggleTheme={onToggleTheme}
        onRefresh={() => void (activeTab === 'chat' ? loadChats() : loadDetail())}
        onLogout={onLogout}
        onBack={onBack}
      />

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        {/* Hero Header matching CourseCard */}
        <section
          style={{ viewTransitionName: `course-hero-${course.id}` }}
          className={`relative overflow-hidden rounded-3xl bg-gradient-to-l ${gradient} p-6 text-white shadow-lg shadow-slate-900/10 sm:p-8`}
        >
          <div className="pointer-events-none absolute -left-16 -top-16 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-20 right-10 h-48 w-48 rounded-full bg-black/10 blur-2xl" />

          <div className="relative z-10 flex flex-col gap-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3.5 py-2 text-sm font-medium text-white backdrop-blur-sm transition hover:bg-white/25"
              >
                <ArrowRight className="h-4 w-4" />
                <span>بازگشت به دروس</span>
              </button>

              <div className="flex items-center gap-2">
                <span className="inline-flex items-center rounded-xl bg-white/20 px-3 py-1 text-xs font-medium backdrop-blur-sm">
                  {course.type}
                </span>
                {(course.code || detail?.code) && (
                  <span className="inline-flex items-center gap-1 rounded-xl bg-black/15 px-3 py-1 text-xs font-medium backdrop-blur-sm">
                    <Hash className="h-3.5 w-3.5" />
                    <span dir="ltr">{course.code || detail?.code}</span>
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h1 className="text-2xl font-extrabold sm:text-3xl">
                  {detail?.title || course.title}
                </h1>
                <div className="mt-2.5 flex items-center gap-2 text-sm text-white/90">
                  <User className="h-4 w-4" />
                  <span>استاد: {course.instructor}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
                <span className="rounded-xl bg-white/15 px-3 py-1.5 backdrop-blur-sm">
                  {counts.session} جلسه
                </span>
                <span className="rounded-xl bg-white/15 px-3 py-1.5 backdrop-blur-sm">
                  {counts.quiz} آزمون
                </span>
                <span className="rounded-xl bg-white/15 px-3 py-1.5 backdrop-blur-sm">
                  {counts.homework} تمرین
                </span>
                <span className="rounded-xl bg-white/15 px-3 py-1.5 backdrop-blur-sm">
                  {counts.file} فایل
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Tabs */}
        <div className="mt-6 flex gap-1.5 overflow-x-auto pb-1">
          {(
            [
              { id: 'all', label: 'همه', count: counts.all },
              { id: 'session', label: 'جلسات', count: counts.session },
              { id: 'quiz', label: 'آزمون‌ها', count: counts.quiz },
              { id: 'homework', label: 'تکالیف', count: counts.homework },
              { id: 'file', label: 'فایل‌ها', count: counts.file },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-medium transition ${
                activeTab === tab.id
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-md px-1.5 py-0.5 text-[11px] ${
                  activeTab === tab.id
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                }`}
              >
                {tab.count}
              </span>
            </button>
          ))}

          <button
            type="button"
            onClick={() => setActiveTab('chat')}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-medium transition ${
              activeTab === 'chat'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            <MessageSquare className="h-4 w-4" />
            <span>گفتگو با استاد</span>
          </button>
        </div>

        {/* Inline action error */}
        {actionError && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{actionError}</span>
          </div>
        )}

        {/* Body */}
        <div className="mt-6">
          {activeTab === 'chat' ? (
            <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="min-h-[220px] max-h-[420px] space-y-3 overflow-y-auto p-4 sm:p-6">
                {isLoadingChats ? (
                  <div className="flex flex-col items-center justify-center py-12 text-slate-400">
                    <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
                    <span className="mt-2 text-sm">در حال دریافت پیام‌ها...</span>
                  </div>
                ) : chats.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-12 text-center text-slate-400">
                    <MessageSquare className="mb-2 h-8 w-8 text-slate-300 dark:text-slate-600" />
                    <p className="text-sm">هنوز پیامی در این درس ثبت نشده است.</p>
                  </div>
                ) : (
                  chats.map((msg) => (
                    <div
                      key={msg.id}
                      className={`max-w-xl rounded-2xl px-4 py-3 text-sm ${
                        msg.isMine
                          ? 'mr-auto bg-indigo-600 text-white'
                          : 'ml-auto bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-100'
                      }`}
                    >
                      <div className="mb-1 text-[11px] font-semibold opacity-75">{msg.author}</div>
                      <p className="whitespace-pre-wrap leading-relaxed">{msg.text}</p>
                      {msg.fileUrl && (
                        <a
                          href={msg.fileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-2 inline-flex items-center gap-1 underline opacity-90 hover:opacity-100"
                        >
                          <Paperclip className="h-3.5 w-3.5" />
                          <span>{msg.fileName}</span>
                        </a>
                      )}
                    </div>
                  ))
                )}
              </div>

              <form
                onSubmit={handleSendChat}
                className="border-t border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40"
              >
                {chatError && (
                  <div className="mb-3 flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    <span>{chatError}</span>
                  </div>
                )}

                <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                  <textarea
                    rows={2}
                    value={chatMessage}
                    onChange={(e) => setChatMessage(e.target.value)}
                    placeholder="پیام خود را برای استاد بنویسید..."
                    disabled={isSendingChat}
                    className="flex-1 resize-none rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                  <div className="flex items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
                      <Paperclip className="h-4 w-4" />
                      <span className="max-w-[100px] truncate">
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
                      className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
                    >
                      {isSendingChat ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Send className="h-4 w-4" />
                      )}
                      <span>ارسال</span>
                    </button>
                  </div>
                </div>
              </form>
            </section>
          ) : isLoading ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200/80 bg-white py-20 dark:border-slate-800 dark:bg-slate-900">
              <Loader2 className="h-8 w-8 animate-spin text-indigo-600 dark:text-indigo-400" />
              <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
                در حال دریافت جزئیات درس...
              </p>
            </div>
          ) : error ? (
            <div className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-4 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300">
              <AlertCircle className="h-5 w-5 shrink-0" />
              <span>{error}</span>
            </div>
          ) : visibleItems.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center dark:border-slate-700 dark:bg-slate-900">
              <BookOpen className="mx-auto mb-3 h-10 w-10 text-slate-300 dark:text-slate-600" />
              <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
                موردی در این بخش ثبت نشده است.
              </p>
            </div>
          ) : (
            <div className="space-y-3">{visibleItems.map(renderItem)}</div>
          )}
        </div>
      </main>
    </div>
  );
}

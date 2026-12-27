import type {
  CourseChatMessage,
  CourseDetail,
  CoursesResponse,
  QuizzesResponse,
  SessionsResponse,
} from '../types/lms';
import {
  extractLoginError,
  isLoginPage,
  isStudentPanelPage,
  parseChatHtmlSnippet,
  parseCourseDetailHtml,
  parseCoursesHtml,
  parseQuizzesHtml,
  parseSessionsHtml,
} from './lmsParser';

const LMS_BASE = '/lms';

export class AuthError extends Error {
  constructor(message = 'نشست کاربری منقضی شده است.') {
    super(message);
    this.name = 'AuthError';
  }
}

async function fetchLmsHtml(
  path: string,
  init?: RequestInit
): Promise<{ html: string; url: string }> {
  const response = await fetch(`${LMS_BASE}${path}`, {
    credentials: 'include',
    ...init,
  });

  if (!response.ok) {
    throw new Error(`خطای سرور (${response.status})`);
  }

  const html = await response.text();
  return { html, url: response.url };
}

function assertAuthenticatedStudentPage(url: string, html: string): void {
  if (!url.includes('/student/') || isLoginPage(html) || !isStudentPanelPage(html)) {
    throw new AuthError();
  }
}

export async function loginToLms(username: string, password: string): Promise<void> {
  const body = new URLSearchParams({
    username: username.trim(),
    password,
    login: 'true',
  });

  const { html, url } = await fetchLmsHtml('/login', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: body.toString(),
  });

  if (url.includes('/student/')) {
    return;
  }

  if (isLoginPage(html)) {
    const serverError = extractLoginError(html);
    throw new Error(serverError || 'نام کاربری یا رمز عبور اشتباه است.');
  }

  await getCourses();
}

export async function logoutFromLms(): Promise<void> {
  try {
    await fetch(`${LMS_BASE}/student/logout`, {
      method: 'GET',
      credentials: 'include',
    });
  } catch {
    // Even if logout fails on network error, clear client state
  }
}

export async function getCourses(termId?: string): Promise<CoursesResponse> {
  const query = termId ? `?selected_passed_term=${encodeURIComponent(termId)}` : '';
  const { html, url } = await fetchLmsHtml(`/student/mycourses${query}`);

  assertAuthenticatedStudentPage(url, html);

  return parseCoursesHtml(html);
}

export async function getSessions(termId?: string): Promise<SessionsResponse> {
  const params = new URLSearchParams({ 'deprecated-dashboard': 'sessions' });
  if (termId) {
    params.set('selected_passed_term', termId);
  }
  const { html, url } = await fetchLmsHtml(`/student/mycourses?${params.toString()}`);

  assertAuthenticatedStudentPage(url, html);

  return parseSessionsHtml(html);
}

export async function getQuizzes(termId?: string): Promise<QuizzesResponse> {
  const params = new URLSearchParams({ 'deprecated-dashboard': 'quizes' });
  if (termId) {
    params.set('selected_passed_term', termId);
  }
  const { html, url } = await fetchLmsHtml(`/student/mycourses?${params.toString()}`);

  assertAuthenticatedStudentPage(url, html);

  return parseQuizzesHtml(html);
}

export async function getCourseDetail(courseId: string): Promise<CourseDetail> {
  const { html, url } = await fetchLmsHtml(`/student/course-${encodeURIComponent(courseId)}`);

  assertAuthenticatedStudentPage(url, html);

  return parseCourseDetailHtml(courseId, html);
}

export async function joinSession(courseId: string, sessionId: string): Promise<string> {
  const params = new URLSearchParams({
    cmd: 'join-session',
    session: sessionId,
  });

  const response = await fetch(
    `${LMS_BASE}/student/course-${encodeURIComponent(courseId)}-session-${encodeURIComponent(sessionId)}?${params.toString()}`,
    {
      method: 'GET',
      credentials: 'include',
    }
  );

  if (!response.ok) {
    throw new Error(`خطای سرور (${response.status})`);
  }

  const data = (await response.json()) as {
    success?: boolean;
    url?: string;
    error?: string;
  };

  if (data.success && data.url) {
    return data.url;
  }

  throw new Error(data.error || 'مشکل در ورود به جلسه؛ مجدد تلاش کنید.');
}

export async function getCourseChats(courseId: string): Promise<CourseChatMessage[]> {
  const body = new URLSearchParams({ course_id: courseId });
  const response = await fetch(
    `${LMS_BASE}/student/course-${encodeURIComponent(courseId)}?ajax=true&cmd=get-course-chats`,
    {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: body.toString(),
    }
  );

  if (!response.ok) {
    throw new Error(`خطای سرور (${response.status})`);
  }

  const data = (await response.json()) as { htmlChats?: string[] };
  return (data.htmlChats ?? []).map((snippet, idx) => parseChatHtmlSnippet(snippet, idx));
}

export async function postCourseChat(
  courseId: string,
  message: string,
  file?: File
): Promise<void> {
  const formData = new FormData();
  formData.append('courseId', courseId);
  formData.append('message', message);
  if (file) {
    formData.append('file1', file);
  }

  const response = await fetch(
    `${LMS_BASE}/student/course-${encodeURIComponent(courseId)}?ajax=true&cmd=post-course-chats`,
    {
      method: 'POST',
      credentials: 'include',
      body: formData,
    }
  );

  if (!response.ok) {
    throw new Error(`خطای سرور (${response.status})`);
  }

  const data = (await response.json()) as { result?: string; error?: string };
  if (data.result !== 'success') {
    throw new Error(data.error || 'خطا در ارسال پیام.');
  }
}

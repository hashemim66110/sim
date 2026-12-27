import { getLmsBasePath } from '../config/provinces';
import type {
  CourseChatMessage,
  CourseDetail,
  CoursesResponse,
  QuizzesResponse,
  SessionsResponse,
  StudentProfile,
} from '../types/lms';
import {
  extractFormFeedback,
  extractLoginError,
  isLoginPage,
  isStudentPanelPage,
  parseChatHtmlSnippet,
  parseCourseDetailHtml,
  parseCoursesHtml,
  parseProfileHtml,
  parseQuizzesHtml,
  parseSessionsHtml,
} from './lmsParser';

function lmsBase(): string {
  return getLmsBasePath();
}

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
  const response = await fetch(`${lmsBase()}${path}`, {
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
    await fetch(`${lmsBase()}/student/logout`, {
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
    `${lmsBase()}/student/course-${encodeURIComponent(courseId)}-session-${encodeURIComponent(sessionId)}?${params.toString()}`,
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
    `${lmsBase()}/student/course-${encodeURIComponent(courseId)}?ajax=true&cmd=get-course-chats`,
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
    `${lmsBase()}/student/course-${encodeURIComponent(courseId)}?ajax=true&cmd=post-course-chats`,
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

export async function getStudentProfile(): Promise<StudentProfile> {
  const { html, url } = await fetchLmsHtml('/student/edit-profile');
  if (!url.includes('/student/') || isLoginPage(html) || !html.includes('first_name')) {
    throw new AuthError();
  }
  return parseProfileHtml(html);
}

export async function updateStudentProfile(
  profile: Omit<StudentProfile, 'avatarUrl'>,
  avatarFile?: File
): Promise<{ profile: StudentProfile; message: string }> {
  const formData = new FormData();
  formData.append('first_name', profile.firstName.trim());
  formData.append('last_name', profile.lastName.trim());
  formData.append('nation_code', profile.nationCode.trim());
  formData.append('mobile', profile.mobile.trim());
  formData.append('email', profile.email.trim());
  formData.append('father_name', profile.fatherName.trim());
  formData.append('issued_from', profile.issuedFrom.trim());
  if (avatarFile) {
    formData.append('avatar', avatarFile);
  }
  formData.append('update_student_profile', 'true');

  const { html, url } = await fetchLmsHtml('/student/edit-profile', {
    method: 'POST',
    body: formData,
  });

  if (!url.includes('/student/') || isLoginPage(html)) {
    throw new AuthError();
  }

  const feedback = extractFormFeedback(html);
  if (feedback.type === 'error') {
    throw new Error(feedback.message || 'خطا در بروزرسانی پروفایل');
  }

  return {
    profile: parseProfileHtml(html),
    message: feedback.message || 'اطلاعات پروفایل بروزرسانی شد',
  };
}

export async function changeStudentPassword(
  currentPassword: string,
  newPassword: string,
  confirmNewPassword: string
): Promise<string> {
  const body = new URLSearchParams({
    current_password: currentPassword,
    new_password: newPassword,
    confirm_new_password: confirmNewPassword,
    update_student_password: 'true',
  });

  const { html, url } = await fetchLmsHtml('/student/change-password', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: body.toString(),
  });

  if (!url.includes('/student/') || isLoginPage(html)) {
    throw new AuthError();
  }

  const feedback = extractFormFeedback(html);
  if (feedback.type === 'error') {
    throw new Error(feedback.message || 'خطا در تغییر رمز عبور');
  }

  return feedback.message || 'رمز عبور با موفقیت تغییر کرد';
}

import { getLmsOrigin } from '../config/provinces';
import type {
  ClassSession,
  Course,
  CourseChatMessage,
  CourseDetail,
  CourseDetailItem,
  CourseItemType,
  CourseQuiz,
  CoursesResponse,
  QuizzesResponse,
  SessionStatus,
  SessionsResponse,
  StudentProfile,
  Term,
} from '../types/lms';
import { parseSamyadDateToMs } from '../utils/jalaliTime';

const normalizeText = (text: string | null | undefined): string =>
  (text ?? '').replace(/\s+/g, ' ').trim();

const parseDocument = (html: string): Document =>
  new DOMParser().parseFromString(html, 'text/html');

export function isLoginPage(html: string): boolean {
  const doc = parseDocument(html);
  return Boolean(
    doc.querySelector('input[name="username"]') &&
      doc.querySelector('input[name="password"]') &&
      doc.querySelector('button[name="login"]')
  );
}

export function isStudentPanelPage(html: string): boolean {
  const doc = parseDocument(html);
  return Boolean(
    doc.querySelector('.header-profile') || doc.querySelector('a[href*="logout"]')
  );
}

export function extractLoginError(html: string): string | null {
  const doc = parseDocument(html);
  const candidates = doc.querySelectorAll('.alert, .alert-danger, .text-danger, .error');
  for (const el of candidates) {
    const text = normalizeText(el.textContent);
    if (text && text.length < 200) {
      return text;
    }
  }
  return null;
}

export function extractStudentName(doc: Document): string {
  const profileLink = doc.querySelector('.header-profile a');
  if (profileLink) {
    const raw = normalizeText(profileLink.textContent);
    const cleaned = raw
      .replace(/^سلام[,،]?\s*/, '')
      .replace(/پروفایل دانشجو$/, '')
      .trim();
    if (cleaned) return cleaned;
  }
  return 'دانشجو';
}

export function extractTerms(doc: Document): { terms: Term[]; selectedTermId: string | null } {
  const terms: Term[] = [];
  const seen = new Set<string>();
  let currentId: string | null = null;

  const links = doc.querySelectorAll('a[href*="selected_passed_term="]');
  for (const link of links) {
    const href = link.getAttribute('href') ?? '';
    const match = href.match(/selected_passed_term=([^&]+)/);
    if (!match) continue;
    const id = decodeURIComponent(match[1]);
    if (seen.has(id)) continue;
    seen.add(id);

    const rawLabel = normalizeText(link.textContent);
    const isCurrent = rawLabel.includes('جاری');
    const label = rawLabel.replace(/\(ترم جاری\)/g, '').trim() || id;
    if (isCurrent) currentId = id;

    terms.push({ id, label, isCurrent });
  }

  return { terms, selectedTermId: currentId ?? terms[0]?.id ?? null };
}

function splitCourseTitle(rawTitle: string): { title: string; code: string } {
  const match = rawTitle.match(/^(.*?)\s*-\s*([A-Za-z0-9]+)\s*$/);
  if (match) {
    return { title: match[1].trim(), code: match[2].trim() };
  }
  return { title: rawTitle, code: '' };
}

export function parseCoursesHtml(html: string): CoursesResponse {
  const doc = parseDocument(html);
  const studentName = extractStudentName(doc);
  const { terms, selectedTermId } = extractTerms(doc);
  const courses: Course[] = [];
  const seen = new Set<string>();

  const cards = doc.querySelectorAll('.card-box');
  for (const card of cards) {
    const courseLink = card.querySelector('h4 a[href^="course-"], a[href^="course-"]');
    if (!courseLink) continue;

    const href = courseLink.getAttribute('href') ?? '';
    const idMatch = href.match(/^course-(\d+)$/);
    if (!idMatch) continue;
    const id = idMatch[1];
    if (seen.has(id)) continue;
    seen.add(id);

    const titleEl = card.querySelector('h4 a');
    const rawTitle = normalizeText(titleEl?.textContent ?? courseLink.textContent);
    const { title, code } = splitCourseTitle(rawTitle);

    const instructorEl = card.querySelector('.widget-detail-2 p');
    const instructor = normalizeText(instructorEl?.textContent) || 'نامشخص';

    const badgeEl = card.querySelector('.widget-detail-2 .badge');
    const type = normalizeText(badgeEl?.textContent) || 'عادی';

    const imgEl = card.querySelector('img');
    const rawSrc = imgEl?.getAttribute('src') ?? '';
    const thumbnailUrl = rawSrc.startsWith('//') ? `https:${rawSrc}` : rawSrc || undefined;

    courses.push({
      id,
      title,
      code,
      instructor,
      type,
      thumbnailUrl,
    });
  }

  return { studentName, terms, selectedTermId, courses };
}

function classifySessionStatus(label: string): SessionStatus {
  if (label.includes('در حال برگزاری') || (label.includes('شروع شده') && !label.includes('هنوز'))) {
    return 'live';
  }
  if (label.includes('هنوز شروع نشده') || label.includes('آینده')) {
    return 'upcoming';
  }
  if (label.includes('پایان رسیده') || label.includes('تمام شده')) {
    return 'ended';
  }
  return 'unknown';
}

export function parseSessionsHtml(html: string): SessionsResponse {
  const doc = parseDocument(html);
  const studentName = extractStudentName(doc);
  const { terms, selectedTermId } = extractTerms(doc);
  const sessions: ClassSession[] = [];

  const rows = doc.querySelectorAll('.content-body table tr, table tr');
  for (const row of rows) {
    const cells = row.querySelectorAll('td');
    if (cells.length < 6) continue;

    const courseName = normalizeText(cells[0].textContent);
    const courseCode = normalizeText(cells[1].textContent);
    const titleLink = cells[2].querySelector('a[href*="session-"]');
    const title = normalizeText(titleLink?.textContent ?? cells[2].textContent);
    const href = titleLink?.getAttribute('href') ?? '';
    const match = href.match(/course-(\d+)-session-(\d+)/);

    const dateLabel = normalizeText(cells[3].textContent);
    const duration = normalizeText(cells[4].textContent);
    const statusLabel = normalizeText(cells[5].textContent);

    if (!courseName && !title) continue;

    sessions.push({
      courseId: match?.[1] ?? '',
      sessionId: match?.[2] ?? `${courseCode}-${dateLabel}-${sessions.length}`,
      courseName,
      courseCode,
      title,
      dateLabel,
      duration,
      statusLabel,
      status: classifySessionStatus(statusLabel),
      startsAtMs: parseSamyadDateToMs(dateLabel),
    });
  }

  return { studentName, terms, selectedTermId, sessions };
}

export function parseQuizzesHtml(html: string): QuizzesResponse {
  const doc = parseDocument(html);
  const studentName = extractStudentName(doc);
  const { terms, selectedTermId } = extractTerms(doc);
  const quizzes: CourseQuiz[] = [];

  const rows = doc.querySelectorAll('.content-body table tr, table tr');
  for (const row of rows) {
    const cells = row.querySelectorAll('td');
    if (cells.length < 7) continue;

    const courseName = normalizeText(cells[0].textContent);
    const courseCode = normalizeText(cells[1].textContent);
    const titleLink = cells[2].querySelector('a[href*="quiz-"]');
    const title = normalizeText(titleLink?.textContent ?? cells[2].textContent);
    const href = titleLink?.getAttribute('href') ?? cells[7]?.querySelector('a')?.getAttribute('href') ?? '';
    const match = href.match(/course-(\d+)-quiz-(\d+)/);

    const dateLabel = normalizeText(cells[3].textContent);
    const windowDuration = normalizeText(cells[4].textContent);
    const duration = normalizeText(cells[5].textContent);
    const statusLabel = normalizeText(cells[6].textContent);

    if (!courseName && !title) continue;

    quizzes.push({
      courseId: match?.[1] ?? '',
      quizId: match?.[2] ?? `${courseCode}-${dateLabel}-${quizzes.length}`,
      courseName,
      courseCode,
      title,
      dateLabel,
      windowDuration,
      duration,
      statusLabel,
      status: classifySessionStatus(statusLabel),
      url: normalizeUrl(href) ?? '',
    });
  }

  return { studentName, terms, selectedTermId, quizzes };
}

function normalizeUrl(rawHref: string | null): string | undefined {
  if (!rawHref) return undefined;
  const href = rawHref.trim();
  if (!href || href === '#') return undefined;
  if (href.startsWith('//')) return `https:${href}`;
  if (href.startsWith('http://') || href.startsWith('https://')) return href;
  return `${getLmsOrigin()}/student/${href.replace(/^\.\//, '')}`;
}

export function parseCourseDetailHtml(courseId: string, html: string): CourseDetail {
  const doc = parseDocument(html);
  const titleEl = doc.querySelector('.content-body .card-title, .content-body h4');
  const rawHeading = normalizeText(titleEl?.textContent);
  const { title, code } = splitCourseTitle(rawHeading);

  const items: CourseDetailItem[] = [];
  const rows = doc.querySelectorAll('.content-body table tr');

  rows.forEach((row, index) => {
    const cells = row.querySelectorAll('td');
    if (cells.length < 3) return;

    const rowId = row.getAttribute('id') ?? '';
    const idParts = rowId.match(/^(\d+):(session|quiz|homework|file):(\d+)$/);

    const rawKind = normalizeText(cells[0].textContent);
    let type: CourseItemType | null = (idParts?.[2] as CourseItemType | undefined) ?? null;
    if (!type) {
      if (rawKind.includes('جلسه')) type = 'session';
      else if (rawKind.includes('آزمون')) type = 'quiz';
      else if (rawKind.includes('تمرین') || rawKind.includes('تکلیف')) type = 'homework';
      else if (rawKind.includes('فایل')) type = 'file';
    }
    if (!type) return;

    const order = idParts ? Number.parseInt(idParts[1], 10) : index;
    const itemId = idParts?.[3] ?? `${type}-${index}`;

    const link = cells[1].querySelector('a');
    const itemTitle = normalizeText(link?.textContent ?? cells[1].textContent);
    const url = normalizeUrl(link?.getAttribute('href') ?? null);

    const statusText = normalizeText(cells[2].textContent);

    if (type === 'file') {
      const extImg = cells[2].querySelector('img');
      const extSrc = extImg?.getAttribute('src') ?? '';
      const extMatch = extSrc.match(/\/([^/]+)\.\w+$/);
      items.push({
        id: itemId,
        order,
        type,
        title: itemTitle,
        url,
        fileSize: statusText || undefined,
        fileExt: extMatch?.[1]?.toUpperCase(),
      });
      return;
    }

    // Clone cell 1 without the <a> or badges to cleanly extract date & duration
    const cellClone = cells[1].cloneNode(true) as HTMLElement;
    const badgeTexts = Array.from(cellClone.querySelectorAll('.badge')).map((b) =>
      normalizeText(b.textContent)
    );
    cellClone.querySelectorAll('a, .badge').forEach((el) => el.remove());

    const metaText = normalizeText(cellClone.textContent);
    const durationMatch = metaText.match(/(\d{1,2}:\d{2})/);
    const duration = durationMatch?.[1];
    const dateLabel = metaText
      .replace(/---/g, '')
      .replace(/\d{1,2}:\d{2}/g, '')
      .replace(/\s+/g, ' ')
      .trim();

    items.push({
      id: itemId,
      order,
      type,
      title: itemTitle,
      url,
      dateLabel: dateLabel || undefined,
      duration,
      statusLabel: statusText || undefined,
      status: statusText ? classifySessionStatus(statusText) : undefined,
      startsAtMs: type === 'session' ? parseSamyadDateToMs(dateLabel) : null,
      submissionStatus: type === 'homework' ? badgeTexts[0] : undefined,
      gradeStatus: type === 'homework' ? badgeTexts[1] : undefined,
    });
  });

  return { courseId, title, code, items };
}

export function parseChatHtmlSnippet(snippet: string, index: number): CourseChatMessage {
  const doc = parseDocument(snippet);
  const link = doc.querySelector('a[href]');
  const fileUrl = normalizeUrl(link?.getAttribute('href') ?? null);
  const fileName = link ? normalizeText(link.textContent) || 'فایل ضمیمه' : undefined;

  const isMine =
    snippet.includes('bg-primary') ||
    snippet.includes('student') ||
    snippet.includes('text-left');

  const rawText = normalizeText(doc.body.textContent);

  return {
    id: `chat-${index}`,
    author: isMine ? 'شما' : 'استاد',
    timestamp: '',
    text: rawText,
    fileUrl,
    fileName,
    isMine,
  };
}

export function parseProfileHtml(html: string): StudentProfile {
  const doc = parseDocument(html);
  const getVal = (name: string): string =>
    (doc.querySelector(`input[name="${name}"]`) as HTMLInputElement | null)?.value?.trim() ?? '';

  let avatarUrl: string | undefined;
  const img = doc.querySelector('img[src*="avatars"]') as HTMLImageElement | null;
  const rawSrc = img?.getAttribute('src')?.trim();
  if (rawSrc && !rawSrc.endsWith('/default')) {
    if (rawSrc.startsWith('../')) {
      avatarUrl = `/lms/${rawSrc.replace(/^\.\.\//, '')}`;
    } else if (rawSrc.startsWith('/')) {
      avatarUrl = `/lms${rawSrc}`;
    } else {
      avatarUrl = rawSrc;
    }
  }

  return {
    firstName: getVal('first_name'),
    lastName: getVal('last_name'),
    nationCode: getVal('nation_code'),
    mobile: getVal('mobile'),
    email: getVal('email'),
    fatherName: getVal('father_name'),
    issuedFrom: getVal('issued_from'),
    avatarUrl,
  };
}

export function extractFormFeedback(html: string): {
  type: 'success' | 'error' | null;
  message: string | null;
} {
  const doc = parseDocument(html);
  const successEl = doc.querySelector('.alert-success, .text-success');
  if (successEl) {
    const text = normalizeText(successEl.textContent);
    if (text) return { type: 'success', message: text };
  }

  const errorEl = doc.querySelector('.alert-danger, .alert-warning, .text-danger, .error');
  if (errorEl) {
    const text = normalizeText(errorEl.textContent);
    if (text) return { type: 'error', message: text };
  }

  return { type: null, message: null };
}

export interface Term {
  id: string;
  label: string;
  isCurrent: boolean;
}

export interface Course {
  id: string;
  title: string;
  code: string;
  instructor: string;
  type: string;
  thumbnailUrl?: string;
}

export interface CoursesResponse {
  studentName: string;
  terms: Term[];
  selectedTermId: string | null;
  courses: Course[];
}

export type SessionStatus = 'upcoming' | 'live' | 'ended' | 'unknown';

export interface ClassSession {
  courseId: string;
  sessionId: string;
  courseName: string;
  courseCode: string;
  title: string;
  dateLabel: string;
  duration: string;
  statusLabel: string;
  status: SessionStatus;
  startsAtMs?: number | null;
}

export interface SessionsResponse {
  studentName: string;
  terms: Term[];
  selectedTermId: string | null;
  sessions: ClassSession[];
}

export interface CourseQuiz {
  courseId: string;
  quizId: string;
  courseName: string;
  courseCode: string;
  title: string;
  dateLabel: string;
  windowDuration: string;
  duration: string;
  statusLabel: string;
  status: SessionStatus;
  url: string;
}

export interface QuizzesResponse {
  studentName: string;
  terms: Term[];
  selectedTermId: string | null;
  quizzes: CourseQuiz[];
}

export type CourseItemType = 'session' | 'quiz' | 'homework' | 'file';

export interface CourseDetailItem {
  id: string;
  order: number;
  type: CourseItemType;
  title: string;
  url?: string;
  dateLabel?: string;
  duration?: string;
  statusLabel?: string;
  status?: SessionStatus;
  startsAtMs?: number | null;
  fileSize?: string;
  fileExt?: string;
  submissionStatus?: string;
  gradeStatus?: string;
}

export interface CourseDetail {
  courseId: string;
  title: string;
  code: string;
  items: CourseDetailItem[];
}

export interface CourseChatMessage {
  id: string;
  author: string;
  timestamp: string;
  text: string;
  fileUrl?: string;
  fileName?: string;
  isMine: boolean;
}

export interface StudentProfile {
  firstName: string;
  lastName: string;
  nationCode: string;
  mobile: string;
  email: string;
  fatherName: string;
  issuedFrom: string;
  avatarUrl?: string;
}

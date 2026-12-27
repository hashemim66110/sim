import type {
  CourseChatMessage,
  CourseDetail,
  CoursesResponse,
  QuizzesResponse,
  SessionsResponse,
} from '../types/lms';

const coursesCache = new Map<string, CoursesResponse>();
const sessionsCache = new Map<string, SessionsResponse>();
const quizzesCache = new Map<string, QuizzesResponse>();
const courseDetailCache = new Map<string, CourseDetail>();
const courseChatsCache = new Map<string, CourseChatMessage[]>();

const termKey = (termId?: string | null): string => termId || '__default__';

export const lmsCache = {
  getCourses: (termId?: string | null) => coursesCache.get(termKey(termId)),
  setCourses: (termId: string | null | undefined, data: CoursesResponse) => {
    coursesCache.set(termKey(termId), data);
  },

  getSessions: (termId?: string | null) => sessionsCache.get(termKey(termId)),
  setSessions: (termId: string | null | undefined, data: SessionsResponse) => {
    sessionsCache.set(termKey(termId), data);
  },

  getQuizzes: (termId?: string | null) => quizzesCache.get(termKey(termId)),
  setQuizzes: (termId: string | null | undefined, data: QuizzesResponse) => {
    quizzesCache.set(termKey(termId), data);
  },

  getCourseDetail: (courseId: string) => courseDetailCache.get(courseId),
  setCourseDetail: (courseId: string, data: CourseDetail) => {
    courseDetailCache.set(courseId, data);
  },

  getCourseChats: (courseId: string) => courseChatsCache.get(courseId),
  setCourseChats: (courseId: string, data: CourseChatMessage[]) => {
    courseChatsCache.set(courseId, data);
  },

  clear: () => {
    coursesCache.clear();
    sessionsCache.clear();
    quizzesCache.clear();
    courseDetailCache.clear();
    courseChatsCache.clear();
  },
};

const ACCENT_CLASSES = [
  'from-indigo-500 to-violet-600',
  'from-sky-500 to-blue-600',
  'from-emerald-500 to-teal-600',
  'from-amber-500 to-orange-600',
  'from-rose-500 to-pink-600',
  'from-cyan-500 to-indigo-600',
];

export function getCourseGradient(courseId: string): string {
  const accentIndex =
    courseId.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0) % ACCENT_CLASSES.length;
  return ACCENT_CLASSES[accentIndex];
}

// Restrained, single-hue tonal accents (no rainbow hue-to-hue gradients)
const COURSE_BAR_COLORS = [
  'bg-blue-800 dark:bg-blue-400',
  'bg-stone-700 dark:bg-stone-400',
  'bg-teal-800 dark:bg-teal-400',
  'bg-slate-700 dark:bg-slate-400',
  'bg-cyan-900 dark:bg-cyan-400',
  'bg-zinc-700 dark:bg-zinc-400',
];

export function getCourseBarColor(courseId: string): string {
  const idx =
    courseId.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0) % COURSE_BAR_COLORS.length;
  return COURSE_BAR_COLORS[idx];
}

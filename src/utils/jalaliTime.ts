const PERSIAN_MONTHS: Record<string, number> = {
  فروردین: 1,
  اردیبهشت: 2,
  خرداد: 3,
  تیر: 4,
  مرداد: 5,
  شهریور: 6,
  مهر: 7,
  آبان: 8,
  آذر: 9,
  دی: 10,
  دى: 10, // Arabic yeh variant used by Samyad occasionally
  بهمن: 11,
  اسفند: 12,
};

const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

export const STARTING_SOON_MS = 30 * 60 * 1000;
export const AUTO_JOIN_WINDOW_MS = 2 * 60 * 60 * 1000;

export function toEnglishDigits(input: string): string {
  return input
    .replace(/[۰-۹]/g, (d) => String(PERSIAN_DIGITS.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(ARABIC_DIGITS.indexOf(d)));
}

export function toPersianDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)]);
}

/**
 * Converts a Jalali (Solar Hijri) date to Gregorian (standard Kazimierz Borkowski algorithm).
 */
export function jalaliToGregorian(jy: number, jm: number, jd: number): [number, number, number] {
  let gy: number;
  let jyNorm = jy;
  if (jyNorm > 979) {
    gy = 1600;
    jyNorm -= 979;
  } else {
    gy = 621;
  }

  let days =
    365 * jyNorm +
    Math.floor(jyNorm / 33) * 8 +
    Math.floor(((jyNorm % 33) + 3) / 4) +
    78 +
    jd +
    (jm < 7 ? (jm - 1) * 31 : (jm - 7) * 30 + 186);

  gy += 400 * Math.floor(days / 146097);
  days %= 146097;

  if (days > 36524) {
    gy += 100 * Math.floor(--days / 36524);
    days %= 36524;
    if (days >= 365) days++;
  }

  gy += 4 * Math.floor(days / 1461);
  days %= 1461;

  if (days > 365) {
    gy += Math.floor((days - 1) / 365);
    days = (days - 1) % 365;
  }

  let gd = days + 1;
  const salA = [0, 31, (gy % 4 === 0 && gy % 100 !== 0) || gy % 400 === 0 ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  let gm = 1;
  while (gm <= 12 && gd > salA[gm]) {
    gd -= salA[gm];
    gm++;
  }

  return [gy, gm, gd];
}

/**
 * Parses Samyad Jalali date labels like "۱۶ دی ۱۴۰۵ ساعت ۱۶:۰۰" into epoch ms (Asia/Tehran UTC+03:30).
 */
export function parseSamyadDateToMs(dateLabel: string | undefined): number | null {
  if (!dateLabel) return null;
  const normalized = toEnglishDigits(dateLabel).replace(/\s+/g, ' ').trim();

  const match = normalized.match(
    /(\d{1,2})\s+([^\d\s]+)\s+(\d{4})\s+ساعت\s+(\d{1,2}):(\d{2})/
  );
  if (!match) return null;

  const jd = Number.parseInt(match[1], 10);
  const monthName = match[2];
  const jy = Number.parseInt(match[3], 10);
  const hour = Number.parseInt(match[4], 10);
  const minute = Number.parseInt(match[5], 10);

  const jm = PERSIAN_MONTHS[monthName];
  if (!jm) return null;

  const [gy, gm, gd] = jalaliToGregorian(jy, jm, jd);
  // Iran Standard Time (no DST since 2022) = UTC+03:30
  const pad = (n: number) => String(n).padStart(2, '0');
  const iso = `${gy}-${pad(gm)}-${pad(gd)}T${pad(hour)}:${pad(minute)}:00+03:30`;
  const ts = Date.parse(iso);
  return Number.isNaN(ts) ? null : ts;
}

export function isSessionStartingSoon(
  startsAtMs: number | null | undefined,
  nowMs: number,
  thresholdMs = STARTING_SOON_MS
): boolean {
  if (typeof startsAtMs !== 'number') return false;
  const diff = startsAtMs - nowMs;
  return diff > 0 && diff <= thresholdMs;
}

export function canScheduleAutoJoin(
  startsAtMs: number | null | undefined,
  nowMs: number,
  windowMs = AUTO_JOIN_WINDOW_MS
): boolean {
  if (typeof startsAtMs !== 'number') return false;
  const diff = startsAtMs - nowMs;
  return diff > 0 && diff <= windowMs;
}

export function formatCountdownFa(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');

  const raw =
    hours > 0
      ? `${hours}:${pad(minutes)}:${pad(seconds)}`
      : `${pad(minutes)}:${pad(seconds)}`;
  return toPersianDigits(raw);
}

export function formatRelativeStartFa(remainingMs: number): string {
  if (remainingMs <= 0) return 'هم‌اکنون';
  const mins = Math.ceil(remainingMs / 60000);
  if (mins <= 1) return 'کمتر از ۱ دقیقه دیگر';
  if (mins < 60) return `شروع در ${toPersianDigits(mins)} دقیقه`;
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  return remMins > 0
    ? `شروع در ${toPersianDigits(hours)} ساعت و ${toPersianDigits(remMins)} دقیقه`
    : `شروع در ${toPersianDigits(hours)} ساعت`;
}

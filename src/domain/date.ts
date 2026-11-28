const MS_PER_DAY = 86_400_000;

export function parseUtcDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function formatUtcDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(dateStr: string, days: number): string {
  const dt = parseUtcDate(dateStr);
  dt.setUTCDate(dt.getUTCDate() + days);
  return formatUtcDate(dt);
}

export function diffDays(fromStr: string, toStr: string): number {
  const from = parseUtcDate(fromStr).getTime();
  const to = parseUtcDate(toStr).getTime();
  return Math.round((to - from) / MS_PER_DAY);
}

/** 0 = Monday .. 6 = Sunday */
export function getWeekdayIndex(dateStr: string): number {
  const day = parseUtcDate(dateStr).getUTCDay();
  return (day + 6) % 7;
}

export function isWeekday(dateStr: string): boolean {
  return getWeekdayIndex(dateStr) < 5;
}

export function getMondayOfWeek(dateStr: string): string {
  return addDays(dateStr, -getWeekdayIndex(dateStr));
}

export function getLocalToday(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatShortDate(dateStr: string): string {
  const [, m, d] = dateStr.split('-').map(Number);
  return `${m}/${d}`;
}

const WEEKDAY_NAMES = ['월', '화', '수', '목', '금', '토', '일'];

/** '2026-11-28' -> '11월 28일 (토)' */
export function formatKoreanDate(dateStr: string): string {
  const [, m, d] = dateStr.split('-').map(Number);
  return `${m}월 ${d}일 (${WEEKDAY_NAMES[getWeekdayIndex(dateStr)]})`;
}

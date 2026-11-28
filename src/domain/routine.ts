import { getActivityDates } from './activity';
import { addDays, getMondayOfWeek, isWeekday } from './date';
import type { DeepnoteData } from './types';

export type RoutineStatus = {
  /** Consecutive active days; an empty weekend doesn't break it, an empty weekday does. */
  streak: number;
  activeToday: boolean;
  /** Yesterday was a weekday with no activity, after the routine had already started. */
  missedYesterday: boolean;
  /** Active days this week (Mon..today). */
  activeThisWeek: number;
};

export function getRoutineStatus(today: string, data: DeepnoteData): RoutineStatus {
  const active = getActivityDates(data);
  const earliest = [...active].sort()[0];
  const activeToday = active.has(today);

  let streak = activeToday ? 1 : 0;
  if (earliest) {
    for (let d = addDays(today, -1); d >= earliest; d = addDays(d, -1)) {
      if (active.has(d)) streak++;
      else if (isWeekday(d)) break;
    }
  }

  const yesterday = addDays(today, -1);
  const missedYesterday =
    earliest !== undefined && earliest < yesterday && isWeekday(yesterday) && !active.has(yesterday);

  let activeThisWeek = 0;
  for (let d = getMondayOfWeek(today); d <= today; d = addDays(d, 1)) {
    if (active.has(d)) activeThisWeek++;
  }

  return { streak, activeToday, missedYesterday, activeThisWeek };
}

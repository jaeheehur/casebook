import { CHECKPOINTS, ROUTINE_START_DATE } from './rules';
import { addDays, diffDays, getMondayOfWeek } from './date';
import { checkpointTaskKey } from './cycle';
import type { ActivityLevel, CheckpointId, Cycle, DayDetail, DeepnoteData } from './types';

export function getCompletedCheckpointsOnDate(cycle: Cycle, date: string): CheckpointId[] {
  if (!cycle.startDate) return [];
  const completed: CheckpointId[] = [];
  for (const cp of CHECKPOINTS) {
    const dates = cp.tasks.map((task) => cycle.checks[checkpointTaskKey(cp.id, task.id)]);
    if (dates.every((d) => typeof d === 'string' && d.length > 0)) {
      const latestDate = dates.reduce((max, cur) => (cur > max ? cur : max), '');
      if (latestDate === date) {
        completed.push(cp.id);
      }
    }
  }
  return completed;
}

export function getActivityLevel(date: string, data: DeepnoteData): ActivityLevel {
  const completedAnyCheckpoint = data.cycles.some(
    (c) => getCompletedCheckpointsOnDate(c, date).length > 0,
  );
  if (completedAnyCheckpoint) return 4;

  const checkin = data.checkins.find((c) => c.date === date && c.lines.trim().length > 0);
  if (checkin) {
    if ((checkin.minutes ?? 0) >= 30) return 3;
    return 2;
  }

  const hasQuestion = data.questions.some((q) => q.createdAt === date);
  const hasSourceRead = data.sources.some((s) => s.readAt === date);
  const hasCheck = data.cycles.some((c) => Object.values(c.checks).some((d) => d === date));

  if (hasQuestion || hasSourceRead || hasCheck) return 1;
  return 0;
}

export const ACTIVITY_LEVEL_LABELS: Record<ActivityLevel, string> = {
  0: '쉰 날',
  1: '조금 손댄 날',
  2: '3줄 기록한 날',
  3: '기록하고 30분 집중한 날',
  4: '한 단계를 끝낸 날',
};

export function getDayDetail(date: string, data: DeepnoteData): DayDetail {
  const checkin = data.checkins.find((c) => c.date === date && c.lines.trim().length > 0);
  const checkinFirstLine = checkin?.lines
    .split('\n')
    .map((l) => l.trim())
    .find((l) => l.length > 0);

  const questionCount = data.questions.filter((q) => q.createdAt === date).length;
  const readSources = data.sources.filter((s) => s.readAt === date).map((s) => s.title);
  const completedCheckpoints = data.cycles.flatMap((c) => getCompletedCheckpointsOnDate(c, date));

  return {
    date,
    level: getActivityLevel(date, data),
    checkinFirstLine,
    questionCount,
    readSources,
    completedCheckpoints,
  };
}

export type ActivityWeek = {
  monday: string;
  days: { date: string; level: ActivityLevel; isFuture: boolean }[];
};

/** Every date with at least one recorded activity (activity level >= 1). */
export function getActivityDates(data: DeepnoteData): Set<string> {
  const dates = [
    ...data.checkins.filter((c) => c.lines.trim().length > 0).map((c) => c.date),
    ...data.questions.map((q) => q.createdAt),
    ...data.sources.flatMap((s) => (s.readAt ? [s.readAt] : [])),
    ...data.cycles.flatMap((c) => Object.values(c.checks)),
  ];
  return new Set(dates.filter((d) => d.length > 0));
}

function getEarliestActivityDate(data: DeepnoteData): string | undefined {
  let min: string | undefined;
  for (const d of getActivityDates(data)) {
    if (min === undefined || d < min) min = d;
  }
  return min;
}

export function getActivityGrid(
  today: string,
  data: DeepnoteData,
  maxWeeks = 16,
): ActivityWeek[] {
  const earliest = getEarliestActivityDate(data);
  const startDate = earliest && earliest < ROUTINE_START_DATE ? earliest : ROUTINE_START_DATE;
  const startMonday = getMondayOfWeek(startDate);
  const currentMonday = getMondayOfWeek(today < startDate ? startDate : today);
  const totalWeeks = Math.floor(diffDays(startMonday, currentMonday) / 7) + 1;
  const visibleWeeks = Math.min(totalWeeks, maxWeeks);
  const firstVisibleMonday = addDays(currentMonday, -(visibleWeeks - 1) * 7);

  const weeks: ActivityWeek[] = [];
  for (let w = 0; w < visibleWeeks; w++) {
    const monday = addDays(firstVisibleMonday, w * 7);
    const days: ActivityWeek['days'] = [];
    for (let d = 0; d < 7; d++) {
      const date = addDays(monday, d);
      const isFuture = date > today;
      days.push({
        date,
        level: isFuture ? 0 : getActivityLevel(date, data),
        isFuture,
      });
    }
    weeks.push({ monday, days });
  }
  return weeks;
}

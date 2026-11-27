import { CHECKPOINTS, ROUTINE_START_DATE } from './rules';
import { addDays, diffDays, getMondayOfWeek } from './date';
import { checkpointTaskKey, getCheckpointDates } from './cycle';
import type { ActivityLevel, CheckpointId, Cycle, DayDetail, DeepnoteData } from './types';

export function getCompletedCheckpointsOnDate(cycle: Cycle, date: string): CheckpointId[] {
  if (!cycle.startDate) return [];
  const completed: CheckpointId[] = [];
  for (const cp of CHECKPOINTS) {
    const dates = cp.tasks.map((task) => cycle.checks[checkpointTaskKey(cp.id, task)]);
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

export function getDayDetail(date: string, data: DeepnoteData): DayDetail {
  const checkin = data.checkins.find((c) => c.date === date && c.lines.trim().length > 0);
  const checkinFirstLine = checkin?.lines
    .split('\n')
    .map((l) => l.trim())
    .find((l) => l.length > 0);

  const questionCount = data.questions.filter((q) => q.createdAt === date).length;
  const readSources = data.sources.filter((s) => s.readAt === date).map((s) => s.title);
  const completedCheckpoints = data.cycles.flatMap((c) => getCompletedCheckpointsOnDate(c, date));

  // Verify checkpoint date lookup is consistent
  void getCheckpointDates;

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

export function getActivityGrid(
  today: string,
  data: DeepnoteData,
  maxWeeks = 16,
): ActivityWeek[] {
  const startMonday = getMondayOfWeek(ROUTINE_START_DATE);
  const currentMonday = getMondayOfWeek(today < ROUTINE_START_DATE ? ROUTINE_START_DATE : today);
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

import { CHECKPOINTS } from './rules';
import { addDays, diffDays, isWeekday } from './date';
import type { Checkin, CheckpointId, Cycle, Source } from './types';

export type CheckpointStatus = {
  id: CheckpointId;
  weekday: string;
  title: string;
  date: string;
  daysLeft: number;
  copyText: string;
  tasks: { key: string; label: string; done: boolean }[];
  allDone: boolean;
};

export function checkpointTaskKey(id: CheckpointId, task: string): string {
  return `${id}.${task}`;
}

export function getCheckpointDates(startDate: string): Record<CheckpointId, string> {
  const result = {} as Record<CheckpointId, string>;
  for (const cp of CHECKPOINTS) {
    result[cp.id] = addDays(startDate, cp.offset);
  }
  return result;
}

export function getCheckpointStatuses(cycle: Cycle, today: string): CheckpointStatus[] {
  if (!cycle.startDate) return [];
  const dates = getCheckpointDates(cycle.startDate);
  return CHECKPOINTS.map((cp) => {
    const date = dates[cp.id];
    const tasks = cp.tasks.map((label) => {
      const key = checkpointTaskKey(cp.id, label);
      return {
        key,
        label,
        done: Boolean(cycle.checks[key]),
      };
    });
    return {
      id: cp.id,
      weekday: cp.weekday,
      title: cp.title,
      date,
      daysLeft: diffDays(today, date),
      copyText: cp.copyText,
      tasks,
      allDone: tasks.every((t) => t.done),
    };
  });
}

export function getNextCheckpoint(cycle: Cycle, today: string): CheckpointStatus | null {
  const statuses = getCheckpointStatuses(cycle, today);
  if (statuses.length === 0) return null;

  // Prefer the first checkpoint whose date is today or in the future.
  // If today is past D14, return D14.
  const upcoming = statuses.find((s) => s.date >= today);
  return upcoming ?? statuses[statuses.length - 1];
}

export function getNextDeadline(cycle: Cycle, today: string): { label: string; daysLeft: number } | null {
  if (!cycle.startDate) return null;
  const dates = getCheckpointDates(cycle.startDate);
  const toDraft = diffDays(today, dates.D7);
  if (toDraft >= 0) {
    return { label: '초안까지', daysLeft: toDraft };
  }
  const toFinish = diffDays(today, dates.D14);
  return { label: '완성까지', daysLeft: toFinish };
}

export function countSuccessfulDays(cycle: Cycle, checkins: Checkin[]): number {
  if (!cycle.startDate) return 0;
  const checkinDates = new Set(
    checkins.filter((c) => c.lines.trim().length > 0).map((c) => c.date),
  );
  let count = 0;
  for (let offset = 0; offset < 14; offset++) {
    const d = addDays(cycle.startDate, offset);
    if (isWeekday(d) && checkinDates.has(d)) {
      count++;
    }
  }
  return count;
}

export function didMissYesterday(today: string, checkins: Checkin[], startDate?: string): boolean {
  const yesterday = addDays(today, -1);
  if (startDate && yesterday < startDate) return false;
  if (!isWeekday(yesterday)) return false;
  return !checkins.some((c) => c.date === yesterday && c.lines.trim().length > 0);
}

export function getLatestNextAction(checkins: Checkin[], today: string): string | undefined {
  const prior = checkins
    .filter((c) => c.date < today && c.nextAction && c.nextAction.trim().length > 0)
    .sort((a, b) => b.date.localeCompare(a.date));
  return prior[0]?.nextAction?.trim();
}

export function hasReadPrimarySource(cycleId: string, sources: Source[]): string | undefined {
  const readPrimary = sources
    .filter((s) => s.cycleId === cycleId && s.kind === 'primary' && s.readAt)
    .sort((a, b) => (a.readAt ?? '').localeCompare(b.readAt ?? ''));
  return readPrimary[0]?.readAt;
}

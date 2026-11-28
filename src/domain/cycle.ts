import { CHECKPOINTS, checkpointDayLabel } from './rules';
import { addDays, diffDays, getMondayOfWeek, isWeekday } from './date';
import type { Checkin, CheckpointId, Cycle, DeepnoteData, Source } from './types';

export type CheckpointStatus = {
  id: CheckpointId;
  weekday: string;
  dayLabel: string;
  title: string;
  emoji: string;
  date: string;
  daysLeft: number;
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
    const tasks = cp.tasks.map((task) => {
      const key = checkpointTaskKey(cp.id, task.id);
      return {
        key,
        label: task.label,
        done: Boolean(cycle.checks[key]),
      };
    });
    return {
      id: cp.id,
      weekday: cp.weekday,
      dayLabel: checkpointDayLabel(cp),
      title: cp.title,
      emoji: cp.emoji,
      date,
      daysLeft: diffDays(today, date),
      tasks,
      allDone: tasks.every((t) => t.done),
    };
  });
}

export function getNextCheckpoint(cycle: Cycle, today: string): CheckpointStatus | null {
  const statuses = getCheckpointStatuses(cycle, today);
  if (statuses.length === 0) return null;

  // An unfinished past checkpoint comes first so a missed deadline can't silently slip by.
  // Otherwise the first upcoming one not finished early (today's stays so its finished state shows); past D14, return D14.
  const overdue = statuses.find((s) => s.date < today && !s.allDone);
  const upcoming = statuses.find((s) => s.date > today ? !s.allDone : s.date === today);
  return overdue ?? upcoming ?? statuses[statuses.length - 1];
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

/** A topic starts on a Monday: this week's if today is a weekday, otherwise next week's. */
export function getStartMonday(today: string): string {
  const monday = getMondayOfWeek(today);
  return isWeekday(today) ? monday : addDays(monday, 7);
}

/** Makes `cycleId` the only active topic. Mutates and returns `draft` (for appStore.updateData). */
export function startCycle(draft: DeepnoteData, cycleId: string, today: string): DeepnoteData {
  for (const c of draft.cycles) {
    if (c.status === 'active') c.status = 'backlog';
    if (c.id === cycleId) {
      c.status = 'active';
      if (!c.startDate) c.startDate = getStartMonday(today);
    }
  }
  return draft;
}

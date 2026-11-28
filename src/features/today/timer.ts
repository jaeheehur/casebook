export const FOCUS_SECONDS = 30 * 60;

const TIMER_KEY = 'deepnote:timer';

/** Survives reloads: elapsed time is derived from timestamps, not from ticks. */
export type FocusTimer = {
  date: string;
  elapsedMs: number;
  runningSince: number | null;
};

export function freshTimer(date: string): FocusTimer {
  return { date, elapsedMs: 0, runningSince: null };
}

export function elapsedSeconds(t: FocusTimer, now: number): number {
  const ms = t.elapsedMs + (t.runningSince === null ? 0 : now - t.runningSince);
  return Math.min(FOCUS_SECONDS, Math.floor(ms / 1000));
}

export function startTimer(t: FocusTimer, now: number): FocusTimer {
  return t.runningSince === null ? { ...t, runningSince: now } : t;
}

export function pauseTimer(t: FocusTimer, now: number): FocusTimer {
  if (t.runningSince === null) return t;
  return { ...t, elapsedMs: t.elapsedMs + (now - t.runningSince), runningSince: null };
}

export function loadTimer(today: string): FocusTimer {
  try {
    const raw = localStorage.getItem(TIMER_KEY);
    if (!raw) return freshTimer(today);
    const parsed = JSON.parse(raw) as FocusTimer;
    return parsed.date === today ? parsed : freshTimer(today);
  } catch {
    return freshTimer(today);
  }
}

export function saveTimer(t: FocusTimer): void {
  try {
    localStorage.setItem(TIMER_KEY, JSON.stringify(t));
  } catch {
    // Storage can be unavailable (private mode); the timer still works for this page.
  }
}

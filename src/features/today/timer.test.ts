import { describe, expect, it } from 'vitest';
import { FOCUS_SECONDS, elapsedSeconds, freshTimer, pauseTimer, startTimer } from './timer';

describe('focus timer', () => {
  it('derives elapsed time from timestamps across pause and resume', () => {
    let t = startTimer(freshTimer('2026-11-30'), 0);
    expect(elapsedSeconds(t, 60_000)).toBe(60);
    t = pauseTimer(t, 60_000);
    expect(elapsedSeconds(t, 999_999)).toBe(60);
    t = startTimer(t, 100_000);
    expect(elapsedSeconds(t, 130_000)).toBe(90);
  });

  it('caps at 30 minutes even if the page was closed longer', () => {
    const t = startTimer(freshTimer('2026-11-30'), 0);
    expect(elapsedSeconds(t, 3 * 60 * 60 * 1000)).toBe(FOCUS_SECONDS);
  });
});

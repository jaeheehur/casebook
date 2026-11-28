import { describe, expect, it } from 'vitest';
import { getCheckpointDates, getNextCheckpoint } from './cycle';
import { getActivityGrid, getActivityLevel } from './activity';
import { getRoutineStatus } from './routine';
import { upsertCheckin } from './checkin';
import { startCycle } from './cycle';
import type { Cycle, DeepnoteData } from './types';

function makeCycle(overrides: Partial<Cycle> = {}): Cycle {
  return {
    id: 'C01',
    title: '테스트 사이클',
    industry: '반도체',
    visibility: 'public',
    status: 'active',
    order: 1,
    startDate: '2026-11-30',
    checks: {},
    motives: [],
    defenses: [],
    ...overrides,
  };
}

function makeData(overrides: Partial<DeepnoteData> = {}): DeepnoteData {
  return {
    version: 1,
    cycles: [makeCycle()],
    checkins: [],
    questions: [],
    sources: [],
    cards: [],
    predictions: [],
    ...overrides,
  };
}

describe('checkpoint dates', () => {
  it('computes D1 +0, D4 +3, D7 +6, D10 +9, D14 +13 from Monday startDate', () => {
    expect(getCheckpointDates('2026-11-30')).toEqual({
      D1: '2026-11-30',
      D4: '2026-12-03',
      D7: '2026-12-06',
      D10: '2026-12-09',
      D14: '2026-12-13',
    });
  });
});

describe('getNextCheckpoint', () => {
  it('returns D1 on start day and D4 after a finished D1 passes', () => {
    const cycle = makeCycle({ checks: { 'D1.자료 훑기': '2026-11-30', 'D1.사건 3줄 요약': '2026-11-30' } });
    expect(getNextCheckpoint(cycle, '2026-11-30')?.id).toBe('D1');
    expect(getNextCheckpoint(cycle, '2026-12-01')?.id).toBe('D4');
    expect(getNextCheckpoint(cycle, '2026-12-03')?.id).toBe('D4');
  });

  it('skips a checkpoint finished ahead of its date', () => {
    const cycle = makeCycle({ checks: { 'D1.자료 훑기': '2026-11-28', 'D1.사건 3줄 요약': '2026-11-28' } });
    expect(getNextCheckpoint(cycle, '2026-11-29')?.id).toBe('D4');
  });

  it('keeps an unfinished past checkpoint first, with negative daysLeft', () => {
    const next = getNextCheckpoint(makeCycle(), '2026-12-02');
    expect(next?.id).toBe('D1');
    expect(next?.daysLeft).toBe(-2);
  });

  it('keeps D4 active on D4 even when all tasks are checked so the finished state shows', () => {
    const cycle = makeCycle({
      checks: {
        'D1.자료 훑기': '2026-11-30',
        'D1.사건 3줄 요약': '2026-11-30',
        'D4.타임라인': '2026-12-03',
        'D4.두 기업의 상황': '2026-12-03',
        'D4.쟁점': '2026-12-03',
        'D4.1차 자료 1개': '2026-12-03',
      },
    });
    const next = getNextCheckpoint(cycle, '2026-12-03');
    expect(next?.id).toBe('D4');
    expect(next?.allDone).toBe(true);
  });

});

describe('getRoutineStatus', () => {
  const day = (date: string) => ({ date, cycleId: 'C01', lines: '기록' });

  it('counts any activity and lets an empty weekend pass without breaking the streak', () => {
    // Thu 12-03, Fri 12-04, (empty weekend), Mon 12-07 question
    const data = makeData({
      checkins: [day('2026-12-03'), day('2026-12-04')],
      questions: [{ id: 'q', cycleId: 'C01', text: '?', status: 'open', createdAt: '2026-12-07' }],
    });
    expect(getRoutineStatus('2026-12-07', data)).toMatchObject({ streak: 3, activeToday: true });
    // Today not yet recorded: streak is still alive.
    expect(getRoutineStatus('2026-12-08', data)).toMatchObject({ streak: 3, activeToday: false, missedYesterday: false });
  });

  it('breaks on an empty weekday and flags it the next day', () => {
    const data = makeData({ checkins: [day('2026-11-30')] });
    expect(getRoutineStatus('2026-12-02', data)).toMatchObject({ streak: 0, missedYesterday: true });
  });

  it('counts weekend activity and reports this week', () => {
    const data = makeData({ checkins: [day('2026-11-28'), day('2026-11-30')] });
    expect(getRoutineStatus('2026-11-30', data)).toMatchObject({ streak: 2, activeThisWeek: 1 });
    expect(getRoutineStatus('2026-11-30', makeData())).toMatchObject({ streak: 0, missedYesterday: false });
  });
});

describe('getActivityLevel (0..4)', () => {
  it('returns 0 when nothing happened', () => {
    expect(getActivityLevel('2026-11-30', makeData())).toBe(0);
  });

  it('returns 1 when a question, source read, or single check happened without checkin', () => {
    const d1 = makeData({
      questions: [{ id: 'q1', cycleId: 'C01', text: '왜?', status: 'open', createdAt: '2026-11-30' }],
    });
    expect(getActivityLevel('2026-11-30', d1)).toBe(1);

    const d2 = makeData({
      sources: [{ id: 's1', cycleId: 'C01', title: '판결문', url: 'https://a.b', kind: 'primary', readAt: '2026-12-01' }],
    });
    expect(getActivityLevel('2026-12-01', d2)).toBe(1);

    const d3 = makeData({
      cycles: [makeCycle({ checks: { 'D4.타임라인': '2026-12-02' } })],
    });
    expect(getActivityLevel('2026-12-02', d3)).toBe(1);
  });

  it('returns 2 when checkin exists without 30m timer', () => {
    const data = makeData({
      checkins: [{ date: '2026-11-30', cycleId: 'C01', lines: '3줄 체크인' }],
    });
    expect(getActivityLevel('2026-11-30', data)).toBe(2);
  });

  it('returns 3 when checkin exists with >= 30 minutes', () => {
    const data = makeData({
      checkins: [{ date: '2026-11-30', cycleId: 'C01', lines: '3줄 체크인', minutes: 30 }],
    });
    expect(getActivityLevel('2026-11-30', data)).toBe(3);
  });

  it('returns 4 when all tasks of a checkpoint are completed on that date', () => {
    const data = makeData({
      cycles: [
        makeCycle({
          checks: {
            'D1.자료 훑기': '2026-11-30',
            'D1.사건 3줄 요약': '2026-11-30',
          },
        }),
      ],
    });
    expect(getActivityLevel('2026-11-30', data)).toBe(4);
  });
});

describe('getActivityGrid', () => {
  it('starts at 2026-11-30 and caps at 16 weeks', () => {
    const grid1 = getActivityGrid('2026-12-02', makeData());
    expect(grid1).toHaveLength(1);
    expect(grid1[0].monday).toBe('2026-11-30');

    const grid20 = getActivityGrid('2027-05-01', makeData(), 16);
    expect(grid20).toHaveLength(16);
  });

  it('extends back to the earliest activity before the routine start', () => {
    const data = makeData({
      checkins: [{ date: '2026-11-28', cycleId: 'C01', lines: '메모' }],
    });
    const grid = getActivityGrid('2026-11-29', data);
    expect(grid).toHaveLength(1);
    expect(grid[0].monday).toBe('2026-11-23');
    const sat = grid[0].days.find((d) => d.date === '2026-11-28');
    expect(sat?.level).toBe(2);
    expect(grid[0].days.find((d) => d.date === '2026-11-29')?.isFuture).toBe(false);
  });
});

describe('upsertCheckin', () => {
  it('creates a checkin when timer minutes arrive before any memo', () => {
    const data = upsertCheckin(makeData(), '2026-11-30', 'C01', (c) => {
      c.minutes = 30;
    });
    expect(data.checkins).toEqual([{ date: '2026-11-30', cycleId: 'C01', lines: '', minutes: 30 }]);
    upsertCheckin(data, '2026-11-30', 'C01', (c) => {
      c.lines = '메모';
    });
    expect(data.checkins).toHaveLength(1);
    expect(data.checkins[0]).toMatchObject({ lines: '메모', minutes: 30 });
  });
});

describe('startCycle', () => {
  it('starts on this Monday on weekdays and next Monday on weekends', () => {
    const wed = startCycle(makeData({ cycles: [makeCycle({ status: 'backlog', startDate: undefined })] }), 'C01', '2026-12-02');
    expect(wed.cycles[0]).toMatchObject({ status: 'active', startDate: '2026-11-30' });
    const sun = startCycle(makeData({ cycles: [makeCycle({ status: 'backlog', startDate: undefined })] }), 'C01', '2026-11-29');
    expect(sun.cycles[0].startDate).toBe('2026-11-30');
  });
});

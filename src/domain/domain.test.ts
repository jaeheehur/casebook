import { describe, expect, it } from 'vitest';
import {
  countSuccessfulDays,
  didMissYesterday,
  getCheckpointDates,
  getNextCheckpoint,
  getNextDeadline,
} from './cycle';
import { getActivityGrid, getActivityLevel } from './activity';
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
  it('returns D1 on start day and D4 after D1 passes', () => {
    const cycle = makeCycle();
    expect(getNextCheckpoint(cycle, '2026-11-30')?.id).toBe('D1');
    expect(getNextCheckpoint(cycle, '2026-12-01')?.id).toBe('D4');
    expect(getNextCheckpoint(cycle, '2026-12-03')?.id).toBe('D4');
    expect(getNextCheckpoint(cycle, '2026-12-06')?.id).toBe('D7');
    expect(getNextCheckpoint(cycle, '2026-12-15')?.id).toBe('D14');
  });

  it('keeps D4 active on D4 even when all tasks are checked so copy button remains', () => {
    const cycle = makeCycle({
      checks: {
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

  it('computes next deadline for D7 draft and D14 completion', () => {
    const cycle = makeCycle();
    expect(getNextDeadline(cycle, '2026-12-03')).toEqual({ label: '초안까지', daysLeft: 3 });
    expect(getNextDeadline(cycle, '2026-12-08')).toEqual({ label: '완성까지', daysLeft: 5 });
  });
});

describe('countSuccessfulDays', () => {
  it('counts only weekdays in the 14-day cycle that have a non-empty checkin', () => {
    const cycle = makeCycle({ startDate: '2026-11-30' });
    const checkins = [
      { date: '2026-11-30', cycleId: 'C01', lines: '월요일 기록' },
      { date: '2026-12-01', cycleId: 'C01', lines: '화요일 기록' },
      { date: '2026-12-05', cycleId: 'C01', lines: '토요일 기록 (주말 제외)' },
      { date: '2026-12-06', cycleId: 'C01', lines: '일요일 기록 (주말 제외)' },
      { date: '2026-12-07', cycleId: 'C01', lines: '   ' }, // empty
    ];
    expect(countSuccessfulDays(cycle, checkins)).toBe(2);
  });
});

describe('didMissYesterday', () => {
  it('returns false before cycle start and on Monday (yesterday is Sunday)', () => {
    expect(didMissYesterday('2026-11-30', [], '2026-11-30')).toBe(false);
    expect(didMissYesterday('2026-12-07', [], '2026-11-30')).toBe(false);
  });

  it('returns true on Tuesday if Monday had no checkin, and false if it did', () => {
    expect(didMissYesterday('2026-12-01', [], '2026-11-30')).toBe(true);
    expect(
      didMissYesterday('2026-12-01', [{ date: '2026-11-30', cycleId: 'C01', lines: '했다' }], '2026-11-30'),
    ).toBe(false);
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
});

import { describe, expect, it } from 'vitest';
import { addQuestion, dedupeQuestions } from './questions';
import type { DeepnoteData } from './types';

function data(): DeepnoteData {
  return { version: 1, cycles: [], checkins: [], questions: [], sources: [], cards: [], predictions: [] };
}

describe('questions', () => {
  it('ignores a repeated add of the same question', () => {
    const d = data();
    expect(addQuestion(d, 'C01', '심결은 뭘까?', '2026-11-28')).toBe(true);
    expect(addQuestion(d, 'C01', '  심결은   뭘까? ', '2026-11-28')).toBe(false);
    expect(addQuestion(d, 'C01', '   ', '2026-11-28')).toBe(false);
    expect(d.questions).toHaveLength(1);
  });

  it('merges existing duplicates, keeping the answer and furthest status', () => {
    const d = data();
    d.questions = [
      { id: 'a', cycleId: 'C01', text: '심결은 뭘까?', status: 'open', createdAt: '2026-11-28' },
      { id: 'b', cycleId: 'C01', text: '심결은 뭘까?', status: 'answered', answer: '무효심판 결과', createdAt: '2026-11-28' },
      { id: 'c', cycleId: 'C01', text: '다른 질문', status: 'open', createdAt: '2026-11-30' },
    ];
    expect(dedupeQuestions(d)).toBe(1);
    expect(d.questions.map((q) => q.id)).toEqual(['a', 'c']);
    expect(d.questions[0]).toMatchObject({ status: 'answered', answer: '무효심판 결과' });
  });
});

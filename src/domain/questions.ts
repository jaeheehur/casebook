import type { DeepnoteData, Question } from './types';

/** Two questions are the same if they read the same, ignoring spacing. */
export function questionKey(text: string): string {
  return text.trim().replace(/\s+/g, ' ');
}

export function findQuestion(data: DeepnoteData, text: string): Question | undefined {
  const key = questionKey(text);
  return data.questions.find((q) => questionKey(q.text) === key);
}

/** Adds an open question unless the same one already exists. Returns whether it was added. */
export function addQuestion(draft: DeepnoteData, cycleId: string, text: string, today: string): boolean {
  const clean = questionKey(text);
  if (!clean || findQuestion(draft, clean)) return false;
  draft.questions.unshift({
    id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    cycleId,
    text: clean,
    status: 'open',
    createdAt: today,
  });
  return true;
}

const STATUS_RANK: Record<Question['status'], number> = { open: 0, answered: 1, used: 2 };

/**
 * Collapses duplicate questions (e.g. from double taps) into one, keeping the furthest status
 * and any answer. Mutates `data`; returns how many were removed.
 */
export function dedupeQuestions(data: DeepnoteData): number {
  const kept = new Map<string, Question>();
  const result: Question[] = [];
  for (const q of data.questions) {
    const key = questionKey(q.text);
    const first = kept.get(key);
    if (!first) {
      kept.set(key, q);
      result.push(q);
      continue;
    }
    if (STATUS_RANK[q.status] > STATUS_RANK[first.status]) first.status = q.status;
    first.answer ??= q.answer;
    first.source ??= q.source;
    if (q.createdAt < first.createdAt) first.createdAt = q.createdAt;
  }
  const removed = data.questions.length - result.length;
  data.questions = result;
  return removed;
}

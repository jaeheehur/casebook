import type { Checkin, DeepnoteData } from './types';

/** Finds or creates the checkin for `date`, then lets `patch` edit it. Mutates and returns `draft`. */
export function upsertCheckin(
  draft: DeepnoteData,
  date: string,
  cycleId: string,
  patch: (checkin: Checkin) => void,
): DeepnoteData {
  let checkin = draft.checkins.find((c) => c.date === date);
  if (!checkin) {
    checkin = { date, cycleId, lines: '' };
    draft.checkins.push(checkin);
  }
  patch(checkin);
  return draft;
}

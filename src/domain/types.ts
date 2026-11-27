export type CheckpointId = 'D1' | 'D4' | 'D7' | 'D10' | 'D14';

export type Cycle = {
  id: string;
  title: string;
  industry: string;
  visibility: 'public' | 'private';
  status: 'backlog' | 'active' | 'done';
  order: number;
  startDate?: string; // 'YYYY-MM-DD', Monday
  checks: Record<string, string>; // e.g. 'D4.타임라인', 'depth.1차자료', 'step.3' -> 'YYYY-MM-DD'
  motives: { type: string; primary: boolean }[];
  defenses: string[];
  insight?: string;
  retro?: { deepest: string; change: string };
  notePath?: string;
  publishedUrl?: string;
};

export type Checkin = {
  date: string; // 'YYYY-MM-DD'
  cycleId: string;
  lines: string;
  minutes?: number;
  nextAction?: string;
};

export type Question = {
  id: string;
  cycleId: string;
  text: string;
  status: 'open' | 'answered' | 'used';
  answer?: string;
  source?: string;
  createdAt: string; // 'YYYY-MM-DD'
};

export type Source = {
  id: string;
  cycleId: string;
  title: string;
  url: string;
  kind: 'primary' | 'press';
  readAt?: string; // 'YYYY-MM-DD'
  takeaway?: string;
};

export type Card = {
  id: string;
  cycleId: string;
  front: string;
  back: string;
  box: 1 | 2 | 3;
  due: string;
};

export type Prediction = {
  id: string;
  cycleId: string;
  claim: string;
  range: [number, number];
  checkOn: string;
  hit?: boolean;
  missed?: string;
};

export type DeepnoteData = {
  version: 1;
  cycles: Cycle[];
  checkins: Checkin[];
  questions: Question[];
  sources: Source[];
  cards: Card[];
  predictions: Prediction[];
};

export type ActivityLevel = 0 | 1 | 2 | 3 | 4;

export type DayDetail = {
  date: string;
  level: ActivityLevel;
  checkinFirstLine?: string;
  questionCount: number;
  readSources: string[];
  completedCheckpoints: CheckpointId[];
};

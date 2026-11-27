import type { DeepnoteData } from '../domain/types';
import type { GitHubConfig } from './github';

const CONFIG_KEY = 'deepnote:config';
const CACHE_KEY = 'deepnote:cache';

export type CachedPayload = {
  data: DeepnoteData;
  sha: string | null;
  dirty: boolean;
  updatedAt: string;
};

export function createEmptyData(): DeepnoteData {
  return {
    version: 1,
    cycles: [],
    checkins: [],
    questions: [],
    sources: [],
    cards: [],
    predictions: [],
  };
}

export function loadConfig(): GitHubConfig | null {
  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GitHubConfig;
    if (!parsed.repo || !parsed.token) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveConfig(config: GitHubConfig | null): void {
  if (!config) {
    localStorage.removeItem(CONFIG_KEY);
    return;
  }
  localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
}

export function loadCache(): CachedPayload | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as CachedPayload;
  } catch {
    return null;
  }
}

export function saveCache(payload: CachedPayload): void {
  localStorage.setItem(CACHE_KEY, JSON.stringify(payload));
}

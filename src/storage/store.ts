import { writable } from 'svelte/store';
import { dedupeQuestions } from '../domain/questions';
import type { DeepnoteData } from '../domain/types';
import {
  readRemoteData,
  ShaConflictError,
  writeRemoteData,
  type GitHubConfig,
} from './github';
import {
  createEmptyData,
  loadCache,
  loadConfig,
  saveCache,
  saveConfig,
} from './cache';

export type SyncStatus =
  | 'idle'
  | 'local-only'
  | 'loading'
  | 'saving'
  | 'saved'
  | 'offline'
  | 'conflict'
  | 'error';

export type AppState = {
  data: DeepnoteData;
  sha: string | null;
  dirty: boolean;
  config: GitHubConfig | null;
  localMode: boolean;
  status: SyncStatus;
  message: string;
};

const cached = typeof localStorage !== 'undefined' ? loadCache() : null;
// Clean up duplicates left by earlier versions; a change marks the data dirty so it gets saved.
const cleanedOnLoad = cached ? dedupeQuestions(cached.data) > 0 : false;
const initialConfig = typeof localStorage !== 'undefined' ? loadConfig() : null;

const initialState: AppState = {
  data: cached?.data ?? createEmptyData(),
  sha: cached?.sha ?? null,
  dirty: (cached?.dirty ?? false) || cleanedOnLoad,
  config: initialConfig,
  localMode: !initialConfig && cached !== null,
  status: initialConfig ? 'idle' : cached ? 'local-only' : 'idle',
  message: '',
};

const innerStore = writable<AppState>(initialState);

let saveTimer: ReturnType<typeof setTimeout> | null = null;
let currentState: AppState = initialState;
// Bumped on every edit, so a save can tell whether edits arrived while it was in flight.
let revision = 0;
let saving = false;

innerStore.subscribe((s) => {
  currentState = s;
});

function persistCache(state: AppState): void {
  if (typeof localStorage === 'undefined') return;
  saveCache({
    data: state.data,
    sha: state.sha,
    dirty: state.dirty,
    updatedAt: new Date().toISOString(),
  });
}

function scheduleSave(delayMs = 1500): void {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = null;
    void flushRemoteSave();
  }, delayMs);
}

async function flushRemoteSave(): Promise<void> {
  const { config, data, sha, dirty } = currentState;
  if (!config || !dirty) return;
  if (saving) {
    // One save at a time; the edit that got us here is picked up right after.
    scheduleSave(500);
    return;
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    innerStore.update((s) => ({
      ...s,
      status: 'offline',
      message: '인터넷이 끊겼어요. 다시 연결되면 저장할게요.',
    }));
    return;
  }

  saving = true;
  const savingRevision = revision;
  innerStore.update((s) => ({ ...s, status: 'saving', message: '저장하는 중…' }));
  try {
    const res = await writeRemoteData(config, data, sha);
    const editedMeanwhile = revision !== savingRevision;
    innerStore.update((s) => {
      const next: AppState = {
        ...s,
        sha: res.sha,
        dirty: editedMeanwhile,
        status: editedMeanwhile ? 'saving' : 'saved',
        message: editedMeanwhile ? '저장하는 중…' : '저장했어요',
      };
      persistCache(next);
      return next;
    });
    saving = false;
    if (editedMeanwhile) scheduleSave(300);
  } catch (err) {
    saving = false;
    if (err instanceof ShaConflictError) {
      innerStore.update((s) => ({
        ...s,
        status: 'conflict',
        message: '다른 기기에서 바뀐 내용이 있어요',
      }));
    } else {
      const msg = err instanceof Error ? err.message : '저장하지 못했어요. 잠시 후 다시 시도할게요.';
      innerStore.update((s) => ({
        ...s,
        status: 'error',
        message: msg,
      }));
    }
  }
}

/** Pull the latest from GitHub unless there are local edits still waiting to go up. */
async function pullLatest(quiet: boolean): Promise<void> {
  const { config, dirty } = currentState;
  if (!config || dirty || saving) return;
  if (!quiet) innerStore.update((s) => ({ ...s, status: 'loading', message: '새로고침하는 중…' }));
  const startRevision = revision;
  try {
    const { data, sha } = await readRemoteData(config);
    if (revision !== startRevision) return; // the user edited while we were fetching; keep their edit
    const removed = dedupeQuestions(data);
    innerStore.update((s) => {
      const next: AppState = {
        ...s,
        data,
        sha,
        dirty: removed > 0,
        status: 'saved',
        message: quiet ? s.message : '최신 내용으로 바꿨어요',
      };
      persistCache(next);
      return next;
    });
    if (removed > 0) scheduleSave(300);
  } catch (err) {
    if (quiet) return;
    const msg = err instanceof Error ? err.message : '새로고침하지 못했어요';
    innerStore.update((s) => ({ ...s, status: 'error', message: msg }));
  }
}

export const appStore = {
  subscribe: innerStore.subscribe,

  async connectGitHub(config: GitHubConfig): Promise<boolean> {
    saveConfig(config);
    innerStore.update((s) => ({
      ...s,
      config,
      localMode: false,
      status: 'loading',
      message: '불러오는 중…',
    }));
    try {
      const { data, sha } = await readRemoteData(config);
      innerStore.update((s) => {
        const next: AppState = {
          ...s,
          data,
          sha,
          dirty: false,
          status: 'saved',
          message: '불러왔어요',
        };
        persistCache(next);
        return next;
      });
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : '연결하지 못했어요';
      innerStore.update((s) => ({
        ...s,
        status: 'error',
        message: msg,
      }));
      return false;
    }
  },

  useLocalOnly(seed?: DeepnoteData): void {
    saveConfig(null);
    innerStore.update((s) => {
      const next: AppState = {
        ...s,
        config: null,
        localMode: true,
        data: seed ?? s.data,
        status: 'local-only',
        message: '이 기기에만 저장하고 있어요',
      };
      persistCache(next);
      return next;
    });
  },

  disconnect(): void {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    saveConfig(null);
    innerStore.update((s) => ({
      ...s,
      config: null,
      localMode: false,
      status: 'idle',
      message: '',
    }));
  },

  /** Saves pending edits, or pulls the latest if there are none. */
  sync(): void {
    syncNow();
  },

  /** Discards local edits and loads what's on GitHub (used after a conflict). */
  async refresh(): Promise<void> {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = null;
    revision++;
    innerStore.update((s) => ({ ...s, dirty: false }));
    await pullLatest(false);
  },

  updateData(updater: (data: DeepnoteData) => DeepnoteData): void {
    revision++;
    innerStore.update((s) => {
      const cloned = structuredClone(s.data);
      const updated = updater(cloned);
      const next: AppState = {
        ...s,
        data: updated,
        dirty: Boolean(s.config),
        status: s.config ? s.status : 'local-only',
      };
      persistCache(next);
      return next;
    });

    if (currentState.config) scheduleSave();
  },
};

/** On open and whenever the app comes back to the front: push pending edits, otherwise pull. */
function syncNow(): void {
  if (!currentState.config) return;
  if (currentState.dirty) void flushRemoteSave();
  else void pullLatest(true);
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', syncNow);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') syncNow();
    else if (currentState.dirty) void flushRemoteSave(); // leaving the app: don't wait for the timer
  });
  syncNow();
}

import { writable } from 'svelte/store';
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
const initialConfig = typeof localStorage !== 'undefined' ? loadConfig() : null;

const initialState: AppState = {
  data: cached?.data ?? createEmptyData(),
  sha: cached?.sha ?? null,
  dirty: cached?.dirty ?? false,
  config: initialConfig,
  localMode: !initialConfig && cached !== null,
  status: initialConfig ? 'idle' : cached ? 'local-only' : 'idle',
  message: '',
};

const innerStore = writable<AppState>(initialState);

let saveTimer: ReturnType<typeof setTimeout> | null = null;
let currentState: AppState = initialState;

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

async function flushRemoteSave(): Promise<void> {
  const { config, data, sha, dirty } = currentState;
  if (!config || !dirty) return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    innerStore.update((s) => ({
      ...s,
      status: 'offline',
      message: '오프라인 상태입니다. 연결되면 저장합니다.',
    }));
    return;
  }

  innerStore.update((s) => ({ ...s, status: 'saving', message: '저장 중...' }));
  try {
    const res = await writeRemoteData(config, data, sha);
    innerStore.update((s) => {
      const next: AppState = {
        ...s,
        sha: res.sha,
        dirty: false,
        status: 'saved',
        message: '저장됨',
      };
      persistCache(next);
      return next;
    });
  } catch (err) {
    if (err instanceof ShaConflictError) {
      innerStore.update((s) => ({
        ...s,
        status: 'conflict',
        message: '다른 기기에서 바뀜, 새로고침',
      }));
    } else {
      const msg = err instanceof Error ? err.message : '저장 실패';
      innerStore.update((s) => ({
        ...s,
        status: 'error',
        message: msg,
      }));
    }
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
      message: '데이터 불러오는 중...',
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
          message: '불러옴',
        };
        persistCache(next);
        return next;
      });
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : '연결 실패';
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
        message: '로컬 캐시 모드',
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

  async refresh(): Promise<void> {
    const { config } = currentState;
    if (!config) return;
    innerStore.update((s) => ({ ...s, status: 'loading', message: '새로고침 중...' }));
    try {
      const { data, sha } = await readRemoteData(config);
      innerStore.update((s) => {
        const next: AppState = {
          ...s,
          data,
          sha,
          dirty: false,
          status: 'saved',
          message: '최신 데이터 반영됨',
        };
        persistCache(next);
        return next;
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '새로고침 실패';
      innerStore.update((s) => ({ ...s, status: 'error', message: msg }));
    }
  },

  updateData(updater: (data: DeepnoteData) => DeepnoteData): void {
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

    if (currentState.config) {
      if (saveTimer) clearTimeout(saveTimer);
      saveTimer = setTimeout(() => {
        saveTimer = null;
        void flushRemoteSave();
      }, 1500);
    }
  },
};

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    if (currentState.config && currentState.dirty) {
      void flushRemoteSave();
    }
  });
}

import type { DeepnoteData } from '../domain/types';

export type GitHubConfig = {
  repo: string; // 'owner/deepnote-data'
  token: string;
  path?: string; // defaults to 'deepnote.json'
};

export class ShaConflictError extends Error {
  constructor(message = '다른 기기에서 바뀜, 새로고침') {
    super(message);
    this.name = 'ShaConflictError';
  }
}

export class GitHubApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = 'GitHubApiError';
    this.status = status;
  }
}

function encodeUtf8Base64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function decodeUtf8Base64(base64: string): string {
  const clean = base64.replace(/\s+/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function buildUrl(config: GitHubConfig): string {
  const path = config.path ?? 'deepnote.json';
  const cleanRepo = config.repo.trim().replace(/^\/+|\/+$/g, '');
  return `https://api.github.com/repos/${cleanRepo}/contents/${path}`;
}

function buildHeaders(token: string): Record<string, string> {
  return {
    Authorization: `Bearer ${token.trim()}`,
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
  };
}

export async function readRemoteData(
  config: GitHubConfig,
  fetchFn: typeof fetch = fetch,
): Promise<{ data: DeepnoteData; sha: string }> {
  const res = await fetchFn(buildUrl(config), {
    method: 'GET',
    headers: buildHeaders(config.token),
    cache: 'no-store',
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new GitHubApiError(res.status, `GitHub 읽기 실패 (${res.status}): ${text}`);
  }

  const json = (await res.json()) as { content?: string; sha?: string };
  if (!json.content || !json.sha) {
    throw new GitHubApiError(500, 'GitHub 응답에 content 또는 sha가 없습니다.');
  }

  const decoded = decodeUtf8Base64(json.content);
  const data = JSON.parse(decoded) as DeepnoteData;
  return { data, sha: json.sha };
}

export async function writeRemoteData(
  config: GitHubConfig,
  data: DeepnoteData,
  sha: string | null,
  fetchFn: typeof fetch = fetch,
): Promise<{ sha: string }> {
  const body: Record<string, unknown> = {
    message: 'chore: update deepnote.json',
    content: encodeUtf8Base64(JSON.stringify(data, null, 2) + '\n'),
  };
  if (sha) {
    body.sha = sha;
  }

  const res = await fetchFn(buildUrl(config), {
    method: 'PUT',
    headers: buildHeaders(config.token),
    body: JSON.stringify(body),
  });

  if (res.status === 409 || res.status === 422) {
    throw new ShaConflictError();
  }

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new GitHubApiError(res.status, `GitHub 저장 실패 (${res.status}): ${text}`);
  }

  const json = (await res.json()) as { content?: { sha?: string } };
  const nextSha = json.content?.sha;
  if (!nextSha) {
    throw new GitHubApiError(500, 'GitHub 응답에 새 sha가 없습니다.');
  }
  return { sha: nextSha };
}

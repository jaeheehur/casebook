import { describe, expect, it } from 'vitest';
import { readRemoteData, ShaConflictError, writeRemoteData } from './github';
import type { DeepnoteData } from '../domain/types';

function encodeUtf8Base64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

const sampleData: DeepnoteData = {
  version: 1,
  cycles: [
    {
      id: 'C01',
      title: '고쿠사이 vs 유진테크',
      industry: '반도체 장비',
      visibility: 'public',
      status: 'active',
      order: 1,
      startDate: '2026-11-30',
      checks: {},
      motives: [],
      defenses: [],
    },
  ],
  checkins: [],
  questions: [],
  sources: [],
  cards: [],
  predictions: [],
};

describe('GitHub storage API (mocked)', () => {
  const config = { repo: 'user/deepnote-data', token: 'ghp_test' };

  it('reads and decodes UTF-8 Korean data and sha', async () => {
    const mockFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          sha: 'abc123',
          content: encodeUtf8Base64(JSON.stringify(sampleData)),
        }),
        { status: 200 },
      );

    const res = await readRemoteData(config, mockFetch);
    expect(res.sha).toBe('abc123');
    expect(res.data.cycles[0].title).toBe('고쿠사이 vs 유진테크');
  });

  it('writes UTF-8 data with sha and returns new sha', async () => {
    let capturedBody = '';
    const mockFetch: typeof fetch = async (_url, init) => {
      capturedBody = String(init?.body ?? '');
      return new Response(JSON.stringify({ content: { sha: 'def456' } }), { status: 200 });
    };

    const res = await writeRemoteData(config, sampleData, 'abc123', mockFetch);
    expect(res.sha).toBe('def456');
    const parsed = JSON.parse(capturedBody);
    expect(parsed.sha).toBe('abc123');
    expect(typeof parsed.content).toBe('string');
  });

  it('throws ShaConflictError on 409 conflict', async () => {
    const mockFetch: typeof fetch = async () => new Response('conflict', { status: 409 });
    await expect(writeRemoteData(config, sampleData, 'stale-sha', mockFetch)).rejects.toBeInstanceOf(
      ShaConflictError,
    );
  });
});

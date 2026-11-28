<script lang="ts">
  import { formatShortDate } from '../../domain/date';
  import { addQuestion, findQuestion } from '../../domain/questions';
  import { RESOURCE_SHORTCUTS } from '../../domain/rules';
  import type { DeepnoteData, Source } from '../../domain/types';
  import { appStore } from '../../storage/store';

  let { data, today, cycleId }: { data: DeepnoteData; today: string; cycleId: string } = $props();

  let sources = $derived(data.sources.filter((s) => s.cycleId === cycleId));
  let unread = $derived(sources.filter((s) => !s.readAt));
  let read = $derived(sources.filter((s) => s.readAt));

  // One memo open for editing at a time.
  let editingId = $state<string | null>(null);
  let memoDraft = $state('');
  let memoTimer: ReturnType<typeof setTimeout> | null = null;

  let showAdd = $state(false);
  let srcTitle = $state('');
  let srcUrl = $state('');
  let srcKind = $state<Source['kind']>('press');

  function toggleRead(sourceId: string) {
    appStore.updateData((draft) => {
      const src = draft.sources.find((s) => s.id === sourceId);
      if (!src) return draft;
      if (src.readAt) {
        src.readAt = undefined;
      } else {
        src.readAt = today;
        if (src.kind === 'primary') {
          const cycle = draft.cycles.find((c) => c.id === src.cycleId);
          if (cycle && !cycle.checks['depth.1차자료']) cycle.checks['depth.1차자료'] = today;
        }
      }
      return draft;
    });
  }

  function openMemo(src: Source) {
    if (editingId) saveMemo();
    editingId = src.id;
    memoDraft = src.takeaway ?? '';
  }

  function saveMemo() {
    if (memoTimer) clearTimeout(memoTimer);
    memoTimer = null;
    const id = editingId;
    if (!id) return;
    const text = memoDraft.trim() || undefined;
    if (data.sources.find((s) => s.id === id)?.takeaway === text) return;
    appStore.updateData((draft) => {
      const src = draft.sources.find((s) => s.id === id);
      if (src) src.takeaway = text;
      return draft;
    });
  }

  function onMemoInput() {
    // Save while typing, so closing the app mid-sentence doesn't lose it.
    if (memoTimer) clearTimeout(memoTimer);
    memoTimer = setTimeout(saveMemo, 600);
  }

  function closeMemo() {
    saveMemo();
    editingId = null;
  }

  function sendToQuestions(src: Source) {
    const text = src.takeaway?.trim();
    if (!text) return;
    appStore.updateData((draft) => {
      addQuestion(draft, src.cycleId, text, today);
      return draft;
    });
  }

  function addSource(e: Event) {
    e.preventDefault();
    if (!srcTitle.trim()) return;
    const title = srcTitle.trim();
    const url = srcUrl.trim();
    const kind = srcKind;
    appStore.updateData((draft) => {
      draft.sources.push({ id: `s_${Date.now()}`, cycleId, title, url, kind });
      return draft;
    });
    srcTitle = '';
    srcUrl = '';
  }
</script>

{#snippet row(src: Source)}
  <li class="src" class:is-read={Boolean(src.readAt)}>
    <input
      type="checkbox"
      class="read-box"
      checked={Boolean(src.readAt)}
      onchange={() => toggleRead(src.id)}
      aria-label="{src.title} 읽음 표시"
    />
    <div class="src-body">
      <p class="src-title">{src.title}</p>
      <p class="src-meta">
        <span class="kind" class:primary={src.kind === 'primary'}>{src.kind === 'primary' ? '원문' : '기사'}</span>
        {#if src.readAt}{formatShortDate(src.readAt)}에 읽음{/if}
      </p>

      {#if src.readAt}
        {#if editingId === src.id}
          <div class="memo-edit">
            <!-- svelte-ignore a11y_autofocus -->
            <input
              type="text"
              bind:value={memoDraft}
              oninput={onMemoInput}
              onkeydown={(e) => e.key === 'Enter' && closeMemo()}
              onblur={saveMemo}
              placeholder="읽고 남길 메모 한 줄"
              aria-label="{src.title} 메모"
              autofocus
            />
            <button type="button" class="mini primary" onclick={closeMemo}>완료</button>
          </div>
        {:else if src.takeaway}
          {@const inQuestions = Boolean(findQuestion(data, src.takeaway))}
          <div class="memo">
            <button type="button" class="memo-text" onclick={() => openMemo(src)} aria-label="메모 고치기">
              {src.takeaway}
            </button>
            <button
              type="button"
              class="mini"
              disabled={inQuestions}
              onclick={() => sendToQuestions(src)}
            >
              {inQuestions ? '질문에 있어요 ✓' : '질문으로 보내기'}
            </button>
          </div>
        {:else}
          <button type="button" class="add-memo" onclick={() => openMemo(src)}>+ 메모 남기기</button>
        {/if}
      {/if}
    </div>
    {#if src.url}
      <a class="open-link" href={src.url} target="_blank" rel="noopener noreferrer" aria-label="{src.title} 새 창에서 열기">↗</a>
    {/if}
  </li>
{/snippet}

<section class="card stack" aria-labelledby="sources-title">
  <div class="between">
    <h3 id="sources-title">자료</h3>
    {#if sources.length > 0}
      <span class="muted">{sources.length}개 중 {read.length}개 읽음</span>
    {/if}
  </div>

  {#if sources.length === 0}
    <p class="muted">아직 모은 자료가 없어요. 기사나 판결문을 하나 추가해 보세요.</p>
  {/if}

  {#if unread.length > 0}
    <div>
      <p class="group-label">읽을 자료</p>
      <ul class="src-list">
        {#each unread as src (src.id)}{@render row(src)}{/each}
      </ul>
    </div>
  {/if}

  {#if read.length > 0}
    <div>
      <p class="group-label">읽은 자료</p>
      <ul class="src-list">
        {#each read as src (src.id)}{@render row(src)}{/each}
      </ul>
    </div>
  {/if}

  {#if showAdd}
    <form class="add-panel stack" onsubmit={addSource}>
      <div class="kind-pick" role="radiogroup" aria-label="자료 종류">
        <button type="button" class="chip" class:active={srcKind === 'press'} aria-pressed={srcKind === 'press'} onclick={() => (srcKind = 'press')}>기사</button>
        <button type="button" class="chip" class:active={srcKind === 'primary'} aria-pressed={srcKind === 'primary'} onclick={() => (srcKind = 'primary')}>원문 (판결문·공시·특허)</button>
      </div>
      <input type="text" bind:value={srcTitle} placeholder="자료 제목" aria-label="자료 제목" />
      <input type="url" bind:value={srcUrl} placeholder="링크 (없어도 돼요)" aria-label="자료 링크" />
      <div class="between">
        <button type="button" onclick={() => (showAdd = false)}>닫기</button>
        <button type="submit" class="primary" disabled={!srcTitle.trim()}>자료 추가</button>
      </div>
      <div>
        <p class="group-label">어디서 찾지?</p>
        <div class="shortcuts">
          {#each RESOURCE_SHORTCUTS as sc (sc.name)}
            <a href={sc.url} target="_blank" rel="noopener noreferrer">{sc.name} <span class="muted">{sc.desc}</span></a>
          {/each}
        </div>
      </div>
    </form>
  {:else}
    <button type="button" class="add-toggle" onclick={() => (showAdd = true)}>+ 자료 추가</button>
  {/if}
</section>

<style>
  .src-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
  }

  .group-label {
    font-size: 0.8rem;
    color: var(--muted);
    margin-bottom: 2px;
  }

  .src {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    gap: 10px;
    align-items: start;
    padding: 10px 0;
  }

  .src + .src {
    border-top: 1px solid var(--pink-50);
  }

  .read-box {
    margin-top: 3px;
    border-radius: 50%;
  }

  .src-title {
    font-size: 0.95rem;
    line-height: 1.45;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  .is-read .src-title {
    color: var(--muted);
  }

  .src-meta {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-top: 3px;
    font-size: 0.75rem;
    color: var(--muted);
  }

  .kind {
    padding: 0 7px;
    border-radius: 999px;
    background: var(--pink-50);
  }

  .kind.primary {
    background: var(--pink-100);
    color: var(--accent-deep);
  }

  .open-link {
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    border-radius: 50%;
    text-decoration: none;
    color: var(--accent-deep);
    background: var(--pink-50);
    font-size: 0.9rem;
  }

  .memo {
    margin-top: 8px;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }

  .memo-text {
    all: unset;
    cursor: pointer;
    flex: 1 1 100%;
    padding: 7px 12px;
    border-radius: 4px 14px 14px 14px;
    background: var(--pink-50);
    font-size: 0.88rem;
    line-height: 1.5;
    white-space: normal;
  }

  .memo-text:focus-visible {
    outline: 2.5px solid var(--accent);
  }

  .memo-edit {
    margin-top: 8px;
    display: flex;
    gap: 6px;
  }

  .memo-edit input {
    padding: 7px 12px;
    font-size: 0.9rem;
  }

  .mini {
    min-height: 30px;
    padding: 3px 12px;
    font-size: 0.78rem;
    border-bottom-width: 1.5px;
  }

  .add-memo {
    all: unset;
    cursor: pointer;
    margin-top: 4px;
    font-size: 0.8rem;
    color: var(--accent-deep);
  }

  .add-memo:focus-visible {
    outline: 2.5px solid var(--accent);
  }

  .add-toggle {
    border-style: dashed;
    color: var(--accent-deep);
  }

  .add-panel {
    padding-top: 12px;
    border-top: 1.5px dashed var(--line);
    gap: 10px;
  }

  .kind-pick {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .shortcuts {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .shortcuts a {
    font-size: 0.8rem;
    text-decoration: none;
    padding: 4px 10px;
    border-radius: 999px;
    background: var(--pink-50);
  }
</style>

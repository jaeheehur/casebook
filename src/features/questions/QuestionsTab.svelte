<script lang="ts">
  import type { DeepnoteData, Question } from '../../domain/types';
  import { appStore } from '../../storage/store';

  let { data, today }: { data: DeepnoteData; today: string } = $props();

  let activeCycle = $derived(data.cycles.find((c) => c.status === 'active') ?? null);
  let newQuestion = $state('');
  let filterStatus = $state<'all' | Question['status']>('all');
  let editingId = $state<string | null>(null);
  let answerDraft = $state('');
  let sourceDraft = $state('');

  const statusLabels: Record<Question['status'], string> = {
    open: '열림',
    answered: '답 찾음',
    used: '글에 씀',
  };

  let visibleQuestions = $derived(
    data.questions.filter((q) => (filterStatus === 'all' ? true : q.status === filterStatus)),
  );

  function addQuestion(e: Event) {
    e.preventDefault();
    if (!newQuestion.trim()) return;
    const text = newQuestion.trim();
    const cycleId = activeCycle?.id ?? 'C01';
    appStore.updateData((draft) => {
      draft.questions.unshift({
        id: `q_${Date.now()}`,
        cycleId,
        text,
        status: 'open',
        createdAt: today,
      });
      return draft;
    });
    newQuestion = '';
  }

  function setStatus(id: string, status: Question['status']) {
    appStore.updateData((draft) => {
      const q = draft.questions.find((item) => item.id === id);
      if (q) q.status = status;
      return draft;
    });
  }

  function startEdit(q: Question) {
    if (editingId === q.id) {
      editingId = null;
      return;
    }
    editingId = q.id;
    answerDraft = q.answer ?? '';
    sourceDraft = q.source ?? '';
  }

  function saveAnswer(id: string) {
    appStore.updateData((draft) => {
      const q = draft.questions.find((item) => item.id === id);
      if (!q) return draft;
      q.answer = answerDraft.trim() || undefined;
      q.source = sourceDraft.trim() || undefined;
      if (q.answer && q.status === 'open') {
        q.status = 'answered';
      }
      return draft;
    });
    editingId = null;
  }
</script>

<div class="stack">
  <form class="row" onsubmit={addQuestion}>
    <input
      type="text"
      bind:value={newQuestion}
      placeholder="? 새 질문 한 줄 추가"
      aria-label="새 질문"
    />
    <button type="submit" class="primary" disabled={!newQuestion.trim()}>추가</button>
  </form>

  <div class="row filter-row">
    <button
      type="button"
      class="chip"
      class:active={filterStatus === 'all'}
      onclick={() => (filterStatus = 'all')}
    >
      전체 ({data.questions.length})
    </button>
    {#each (['open', 'answered', 'used'] as const) as st}
      <button
        type="button"
        class="chip"
        class:active={filterStatus === st}
        onclick={() => (filterStatus = st)}
      >
        {statusLabels[st]} ({data.questions.filter((q) => q.status === st).length})
      </button>
    {/each}
  </div>

  {#if visibleQuestions.length === 0}
    <p class="muted">해당 상태의 질문이 없습니다.</p>
  {:else}
    <div class="stack">
      {#each visibleQuestions as q (q.id)}
        <article class="card stack">
          <div class="between">
            <span class="muted">{q.cycleId} · {q.createdAt}</span>
            <button type="button" class="small-btn" onclick={() => startEdit(q)}>
              {editingId === q.id ? '닫기' : '답·출처'}
            </button>
          </div>

          <div class="q-text">{q.text}</div>

          {#if q.answer || q.source}
            <div class="answer-box">
              {#if q.answer}<div>답: {q.answer}</div>{/if}
              {#if q.source}<div class="muted">출처: {q.source}</div>{/if}
            </div>
          {/if}

          <div class="row status-row">
            {#each (['open', 'answered', 'used'] as const) as st}
              <button
                type="button"
                class="chip"
                class:active={q.status === st}
                onclick={() => setStatus(q.id, st)}
              >
                {statusLabels[st]}
              </button>
            {/each}
          </div>

          {#if editingId === q.id}
            <div class="stack edit-box">
              <input type="text" bind:value={answerDraft} placeholder="한 줄 답" />
              <input type="text" bind:value={sourceDraft} placeholder="출처 (문서, 링크 등)" />
              <button type="button" class="primary" onclick={() => saveAnswer(q.id)}>
                저장
              </button>
            </div>
          {/if}
        </article>
      {/each}
    </div>
  {/if}
</div>

<style>
  form.row input {
    flex: 1;
  }

  .filter-row,
  .status-row {
    flex-wrap: wrap;
  }

  .small-btn {
    padding: 3px 8px;
    font-size: 0.8rem;
  }

  .q-text {
    font-weight: 500;
  }

  .answer-box {
    border-left: 2px solid var(--line);
    padding-left: 10px;
    font-size: 0.9rem;
  }

  .edit-box {
    border-top: 1px solid var(--line);
    padding-top: 10px;
  }
</style>

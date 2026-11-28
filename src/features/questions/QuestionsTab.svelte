<script lang="ts">
  import { formatKoreanDate } from '../../domain/date';
  import { addQuestion } from '../../domain/questions';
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
    open: '아직 몰라요',
    answered: '답 찾았어요',
    used: '글에 썼어요',
  };

  let cycleTitles = $derived(new Map(data.cycles.map((c) => [c.id, c.title])));

  let visibleQuestions = $derived(
    data.questions.filter((q) => (filterStatus === 'all' ? true : q.status === filterStatus)),
  );

  let duplicateHint = $state(false);

  function submitQuestion(e: Event) {
    e.preventDefault();
    if (!newQuestion.trim()) return;
    const text = newQuestion;
    const cycleId = activeCycle?.id ?? '';
    let added = false;
    appStore.updateData((draft) => {
      added = addQuestion(draft, cycleId, text, today);
      return draft;
    });
    duplicateHint = !added;
    if (added) newQuestion = '';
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
  <form class="row" onsubmit={submitQuestion}>
    <input
      type="text"
      bind:value={newQuestion}
      oninput={() => (duplicateHint = false)}
      placeholder="궁금한 점을 한 줄로 적어 보세요"
      aria-label="새 질문"
    />
    <button type="submit" class="primary" disabled={!newQuestion.trim()}>적기</button>
  </form>
  {#if duplicateHint}
    <p class="muted dup-hint">이미 있는 질문이에요.</p>
  {/if}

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
    <p class="muted empty">
      {data.questions.length === 0
        ? '아직 질문이 없어요. 자료를 읽다가 궁금한 게 생기면 적어 두세요.'
        : '여기에 해당하는 질문은 없어요.'}
    </p>
  {:else}
    <div class="stack">
      {#each visibleQuestions as q (q.id)}
        <article class="card stack">
          <div class="between">
            <span class="muted">{cycleTitles.get(q.cycleId) ?? '주제 없음'} · {formatKoreanDate(q.createdAt)}</span>
            <button type="button" class="small-btn" onclick={() => startEdit(q)}>
              {editingId === q.id ? '닫기' : q.answer ? '답 고치기' : '답 적기'}
            </button>
          </div>

          <div class="q-text">{q.text}</div>

          {#if q.answer || q.source}
            <div class="answer-box">
              {#if q.answer}<div>💡 {q.answer}</div>{/if}
              {#if q.source}<div class="muted">어디서: {q.source}</div>{/if}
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
              <input type="text" bind:value={answerDraft} placeholder="알아낸 답 한 줄" />
              <input type="text" bind:value={sourceDraft} placeholder="어디서 알았는지 (문서 이름, 링크 등)" />
              <button type="button" class="primary" onclick={() => saveAnswer(q.id)}>
                답 저장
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
    padding: 3px 12px;
    min-height: 32px;
    font-size: 0.8rem;
  }

  .dup-hint {
    margin-top: -6px;
    font-size: 0.8rem;
  }

  .empty {
    text-align: center;
    padding: 24px 0;
  }

  .q-text {
    font-weight: 500;
  }

  .answer-box {
    background: var(--pink-50);
    border-radius: 14px;
    padding: 8px 12px;
    font-size: 0.9rem;
  }

  .edit-box {
    border-top: 1.5px dashed var(--line);
    padding-top: 10px;
  }
</style>

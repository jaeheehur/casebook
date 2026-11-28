<script lang="ts">
  import type { DeepnoteData } from '../../domain/types';
  import { addQuestion } from '../../domain/questions';
  import { appStore } from '../../storage/store';

  let { data, today }: { data: DeepnoteData; today: string } = $props();

  let text = $state('');
  let added = $state(false);
  let note = $state('');
  let inputEl: HTMLInputElement | undefined = $state();
  let cycleId = $derived(data.cycles.find((c) => c.status === 'active')?.id ?? '');

  $effect(() => {
    // Press "?" anywhere (outside a text field) to jot a question.
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.key !== '?' || t?.closest('input, textarea, select, [contenteditable]')) return;
      e.preventDefault();
      inputEl?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  function add(e: Event) {
    e.preventDefault();
    const q = text.trim();
    if (!q) return;
    let isNew = false;
    appStore.updateData((draft) => {
      isNew = addQuestion(draft, cycleId, q, today);
      return draft;
    });
    text = '';
    added = true;
    note = isNew ? '질문 목록에 넣었어요 ✓' : '이미 있는 질문이에요';
    setTimeout(() => (added = false), 1800);
  }
</script>

<form class="quick" onsubmit={add}>
  <label class="sr-only" for="quick-q">궁금한 점 메모</label>
  <input
    id="quick-q"
    bind:this={inputEl}
    type="text"
    bind:value={text}
    placeholder={added ? note : '궁금한 점 바로 적기'}
    title="컴퓨터에서는 ? 키를 누르면 바로 여기로 와요"
  />
  <button type="submit" class="primary" disabled={!text.trim()}>적기</button>
</form>

<style>
  .quick {
    position: fixed;
    left: 50%;
    bottom: calc(12px + env(safe-area-inset-bottom));
    transform: translateX(-50%);
    width: min(652px, calc(100% - 24px));
    display: flex;
    gap: 6px;
    padding: 6px;
    background: var(--surface);
    border: 1.5px solid var(--pink-200);
    border-radius: 999px;
    box-shadow: 0 6px 20px rgba(238, 100, 146, 0.16);
    z-index: 10;
  }

  .quick input {
    flex: 1;
    border: none;
    border-radius: 999px;
    padding: 8px 14px;
  }
</style>

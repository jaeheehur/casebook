<script lang="ts">
  import {
    countSuccessfulDays,
    didMissYesterday,
    getLatestNextAction,
    getNextCheckpoint,
    getNextDeadline,
  } from '../../domain/cycle';
  import type { DeepnoteData } from '../../domain/types';
  import { appStore } from '../../storage/store';
  import ActivityGrid from '../activity/ActivityGrid.svelte';

  let { data, today }: { data: DeepnoteData; today: string } = $props();

  let activeCycle = $derived(data.cycles.find((c) => c.status === 'active') ?? null);
  let nextCp = $derived(activeCycle ? getNextCheckpoint(activeCycle, today) : null);
  let deadline = $derived(activeCycle ? getNextDeadline(activeCycle, today) : null);
  let successCount = $derived(activeCycle ? countSuccessfulDays(activeCycle, data.checkins) : 0);
  let missedYesterday = $derived(didMissYesterday(today, data.checkins, activeCycle?.startDate));
  let morningAction = $derived(getLatestNextAction(data.checkins, today));

  let unreadSourceCount = $derived(
    activeCycle
      ? data.sources.filter((s) => s.cycleId === activeCycle.id && !s.readAt).length
      : 0,
  );
  let openQuestionCount = $derived(
    activeCycle
      ? data.questions.filter((q) => q.cycleId === activeCycle.id && q.status === 'open').length
      : 0,
  );

  let todayCheckin = $derived(data.checkins.find((c) => c.date === today));
  let linesInput = $state('');
  let nextActionInput = $state('');
  let questionInput = $state('');
  let copied = $state(false);
  let checkinSavedMsg = $state('');
  let checkinTextarea: HTMLTextAreaElement | undefined = $state();

  $effect(() => {
    linesInput = todayCheckin?.lines ?? '';
    nextActionInput = todayCheckin?.nextAction ?? '';
  });

  // 30-minute timer
  const TOTAL_SECONDS = 30 * 60;
  let secondsLeft = $state(TOTAL_SECONDS);
  let timerRunning = $state(false);
  let timerId: ReturnType<typeof setInterval> | null = null;

  function formatTimer(sec: number): string {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  }

  function toggleTimer() {
    if (timerRunning) {
      if (timerId) clearInterval(timerId);
      timerId = null;
      timerRunning = false;
      return;
    }
    timerRunning = true;
    timerId = setInterval(() => {
      if (secondsLeft > 1) {
        secondsLeft -= 1;
      } else {
        secondsLeft = 0;
        if (timerId) clearInterval(timerId);
        timerId = null;
        timerRunning = false;
        recordTimerMinutes(30);
        checkinTextarea?.focus();
      }
    }, 1000);
  }

  function resetTimer() {
    if (timerId) clearInterval(timerId);
    timerId = null;
    timerRunning = false;
    secondsLeft = TOTAL_SECONDS;
  }

  function recordTimerMinutes(mins: number) {
    if (!activeCycle) return;
    appStore.updateData((draft) => {
      const existing = draft.checkins.find((c) => c.date === today);
      if (existing) {
        existing.minutes = Math.max(existing.minutes ?? 0, mins);
      }
      return draft;
    });
  }

  function toggleTask(key: string) {
    if (!activeCycle) return;
    const cycleId = activeCycle.id;
    appStore.updateData((draft) => {
      const c = draft.cycles.find((item) => item.id === cycleId);
      if (!c) return draft;
      if (c.checks[key]) {
        delete c.checks[key];
      } else {
        c.checks[key] = today;
      }
      return draft;
    });
  }

  async function copyPrompt(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      copied = true;
      setTimeout(() => (copied = false), 2000);
    } catch {
      copied = false;
    }
  }

  function saveCheckin(e: Event) {
    e.preventDefault();
    if (!activeCycle || !linesInput.trim()) return;
    const elapsedMins = Math.floor((TOTAL_SECONDS - secondsLeft) / 60);
    const cycleId = activeCycle.id;
    const lines = linesInput.trim();
    const nextAction = nextActionInput.trim() || undefined;

    appStore.updateData((draft) => {
      const existing = draft.checkins.find((c) => c.date === today);
      if (existing) {
        existing.lines = lines;
        existing.nextAction = nextAction;
        if (elapsedMins >= 30) existing.minutes = Math.max(existing.minutes ?? 0, 30);
      } else {
        draft.checkins.push({
          date: today,
          cycleId,
          lines,
          ...(elapsedMins >= 30 ? { minutes: 30 } : {}),
          ...(nextAction ? { nextAction } : {}),
        });
      }
      return draft;
    });
    checkinSavedMsg = '오늘 체크인 저장됨';
    setTimeout(() => (checkinSavedMsg = ''), 2000);
  }

  function addQuickQuestion(e: Event) {
    e.preventDefault();
    if (!activeCycle || !questionInput.trim()) return;
    const text = questionInput.trim();
    const cycleId = activeCycle.id;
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
    questionInput = '';
  }
</script>

<div class="stack">
  {#if missedYesterday}
    <div class="notice-banner">오늘은 3줄만 써도 된다</div>
  {/if}

  {#if morningAction}
    <div class="card next-action-card">
      <span class="muted">오늘 8시 첫 행동</span>
      <div>{morningAction}</div>
    </div>
  {/if}

  {#if activeCycle}
    <header class="between cycle-header">
      <div>
        <div class="cycle-title">
          <strong>{activeCycle.id}</strong> {activeCycle.title}
        </div>
        <div class="muted">{activeCycle.industry}</div>
      </div>
      {#if deadline}
        <div class="deadline-num">
          {deadline.daysLeft === 0
            ? 'D-Day'
            : deadline.daysLeft > 0
              ? `D-${deadline.daysLeft}`
              : `D+${Math.abs(deadline.daysLeft)}`}
          <span class="muted">· {deadline.label}</span>
        </div>
      {/if}
    </header>

    {#if nextCp && (nextCp.id === 'D1' || nextCp.id === 'D4') && unreadSourceCount > 0}
      <a class="hint-link" href="#/cycles">읽을 자료 {unreadSourceCount}건 →</a>
    {/if}

    {#if nextCp && (nextCp.id === 'D4' || nextCp.id === 'D7' || nextCp.id === 'D10') && openQuestionCount > 0}
      <a class="hint-link" href="#/questions">열린 질문 {openQuestionCount}개 중 하나를 골라 파기 →</a>
    {/if}

    {#if nextCp}
      <section class="card stack">
        <div class="between">
          <div class="cp-heading">
            <span class="accent-dot" aria-hidden="true">●</span>
            <strong>다음 체크포인트</strong> {nextCp.id} {nextCp.weekday} · {nextCp.title}
          </div>
        </div>

        <ul class="task-list">
          {#each nextCp.tasks as task}
            <li>
              <label class="task-item">
                <input
                  type="checkbox"
                  checked={task.done}
                  onchange={() => toggleTask(task.key)}
                />
                <span class:done={task.done}>{task.label}</span>
              </label>
            </li>
          {/each}
        </ul>

        {#if nextCp.allDone}
          <button
            type="button"
            class="primary"
            onclick={() => copyPrompt(nextCp.copyText)}
          >
            {copied ? '복사됨!' : `"${nextCp.copyText}" 복사`}
          </button>
        {/if}
      </section>
    {/if}

    <section class="card between timer-card">
      <div>
        <span class="muted">깊이 시간</span>
        <div class="timer-display">{formatTimer(secondsLeft)}</div>
      </div>
      <div class="row">
        <button type="button" class="primary" onclick={toggleTimer}>
          {timerRunning ? '일시정지' : secondsLeft === 0 ? '완료' : '시작'}
        </button>
        {#if secondsLeft < TOTAL_SECONDS}
          <button type="button" onclick={resetTimer}>초기화</button>
        {/if}
      </div>
    </section>

    <form class="card stack" onsubmit={saveCheckin}>
      <label class="stack-sm">
        <span class="muted">오늘의 3줄</span>
        <textarea
          bind:this={checkinTextarea}
          bind:value={linesInput}
          rows="3"
          placeholder="오늘 파고든 내용 3줄 (이것만 써도 성공)"
        ></textarea>
      </label>

      <label class="stack-sm">
        <span class="muted">내일 8시에 할 첫 행동</span>
        <input
          type="text"
          bind:value={nextActionInput}
          placeholder="예: KIPRIS에서 '277 특허 청구항 1항 읽기"
        />
      </label>

      <div class="between">
        <span class="muted">{checkinSavedMsg}</span>
        <button type="submit" class="primary" disabled={!linesInput.trim()}>
          체크인 저장
        </button>
      </div>
    </form>

    <ActivityGrid {data} {today} {successCount} />

    <form class="row quick-q" onsubmit={addQuickQuestion}>
      <input
        type="text"
        bind:value={questionInput}
        placeholder="? 질문 메모 한 줄"
        aria-label="질문 메모 한 줄"
      />
      <button type="submit" disabled={!questionInput.trim()}>+</button>
    </form>
  {:else}
    <div class="card stack">
      <p>진행 중인 사이클이 없습니다.</p>
      <a href="#/cycles">사이클 탭에서 시작할 주제를 고르세요 →</a>
    </div>
  {/if}
</div>

<style>
  .notice-banner {
    padding: 8px 12px;
    border-left: 3px solid var(--accent);
    background: var(--surface);
    font-size: 0.92rem;
  }

  .next-action-card {
    padding: 10px 14px;
  }

  .cycle-header {
    padding: 4px 0;
    border-bottom: 1px solid var(--line);
    flex-wrap: wrap;
  }

  .cycle-title {
    font-size: 1.05rem;
    min-width: 0;
  }

  .deadline-num {
    font-size: 1.2rem;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    text-align: right;
    white-space: nowrap;
  }

  .deadline-num .muted {
    font-weight: 400;
  }

  .hint-link {
    display: block;
    font-size: 0.9rem;
    text-decoration: none;
    padding: 6px 10px;
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: 6px;
  }

  .accent-dot {
    color: var(--accent);
    margin-right: 4px;
  }

  .task-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .task-item {
    display: flex;
    align-items: center;
    gap: 8px;
    cursor: pointer;
  }

  .task-item .done {
    text-decoration: line-through;
    color: var(--muted);
  }

  .timer-card {
    flex-wrap: wrap;
  }

  .timer-display {
    font-size: 1.5rem;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }

  .stack-sm {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .quick-q input {
    flex: 1;
  }
</style>

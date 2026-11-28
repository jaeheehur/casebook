<script lang="ts">
  import { getActivityDates } from '../../domain/activity';
  import { upsertCheckin } from '../../domain/checkin';
  import {
    getCheckpointStatuses,
    getLatestNextAction,
    getNextCheckpoint,
    startCycle,
  } from '../../domain/cycle';
  import { formatKoreanDate, formatShortDate } from '../../domain/date';
  import { getRoutineStatus } from '../../domain/routine';
  import type { DeepnoteData } from '../../domain/types';
  import { appStore } from '../../storage/store';
  import ActivityGrid from '../activity/ActivityGrid.svelte';
  import CycleRibbon from './CycleRibbon.svelte';
  import {
    FOCUS_SECONDS,
    elapsedSeconds,
    freshTimer,
    loadTimer,
    pauseTimer,
    saveTimer,
    startTimer,
    type FocusTimer,
  } from './timer';

  let { data, today }: { data: DeepnoteData; today: string } = $props();

  let activeCycle = $derived(data.cycles.find((c) => c.status === 'active') ?? null);
  let checkpoints = $derived(activeCycle ? getCheckpointStatuses(activeCycle, today) : []);
  let nextCp = $derived(activeCycle ? getNextCheckpoint(activeCycle, today) : null);
  let allDone = $derived(checkpoints.length > 0 && checkpoints.every((c) => c.allDone));
  let overdue = $derived(nextCp !== null && nextCp.daysLeft < 0 && !nextCp.allDone);
  let routine = $derived(getRoutineStatus(today, data));
  let activeDates = $derived(getActivityDates(data));
  let morningAction = $derived(getLatestNextAction(data.checkins, today));
  let upNext = $derived(
    data.cycles.filter((c) => c.status === 'backlog').sort((a, b) => a.order - b.order).slice(0, 2),
  );

  let unreadSourceCount = $derived(
    activeCycle ? data.sources.filter((s) => s.cycleId === activeCycle.id && !s.readAt).length : 0,
  );
  let openQuestionCount = $derived(
    activeCycle
      ? data.questions.filter((q) => q.cycleId === activeCycle.id && q.status === 'open').length
      : 0,
  );

  // --- Today's memo: saved automatically while typing ---
  let todayCheckin = $derived(data.checkins.find((c) => c.date === today));
  let linesInput = $state('');
  let nextActionInput = $state('');
  let memoState = $state<'idle' | 'typing' | 'saved'>('idle');
  let memoTimer: ReturnType<typeof setTimeout> | null = null;
  let memoEl: HTMLTextAreaElement | undefined = $state();
  let nextActionEl: HTMLInputElement | undefined = $state();

  $effect(() => {
    // Pull in the stored memo (first load, refresh from another device) unless the user is mid-edit.
    const c = todayCheckin;
    if (memoTimer || document.activeElement === memoEl || document.activeElement === nextActionEl) return;
    linesInput = c?.lines ?? '';
    nextActionInput = c?.nextAction ?? '';
  });

  function scheduleMemoSave() {
    memoState = 'typing';
    if (memoTimer) clearTimeout(memoTimer);
    memoTimer = setTimeout(flushMemo, 700);
  }

  function flushMemo() {
    if (memoTimer) clearTimeout(memoTimer);
    memoTimer = null;
    if (!activeCycle) return;
    const lines = linesInput;
    const nextAction = nextActionInput.trim() || undefined;
    if (!todayCheckin && !lines.trim() && !nextAction) {
      memoState = 'idle';
      return;
    }
    if (todayCheckin && todayCheckin.lines === lines && todayCheckin.nextAction === nextAction) {
      memoState = 'saved';
      return;
    }
    const cycleId = activeCycle.id;
    appStore.updateData((draft) =>
      upsertCheckin(draft, today, cycleId, (c) => {
        c.lines = lines;
        c.nextAction = nextAction;
      }),
    );
    memoState = 'saved';
  }

  // --- 30-minute focus timer: keeps running across reloads ---
  let timer = $state<FocusTimer>(freshTimer(''));
  let now = $state(Date.now());
  let elapsed = $derived(elapsedSeconds(timer, now));
  let secondsLeft = $derived(FOCUS_SECONDS - elapsed);
  let timerDone = $derived(secondsLeft === 0);

  $effect(() => {
    if (timer.date !== today) timer = loadTimer(today);
  });

  $effect(() => {
    if (timer.runningSince === null) return;
    const id = setInterval(() => {
      now = Date.now();
      if (elapsedSeconds(timer, now) >= FOCUS_SECONDS) finishTimer();
    }, 1000);
    return () => clearInterval(id);
  });

  function setTimer(next: FocusTimer) {
    timer = next;
    saveTimer(next);
  }

  function recordMinutes(mins: number) {
    if (!activeCycle || mins <= 0) return;
    const cycleId = activeCycle.id;
    appStore.updateData((draft) =>
      upsertCheckin(draft, today, cycleId, (c) => {
        c.minutes = Math.max(c.minutes ?? 0, mins);
      }),
    );
  }

  function toggleTimer() {
    now = Date.now();
    if (timer.runningSince !== null) {
      setTimer(pauseTimer(timer, now));
      recordMinutes(Math.floor(elapsedSeconds(timer, now) / 60));
    } else if (!timerDone) {
      setTimer(startTimer(timer, now));
    }
  }

  function finishTimer() {
    now = Date.now();
    setTimer({ ...pauseTimer(timer, now), elapsedMs: FOCUS_SECONDS * 1000 });
    recordMinutes(30);
    memoEl?.focus();
  }

  function resetTimer() {
    now = Date.now();
    setTimer(freshTimer(today));
  }

  function formatTimer(sec: number): string {
    return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
  }

  // Ring progress for the timer circle.
  const RING_R = 52;
  const RING_C = 2 * Math.PI * RING_R;

  // --- Checklist ---
  function toggleTask(key: string) {
    if (!activeCycle) return;
    const cycleId = activeCycle.id;
    appStore.updateData((draft) => {
      const c = draft.cycles.find((item) => item.id === cycleId);
      if (!c) return draft;
      if (c.checks[key]) delete c.checks[key];
      else c.checks[key] = today;
      return draft;
    });
  }

  function begin(cycleId: string) {
    appStore.updateData((draft) => startCycle(draft, cycleId, today));
  }
</script>

<div class="stack">
  {#if routine.missedYesterday && !routine.activeToday}
    <p class="nudge">어제는 기록이 없었어요. 오늘 3줄만 써도 다시 이어져요 🌷</p>
  {/if}

  {#if activeCycle && activeCycle.startDate}
    <section class="card topic stack" aria-labelledby="topic-title">
      <div>
        <h2 id="topic-title">{activeCycle.title}</h2>
        <p class="muted">
          {activeCycle.industry} · {formatShortDate(activeCycle.startDate)}부터 2주 동안 글 한 편
          {#if activeCycle.visibility === 'private'}<span class="badge-private">🔒 나만 보기</span>{/if}
        </p>
      </div>

      <CycleRibbon startDate={activeCycle.startDate} {today} {checkpoints} {activeDates} />

      {#if allDone}
        <p class="deadline done">이번 주제를 다 끝냈어요! 🎉 주제 탭에서 다음 주제를 골라 주세요.</p>
      {:else if nextCp}
        <p class="deadline" class:late={overdue}>
          {#if overdue}
            ‘{nextCp.title}’ 단계가 {Math.abs(nextCp.daysLeft)}일 밀렸어요. 오늘 끝내 봐요!
          {:else if nextCp.daysLeft === 0}
            오늘이 ‘{nextCp.title}’ 마감날이에요
          {:else}
            {nextCp.weekday}요일까지 ‘{nextCp.title}’ · <strong>{nextCp.daysLeft}일</strong> 남았어요
          {/if}
        </p>
      {/if}
    </section>

    {#if nextCp && !allDone}
      <section class="card stack" class:late-card={overdue} aria-labelledby="todo-title">
        <div>
          <h3 id="todo-title">{nextCp.emoji} {overdue ? '밀린 할 일' : '이번에 할 일'} · {nextCp.title}</h3>
          <p class="muted">{nextCp.dayLabel}, {formatKoreanDate(nextCp.date)}까지</p>
        </div>

        <ul class="task-list">
          {#each nextCp.tasks as task (task.key)}
            <li>
              <label class="task-item">
                <input type="checkbox" checked={task.done} onchange={() => toggleTask(task.key)} />
                <span class:done={task.done}>{task.label}</span>
              </label>
            </li>
          {/each}
        </ul>

        {#if (nextCp.id === 'D1' || nextCp.id === 'D4') && unreadSourceCount > 0}
          <a class="hint-link" href="#/cycles">아직 안 읽은 자료 {unreadSourceCount}개 보러 가기</a>
        {/if}
        {#if (nextCp.id === 'D4' || nextCp.id === 'D7' || nextCp.id === 'D10') && openQuestionCount > 0}
          <a class="hint-link" href="#/questions">답을 못 찾은 질문 {openQuestionCount}개 중 하나 파고들기</a>
        {/if}

        {#if nextCp.allDone}
          <p class="stage-done">이번 단계 끝! 🎉 다음 단계는 내일부터 보여요.</p>
        {/if}
      </section>
    {/if}

    <section class="card session stack" aria-labelledby="session-title">
      <h3 id="session-title">오늘의 30분</h3>

      {#if morningAction}
        <div class="first-step">
          <span class="muted">지난번에 적어 둔 첫 할 일</span>
          <strong>{morningAction}</strong>
        </div>
      {/if}

      <div class="timer">
        <svg viewBox="0 0 120 120" class="ring" aria-hidden="true">
          <circle cx="60" cy="60" r={RING_R} class="ring-bg" />
          <circle
            cx="60"
            cy="60"
            r={RING_R}
            class="ring-fill"
            stroke-dasharray={RING_C}
            stroke-dashoffset={RING_C * (1 - elapsed / FOCUS_SECONDS)}
          />
        </svg>
        <div class="timer-face">
          <span class="timer-num" role="timer" aria-live="off">{formatTimer(secondsLeft)}</span>
          <span class="muted">{timerDone ? '30분 채웠어요!' : timer.runningSince !== null ? '집중하는 중' : '집중 타이머'}</span>
        </div>
      </div>
      <div class="row timer-buttons">
        {#if !timerDone}
          <button type="button" class="primary" onclick={toggleTimer}>
            {timer.runningSince !== null ? '잠깐 멈추기' : elapsed > 0 ? '이어서 하기' : '30분 시작'}
          </button>
        {/if}
        {#if elapsed > 0}
          <button type="button" onclick={resetTimer}>처음부터</button>
        {/if}
      </div>

      <label class="field">
        <span class="field-label">오늘 알게 된 것 3줄</span>
        <textarea
          bind:this={memoEl}
          bind:value={linesInput}
          oninput={scheduleMemoSave}
          onblur={flushMemo}
          rows="4"
          placeholder="짧아도 괜찮아요. 3줄만 써도 오늘은 성공!"
        ></textarea>
      </label>

      <label class="field">
        <span class="field-label">내일 시작하자마자 할 일</span>
        <input
          bind:this={nextActionEl}
          type="text"
          bind:value={nextActionInput}
          oninput={scheduleMemoSave}
          onblur={flushMemo}
          placeholder="예: KIPRIS에서 특허 청구항 1항 읽기"
        />
      </label>

      <p class="save-state muted" aria-live="polite">
        {memoState === 'typing' ? '쓰는 중…' : memoState === 'saved' ? '자동으로 저장했어요 ✓' : '쓰면 자동으로 저장돼요'}
      </p>
    </section>

    <ActivityGrid {data} {today} {routine} />
  {:else}
    <section class="card stack empty">
      <h2>지금 쓰고 있는 주제가 없어요</h2>
      {#if upNext.length > 0}
        <p class="muted">아래 주제 중 하나로 2주짜리 글쓰기를 시작해 보세요. 월요일부터 시작해요.</p>
        {#each upNext as cy (cy.id)}
          <div class="between pick">
            <div>
              <strong>{cy.title}</strong>
              <p class="muted">{cy.industry}</p>
            </div>
            <button type="button" class="primary" onclick={() => begin(cy.id)}>이 주제 시작</button>
          </div>
        {/each}
        <a href="#/cycles">다른 주제 보기</a>
      {:else}
        <p class="muted">주제 탭에서 쓰고 싶은 기업 분쟁을 하나 추가해 보세요.</p>
        <a href="#/cycles">주제 추가하러 가기</a>
      {/if}
    </section>
    <ActivityGrid {data} {today} {routine} />
  {/if}
</div>

<style>
  .nudge {
    padding: 12px 16px;
    border-radius: var(--radius);
    background: var(--pink-100);
    color: var(--accent-deep);
    font-size: 0.93rem;
  }

  .topic h2 {
    font-size: 1.35rem;
  }

  .topic .muted {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    margin-top: 2px;
  }

  .deadline {
    font-size: 0.98rem;
    padding: 10px 14px;
    border-radius: 14px;
    background: var(--pink-50);
  }

  .deadline strong {
    font-family: var(--font-cute);
    font-weight: 400;
    font-size: 1.15rem;
    color: var(--accent-deep);
  }

  .deadline.late {
    background: var(--late-soft);
    color: #9A4A12;
    font-weight: 600;
  }

  .late-card {
    border-color: var(--late);
  }

  .task-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .task-item {
    display: flex;
    align-items: center;
    gap: 10px;
    cursor: pointer;
    padding: 6px 2px;
  }

  .task-item .done {
    text-decoration: line-through;
    text-decoration-color: var(--pink-300);
    color: var(--muted);
  }

  .hint-link {
    display: block;
    font-size: 0.9rem;
    text-decoration: none;
    padding: 8px 14px;
    background: var(--pink-50);
    border-radius: 999px;
  }

  .stage-done {
    text-align: center;
    padding: 10px;
    border-radius: 14px;
    background: var(--pink-100);
    color: var(--accent-deep);
    font-family: var(--font-cute);
  }

  .first-step {
    display: flex;
    flex-direction: column;
    padding: 10px 14px;
    border-radius: 14px;
    background: var(--pink-50);
    border-left: 4px solid var(--pink-300);
  }

  .timer {
    position: relative;
    width: 168px;
    height: 168px;
    margin: 0 auto;
  }

  .ring {
    width: 100%;
    height: 100%;
    transform: rotate(-90deg);
  }

  .ring-bg {
    fill: none;
    stroke: var(--pink-100);
    stroke-width: 9;
  }

  .ring-fill {
    fill: none;
    stroke: var(--accent);
    stroke-width: 9;
    stroke-linecap: round;
    transition: stroke-dashoffset 1s linear;
  }

  .timer-face {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
  }

  .timer-num {
    font-family: var(--font-cute);
    font-size: 2.2rem;
    line-height: 1.1;
    font-variant-numeric: tabular-nums;
    color: var(--accent-deep);
  }

  .timer-buttons {
    justify-content: center;
  }

  .field {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .field-label {
    font-family: var(--font-cute);
    font-size: 1rem;
  }

  .save-state {
    text-align: right;
    font-size: 0.8rem;
  }

  .pick {
    padding: 10px 0;
    border-top: 1.5px dashed var(--line);
  }
</style>

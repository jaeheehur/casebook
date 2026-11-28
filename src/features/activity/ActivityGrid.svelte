<script lang="ts">
  import { ACTIVITY_LEVEL_LABELS, getActivityGrid, getDayDetail } from '../../domain/activity';
  import { formatKoreanDate, isWeekday } from '../../domain/date';
  import type { RoutineStatus } from '../../domain/routine';
  import { CHECKPOINTS } from '../../domain/rules';
  import type { ActivityLevel, DeepnoteData } from '../../domain/types';

  let {
    data,
    today,
    routine,
  }: {
    data: DeepnoteData;
    today: string;
    routine: RoutineStatus;
  } = $props();

  const weekdayLabels = ['월', '화', '수', '목', '금', '토', '일'];
  const levels: ActivityLevel[] = [0, 1, 2, 3, 4];
  let selectedDate = $state<string | null>(null);

  let weeks = $derived(getActivityGrid(today, data, 16));
  let detail = $derived(selectedDate ? getDayDetail(selectedDate, data) : null);

  function stageTitle(id: string): string {
    return CHECKPOINTS.find((cp) => cp.id === id)?.title ?? id;
  }
</script>

<section class="card stack" aria-labelledby="streak-title">
  <div class="streak">
    <h3 id="streak-title">
      {#if routine.streak > 0}
        🌷 {routine.streak}일째 이어가는 중
      {:else}
        🌱 오늘 기록하면 1일째 시작!
      {/if}
    </h3>
    <p class="muted">
      {#if routine.streak > 0 && !routine.activeToday}
        오늘도 하면 {routine.streak + 1}일째예요.
      {/if}
      이번 주 {routine.activeThisWeek}일 기록 · 주말엔 쉬어도 안 끊겨요
    </p>
  </div>

  <div class="grid-wrap">
    <div class="day-labels" aria-hidden="true">
      {#each weekdayLabels as label}
        <span>{label}</span>
      {/each}
    </div>
    <div class="weeks" style="--cols: {weeks.length}">
      {#each weeks as week (week.monday)}
        <div class="week-col">
          {#each week.days as day (day.date)}
            <button
              type="button"
              class="cell level-{day.level}"
              class:future={day.isFuture}
              class:weekend={!isWeekday(day.date)}
              class:today={day.date === today}
              class:selected={selectedDate === day.date}
              disabled={day.isFuture}
              aria-label="{formatKoreanDate(day.date)}, {ACTIVITY_LEVEL_LABELS[day.level]}"
              aria-pressed={selectedDate === day.date}
              onclick={() => (selectedDate = selectedDate === day.date ? null : day.date)}
            ></button>
          {/each}
        </div>
      {/each}
    </div>
  </div>

  <div class="legend muted" aria-hidden="true">
    <span>적게</span>
    {#each levels as lv}
      <span class="cell level-{lv} legend-cell"></span>
    {/each}
    <span>많이</span>
  </div>

  {#if detail}
    <div class="detail-box">
      <div class="between">
        <strong>{formatKoreanDate(detail.date)}</strong>
        <span class="muted">{ACTIVITY_LEVEL_LABELS[detail.level]}</span>
      </div>
      {#if detail.checkinFirstLine}
        <p class="detail-line">“{detail.checkinFirstLine}”</p>
      {/if}
      <p class="muted">
        질문 {detail.questionCount}개 · 읽은 자료 {detail.readSources.length}개
        {#if detail.completedCheckpoints.length > 0}
          · {detail.completedCheckpoints.map(stageTitle).join(', ')} 단계 끝냄
        {/if}
      </p>
    </div>
  {:else}
    <p class="muted tap-hint">동그라미를 누르면 그날 한 일을 볼 수 있어요</p>
  {/if}
</section>

<style>
  .streak h3 {
    font-size: 1.15rem;
  }

  .grid-wrap {
    display: flex;
    gap: 6px;
    align-items: flex-start;
    overflow-x: auto;
    padding: 2px;
  }

  .day-labels {
    display: grid;
    grid-template-rows: repeat(7, 16px);
    gap: 5px;
    font-size: 0.68rem;
    color: var(--muted);
    line-height: 16px;
    flex-shrink: 0;
  }

  .weeks {
    display: grid;
    grid-template-columns: repeat(var(--cols), 16px);
    gap: 5px;
  }

  .week-col {
    display: grid;
    grid-template-rows: repeat(7, 16px);
    gap: 5px;
  }

  .cell {
    width: 16px;
    height: 16px;
    min-height: 0;
    padding: 0;
    border-radius: 50%;
    border: 1.5px solid transparent;
    background: var(--level-0);
  }

  .cell.level-1 {
    background: var(--level-1);
  }

  .cell.level-2 {
    background: var(--level-2);
  }

  .cell.level-3 {
    background: var(--level-3);
  }

  .cell.level-4 {
    background: var(--level-4);
  }

  .cell.weekend.level-0 {
    background: transparent;
    border: 1.5px dashed var(--line);
  }

  .cell.future {
    background: transparent;
    border: 1.5px solid var(--level-0);
    opacity: 1;
  }

  .cell.today {
    box-shadow: 0 0 0 2px var(--surface), 0 0 0 3.5px var(--accent);
  }

  .cell.selected {
    border-color: var(--accent-deep);
  }

  .legend {
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: 0.72rem;
  }

  .legend-cell {
    display: inline-block;
    width: 11px;
    height: 11px;
  }

  .detail-box {
    border-top: 1.5px dashed var(--line);
    padding-top: 10px;
    font-size: 0.9rem;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .detail-line {
    color: var(--ink);
  }

  .tap-hint {
    font-size: 0.78rem;
  }
</style>

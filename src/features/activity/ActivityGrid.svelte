<script lang="ts">
  import { getActivityGrid, getDayDetail } from '../../domain/activity';
  import type { DeepnoteData } from '../../domain/types';

  let {
    data,
    today,
    successCount,
  }: {
    data: DeepnoteData;
    today: string;
    successCount: number;
  } = $props();

  const weekdayLabels = ['월', '화', '수', '목', '금', '토', '일'];
  let selectedDate = $state<string | null>(null);

  let weeks = $derived(getActivityGrid(today, data, 16));
  let detail = $derived(selectedDate ? getDayDetail(selectedDate, data) : null);
</script>

<section class="card stack" aria-label="최근 16주 기록">
  <div class="between">
    <span class="muted">최근 16주</span>
    <span class="cycle-score">이번 사이클 <strong>{successCount}/10</strong></span>
  </div>

  <div class="grid-wrap">
    <div class="day-labels">
      {#each weekdayLabels as label}
        <span>{label}</span>
      {/each}
    </div>
    <div class="weeks" style="--cols: {weeks.length}">
      {#each weeks as week}
        <div class="week-col">
          {#each week.days as day}
            <button
              type="button"
              class="cell level-{day.level}"
              class:future={day.isFuture}
              class:selected={selectedDate === day.date}
              aria-label="{day.date} 단계 {day.level}"
              onclick={() => (selectedDate = selectedDate === day.date ? null : day.date)}
            ></button>
          {/each}
        </div>
      {/each}
    </div>
  </div>

  {#if detail}
    <div class="detail-box">
      <div class="between">
        <strong>{detail.date}</strong>
        <span class="muted">단계 {detail.level}</span>
      </div>
      {#if detail.checkinFirstLine}
        <div class="detail-line">체크인: {detail.checkinFirstLine}</div>
      {/if}
      <div class="muted">
        질문 {detail.questionCount}건 · 읽은 자료 {detail.readSources.length}건
        {#if detail.completedCheckpoints.length > 0}
          · 체크포인트 {detail.completedCheckpoints.join(', ')}
        {/if}
      </div>
    </div>
  {/if}
</section>

<style>
  .cycle-score {
    font-size: 0.9rem;
  }

  .cycle-score strong {
    font-size: 1.25rem;
    font-variant-numeric: tabular-nums;
  }

  .grid-wrap {
    display: flex;
    gap: 8px;
    align-items: flex-start;
    overflow-x: auto;
  }

  .day-labels {
    display: grid;
    grid-template-rows: repeat(7, 14px);
    gap: 4px;
    font-size: 0.7rem;
    color: var(--muted);
    line-height: 14px;
    flex-shrink: 0;
  }

  .weeks {
    display: grid;
    grid-template-columns: repeat(var(--cols), 14px);
    gap: 4px;
  }

  .week-col {
    display: grid;
    grid-template-rows: repeat(7, 14px);
    gap: 4px;
  }

  .cell {
    width: 14px;
    height: 14px;
    min-height: 0;
    padding: 0;
    border-radius: 3px;
    border: 1px solid transparent;
    background: var(--level-0);
  }

  .cell.level-0 {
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

  .cell.future {
    opacity: 0.45;
  }

  .cell.selected {
    border-color: var(--ink);
  }

  .detail-box {
    border-top: 1px solid var(--line);
    padding-top: 8px;
    font-size: 0.875rem;
  }

  .detail-line {
    margin-top: 4px;
  }
</style>

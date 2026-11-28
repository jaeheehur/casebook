<script lang="ts">
  import { addDays, formatShortDate } from '../../domain/date';
  import type { CheckpointStatus } from '../../domain/cycle';

  let {
    startDate,
    today,
    checkpoints,
    activeDates,
  }: {
    startDate: string;
    today: string;
    checkpoints: CheckpointStatus[];
    activeDates: Set<string>;
  } = $props();

  const weekdayNames = ['월', '화', '수', '목', '금', '토', '일'];

  let days = $derived(
    Array.from({ length: 14 }, (_, i) => {
      const date = addDays(startDate, i);
      const cp = checkpoints.find((c) => c.date === date);
      const state = cp
        ? cp.allDone
          ? 'done'
          : date < today
            ? 'late'
            : 'todo'
        : null;
      return { date, i, cp, state, active: activeDates.has(date), past: date < today };
    }),
  );
</script>

<div class="ribbon" aria-label="2주 일정">
  {#each days as day (day.date)}
    <div
      class="day"
      class:is-today={day.date === today}
      style="grid-column: {day.i + 1}"
      title="{formatShortDate(day.date)} ({weekdayNames[day.i % 7]})"
    >
      {#if day.date === today}
        <span class="today-tag">오늘</span>
      {/if}
      {#if day.cp}
        <span class="stop {day.state}" aria-label="{day.cp.title} {formatShortDate(day.cp.date)}, {day.state === 'done' ? '끝냄' : day.state === 'late' ? '밀림' : '예정'}">
          {day.state === 'done' ? '✓' : day.cp.emoji}
        </span>
        <span class="stop-name">{day.cp.title}</span>
      {:else}
        <span class="dot" class:active={day.active} class:past={day.past}></span>
      {/if}
    </div>
  {/each}
  <div class="track" aria-hidden="true"></div>
</div>

<style>
  .ribbon {
    position: relative;
    display: grid;
    grid-template-columns: repeat(14, minmax(0, 1fr));
    align-items: start;
    padding: 26px 2px 22px;
  }

  .track {
    position: absolute;
    left: 3%;
    right: 3%;
    top: 26px;
    height: 30px;
    display: flex;
    align-items: center;
    z-index: 0;
    pointer-events: none;
  }

  .track::before {
    content: '';
    width: 100%;
    border-top: 2px dashed var(--pink-200);
  }

  .day {
    position: relative;
    z-index: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    height: 30px;
    justify-content: center;
  }

  .today-tag {
    position: absolute;
    top: -24px;
    font-family: var(--font-cute);
    font-size: 0.72rem;
    color: var(--surface);
    background: var(--accent);
    border-radius: 999px;
    padding: 1px 7px;
    white-space: nowrap;
  }

  .today-tag::after {
    content: '';
    position: absolute;
    left: 50%;
    bottom: -4px;
    transform: translateX(-50%);
    border: 4px solid transparent;
    border-top-color: var(--accent);
    border-bottom: 0;
  }

  .dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--surface);
    border: 1.5px solid var(--pink-200);
  }

  .dot.past {
    background: var(--level-0);
  }

  .dot.active {
    background: var(--level-3);
    border-color: var(--level-3);
  }

  .is-today .dot {
    width: 12px;
    height: 12px;
    border-color: var(--accent);
  }

  .stop {
    width: 30px;
    height: 30px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    font-size: 0.95rem;
    background: var(--surface);
    border: 2px solid var(--pink-300);
  }

  .stop.done {
    background: var(--pink-200);
    border-color: var(--pink-300);
    color: var(--accent-deep);
    font-weight: 700;
  }

  .stop.late {
    background: var(--late-soft);
    border-color: var(--late);
  }

  .is-today .stop {
    box-shadow: 0 0 0 3px var(--pink-100);
  }

  .stop-name {
    position: absolute;
    top: 34px;
    font-size: 0.7rem;
    color: var(--muted);
    white-space: nowrap;
  }
</style>

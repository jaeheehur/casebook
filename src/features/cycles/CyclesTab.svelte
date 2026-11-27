<script lang="ts">
  import { formatShortDate, getMondayOfWeek } from '../../domain/date';
  import { getCheckpointStatuses } from '../../domain/cycle';
  import {
    ANALYSIS_STEPS,
    DEFENSE_TYPES,
    DEPTH_CHECKLIST,
    MOTIVE_TYPES,
    RESOURCE_SHORTCUTS,
  } from '../../domain/rules';
  import type { DeepnoteData, Source } from '../../domain/types';
  import { appStore } from '../../storage/store';

  let { data, today }: { data: DeepnoteData; today: string } = $props();

  let activeCycle = $derived(data.cycles.find((c) => c.status === 'active') ?? null);
  let checkpoints = $derived(activeCycle ? getCheckpointStatuses(activeCycle, today) : []);
  let cycleSources = $derived(
    activeCycle ? data.sources.filter((s) => s.cycleId === activeCycle.id) : [],
  );
  let sortedCycles = $derived([...data.cycles].sort((a, b) => a.order - b.order));

  // New source form
  let srcTitle = $state('');
  let srcUrl = $state('');
  let srcKind = $state<Source['kind']>('primary');

  // New backlog form
  let newTitle = $state('');
  let newIndustry = $state('');
  let newVisibility = $state<'public' | 'private'>('public');

  // Takeaway drafts keyed by source id
  let takeawayDrafts = $state<Record<string, string>>({});

  function toggleCycleCheck(key: string) {
    if (!activeCycle) return;
    const id = activeCycle.id;
    appStore.updateData((draft) => {
      const c = draft.cycles.find((item) => item.id === id);
      if (!c) return draft;
      if (c.checks[key]) delete c.checks[key];
      else c.checks[key] = today;
      return draft;
    });
  }

  function toggleMotive(motiveType: string) {
    if (!activeCycle) return;
    const id = activeCycle.id;
    appStore.updateData((draft) => {
      const c = draft.cycles.find((item) => item.id === id);
      if (!c) return draft;
      const idx = c.motives.findIndex((m) => m.type === motiveType);
      if (idx >= 0) {
        c.motives.splice(idx, 1);
      } else {
        c.motives.push({ type: motiveType, primary: c.motives.length === 0 });
      }
      return draft;
    });
  }

  function setPrimaryMotive(motiveType: string) {
    if (!activeCycle) return;
    const id = activeCycle.id;
    appStore.updateData((draft) => {
      const c = draft.cycles.find((item) => item.id === id);
      if (!c) return draft;
      for (const m of c.motives) {
        m.primary = m.type === motiveType;
      }
      return draft;
    });
  }

  function toggleDefense(defenseType: string) {
    if (!activeCycle) return;
    const id = activeCycle.id;
    appStore.updateData((draft) => {
      const c = draft.cycles.find((item) => item.id === id);
      if (!c) return draft;
      const idx = c.defenses.indexOf(defenseType);
      if (idx >= 0) c.defenses.splice(idx, 1);
      else c.defenses.push(defenseType);
      return draft;
    });
  }

  function updateCycleMeta(field: 'notePath' | 'publishedUrl', value: string) {
    if (!activeCycle) return;
    const id = activeCycle.id;
    appStore.updateData((draft) => {
      const c = draft.cycles.find((item) => item.id === id);
      if (!c) return draft;
      if (field === 'publishedUrl' && c.visibility === 'private') return draft;
      c[field] = value.trim() || undefined;
      return draft;
    });
  }

  function addSource(e: Event) {
    e.preventDefault();
    if (!activeCycle || !srcTitle.trim()) return;
    const id = activeCycle.id;
    appStore.updateData((draft) => {
      draft.sources.push({
        id: `s_${Date.now()}`,
        cycleId: id,
        title: srcTitle.trim(),
        url: srcUrl.trim(),
        kind: srcKind,
      });
      return draft;
    });
    srcTitle = '';
    srcUrl = '';
  }

  function toggleSourceRead(sourceId: string) {
    appStore.updateData((draft) => {
      const src = draft.sources.find((s) => s.id === sourceId);
      if (!src) return draft;
      if (src.readAt) {
        src.readAt = undefined;
      } else {
        src.readAt = today;
        if (src.kind === 'primary') {
          const cycle = draft.cycles.find((c) => c.id === src.cycleId);
          if (cycle && !cycle.checks['depth.1차자료']) {
            cycle.checks['depth.1차자료'] = today;
          }
        }
      }
      return draft;
    });
  }

  function saveTakeaway(sourceId: string) {
    const text = (takeawayDrafts[sourceId] ?? '').trim();
    appStore.updateData((draft) => {
      const src = draft.sources.find((s) => s.id === sourceId);
      if (src) src.takeaway = text || undefined;
      return draft;
    });
  }

  function sendTakeawayToQuestion(src: Source) {
    const text = (takeawayDrafts[src.id] ?? src.takeaway ?? '').trim();
    if (!text) return;
    appStore.updateData((draft) => {
      draft.questions.unshift({
        id: `q_${Date.now()}`,
        cycleId: src.cycleId,
        text,
        status: 'open',
        createdAt: today,
      });
      return draft;
    });
  }

  function moveCycleOrder(cycleId: string, dir: -1 | 1) {
    appStore.updateData((draft) => {
      const sorted = [...draft.cycles].sort((a, b) => a.order - b.order);
      const idx = sorted.findIndex((c) => c.id === cycleId);
      const targetIdx = idx + dir;
      if (idx < 0 || targetIdx < 0 || targetIdx >= sorted.length) return draft;
      const tmp = sorted[idx].order;
      sorted[idx].order = sorted[targetIdx].order;
      sorted[targetIdx].order = tmp;
      return draft;
    });
  }

  function activateCycle(cycleId: string) {
    appStore.updateData((draft) => {
      for (const c of draft.cycles) {
        if (c.status === 'active') c.status = 'backlog';
        if (c.id === cycleId) {
          c.status = 'active';
          if (!c.startDate) c.startDate = getMondayOfWeek(today);
        }
      }
      return draft;
    });
  }

  function addBacklog(e: Event) {
    e.preventDefault();
    if (!newTitle.trim()) return;
    appStore.updateData((draft) => {
      const maxOrder = draft.cycles.reduce((m, c) => Math.max(m, c.order), 0);
      const nextNum = draft.cycles.length + 1;
      const id = `C${String(nextNum).padStart(2, '0')}`;
      draft.cycles.push({
        id,
        title: newTitle.trim(),
        industry: newIndustry.trim() || '기타',
        visibility: newVisibility,
        status: 'backlog',
        order: maxOrder + 1,
        checks: {},
        motives: [],
        defenses: [],
      });
      return draft;
    });
    newTitle = '';
    newIndustry = '';
  }
</script>

<div class="stack">
  {#if activeCycle}
    <section class="card stack">
      <div class="between">
        <div>
          <strong>{activeCycle.id}</strong> {activeCycle.title}
          <span class="muted">· {activeCycle.industry}</span>
        </div>
        {#if activeCycle.visibility === 'private'}
          <span class="badge-private" title="비공개 주제">🔒 비공개</span>
        {/if}
      </div>

      <div>
        <div class="section-label">체크포인트 5개</div>
        <div class="cp-list">
          {#each checkpoints as cp}
            <div class="cp-row between">
              <span>
                <strong>{cp.id}</strong> ({formatShortDate(cp.date)} {cp.weekday}) · {cp.title}
              </span>
              <span class="muted">{cp.allDone ? '완료' : `${cp.tasks.filter((t) => t.done).length}/${cp.tasks.length}`}</span>
            </div>
          {/each}
        </div>
      </div>

      <div>
        <div class="section-label">분석 6단계</div>
        <div class="check-grid">
          {#each ANALYSIS_STEPS as step}
            <label class="check-item">
              <input
                type="checkbox"
                checked={Boolean(activeCycle.checks[`step.${step.id}`])}
                onchange={() => toggleCycleCheck(`step.${step.id}`)}
              />
              <span>{step.id}. {step.label}</span>
            </label>
          {/each}
        </div>
      </div>

      <div>
        <div class="section-label">깊이 체크리스트</div>
        <div class="stack-sm">
          {#each DEPTH_CHECKLIST as item}
            <label class="check-item">
              <input
                type="checkbox"
                checked={Boolean(activeCycle.checks[`depth.${item.id}`])}
                onchange={() => toggleCycleCheck(`depth.${item.id}`)}
              />
              <span>{item.label}</span>
            </label>
          {/each}
        </div>
      </div>

      <div>
        <div class="section-label">공격 동기 (주된 동기에 ★)</div>
        <div class="chip-wrap">
          {#each MOTIVE_TYPES as mType}
            {@const chosen = activeCycle.motives.find((m) => m.type === mType)}
            <div class="motive-chip">
              <button
                type="button"
                class="chip"
                class:active={Boolean(chosen)}
                onclick={() => toggleMotive(mType)}
              >
                {mType}
              </button>
              {#if chosen}
                <button
                  type="button"
                  class="star-btn"
                  aria-label="{mType} 주된 동기 지정"
                  onclick={() => setPrimaryMotive(mType)}
                >
                  {chosen.primary ? '★' : '☆'}
                </button>
              {/if}
            </div>
          {/each}
        </div>
      </div>

      <div>
        <div class="section-label">수성 전략</div>
        <div class="chip-wrap">
          {#each DEFENSE_TYPES as dType}
            <button
              type="button"
              class="chip"
              class:active={activeCycle.defenses.includes(dType)}
              onclick={() => toggleDefense(dType)}
            >
              {dType}
            </button>
          {/each}
        </div>
      </div>

      <div class="stack-sm">
        <label class="stack-xs">
          <span class="muted">노트 경로</span>
          <input
            type="text"
            value={activeCycle.notePath ?? ''}
            onchange={(e) => updateCycleMeta('notePath', e.currentTarget.value)}
            placeholder="C01-주제/노트.md"
          />
        </label>
        <label class="stack-xs">
          <span class="muted">
            발행 링크 {activeCycle.visibility === 'private' ? '(비공개 주제는 발행 불가)' : ''}
          </span>
          <input
            type="url"
            value={activeCycle.publishedUrl ?? ''}
            disabled={activeCycle.visibility === 'private'}
            onchange={(e) => updateCycleMeta('publishedUrl', e.currentTarget.value)}
            placeholder="https://..."
          />
        </label>
      </div>
    </section>

    <section class="card stack">
      <div class="section-label">어디서 찾나 바로가기</div>
      <div class="chip-wrap">
        {#each RESOURCE_SHORTCUTS as sc}
          <a class="shortcut-link" href={sc.url} target="_blank" rel="noopener noreferrer">
            {sc.name} <span class="muted">· {sc.desc}</span>
          </a>
        {/each}
      </div>

      <div class="section-label">자료 목록 ({cycleSources.length})</div>
      <div class="stack-sm">
        {#each cycleSources as src (src.id)}
          <div class="source-item">
            <div class="between">
              <label class="check-item">
                <input
                  type="checkbox"
                  checked={Boolean(src.readAt)}
                  onchange={() => toggleSourceRead(src.id)}
                />
                <span class="kind-tag">{src.kind === 'primary' ? '1차' : '보도'}</span>
                {#if src.url}
                  <a href={src.url} target="_blank" rel="noopener noreferrer">{src.title}</a>
                {:else}
                  <span>{src.title}</span>
                {/if}
              </label>
              <span class="muted">{src.readAt ? '읽음' : '읽을 것'}</span>
            </div>

            {#if src.readAt}
              <div class="row takeaway-row">
                <input
                  type="text"
                  value={takeawayDrafts[src.id] ?? src.takeaway ?? ''}
                  oninput={(e) => (takeawayDrafts[src.id] = e.currentTarget.value)}
                  onblur={() => saveTakeaway(src.id)}
                  placeholder="남은 것 한 줄"
                />
                <button type="button" class="small-btn" onclick={() => sendTakeawayToQuestion(src)}>
                  질문으로
                </button>
              </div>
            {/if}
          </div>
        {/each}
      </div>

      <form class="stack-xs add-source" onsubmit={addSource}>
        <div class="row">
          <select bind:value={srcKind} aria-label="자료 종류" style="width: auto">
            <option value="primary">1차</option>
            <option value="press">보도</option>
          </select>
          <input type="text" bind:value={srcTitle} placeholder="자료 제목" />
        </div>
        <div class="row">
          <input type="url" bind:value={srcUrl} placeholder="링크 (선택)" />
          <button type="submit" disabled={!srcTitle.trim()}>추가</button>
        </div>
      </form>
    </section>
  {/if}

  <section class="card stack">
    <div class="section-label">백로그</div>
    <div class="stack-sm">
      {#each sortedCycles as cy, i (cy.id)}
        <div class="backlog-row between">
          <div class="backlog-info">
            <strong>{cy.id}</strong> {cy.title}
            <span class="muted">· {cy.industry} · {cy.status === 'active' ? '진행 중' : cy.status === 'done' ? '완료' : '대기'}</span>
            {#if cy.visibility === 'private'}
              <span class="badge-private">🔒 비공개</span>
            {/if}
          </div>
          <div class="row">
            {#if cy.status === 'backlog'}
              <button
                type="button"
                class="small-btn"
                onclick={() => activateCycle(cy.id)}
              >
                시작
              </button>
            {/if}
            <button
              type="button"
              class="small-btn"
              disabled={i === 0}
              aria-label="위로 이동"
              onclick={() => moveCycleOrder(cy.id, -1)}
            >
              ↑
            </button>
            <button
              type="button"
              class="small-btn"
              disabled={i === sortedCycles.length - 1}
              aria-label="아래로 이동"
              onclick={() => moveCycleOrder(cy.id, 1)}
            >
              ↓
            </button>
          </div>
        </div>
      {/each}
    </div>

    <form class="stack-xs add-source" onsubmit={addBacklog}>
      <div class="row">
        <input type="text" bind:value={newTitle} placeholder="새 주제 제목" />
        <input type="text" bind:value={newIndustry} placeholder="업계" style="max-width: 110px" />
      </div>
      <div class="between">
        <label class="check-item">
          <input
            type="checkbox"
            checked={newVisibility === 'private'}
            onchange={(e) => (newVisibility = e.currentTarget.checked ? 'private' : 'public')}
          />
          <span class="muted">비공개 주제 (발행 불가)</span>
        </label>
        <button type="submit" disabled={!newTitle.trim()}>주제 추가</button>
      </div>
    </form>
  </section>
</div>

<style>
  .section-label {
    font-size: 0.85rem;
    font-weight: 600;
    color: var(--muted);
    margin-bottom: 6px;
  }

  .cp-list,
  .stack-sm {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .stack-xs {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .cp-row {
    font-size: 0.9rem;
    padding: 4px 0;
    border-bottom: 1px solid var(--line);
  }

  .check-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
    gap: 8px;
  }

  .check-item {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    cursor: pointer;
    font-size: 0.92rem;
    min-width: 0;
    flex: 1;
  }

  .check-item input[type='checkbox'] {
    margin-top: 4px;
    flex-shrink: 0;
  }

  .chip-wrap {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .motive-chip {
    display: inline-flex;
    align-items: center;
    gap: 2px;
  }

  .star-btn {
    padding: 2px 5px;
    min-height: 0;
    border: none;
    font-size: 0.95rem;
  }

  .shortcut-link {
    display: inline-block;
    padding: 5px 10px;
    border: 1px solid var(--line);
    border-radius: 6px;
    text-decoration: none;
    font-size: 0.85rem;
  }

  .source-item {
    padding: 8px 0;
    border-bottom: 1px solid var(--line);
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .kind-tag {
    font-size: 0.75rem;
    padding: 1px 6px;
    border: 1px solid var(--line);
    border-radius: 4px;
    flex-shrink: 0;
  }

  .takeaway-row input {
    flex: 1;
  }

  .add-source {
    border-top: 1px solid var(--line);
    padding-top: 10px;
  }

  .small-btn {
    padding: 4px 8px;
    min-height: 32px;
    font-size: 0.82rem;
    white-space: nowrap;
  }

  .backlog-row {
    padding: 6px 0;
    border-bottom: 1px solid var(--line);
    align-items: flex-start;
  }

  .backlog-info {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    font-size: 0.92rem;
    min-width: 0;
    flex: 1;
  }
</style>

<script lang="ts">
  import { formatShortDate } from '../../domain/date';
  import { getCheckpointStatuses, startCycle } from '../../domain/cycle';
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
    if (activeCycle && !confirm(`지금 쓰고 있는 ‘${activeCycle.title}’를 잠시 멈추고 이 주제를 시작할까요? 지금까지 기록은 그대로 남아요.`)) return;
    appStore.updateData((draft) => startCycle(draft, cycleId, today));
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
          <span class="muted">지금 쓰는 주제</span>
          <h2>{activeCycle.title}</h2>
          <span class="muted">{activeCycle.industry}</span>
        </div>
        {#if activeCycle.visibility === 'private'}
          <span class="badge-private" title="글로 올리지 않는 주제">🔒 나만 보기</span>
        {/if}
      </div>

      <div>
        <div class="section-label">2주 일정</div>
        <div class="cp-list">
          {#each checkpoints as cp (cp.id)}
            <div class="cp-row between">
              <span>
                {cp.emoji} <strong>{cp.title}</strong>
                <span class="muted">{cp.dayLabel} · {formatShortDate(cp.date)} ({cp.weekday})</span>
              </span>
              <span class="muted">{cp.allDone ? '끝! ✓' : `${cp.tasks.filter((t) => t.done).length}/${cp.tasks.length}개 함`}</span>
            </div>
          {/each}
        </div>
      </div>

      <div>
        <div class="section-label">글 목차 6개 (쓴 것에 체크)</div>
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
        <div class="section-label">글이 충분히 깊은지 점검</div>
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
        <div class="section-label">소송을 건 쪽이 노린 것</div>
        <p class="muted hint">해당하는 걸 모두 고르고, 가장 큰 이유는 ☆를 눌러 ★로 바꿔요.</p>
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
                  aria-label="{mType}를 가장 큰 이유로 정하기"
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
        <div class="section-label">소송을 당한 쪽은 어떻게 막았나</div>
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
          <span class="muted">내 노트 파일 위치</span>
          <input
            type="text"
            value={activeCycle.notePath ?? ''}
            onchange={(e) => updateCycleMeta('notePath', e.currentTarget.value)}
            placeholder="예: 고쿠사이-유진테크/노트.md"
          />
        </label>
        <label class="stack-xs">
          <span class="muted">
            올린 글 주소 {activeCycle.visibility === 'private' ? '(나만 보는 주제라 올리지 않아요)' : ''}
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
      <div class="section-label">자료 찾는 곳</div>
      <div class="chip-wrap">
        {#each RESOURCE_SHORTCUTS as sc}
          <a class="shortcut-link" href={sc.url} target="_blank" rel="noopener noreferrer">
            {sc.name} <span class="muted">· {sc.desc}</span>
          </a>
        {/each}
      </div>

      <div class="section-label">모은 자료 {cycleSources.length}개</div>
      {#if cycleSources.length === 0}
        <p class="muted hint">아직 모은 자료가 없어요. 아래에서 기사나 원문 자료를 추가해 보세요.</p>
      {/if}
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
                <span class="kind-tag">{src.kind === 'primary' ? '원문' : '기사'}</span>
                {#if src.url}
                  <a href={src.url} target="_blank" rel="noopener noreferrer">{src.title}</a>
                {:else}
                  <span>{src.title}</span>
                {/if}
              </label>
              <span class="muted">{src.readAt ? '읽었어요' : '안 읽음'}</span>
            </div>

            {#if src.readAt}
              <div class="row takeaway-row">
                <input
                  type="text"
                  value={takeawayDrafts[src.id] ?? src.takeaway ?? ''}
                  oninput={(e) => (takeawayDrafts[src.id] = e.currentTarget.value)}
                  onblur={() => saveTakeaway(src.id)}
                  placeholder="읽고 기억할 점 한 줄"
                />
                <button type="button" class="small-btn" onclick={() => sendTakeawayToQuestion(src)}>
                  질문에 추가
                </button>
              </div>
            {/if}
          </div>
        {/each}
      </div>

      <form class="stack-xs add-source" onsubmit={addSource}>
        <div class="row">
          <select bind:value={srcKind} aria-label="자료 종류" style="width: auto">
            <option value="primary">원문</option>
            <option value="press">기사</option>
          </select>
          <input type="text" bind:value={srcTitle} placeholder="자료 제목" />
        </div>
        <div class="row">
          <input type="url" bind:value={srcUrl} placeholder="링크 (없어도 돼요)" />
          <button type="submit" disabled={!srcTitle.trim()}>자료 추가</button>
        </div>
      </form>
    </section>
  {/if}

  <section class="card stack">
    <div class="section-label">주제 목록</div>
    <div class="stack-sm">
      {#each sortedCycles as cy, i (cy.id)}
        <div class="backlog-row between">
          <div class="backlog-info">
            <strong>{cy.title}</strong>
            <span class="muted">{cy.industry} · {cy.status === 'active' ? '지금 쓰는 중 ✍️' : cy.status === 'done' ? '다 썼어요' : '다음에 쓸 주제'}</span>
            {#if cy.visibility === 'private'}
              <span class="badge-private">🔒 나만 보기</span>
            {/if}
          </div>
          <div class="row">
            {#if cy.status === 'backlog'}
              <button
                type="button"
                class="small-btn"
                onclick={() => activateCycle(cy.id)}
              >
                이 주제 시작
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
        <input type="text" bind:value={newTitle} placeholder="새 주제 (예: A사 vs B사 특허 소송)" />
        <input type="text" bind:value={newIndustry} placeholder="분야" style="max-width: 110px" />
      </div>
      <div class="between">
        <label class="check-item">
          <input
            type="checkbox"
            checked={newVisibility === 'private'}
            onchange={(e) => (newVisibility = e.currentTarget.checked ? 'private' : 'public')}
          />
          <span class="muted">나만 보기 (글로 올리지 않을 주제)</span>
        </label>
        <button type="submit" disabled={!newTitle.trim()}>주제 추가</button>
      </div>
    </form>
  </section>
</div>

<style>
  .section-label {
    font-family: var(--font-cute);
    font-size: 1.02rem;
    color: var(--ink);
    margin-bottom: 6px;
  }

  h2 {
    font-size: 1.25rem;
  }

  .hint {
    margin: -2px 0 8px;
    font-size: 0.8rem;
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
    border-bottom: 1.5px dashed var(--line);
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
    padding: 6px 12px;
    border: 1.5px solid var(--line);
    border-radius: 999px;
    background: var(--pink-50);
    text-decoration: none;
    font-size: 0.85rem;
  }

  .source-item {
    padding: 8px 0;
    border-bottom: 1.5px dashed var(--line);
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .kind-tag {
    font-size: 0.75rem;
    padding: 1px 8px;
    background: var(--pink-100);
    color: var(--accent-deep);
    border-radius: 999px;
    flex-shrink: 0;
  }

  .takeaway-row input {
    flex: 1;
  }

  .add-source {
    border-top: 1.5px dashed var(--line);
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
    border-bottom: 1.5px dashed var(--line);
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

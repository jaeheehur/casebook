<script lang="ts">
  import { getLocalToday } from '../domain/date';
  import { appStore } from '../storage/store';
  import TodayTab from '../features/today/TodayTab.svelte';
  import QuestionsTab from '../features/questions/QuestionsTab.svelte';
  import QuickQuestion from '../features/questions/QuickQuestion.svelte';
  import CyclesTab from '../features/cycles/CyclesTab.svelte';

  type TabId = 'today' | 'questions' | 'cycles';

  function parseHash(): TabId {
    const h = window.location.hash.replace(/^#\/?/, '');
    if (h === 'questions' || h === 'cycles') return h;
    return 'today';
  }

  let activeTab = $state<TabId>(typeof window !== 'undefined' ? parseHash() : 'today');
  let today = $state(getLocalToday());

  let repoInput = $state($appStore.config?.repo ?? '');
  let tokenInput = $state('');
  let showSettings = $state(false);
  const buildLabel = new Date(__BUILD_TIME__).toLocaleString('ko-KR', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  let isSetup = $derived(!$appStore.config && !$appStore.localMode);

  $effect(() => {
    const onHashChange = () => {
      activeTab = parseHash();
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  });

  $effect(() => {
    // Roll the date over at midnight or when the app comes back from the background.
    const sync = () => {
      const d = getLocalToday();
      if (d !== today) today = d;
    };
    const id = setInterval(sync, 60_000);
    document.addEventListener('visibilitychange', sync);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', sync);
    };
  });

  async function handleConnect(e: Event) {
    e.preventDefault();
    if (!repoInput.trim() || !tokenInput.trim()) return;
    const ok = await appStore.connectGitHub({
      repo: repoInput.trim(),
      token: tokenInput.trim(),
    });
    if (ok) {
      showSettings = false;
      tokenInput = '';
    }
  }

  function handleLocalOnly() {
    appStore.useLocalOnly();
    showSettings = false;
  }
</script>

{#snippet syncForm()}
  <form class="stack-xs sync-form" onsubmit={handleConnect}>
    <p class="muted">
      GitHub 비공개 저장소에 저장해 두면 휴대폰과 컴퓨터에서 같은 기록을 볼 수 있어요. 토큰은 이
      브라우저에만 남아요.
    </p>
    <label class="stack-xs">
      <span class="field-label">저장소 이름</span>
      <input type="text" bind:value={repoInput} placeholder="내아이디/casebook-data" />
    </label>
    <label class="stack-xs">
      <span class="field-label">GitHub 토큰</span>
      <input type="password" bind:value={tokenInput} placeholder="github_pat_로 시작하는 값" />
      <span class="muted small">casebook-data 저장소 하나에만 Contents 읽기·쓰기 권한을 준 토큰이면 돼요.</span>
    </label>
    <button type="submit" class="primary" disabled={!repoInput.trim() || !tokenInput.trim()}>
      GitHub에 연결
    </button>
  </form>
{/snippet}

<div class="shell" class:with-quick={!isSetup && !showSettings && activeTab !== 'questions'}>
  <header class="topbar between">
    <div class="row brand-row">
      <strong class="brand">casebook</strong>
      {#if $appStore.message}
        <span class="muted status-text" aria-live="polite">{$appStore.message}</span>
      {/if}
    </div>
    {#if !isSetup}
      <div class="row">
        {#if $appStore.config}
          <button type="button" class="small-btn" onclick={() => appStore.sync()}>동기화</button>
        {/if}
        <button
          type="button"
          class="small-btn"
          aria-expanded={showSettings}
          onclick={() => (showSettings = !showSettings)}
        >
          {showSettings ? '닫기' : '저장 설정'}
        </button>
      </div>
    {/if}
  </header>

  {#if $appStore.status === 'conflict'}
    <div class="conflict-bar between" role="alert">
      <span>다른 기기에서 먼저 저장한 내용이 있어요. 그 내용을 불러오면 이 기기에서 아직 못 올린 수정은 사라져요.</span>
      <button type="button" class="primary" onclick={() => appStore.refresh()}>최신 내용 불러오기</button>
    </div>
  {/if}

  {#if isSetup}
    <section class="card stack welcome">
      <div class="stack-xs">
        <h1>안녕하세요 🎀</h1>
        <p>2주에 기업 분쟁 글 한 편. 매일 30분씩 조금씩 쌓아 가는 노트예요.</p>
      </div>
      <button type="button" class="primary big" onclick={handleLocalOnly}>이 기기에서 바로 시작하기</button>
      <details>
        <summary>여러 기기에서 같이 쓰고 싶다면</summary>
        {@render syncForm()}
      </details>
    </section>
  {:else if showSettings}
    <section class="card stack">
      <h2>저장 설정</h2>
      {#if $appStore.config}
        <p>지금 <strong>{$appStore.config.repo}</strong> 저장소에 저장하고 있어요.</p>
        <div class="row wrap-row">
          <button type="button" onclick={() => appStore.disconnect()}>연결 끊기</button>
        </div>
        <details>
          <summary>다른 저장소나 새 토큰으로 바꾸기</summary>
          {@render syncForm()}
        </details>
      {:else}
        <p>지금은 이 기기에만 저장하고 있어요. 브라우저 기록을 지우면 사라질 수 있어요.</p>
        {@render syncForm()}
      {/if}
      <p class="muted small">앱 버전: {buildLabel} 배포</p>
    </section>
  {:else}
    <nav class="tabs" aria-label="화면 이동">
      <a href="#/today" class:active={activeTab === 'today'} aria-current={activeTab === 'today' ? 'page' : undefined}>오늘</a>
      <a href="#/questions" class:active={activeTab === 'questions'} aria-current={activeTab === 'questions' ? 'page' : undefined}>질문</a>
      <a href="#/cycles" class:active={activeTab === 'cycles'} aria-current={activeTab === 'cycles' ? 'page' : undefined}>주제</a>
    </nav>

    <main>
      {#if activeTab === 'today'}
        <TodayTab data={$appStore.data} {today} />
      {:else if activeTab === 'questions'}
        <QuestionsTab data={$appStore.data} {today} />
      {:else}
        <CyclesTab data={$appStore.data} {today} />
      {/if}
    </main>

    {#if activeTab !== 'questions'}
      <QuickQuestion data={$appStore.data} {today} />
    {/if}
  {/if}
</div>

<style>
  .shell {
    max-width: 680px;
    margin: 0 auto;
    padding: 14px 16px calc(40px + env(safe-area-inset-bottom));
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .shell.with-quick {
    padding-bottom: calc(96px + env(safe-area-inset-bottom));
  }

  .topbar {
    padding: 2px 0 4px;
  }

  .brand-row {
    min-width: 0;
    flex-wrap: wrap;
    gap: 4px 10px;
  }

  .brand {
    font-family: var(--font-cute);
    font-weight: 400;
    font-size: 1.45rem;
    color: var(--accent);
  }

  .status-text {
    font-size: 0.8rem;
  }

  .small-btn {
    padding: 4px 12px;
    min-height: 34px;
    font-size: 0.82rem;
  }

  .conflict-bar {
    padding: 12px 14px;
    background: var(--surface);
    border: 2px solid var(--accent);
    border-radius: var(--radius);
    flex-wrap: wrap;
  }

  .welcome h1 {
    font-size: 1.7rem;
  }

  .big {
    min-height: 50px;
    font-size: 1.02rem;
  }

  details summary {
    cursor: pointer;
    color: var(--accent-deep);
    font-size: 0.92rem;
    padding: 4px 0;
  }

  .sync-form {
    margin-top: 10px;
    gap: 12px;
  }

  .stack-xs {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .field-label {
    font-family: var(--font-cute);
  }

  .small {
    font-size: 0.78rem;
  }

  .wrap-row {
    flex-wrap: wrap;
  }

  .tabs {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 4px;
    padding: 4px;
    border-radius: 999px;
    background: var(--pink-100);
  }

  .tabs a {
    text-align: center;
    text-decoration: none;
    color: var(--muted);
    padding: 8px 0;
    border-radius: 999px;
    font-family: var(--font-cute);
    font-size: 1.02rem;
  }

  .tabs a.active {
    background: var(--surface);
    color: var(--accent-deep);
    box-shadow: 0 2px 6px rgba(238, 100, 146, 0.15);
  }
</style>

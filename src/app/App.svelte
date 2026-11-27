<script lang="ts">
  import { getLocalToday } from '../domain/date';
  import { appStore } from '../storage/store';
  import TodayTab from '../features/today/TodayTab.svelte';
  import QuestionsTab from '../features/questions/QuestionsTab.svelte';
  import CyclesTab from '../features/cycles/CyclesTab.svelte';

  type TabId = 'today' | 'questions' | 'cycles';

  function parseHash(): TabId {
    const h = window.location.hash.replace(/^#\/?/, '');
    if (h === 'questions' || h === 'cycles') return h;
    return 'today';
  }

  let activeTab = $state<TabId>(typeof window !== 'undefined' ? parseHash() : 'today');
  let today = $state(getLocalToday());

  let repoInput = $state('owner/casebook-data');
  let tokenInput = $state('');
  let showSettings = $state(false);

  $effect(() => {
    const onHashChange = () => {
      activeTab = parseHash();
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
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

<div class="shell">
  <header class="topbar between">
    <div class="row">
      <strong class="brand">CASEBOOK</strong>
      {#if $appStore.message}
        <span class="muted status-text">{$appStore.message}</span>
      {/if}
    </div>
    <div class="row">
      {#if $appStore.config}
        <button type="button" class="small-btn" onclick={() => appStore.refresh()}>새로고침</button>
      {/if}
      <button type="button" class="small-btn" onclick={() => (showSettings = !showSettings)}>
        연결
      </button>
    </div>
  </header>

  {#if $appStore.status === 'conflict'}
    <div class="conflict-bar between" role="alert">
      <span>다른 기기에서 바뀜, 새로고침</span>
      <button type="button" class="primary" onclick={() => appStore.refresh()}>새로고침</button>
    </div>
  {/if}

  {#if (!$appStore.config && !$appStore.localMode) || showSettings}
    <form class="card stack setup-card" onsubmit={handleConnect}>
      <div>
        <strong>GitHub 비공개 저장소 연결</strong>
        <p class="muted">
          토큰은 이 브라우저에만 저장됩니다. 권한은 <code>casebook-data</code> 저장소 하나의
          Contents 읽기·쓰기만 주세요.
        </p>
      </div>
      <label class="stack-xs">
        <span class="muted">저장소 (owner/repo)</span>
        <input type="text" bind:value={repoInput} placeholder="username/casebook-data" />
      </label>
      <label class="stack-xs">
        <span class="muted">Fine-grained 토큰</span>
        <input type="password" bind:value={tokenInput} placeholder="github_pat_..." />
      </label>
      <div class="between wrap-row">
        <button type="button" onclick={handleLocalOnly}>토큰 없이 로컬로 시작</button>
        <button type="submit" class="primary" disabled={!repoInput.trim() || !tokenInput.trim()}>
          연결하기
        </button>
      </div>
      {#if $appStore.config}
        <button type="button" onclick={() => appStore.disconnect()}>연결 해제</button>
      {/if}
    </form>
  {:else}
    <nav class="tabs" aria-label="주요 탭">
      <a href="#/today" class:active={activeTab === 'today'}>오늘</a>
      <a href="#/questions" class:active={activeTab === 'questions'}>질문</a>
      <a href="#/cycles" class:active={activeTab === 'cycles'}>사이클</a>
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
  {/if}
</div>

<style>
  .shell {
    max-width: 680px;
    margin: 0 auto;
    padding: 12px 14px calc(48px + env(safe-area-inset-bottom));
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .wrap-row {
    flex-wrap: wrap;
  }

  .topbar {
    padding-bottom: 8px;
    border-bottom: 1px solid var(--line);
  }

  .brand {
    font-size: 1.05rem;
  }

  .status-text {
    font-size: 0.8rem;
  }

  .small-btn {
    padding: 4px 8px;
    font-size: 0.8rem;
  }

  .conflict-bar {
    padding: 10px 12px;
    background: var(--surface);
    border: 2px solid var(--accent);
    border-radius: 8px;
  }

  .setup-card p {
    margin: 4px 0 0;
  }

  .stack-xs {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .tabs {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    border: 1px solid var(--line);
    border-radius: 8px;
    overflow: hidden;
    background: var(--surface);
  }

  .tabs a {
    text-align: center;
    text-decoration: none;
    padding: 8px 0;
    font-size: 0.95rem;
    border-right: 1px solid var(--line);
  }

  .tabs a:last-child {
    border-right: none;
  }

  .tabs a.active {
    background: var(--ink);
    color: var(--bg);
    font-weight: 600;
  }
</style>

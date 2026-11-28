import { mount } from 'svelte';
import './app/app.css';
import App from './app/App.svelte';

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  // When a newly deployed worker takes over an already-controlled page, reload once so the
  // new version shows now instead of on the next open.
  const hadController = Boolean(navigator.serviceWorker.controller);
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloaded) return;
    reloaded = true;
    window.location.reload();
  });
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js', { updateViaCache: 'none' })
      .then((reg) => reg.update())
      .catch(() => {
        // ignore SW registration failure in unsupported contexts
      });
  });
}

mount(App, {
  target: document.getElementById('app')!,
});

import { mount } from 'svelte';
import './app/app.css';
import App from './app/App.svelte';

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // ignore SW registration failure in unsupported contexts
    });
  });
}

mount(App, {
  target: document.getElementById('app')!,
});

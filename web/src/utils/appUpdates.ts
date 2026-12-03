import { Workbox } from 'workbox-window';
import type { Router } from 'vue-router';

export const registerAppUpdates = (router: Router) => {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;

  void router.isReady().then(() => {
    const worker = new Workbox(`${import.meta.env.BASE_URL}sw.js`, {
      scope: import.meta.env.BASE_URL,
    });
    let controller = navigator.serviceWorker.controller;
    let updatePending = false;
    const reloadWhenSafe = () => {
      // These routes hold unsaved resource or settings drafts.
      if (!updatePending || /^\/(edit|settings|my)(\/|$)/.test(router.currentRoute.value.path)) return;
      updatePending = false;
      window.location.reload();
    };

    worker.addEventListener('controlling', () => {
      const previous = controller;
      controller = navigator.serviceWorker.controller;
      if (!previous || !controller || previous === controller) return;
      updatePending = true;
      reloadWhenSafe();
    });
    router.afterEach((_to, _from, failure) => {
      if (!failure) reloadWhenSafe();
    });
    void worker.register();
  });
};

// An authentication proxy answers expired sessions with a redirect to another
// origin, which XHR reports as a plain network error. A full page load is the
// only way to reach its login page.
const reloadedKey = 'loginRedirectReloaded';

let pending: Promise<boolean> | null = null;

const sameOriginBase = (baseURL = '') => {
  const url = new URL(baseURL || '/', window.location.origin);
  return url.origin === window.location.origin ? url.href.replace(/\/$/, '') : null;
};

const probe = async (base: string) => {
  // Reloading an editor would discard unsaved input.
  if (window.location.pathname.startsWith('/edit/')) return false;
  // One attempt until the API answers again, otherwise this loops.
  if (sessionStorage.getItem(reloadedKey)) return false;

  try {
    const response = await fetch(`${base}/api/utils/env`, { redirect: 'manual', cache: 'no-store' });
    if (response.type !== 'opaqueredirect') return false;
  } catch {
    return false;
  }

  sessionStorage.setItem(reloadedKey, '1');
  window.location.reload();
  return true;
};

export const reloadForLogin = (baseURL?: string) => {
  const base = sameOriginBase(baseURL);
  if (base === null) return Promise.resolve(false);
  pending ??= probe(base).then((reloading) => {
    if (!reloading) pending = null;
    return reloading;
  });
  return pending;
};

export const clearLoginReload = (baseURL?: string) => {
  if (sameOriginBase(baseURL) !== null) sessionStorage.removeItem(reloadedKey);
};

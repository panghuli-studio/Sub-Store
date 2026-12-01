// Mirrors the backend: only subscriptions with a remote source can be manual.
export const isManualSub = (sub?: Partial<Sub>): boolean =>
  sub?.updateMode === 'manual' &&
  (sub.source !== 'local' ||
    ['localFirst', 'remoteFirst'].includes(sub.mergeSources || ''));

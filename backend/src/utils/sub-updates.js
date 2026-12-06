import $ from '@/core/app';
import { SUB_UPDATES_KEY } from '@/constants';

// Kept apart from the subscription records for the same reason as the manual store:
// clients write those back whole and would overwrite newer values.
export function recordSubUpdate(name) {
    const store = $.read(SUB_UPDATES_KEY) || {};
    store[name] = new Date().toISOString();
    $.write(store, SUB_UPDATES_KEY);
}

// Only subscriptions that have been fetched appear; manual ones keep their time in the manual store.
export function getSubUpdates() {
    return Object.fromEntries(
        Object.entries($.read(SUB_UPDATES_KEY) || {}).map(([name, updatedAt]) => [
            name,
            { updatedAt },
        ]),
    );
}

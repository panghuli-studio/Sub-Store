// Structured per-subscription quota (`sub.quota`). Filled values override what the
// subscription reports; blank ones fall back to `subUserinfo` and the subscription's
// own headers. Subscriptions without `quota` never reach this module.
import $ from '@/core/app';
import { getRmainingDays } from '@/utils/flow';
import { getSubscriptionFlowHeaders } from '@/utils/manual-update';

const GiB = 1024 ** 3;
const NUMBER_KEYS = ['upload', 'download', 'total', 'expire', 'reset_day'];

function formatDate(date) {
    const pad = (n) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
        date.getDate(),
    )}`;
}

// Local midnight; `new Date('YYYY-MM-DD')` would be UTC midnight.
function parseDate(value) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match) return;
    const date = new Date(match[1], match[2] - 1, match[3]);
    return formatDate(date) === value ? date : undefined;
}

function addDays(date, days) {
    const result = new Date(date);
    result.setDate(result.getDate() + days);
    return result;
}

const startOfDay = (date) =>
    new Date(date.getFullYear(), date.getMonth(), date.getDate());

export function normalizeQuota(raw) {
    const invalid = (field) => {
        throw new Error(`Invalid quota.${field}`);
    };
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) invalid('value');
    const given = (key) => raw[key] != null && raw[key] !== '';
    const choice = (key, values) => {
        if (!values.includes(raw[key])) invalid(key);
        return raw[key];
    };
    const quota = { plan: choice('plan', ['cycle', 'pack', 'unlimited']) };
    if (given('reset')) quota.reset = choice('reset', ['monthly', 'days']);
    if (given('expiry')) quota.expiry = choice('expiry', ['date', 'forever']);
    for (const [key, test] of [
        ['total', (n) => n >= 0],
        ['used', (n) => n >= 0],
        ['resetDay', (n) => Number.isInteger(n) && n >= 1 && n <= 31],
        ['cycleDays', (n) => Number.isInteger(n) && n >= 1],
    ]) {
        if (!given(key)) continue;
        const value = Number(raw[key]);
        if (!Number.isFinite(value) || !test(value)) invalid(key);
        quota[key] = value;
    }
    for (const key of ['usedAt', 'startDate', 'expire']) {
        if (!given(key)) continue;
        if (!parseDate(raw[key])) invalid(key);
        quota[key] = raw[key];
    }
    return quota;
}

// `usedAt` is the day the filled `used` value was entered. A client re-entering the same
// number drops `usedAt` to say it is a fresh reading.
export function stampQuota(next, previous, now = new Date()) {
    const quota = { ...next };
    if (quota.used === undefined) {
        delete quota.usedAt;
    } else {
        quota.usedAt =
            quota.usedAt && previous?.used === quota.used && previous.usedAt
                ? previous.usedAt
                : formatDate(now);
    }
    return quota;
}

function mergeFallbacks(fallbacks) {
    const values = {};
    const sources = {};
    for (const { flow, source } of fallbacks) {
        for (const pair of String(flow || '').split(';')) {
            const index = pair.indexOf('=');
            if (index === -1) continue;
            const key = pair.slice(0, index).trim();
            let value = pair.slice(index + 1).trim();
            if (key in values || value === '') continue;
            if (NUMBER_KEYS.includes(key)) {
                value = Number(value);
                if (
                    !Number.isFinite(value) ||
                    (['expire', 'reset_day'].includes(key) && value <= 0)
                ) {
                    continue;
                }
            }
            values[key] = value;
            sources[key] = source;
        }
    }
    return { values, sources };
}

function manualReset(quota, now) {
    const today = startOfDay(now);
    if (quota.reset === 'days') {
        if (!quota.startDate || !quota.cycleDays) return;
        // getRmainingDays rejects a start date in the future.
        let start = parseDate(quota.startDate);
        while (start > today) start = addDays(start, -quota.cycleDays);
        const days = getRmainingDays({
            startDate: `${formatDate(start)}T00:00:00`,
            cycleDays: quota.cycleDays,
            now,
        });
        const next = addDays(today, days);
        return {
            days,
            next,
            last: days === 0 ? next : addDays(next, -quota.cycleDays),
        };
    }
    if (!quota.resetDay) return;
    const days = getRmainingDays({ resetDay: quota.resetDay, now });
    const dayIn = (month) => {
        const end = new Date(today.getFullYear(), month + 1, 0).getDate();
        return new Date(
            today.getFullYear(),
            month,
            Math.min(quota.resetDay, end),
        );
    };
    let last = dayIn(today.getMonth());
    if (last > today) last = dayIn(today.getMonth() - 1);
    return { days, next: addDays(today, days), last };
}

// `fallbacks` are flow strings in priority order, each tagged with where it came from.
export function applyQuota(quota, fallbacks, now = new Date()) {
    const { values, sources } = mergeFallbacks(fallbacks);
    const set = (key, value) => {
        values[key] = value;
        sources[key] = 'manual';
    };
    const drop = (...keys) => keys.forEach((key) => delete values[key]);
    const metered = quota.plan !== 'unlimited';
    let reset;

    if (quota.expiry === 'forever') {
        drop('expire');
    } else if (quota.expire) {
        const end = parseDate(quota.expire);
        end.setHours(23, 59, 59);
        set('expire', Math.floor(end.getTime() / 1000));
    }

    if (!metered) {
        drop('upload', 'download', 'total', 'reset_day');
    } else {
        if (quota.total !== undefined) {
            set('total', Math.round(quota.total * GiB));
        }
        if (quota.used !== undefined) {
            set('upload', 0);
            set('download', Math.round(quota.used * GiB));
        }
        if (quota.plan === 'pack') {
            drop('reset_day');
        } else {
            reset = manualReset(quota, now);
            if (reset) set('reset_day', reset.days);
        }
    }

    const sourceOf = (key) => (values[key] === undefined ? '' : sources[key]);
    // `quota` carries every key even when empty, so collectors never miss a field.
    const info = {
        quota: {
            plan: quota.plan,
            totalSource: sourceOf('total'),
            usedSource: sourceOf('download'),
            resetSource: sourceOf('reset_day'),
            expireSource: sourceOf('expire'),
            usedAt: '',
            usedStale: false,
        },
    };
    if (values.total !== undefined) info.total = values.total;
    if (values.download !== undefined) {
        info.usage = {
            upload: values.upload || 0,
            download: values.download,
        };
    }
    if (values.expire !== undefined) info.expires = values.expire;
    if (values.reset_day !== undefined) {
        info.remainingDays = values.reset_day;
        info.resetAt = Math.floor(
            addDays(startOfDay(now), values.reset_day).getTime() / 1000,
        );
    }
    if (values.app_url) info.appUrl = decodeURIComponent(values.app_url);
    if (values.plan_name) info.planName = decodeURIComponent(values.plan_name);
    if (info.quota.usedSource === 'manual' && quota.used !== undefined) {
        info.quota.usedAt = quota.usedAt || '';
        info.quota.usedStale = Boolean(
            reset && quota.usedAt && quota.usedAt < formatDate(reset.last),
        );
    }

    return {
        info,
        header: [
            ...NUMBER_KEYS,
            ...Object.keys(values).filter((k) => !NUMBER_KEYS.includes(k)),
        ]
            .filter((key) => values[key] !== undefined)
            .map((key) => `${key}=${values[key]}`)
            .join('; '),
        missing:
            metered &&
            (values.total === undefined || values.download === undefined),
    };
}

export function parseSubscriptionUrl(raw) {
    const line =
        `${raw || ''}`
            .split(/[\r\n]+/)
            .map((i) => i.trim())
            .filter((i) => i.length)[0] || '';
    const [url, fragment] = line.split('#');
    let args = {};
    if (fragment) {
        try {
            args = JSON.parse(decodeURIComponent(fragment));
        } catch (e) {
            for (const pair of fragment.split('&')) {
                const [key, value] = pair.split('=');
                args[key] = value ? decodeURIComponent(value) : true;
            }
        }
    }
    return { url, args };
}

// Same precedence as the legacy flow endpoint: URL arguments, `subUserinfo`, then the
// subscription's own headers.
export async function getSubscriptionFlowLayers(sub, { url, proxy } = {}) {
    const layers = [];
    const requestProxy = proxy || sub.proxy;
    const localOnly =
        sub.source === 'local' &&
        !['localFirst', 'remoteFirst'].includes(sub.mergeSources);
    const remote = localOnly
        ? { url: '', args: {} }
        : parseSubscriptionUrl(url || sub.url);
    const { args } = remote;
    const add = async (source, read) => {
        try {
            const flow = await read();
            if (flow) layers.push({ flow, source });
        } catch (e) {
            $.error(
                `订阅 ${sub.name} 获取流量信息时发生错误: ${e.message ?? e}`,
            );
        }
    };

    const urlDays = getRmainingDays({
        resetDay: args.resetDay,
        startDate: args.startDate,
        cycleDays: args.cycleDays,
    });
    if (urlDays != null) {
        layers.push({ flow: `reset_day=${urlDays}`, source: 'manual' });
    }
    if (/^https?:\/\//.test(sub.subUserinfo)) {
        await add('subscription', () =>
            getSubscriptionFlowHeaders(
                sub,
                'userinfo',
                undefined,
                undefined,
                undefined,
                requestProxy,
                sub.subUserinfo,
            ),
        );
    } else if (sub.subUserinfo) {
        layers.push({ flow: sub.subUserinfo, source: 'manual' });
    }
    if (/^https?:\/\//.test(remote.url) && !args.noFlow) {
        await add('subscription', () =>
            getSubscriptionFlowHeaders(
                sub,
                'flow',
                args.insecure ? `${remote.url}#insecure` : remote.url,
                args.flowUserAgent,
                undefined,
                requestProxy,
                args.flowUrl,
                args.flowHeaders,
            ),
        );
    }
    return layers;
}

export async function getSubscriptionQuota(sub, options) {
    return applyQuota(
        sub.quota,
        await getSubscriptionFlowLayers(sub, options),
    );
}

// What the subscription reports on its own, for the editor to show behind blank fields.
export async function previewSubscriptionFlow(sub) {
    if (sub.noFlow) return {};
    const { info } = applyQuota(
        { plan: 'cycle' },
        await getSubscriptionFlowLayers(sub),
    );
    return {
        ...(info.total !== undefined && { total: info.total }),
        ...(info.usage && {
            used: info.usage.upload + info.usage.download,
        }),
        ...(info.expires !== undefined && { expires: info.expires }),
        ...(info.remainingDays !== undefined && {
            remainingDays: info.remainingDays,
        }),
    };
}

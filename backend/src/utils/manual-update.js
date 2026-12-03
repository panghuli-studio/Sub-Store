import $ from '@/core/app';
import { MANUAL_SUBS_KEY } from '@/constants';
import { ProxyUtils } from '@/core/proxy-utils';
import download, { preprocessSubscription } from '@/utils/download';
import { getFlowHeaders } from '@/utils/flow';
import { parseSubscriptionUrl } from '@/utils/quota';

function hasRemoteSource(sub) {
    return (
        sub.source !== 'local' ||
        ['localFirst', 'remoteFirst'].includes(sub.mergeSources)
    );
}

export function isManualSub(sub) {
    return sub?.updateMode === 'manual' && hasRemoteSource(sub);
}

// Kept apart from the subscription records: clients write those back whole and
// would overwrite newer nodes with whatever they loaded earlier.
function readStore() {
    return $.read(MANUAL_SUBS_KEY) || {};
}

function writeEntry(name, entry) {
    const store = readStore();
    if (entry) {
        store[name] = entry;
    } else {
        delete store[name];
    }
    $.write(store, MANUAL_SUBS_KEY);
}

// Same shape as the results of `download(..., { returnRaw: true })`.
export function readManualSource(sub) {
    const entry = readStore()[sub.name];
    if (!entry) {
        throw new Error(`订阅 ${sub.name} 为仅手动更新, 尚未手动更新过`);
    }
    return entry.raw.map((raw) => ({
        result: preprocessSubscription(raw),
        raw,
    }));
}

// For manual subscriptions flow information is whatever the last update saw.
export function getSubscriptionFlowHeaders(sub, kind, ...args) {
    if (isManualSub(sub)) {
        return readStore()[sub.name]?.[kind];
    }
    return getFlowHeaders(...args);
}

function splitUrls(sub) {
    return `${sub.url || ''}`
        .split(/[\r\n]+/)
        .map((i) => i.trim())
        .filter((i) => i.length);
}

async function fetchSource(sub, url) {
    let downloaded;
    try {
        downloaded = await download(
            url,
            sub.ua,
            undefined,
            sub.proxy,
            true,
            undefined,
            true,
            true,
            { returnRaw: true, noFlow: sub.noFlow, strict: true },
        );
    } catch (e) {
        // The address carries the subscription token; keep it out of the reply.
        throw new Error(
            `${e.message ?? e}`.replace(/^无法下载 URL \S+: /, '无法下载: '),
        );
    }
    let proxies;
    try {
        proxies = ProxyUtils.parse(downloaded.result);
    } catch (e) {
        proxies = [];
    }
    if (!proxies.length) throw new Error('未返回有效节点');
    return { raw: downloaded.raw, count: proxies.length };
}

async function readFlow(sub, previous) {
    const read = async (...args) => {
        try {
            return await getFlowHeaders(...args);
        } catch (e) {
            $.error(
                `订阅 ${sub.name} 获取流量信息时发生错误: ${e.message ?? e}`,
            );
        }
    };
    if (sub.noFlow) return {};
    const { url, args } = parseSubscriptionUrl(sub.url);
    const flow =
        /^https?:/.test(url) && !args.noFlow
            ? await read(
                  args.insecure ? `${url}#insecure` : url,
                  args.flowUserAgent,
                  undefined,
                  sub.proxy,
                  args.flowUrl,
                  args.flowHeaders,
              )
            : undefined;
    const userinfo = /^https?:\/\//.test(sub.subUserinfo)
        ? await read(
              undefined,
              undefined,
              undefined,
              sub.proxy,
              sub.subUserinfo,
          )
        : undefined;
    return {
        flow: flow ?? previous?.flow,
        userinfo: userinfo ?? previous?.userinfo,
    };
}

// Nothing is stored unless every address returned nodes.
export async function updateManualSubscription(sub) {
    const urls = splitUrls(sub);
    if (!urls.length) throw new Error('未配置订阅地址');
    const sources = await Promise.all(urls.map((url) => fetchSource(sub, url)));
    const flow = await readFlow(sub, readStore()[sub.name]);
    const updatedAt = new Date().toISOString();
    writeEntry(sub.name, {
        url: sub.url,
        raw: sources.map((source) => source.raw),
        ...flow,
        updatedAt,
    });
    return {
        updatedAt,
        nodeCount: sources.reduce((sum, source) => sum + source.count, 0),
    };
}

// `hasContent` without `updatedAt`: content carried over from a local subscription.
export function getManualStatus(subs) {
    const store = readStore();
    return Object.fromEntries(
        subs.filter(isManualSub).map((sub) => [
            sub.name,
            {
                updatedAt: store[sub.name]?.updatedAt ?? null,
                hasContent: Boolean(store[sub.name]),
            },
        ]),
    );
}

export function renameManualSource(from, to) {
    const entry = readStore()[from];
    writeEntry(to, entry);
    writeEntry(from);
}

export function removeManualSource(name) {
    if (readStore()[name]) writeEntry(name);
}

// Subscriptions archived before archive support was removed kept their nodes
// here; a different subscription reusing the name must not inherit them.
export function discardForeignManualSource(sub) {
    const entry = readStore()[sub.name];
    if (entry && entry.url !== sub.url) writeEntry(sub.name);
}

// Switching a local subscription to manual remote must not empty it.
export function adoptLocalContent(previous, next) {
    if (
        !hasRemoteSource(previous) &&
        previous.content &&
        isManualSub(next) &&
        !['localFirst', 'remoteFirst'].includes(next.mergeSources)
    ) {
        writeEntry(next.name, {
            url: next.url,
            raw: [previous.content],
            updatedAt: null,
        });
    }
}

import $ from '@/core/app';
import { ProxyUtils } from '@/core/proxy-utils';
import { SPEED_HISTORY_KEY } from '@/constants';
import getChildProcess from '@/runtime/child-process';
import getFs from '@/runtime/fs';
import getPath from '@/runtime/path';

export const SPEED_TEST_URL =
    'https://connectivitycheck.gstatic.com/generate_204';
export const SPEED_TEST_TIMEOUT = 5000;
export const SPEED_TEST_CONCURRENCY = 10;
export const SPEED_HISTORY_SIZE = 7;

const START_TIMEOUT = 5000;

function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

function mihomoPath() {
    return eval('process.env.SUB_STORE_MIHOMO_PATH') || 'mihomo';
}

async function startMihomo(proxies, dir) {
    const fs = getFs();
    const path = getPath();
    const socket = path.join(dir, 'api.sock');
    const config = path.join(dir, 'config.yaml');
    fs.writeFileSync(
        config,
        JSON.stringify({
            'log-level': 'error',
            'external-controller-unix': socket,
            proxies,
        }),
    );
    const child = getChildProcess().spawn(
        mihomoPath(),
        ['-d', dir, '-f', config],
        { stdio: ['ignore', 'ignore', 'pipe'] },
    );
    let stderr = '';
    let exited = false;
    let spawnError;
    child.stderr.on('data', (chunk) => {
        if (stderr.length < 4096) stderr += chunk;
    });
    child.on('error', (e) => (spawnError = e));
    child.on('exit', () => (exited = true));
    const deadline = Date.now() + START_TIMEOUT;
    while (!fs.existsSync(socket)) {
        if (spawnError) throw spawnError;
        if (exited || Date.now() > deadline) {
            child.kill('SIGKILL');
            const bad = /proxy (\d+):/.exec(stderr);
            const error = new Error(
                `mihomo did not start: ${stderr.trim() || 'timeout'}`,
            );
            if (bad) error.proxyIndex = Number(bad[1]);
            throw error;
        }
        await sleep(20);
    }
    return { child, socket };
}

async function measure(socket, name, url) {
    const { Agent, request } = eval("require('undici')");
    const dispatcher = new Agent({ connect: { socketPath: socket } });
    try {
        const { statusCode, body } = await request(
            `http://mihomo/proxies/${encodeURIComponent(
                name,
            )}/delay?url=${encodeURIComponent(
                url,
            )}&timeout=${SPEED_TEST_TIMEOUT}`,
            { dispatcher, headersTimeout: SPEED_TEST_TIMEOUT + 2000 },
        );
        const result = await body.json();
        return statusCode === 200 && Number.isFinite(result.delay)
            ? result.delay
            : null;
    } catch (e) {
        return null;
    } finally {
        await dispatcher.close();
    }
}

async function runPool(items, limit, task) {
    let next = 0;
    await Promise.all(
        Array.from({ length: Math.min(limit, items.length) }, async () => {
            while (next < items.length) {
                const i = next++;
                await task(items[i], i);
            }
        }),
    );
}

async function testOnce(nodes, url) {
    const fs = getFs();
    const path = getPath();
    const results = nodes.map((node) => ({ name: node.name, ms: null }));
    // Index names keep arbitrary node names out of the controller URL.
    let proxies = ProxyUtils.produce(
        nodes.map((node, i) => ({ ...node, name: `n${i}` })),
        'ClashMeta',
        'internal',
    );
    const dir = fs.mkdtempSync(
        path.join(eval("require('os')").tmpdir(), 'substore-speed-'),
    );
    try {
        for (;;) {
            if (!proxies.length) return results;
            let started;
            try {
                started = await startMihomo(proxies, dir);
            } catch (e) {
                // One node mihomo cannot load aborts the whole config: drop it and retry.
                if (e.proxyIndex === undefined) throw e;
                proxies = proxies.filter((_, i) => i !== e.proxyIndex);
                continue;
            }
            try {
                await runPool(
                    proxies,
                    SPEED_TEST_CONCURRENCY,
                    async (proxy) => {
                        results[Number(proxy.name.slice(1))].ms = await measure(
                            started.socket,
                            proxy.name,
                            url,
                        );
                    },
                );
            } finally {
                started.child.kill('SIGKILL');
            }
            return results;
        }
    } finally {
        fs.rmSync(dir, { recursive: true, force: true });
    }
}

let queue = Promise.resolve();

// One mihomo at a time keeps the total number of probes at SPEED_TEST_CONCURRENCY.
export function testNodes(nodes, url = SPEED_TEST_URL) {
    const run = queue.then(() => testOnce(nodes, url));
    queue = run.catch(() => {});
    return run;
}

export function readSpeedHistory(key) {
    return ($.read(SPEED_HISTORY_KEY) || {})[key] || {};
}

export function recordSpeedResults(key, results, at = Date.now()) {
    const all = $.read(SPEED_HISTORY_KEY) || {};
    const entry = all[key] || {};
    for (const { name, ms } of results) {
        entry[name] = [...(entry[name] || []), { at, ms }].slice(
            -SPEED_HISTORY_SIZE,
        );
    }
    all[key] = entry;
    $.write(all, SPEED_HISTORY_KEY);
    return entry;
}

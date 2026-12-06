import { expect } from 'chai';
import { after, afterEach, before, beforeEach, describe, it } from 'mocha';
import { spawn, spawnSync } from 'child_process';
import fs from 'fs';
import http from 'http';
import net from 'net';
import os from 'os';
import path from 'path';

import { SPEED_HISTORY_KEY } from '@/constants';
import $ from '@/core/app';
import {
    SPEED_HISTORY_SIZE,
    readSpeedHistory,
    recordSpeedResults,
    testNodes,
} from '@/utils/speed-test';

const mihomo = process.env.SUB_STORE_MIHOMO_PATH || 'mihomo';
const hasMihomo = !spawnSync(mihomo, ['-v']).error;

function freePort() {
    return new Promise((resolve) => {
        const server = net.createServer().listen(0, '127.0.0.1', () => {
            const { port } = server.address();
            server.close(() => resolve(port));
        });
    });
}

describe('speed test history', function () {
    const originalRead = $.read.bind($);
    const originalWrite = $.write.bind($);
    let state;

    beforeEach(function () {
        state = {};
        $.read = (key) => state[key];
        $.write = (data, key) => {
            state[key] = data;
            return true;
        };
    });
    afterEach(function () {
        $.read = originalRead;
        $.write = originalWrite;
    });

    it('keeps the latest 7 results per node, newest last', function () {
        for (let i = 0; i < 9; i++) {
            recordSpeedResults('sub/a', [{ name: 'n', ms: i }], i);
        }
        const history = readSpeedHistory('sub/a').n;
        expect(history).to.have.length(SPEED_HISTORY_SIZE);
        expect(history.map((h) => h.ms)).to.deep.equal([2, 3, 4, 5, 6, 7, 8]);
        expect(history[6].at).to.equal(8);
    });

    it('keeps sources and nodes apart and stores failures as null', function () {
        recordSpeedResults('sub/a', [{ name: 'n', ms: 10 }], 1);
        recordSpeedResults('sub/a', [{ name: 'm', ms: null }], 2);
        recordSpeedResults('file/a', [{ name: 'n', ms: 99 }], 3);
        expect(state[SPEED_HISTORY_KEY]['sub/a'].n).to.deep.equal([
            { at: 1, ms: 10 },
        ]);
        expect(state[SPEED_HISTORY_KEY]['sub/a'].m).to.deep.equal([
            { at: 2, ms: null },
        ]);
        expect(readSpeedHistory('file/a').n[0].ms).to.equal(99);
        expect(readSpeedHistory('sub/none')).to.deep.equal({});
    });
});

describe('speed test with mihomo', function () {
    this.timeout(30000);
    let dir;
    let server;
    let probe;
    let url;
    let ssPort;

    before(async function () {
        if (!hasMihomo) return this.skip();
        dir = fs.mkdtempSync(path.join(os.tmpdir(), 'speed-spec-'));
        probe = http
            .createServer((req, res) => {
                res.statusCode = 204;
                res.end();
            })
            .listen(0, '127.0.0.1');
        await new Promise((resolve) => probe.once('listening', resolve));
        url = `http://127.0.0.1:${probe.address().port}/generate_204`;
        ssPort = await freePort();
        fs.writeFileSync(
            path.join(dir, 'server.yaml'),
            JSON.stringify({
                'log-level': 'error',
                listeners: [
                    {
                        name: 'ss-in',
                        type: 'shadowsocks',
                        listen: '127.0.0.1',
                        port: ssPort,
                        password: 'pw',
                        cipher: 'aes-128-gcm',
                    },
                ],
            }),
        );
        server = spawn(
            mihomo,
            ['-d', dir, '-f', path.join(dir, 'server.yaml')],
            {
                stdio: 'ignore',
            },
        );
        for (let i = 0; i < 100; i++) {
            const open = await new Promise((resolve) => {
                const s = net.connect(ssPort, '127.0.0.1');
                s.once('connect', () => (s.destroy(), resolve(true)));
                s.once('error', () => resolve(false));
            });
            if (open) return;
            await new Promise((resolve) => setTimeout(resolve, 50));
        }
        throw new Error('test shadowsocks server did not start');
    });

    after(function () {
        server?.kill('SIGKILL');
        probe?.close();
        if (dir) fs.rmSync(dir, { recursive: true, force: true });
    });

    const ss = (name, port) => ({
        type: 'ss',
        name,
        server: '127.0.0.1',
        port,
        cipher: 'aes-128-gcm',
        password: 'pw',
    });

    it('measures a reachable node and reports a dead one as null', async function () {
        const dead = await freePort();
        const results = await testNodes(
            [ss('up / 节点 #1', ssPort), ss('down', dead)],
            url,
        );
        expect(results.map((r) => r.name)).to.deep.equal([
            'up / 节点 #1',
            'down',
        ]);
        expect(results[0].ms).to.be.a('number');
        expect(results[1].ms).to.equal(null);
    });

    it('still tests the other nodes when one cannot be loaded', async function () {
        const results = await testNodes(
            [
                { ...ss('broken', ssPort), cipher: 'no-such-cipher' },
                ss('ok', ssPort),
            ],
            url,
        );
        expect(results[0].ms).to.equal(null);
        expect(results[1].ms).to.be.a('number');
    });

    it('limits probes to 10 at a time', async function () {
        let active = 0;
        let peak = 0;
        const slow = http
            .createServer((req, res) => {
                active++;
                peak = Math.max(peak, active);
                setTimeout(() => {
                    active--;
                    res.statusCode = 204;
                    res.end();
                }, 300);
            })
            .listen(0, '127.0.0.1');
        await new Promise((resolve) => slow.once('listening', resolve));
        try {
            const nodes = Array.from({ length: 25 }, (_, i) =>
                ss(`n${i}`, ssPort),
            );
            const results = await testNodes(
                nodes,
                `http://127.0.0.1:${slow.address().port}/`,
            );
            expect(results.every((r) => typeof r.ms === 'number')).to.equal(
                true,
            );
            expect(peak).to.equal(10);
        } finally {
            slow.close();
        }
    });
});

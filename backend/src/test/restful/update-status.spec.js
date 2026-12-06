import http from 'http';
import { expect } from 'chai';
import { after, before, beforeEach, describe, it } from 'mocha';

import { SUB_UPDATES_KEY, SUBS_KEY } from '@/constants';

const UUID = '11111111-1111-4111-8111-111111111111';
const node = (name) => `vless://${UUID}@192.0.2.1:443?security=tls#${name}`;

let $;
let server;
let origin;
let remote;
let state;
let get;
let produceArtifact;
let resourceCache;
const original = {};

describe('subscription update time', function () {
    before(function () {
        ({ default: $ } = require('@/core/app'));
        ({ produceArtifact } = require('@/utils/produce-artifact'));
        resourceCache = require('@/utils/resource-cache').default;
        for (const key of ['read', 'write', 'info', 'warn', 'error']) {
            original[key] = $[key];
        }
        server = http.createServer((req, res) => {
            res.writeHead(200);
            res.end(remote);
        });
        return new Promise((resolve) =>
            server.listen(0, '127.0.0.1', () => {
                origin = `http://127.0.0.1:${server.address().port}`;
                const handlers = new Map();
                const chain = {
                    get: () => chain,
                    post: () => chain,
                    put: () => chain,
                    patch: () => chain,
                    delete: () => chain,
                };
                require('@/restful/subscriptions').default({
                    ...chain,
                    route: () => chain,
                    get: (path, handler) => handlers.set(path, handler),
                    post: () => {},
                });
                get = handlers.get('/api/subs/update-status');
                resolve();
            }),
        );
    });

    after(function () {
        Object.assign($, original);
        server.close();
    });

    beforeEach(function () {
        remote = node('first');
        state = { [SUBS_KEY]: [] };
        $.read = (key) => state[key];
        $.write = (data, key) => {
            state[key] = data;
            return true;
        };
        $.info = $.warn = $.error = () => {};
        resourceCache.revokeAll();
    });

    const sub = () => ({
        name: 'auto',
        source: 'remote',
        url: `${origin}/sub`,
    });
    const produce = (extra) =>
        produceArtifact({
            type: 'subscription',
            name: 'auto',
            platform: 'JSON',
            ...extra,
        });
    const status = () => {
        let sent;
        const res = { status: () => res, json: (payload) => (sent = payload) };
        get({}, res);
        return sent.data;
    };

    it('records the time when the source was fetched', async function () {
        state[SUBS_KEY] = [sub()];
        expect(status()).to.deep.equal({});

        const before = Date.now();
        await produce();

        const at = Date.parse(status().auto.updatedAt);
        expect(at).to.be.within(before, Date.now());
    });

    it('keeps the time of the last fetch when the cache answers', async function () {
        state[SUBS_KEY] = [sub()];
        await produce();
        const first = status().auto.updatedAt;
        await new Promise((resolve) => setTimeout(resolve, 20));

        await produce();

        expect(status().auto.updatedAt).to.equal(first);
        await new Promise((resolve) => setTimeout(resolve, 20));
        await produce({ noCache: true });
        expect(status().auto.updatedAt).to.not.equal(first);
    });

    it('does not record a fetch that returned no nodes', async function () {
        state[SUBS_KEY] = [sub()];
        remote = 'not a subscription';

        try {
            await produce();
        } catch (e) {
            // the empty result is reported by the caller
        }

        expect(state[SUB_UPDATES_KEY]?.auto).to.equal(undefined);
    });
});

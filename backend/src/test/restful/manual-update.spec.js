import http from 'http';
import { expect } from 'chai';
import { after, before, beforeEach, describe, it } from 'mocha';

import { COLLECTIONS_KEY, MANUAL_SUBS_KEY, SUBS_KEY } from '@/constants';

const UUID = '11111111-1111-4111-8111-111111111111';
const node = (name) => `vless://${UUID}@192.0.2.1:443?security=tls#${name}`;

let $;
let server;
let origin;
let hits;
let remote;
let state;
let routes;
let produceArtifact;
let resourceCache;
let headersResourceCache;
const original = {};

function createRouteApp(handlers) {
    const add = (method, pattern) => (handler) =>
        handlers.set(`${method} ${pattern}`, handler);
    const app = {
        route(pattern) {
            const chain = {};
            for (const method of ['get', 'post', 'put', 'patch', 'delete']) {
                chain[method] = (handler) => {
                    add(method.toUpperCase(), pattern)(handler);
                    return chain;
                };
            }
            return chain;
        },
    };
    for (const method of ['get', 'post', 'put', 'patch', 'delete']) {
        app[method] = (pattern, handler) => {
            add(method.toUpperCase(), pattern)(handler);
            return app;
        };
    }
    return app;
}

async function call(key, { params = {}, query = {}, body = {} } = {}) {
    const res = {
        headers: {},
        statusCode: 200,
        sent: null,
        req: { route: { path: key.split(' ')[1] } },
        set(name, value) {
            this.headers[name] = value;
            return this;
        },
        removeHeader(name) {
            delete this.headers[name];
        },
        getHeaders() {
            return this.headers;
        },
        status(code) {
            this.statusCode = code;
            return this;
        },
        send(payload) {
            this.sent = payload;
            return this;
        },
        json(payload) {
            this.sent = payload;
            return this;
        },
    };
    await routes.get(key)(
        {
            params,
            query,
            body,
            headers: {},
            method: key.split(' ')[0],
            path: key.split(' ')[1],
            url: key.split(' ')[1],
        },
        res,
    );
    return res;
}

const manualSub = (extra) => ({
    name: 'manual',
    source: 'remote',
    updateMode: 'manual',
    url: `${origin}/sub`,
    ...extra,
});

const subs = () => state[SUBS_KEY];
const snapshot = (name = 'manual') => state[MANUAL_SUBS_KEY][name];
const update = (name = 'manual') =>
    call('POST /api/sub/update/:name', { params: { name } });
const names = (output) => JSON.parse(output).map((proxy) => proxy.name);
const produce = (extra) =>
    produceArtifact({
        type: 'subscription',
        name: 'manual',
        platform: 'JSON',
        ...extra,
    });

// Cached responses would hide a request, so every read path starts cold.
function forgetCaches() {
    resourceCache.revokeAll();
    headersResourceCache.revokeAll();
    hits = 0;
}

async function expectRejection(promise, pattern) {
    try {
        await promise;
    } catch (e) {
        expect(e.message).to.match(pattern);
        return;
    }
    throw new Error('Expected rejection');
}

describe('manual-only subscription updates', function () {
    before(async function () {
        ({ default: $ } = require('@/core/app'));
        ({ produceArtifact } = require('@/utils/produce-artifact'));
        resourceCache = require('@/utils/resource-cache').default;
        headersResourceCache =
            require('@/utils/headers-resource-cache').default;
        for (const key of [
            'read',
            'write',
            'info',
            'warn',
            'error',
            'notify',
        ]) {
            original[key] = $[key];
        }
        server = http.createServer((req, res) => {
            hits++;
            res.writeHead(remote.status, {
                'subscription-userinfo': 'upload=1; download=2; total=100',
            });
            res.end(remote.body);
        });
        await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
        origin = `http://127.0.0.1:${server.address().port}`;

        routes = new Map();
        const app = createRouteApp(routes);
        require('@/restful/subscriptions').default(app);
        require('@/restful/download').default(app);
        require('@/restful/preview').default(app);
    });

    after(function () {
        Object.assign($, original);
        server.close();
    });

    beforeEach(function () {
        remote = { status: 200, body: node('first') };
        state = {
            [SUBS_KEY]: [manualSub()],
            [COLLECTIONS_KEY]: [{ name: 'col', subscriptions: ['manual'] }],
            [MANUAL_SUBS_KEY]: {},
        };
        $.read = (key) => state[key];
        $.write = (data, key) => {
            state[key] = data;
            return true;
        };
        $.info = $.warn = $.error = $.notify = () => {};
        forgetCaches();
    });

    it('does not contact the source before the first manual update', async function () {
        await expectRejection(produce(), /尚未手动更新/);
        await expectRejection(produce({ noCache: true }), /尚未手动更新/);
        expect(hits).to.equal(0);
    });

    it('stores the nodes on manual update and reports when', async function () {
        const res = await update();

        expect(res.statusCode).to.equal(200);
        expect(res.sent.data.nodeCount).to.equal(1);
        expect(hits).to.be.greaterThan(0);
        const status = await call('GET /api/subs/manual-status');
        expect(status.sent.data.manual).to.deep.equal({
            updatedAt: res.sent.data.updatedAt,
            hasContent: true,
        });
        expect(Date.parse(res.sent.data.updatedAt)).to.be.a('number');
    });

    it('never contacts the source from any read path', async function () {
        await update();
        remote = { status: 200, body: node('second') };
        forgetCaches();
        const sub = subs()[0];

        expect(names(await produce())).to.deep.equal(['first']);
        expect(names(await produce({ noCache: true }))).to.deep.equal([
            'first',
        ]);
        expect(
            names(await produce({ url: `${origin}/other`, noCache: true })),
        ).to.deep.equal(['first']);
        expect(
            names(
                await produceArtifact({
                    type: 'collection',
                    name: 'col',
                    platform: 'JSON',
                    noCache: true,
                }),
            ),
        ).to.deep.equal(['first']);

        const download = await call('GET /download/:name', {
            params: { name: 'manual' },
            query: { target: 'JSON', noCache: 'true' },
        });
        expect(download.headers['subscription-userinfo']).to.contain(
            'total=100',
        );
        const collection = await call('GET /download/collection/:name', {
            params: { name: 'col' },
            query: { target: 'JSON', noCache: 'true' },
        });
        expect(collection.headers['subscription-userinfo']).to.contain(
            'total=100',
        );
        const flow = await call('GET /api/sub/flow/:name', {
            params: { name: 'manual' },
        });
        expect(flow.sent.data.total).to.equal(100);
        await call('POST /api/subs/flow-preview', { body: sub });

        const preview = await call('POST /api/preview/sub', { body: sub });
        expect(preview.sent.data.processed[0].name).to.equal('first');
        const previewCollection = await call('POST /api/preview/collection', {
            body: state[COLLECTIONS_KEY][0],
        });
        expect(previewCollection.sent.data.processed[0].name).to.equal('first');

        sub.quota = { plan: 'pack', expiry: 'forever' };
        const quota = await call('GET /api/sub/flow/:name', {
            params: { name: 'manual' },
        });
        expect(quota.sent.data.total).to.equal(100);
        await call('GET /download/:name', {
            params: { name: 'manual' },
            query: { target: 'JSON' },
        });

        expect(hits).to.equal(0);
    });

    for (const [label, response] of [
        ['an error status', { status: 403, body: 'closed' }],
        ['an empty body', { status: 200, body: '' }],
        ['no nodes', { status: 200, body: '<html>closed</html>' }],
        ['an empty node list', { status: 200, body: 'proxies: []' }],
    ]) {
        it(`keeps the previous nodes when the source returns ${label}`, async function () {
            await update();
            const before = JSON.stringify(snapshot());
            remote = response;
            forgetCaches();

            const res = await update();

            expect(res.statusCode).to.equal(400);
            expect(res.sent.error.code).to.equal('MANUAL_UPDATE_FAILED');
            expect(res.sent.error.message).to.not.contain(origin);
            expect(JSON.stringify(snapshot())).to.equal(before);
        });
    }

    it('does not let a cacheKey fallback pass a failed update off as success', async function () {
        subs()[0].url = `${origin}/sub#cacheKey=manual-spec`;
        await update();
        remote = { status: 500, body: 'down' };
        forgetCaches();

        expect((await update()).statusCode).to.equal(400);
    });

    it('updates nothing when one of several addresses fails', async function () {
        subs()[0].url = `${origin}/sub\nhttp://127.0.0.1:1/closed`;

        expect((await update()).statusCode).to.equal(400);
        expect(snapshot()).to.equal(undefined);
    });

    it('refuses manual updates for automatic subscriptions', async function () {
        delete subs()[0].updateMode;

        expect((await update()).statusCode).to.equal(400);
        expect(hits).to.equal(0);
    });

    it('keeps the nodes across rename and drops them on delete', async function () {
        await update();
        await call('PATCH /api/sub/:name', {
            params: { name: 'manual' },
            body: { name: 'renamed' },
        });
        expect(snapshot('renamed')).to.be.an('object');
        expect(snapshot()).to.equal(undefined);

        const res = await call('DELETE /api/sub/:name', {
            params: { name: 'renamed' },
            query: {},
        });
        expect(res.statusCode).to.equal(200);
        expect(subs()).to.deep.equal([]);
        expect(snapshot('renamed')).to.equal(undefined);
    });

    it('drops the nodes when deleting with mode=permanent', async function () {
        await update();
        await call('DELETE /api/sub/:name', {
            params: { name: 'manual' },
            query: { mode: 'permanent' },
        });

        expect(subs()).to.deep.equal([]);
        expect(snapshot()).to.equal(undefined);
    });

    it('rejects mode=archive with 400 and deletes nothing', async function () {
        await update();
        const res = await call('DELETE /api/sub/:name', {
            params: { name: 'manual' },
            query: { mode: 'archive' },
        });

        expect(res.statusCode).to.equal(400);
        expect(res.sent.error.code).to.equal('INVALID_DELETE_MODE');
        expect(subs().map((sub) => sub.name)).to.deep.equal(['manual']);
        expect(snapshot()).to.be.an('object');
    });

    it('does not hand nodes left by an archived subscription to a new one of the same name', async function () {
        await update();
        state[SUBS_KEY] = [];
        await call('POST /api/subs', {
            body: manualSub({ url: `${origin}/different` }),
        });

        expect(snapshot()).to.equal(undefined);
    });

    it('carries a local subscription’s nodes over when it becomes manual remote', async function () {
        state[SUBS_KEY] = [
            { name: 'manual', source: 'local', content: node('imported') },
        ];
        await call('PATCH /api/sub/:name', {
            params: { name: 'manual' },
            body: manualSub(),
        });

        expect(names(await produce())).to.deep.equal(['imported']);
        const status = await call('GET /api/subs/manual-status');
        expect(status.sent.data.manual).to.deep.equal({
            updatedAt: null,
            hasContent: true,
        });
        expect(hits).to.equal(0);
    });

    describe('update interval of automatic subscriptions', function () {
        const HOUR = 3600 * 1000;
        let realNow;
        let offset;

        beforeEach(function () {
            realNow = Date.now;
            offset = 0;
            Date.now = () => realNow() + offset;
            delete subs()[0].updateMode;
        });

        afterEach(function () {
            Date.now = realNow;
        });

        const fetchedAfter = async (elapsed) => {
            offset += elapsed;
            hits = 0;
            await produce();
            return hits > 0;
        };

        it('keeps the one hour cache when unset', async function () {
            expect(await fetchedAfter(0)).to.equal(true);
            expect(await fetchedAfter(0.9 * HOUR)).to.equal(false);
            expect(await fetchedAfter(0.2 * HOUR)).to.equal(true);
        });

        it('caches for the chosen time', async function () {
            subs()[0].updateInterval = '21600';
            expect(await fetchedAfter(0)).to.equal(true);
            expect(await fetchedAfter(5 * HOUR)).to.equal(false);
            expect(await fetchedAfter(1.1 * HOUR)).to.equal(true);
        });

        it('applies a shortened interval to what is already cached', async function () {
            subs()[0].updateInterval = 86400;
            await produce();
            subs()[0].updateInterval = 1800;

            expect(await fetchedAfter(0.6 * HOUR)).to.equal(true);
        });
    });
});

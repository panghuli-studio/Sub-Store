import { expect } from 'chai';
import { after, before, beforeEach, describe, it } from 'mocha';
import {
    ARTIFACTS_KEY,
    COLLECTIONS_KEY,
    FILES_KEY,
    MANUAL_SUBS_KEY,
    SETTINGS_KEY,
    SUBS_KEY,
    TOKENS_KEY,
} from '@/constants';

let $;
let state;
let routes;
const original = {};

function response() {
    return {
        statusCode: 200,
        status(code) {
            this.statusCode = code;
            return this;
        },
        json(body) {
            this.body = body;
            return this;
        },
    };
}

const cases = [
    ['subscriptions', '/api/sub/:name', SUBS_KEY],
    ['collections', '/api/collection/:name', COLLECTIONS_KEY],
    ['file', '/api/file/:name', FILES_KEY],
    ['artifacts', '/api/artifact/:name', ARTIFACTS_KEY],
    ['token', '/api/token/:token', TOKENS_KEY],
];

describe('permanent resource deletion', function () {
    before(function () {
        ({ default: $ } = require('@/core/app'));
        for (const key of ['read', 'write', 'info', 'error'])
            original[key] = $[key];
    });
    after(function () {
        Object.assign($, original);
    });
    beforeEach(function () {
        state = {
            [SUBS_KEY]: [{ name: 'sample', source: 'local' }],
            [COLLECTIONS_KEY]: [{ name: 'sample', subscriptions: ['sample'] }],
            [FILES_KEY]: [{ name: 'sample', source: 'local' }],
            [ARTIFACTS_KEY]: [{ name: 'sample', upload: false }],
            [TOKENS_KEY]: [{ name: 'sample', type: 'file', token: 'sample' }],
            [SETTINGS_KEY]: {},
            [MANUAL_SUBS_KEY]: { sample: { url: 'https://example.invalid' } },
            archives: [{ id: 'legacy', name: 'keep-this' }],
        };
        $.read = (key) => state[key];
        $.write = (value, key) => {
            state[key] = value;
            return true;
        };
        $.info = () => {};
        $.error = () => {};
        routes = new Map();
        const app = {};
        for (const method of ['get', 'post', 'put', 'patch', 'delete']) {
            app[method] = (path, handler) => {
                routes.set(`${method} ${path}`, handler);
                return app;
            };
        }
        app.route = (path) => {
            const chain = {};
            for (const method of ['get', 'post', 'put', 'patch', 'delete']) {
                chain[method] = (handler) => {
                    app[method](path, handler);
                    return chain;
                };
            }
            return chain;
        };
        for (const register of [
            require('@/restful/subscriptions').default,
            require('@/restful/collections').default,
            require('@/restful/file').default,
            require('@/restful/artifacts').default,
            require('@/restful/token').default,
        ])
            register(app);
    });
    for (const [module, path, key] of cases) {
        for (const mode of ['archive', 'unknown']) {
            it(`${module}: rejects mode=${mode} before changing any data`, async function () {
                const previous = JSON.parse(JSON.stringify(state));
                const res = response();
                await routes.get(`delete ${path}`)(
                    {
                        params: { name: 'sample', token: 'sample' },
                        query: { name: 'sample', type: 'file', mode },
                    },
                    res,
                );
                expect(res.statusCode).to.equal(400);
                expect(res.body.error.code).to.equal('INVALID_DELETE_MODE');
                expect(state).to.deep.equal(previous);
            });
        }
        for (const mode of [undefined, '', 'permanent']) {
            it(`${module}: deletes with mode=${String(
                mode,
            )} and preserves legacy archives`, async function () {
                const res = response();
                await routes.get(`delete ${path}`)(
                    {
                        params: { name: 'sample', token: 'sample' },
                        query: { name: 'sample', type: 'file', mode },
                    },
                    res,
                );
                expect(res.statusCode).to.equal(200);
                expect(res.body.status).to.equal('success');
                expect(state[key]).to.deep.equal([]);
                expect(state.archives).to.deep.equal([
                    { id: 'legacy', name: 'keep-this' },
                ]);
                if (key === SUBS_KEY) {
                    expect(state[MANUAL_SUBS_KEY]).to.deep.equal({});
                    expect(
                        state[COLLECTIONS_KEY][0].subscriptions,
                    ).to.deep.equal([]);
                }
            });
        }
    }
});

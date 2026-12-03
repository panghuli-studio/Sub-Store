import { expect } from 'chai';
import { afterEach, beforeEach, describe, it } from 'mocha';
import $ from '@/core/app';
import registerMisc from '@/restful/miscs';
import registerSettings from '@/restful/settings';

function app() {
    const handlers = new Map();
    const result = { handlers };
    for (const method of ['get', 'post', 'patch', 'all', 'options']) {
        result[method] = (path, handler) => {
            handlers.set(`${method} ${path}`, handler);
            return result;
        };
    }
    result.route = (path) =>
        Object.fromEntries(
            ['get', 'post', 'patch'].map((method) => [
                method,
                (handler) => {
                    result[method](path, handler);
                    return result.route(path);
                },
            ]),
        );
    return result;
}
function response() {
    return {
        set() {
            return this;
        },
        status() {
            return this;
        },
        send(body) {
            this.body = body;
            return this;
        },
        json(body) {
            this.body = body;
            return this;
        },
    };
}

describe('local backup without cloud synchronization', function () {
    const original = {};
    let routes;
    beforeEach(function () {
        for (const key of ['read', 'write', 'persistCache', 'cache'])
            original[key] = $[key];
        $.cache = {
            schemaVersion: '2.0',
            settings: {
                gistToken: 'retired-secret',
                githubUser: 'retired-user',
                githubProxy: 'https://acceleration.example',
                logsMaxCount: 12,
                'age-secret-key': 'shared-decryption-key',
                appearanceSetting: { istabBar: true, isShowIcon: false },
            },
            artifacts: [{ name: 'retired-task' }],
            subs: [{ name: 'local-sub', source: 'local', content: 'demo' }],
            files: [{ name: 'local-file', content: 'demo' }],
        };
        $.read = (key) =>
            key === '#sub-store' ? JSON.stringify($.cache) : $.cache[key];
        $.write = (value, key) => {
            if (key !== '#sub-store') $.cache[key] = value;
            return true;
        };
        $.persistCache = () => {};
        routes = app();
        registerMisc(routes);
        registerSettings(routes);
    });
    afterEach(function () {
        Object.assign($, original);
    });

    it('no longer registers cloud backup actions', function () {
        expect(routes.handlers.has('get /api/utils/backup')).to.equal(false);
        expect(routes.handlers.has('get /api/storage')).to.equal(true);
        expect(routes.handlers.has('post /api/storage')).to.equal(true);
    });
    it('exports subscriptions, files and shared settings without retired credentials or tasks', function () {
        const res = response();
        routes.handlers.get('get /api/storage')({}, res);
        const backup = JSON.parse(res.body);
        expect(backup).not.to.have.property('artifacts');
        expect(backup.settings).not.to.have.property('gistToken');
        expect(backup.settings.githubProxy).to.equal(
            'https://acceleration.example',
        );
        expect(backup.settings['age-secret-key']).to.equal(
            'shared-decryption-key',
        );
        expect(backup.settings.appearanceSetting).to.deep.equal({
            isShowIcon: false,
        });
        expect(backup.subs).to.deep.equal($.cache.subs);
        expect(backup.files).to.deep.equal($.cache.files);
        expect($.cache.settings.gistToken).to.equal('retired-secret');
    });
    it('imports older backups while excluding removed cloud settings and preserving shared data', function () {
        const content = JSON.stringify($.cache);
        const res = response();
        routes.handlers.get('post /api/storage')({ body: { content } }, res);
        expect(res.body.status).to.equal('success');
        expect($.cache).not.to.have.property('artifacts');
        expect($.cache.settings).not.to.have.property('gistToken');
        expect($.cache.subs[0].content).to.equal('demo');
        expect($.cache.settings.logsMaxCount).to.equal(12);
    });
    it('rejects invalid local imports without changing data', function () {
        const before = JSON.stringify($.cache);
        const res = response();
        routes.handlers.get('post /api/storage')(
            { body: { content: '{broken' } },
            res,
        );
        expect(res.body.status).to.equal('failed');
        expect(JSON.stringify($.cache)).to.equal(before);
    });
    it('does not return or accept removed cloud configuration', async function () {
        const read = response();
        await routes.handlers.get('get /api/settings')({}, read);
        expect(read.body.data).not.to.have.property('gistToken');
        const patch = response();
        await routes.handlers.get('patch /api/settings')(
            {
                body: {
                    gistToken: 'submitted-secret',
                    logsMaxCount: 25,
                    appearanceSetting: { istabBar: false, isShowIcon: true },
                },
            },
            patch,
        );
        expect(patch.body.status).to.equal('success');
        expect($.cache.settings).not.to.have.property('gistToken');
        expect($.cache.settings.appearanceSetting).not.to.have.property(
            'istabBar',
        );
        expect($.cache.settings.logsMaxCount).to.equal(25);
    });
});

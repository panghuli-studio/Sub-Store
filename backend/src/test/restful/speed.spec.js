import { expect } from 'chai';
import { afterEach, beforeEach, describe, it } from 'mocha';

import $ from '@/core/app';
import registerSpeedRoutes from '@/restful/speed';
import { recordSpeedResults } from '@/utils/speed-test';

function createApp() {
    const handlers = {};
    const chain = {
        get(handler) {
            handlers.GET = handler;
            return chain;
        },
        post(handler) {
            handlers.POST = handler;
            return chain;
        },
    };
    registerSpeedRoutes({ route: () => chain });
    return handlers;
}

function createResponse() {
    const res = {
        code: 200,
        status(code) {
            res.code = code;
            return res;
        },
        json(body) {
            res.body = body;
            return res;
        },
    };
    return res;
}

describe('speed routes', function () {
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

    it('returns the stored history of one source', function () {
        recordSpeedResults('sub/a', [{ name: 'n', ms: 12 }], 5);
        const res = createResponse();
        createApp().GET({ query: { type: 'sub', name: 'a' } }, res);
        expect(res.body.data.n).to.deep.equal([{ at: 5, ms: 12 }]);
    });

    it('rejects a history request without a valid source', function () {
        const res = createResponse();
        createApp().GET({ query: { type: 'archive', name: 'a' } }, res);
        expect(res.code).to.equal(400);
    });

    it('rejects a test request without nodes', async function () {
        const res = createResponse();
        await createApp().POST(
            { body: { type: 'sub', name: 'a', nodes: [] } },
            res,
        );
        expect(res.code).to.equal(400);
        expect(state).to.deep.equal({});
    });
});

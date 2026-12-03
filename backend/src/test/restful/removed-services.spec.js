import { expect } from 'chai';
import { describe, it } from 'mocha';
import registerMisc from '@/restful/miscs';

describe('retired management services', function () {
    it('keeps environment and cache refresh utilities without backup routes', function () {
        const routes = new Set();
        const app = {};
        for (const method of ['get', 'post', 'all', 'options']) {
            app[method] = (path) => {
                routes.add(`${method} ${path}`);
                return app;
            };
        }
        app.route = (path) => {
            routes.add(`route ${path}`);
            return {
                get() {
                    return this;
                },
                post() {
                    return this;
                },
            };
        };
        registerMisc(app);
        expect(routes.has('get /api/utils/env')).to.equal(true);
        expect(routes.has('get /api/utils/refresh')).to.equal(true);
        expect(routes.has('get /api/utils/backup')).to.equal(false);
        expect(routes.has('route /api/storage')).to.equal(false);
    });
});

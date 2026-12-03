import { expect } from 'chai';
import { afterEach, beforeEach, describe, it } from 'mocha';
import $ from '@/core/app';
import { ARTIFACTS_KEY, SETTINGS_KEY } from '@/constants';
import Gist from '@/utils/gist';
import register from '@/restful/artifacts';

const original = {};
let state;
let handler;
let downloads;
const name = "手机 配置!'().yaml";
const response = () => ({
    statusCode: 200,
    headers: {},
    status(value) {
        this.statusCode = value;
        return this;
    },
    set(key, value) {
        this.headers[key.toLowerCase()] = value;
        return this;
    },
    json(value) {
        this.body = value;
        return this;
    },
    send(value) {
        this.body = value;
        return this;
    },
});
async function rejects(action, message) {
    let error;
    try {
        await action();
    } catch (caught) {
        error = caught;
    }
    expect(error?.message).to.equal(message);
}

describe('remote artifact download API', function () {
    beforeEach(function () {
        for (const key of ['read', 'write', 'info', 'error'])
            original[key] = $[key];
        original.download = Gist.prototype.downloadArtifact;
        state = {
            [ARTIFACTS_KEY]: [
                { name, url: 'https://example.invalid/raw/file', upload: true },
            ],
            [SETTINGS_KEY]: { gistToken: 'secret', syncPlatform: 'gist' },
        };
        $.read = (key) => state[key];
        $.write = () => {
            throw new Error('Download must not write');
        };
        $.info = () => {};
        $.error = () => {};
        downloads = [];
        Gist.prototype.downloadArtifact = async function (filename) {
            downloads.push({ filename, platform: this.syncPlatform });
            return 'mode: rule\n';
        };
        const app = {
            get(path, fn) {
                if (path.endsWith('/download')) handler = fn;
            },
            route() {
                return {
                    get() {
                        return this;
                    },
                    post() {
                        return this;
                    },
                    put() {
                        return this;
                    },
                    patch() {
                        return this;
                    },
                    delete() {
                        return this;
                    },
                };
            },
        };
        register(app);
    });
    afterEach(function () {
        for (const key of ['read', 'write', 'info', 'error'])
            $[key] = original[key];
        Gist.prototype.downloadArtifact = original.download;
    });
    for (const platform of ['gist', 'gitlab']) {
        it(`downloads ${platform} content with UTF-8 attachment name and no writes`, async function () {
            state[SETTINGS_KEY].syncPlatform = platform;
            const before = JSON.parse(JSON.stringify(state));
            const res = response();
            await handler(
                {
                    params: { name },
                    query: { url: 'http://127.0.0.1/private' },
                },
                res,
            );
            expect(res.statusCode).to.equal(200);
            expect(res.body).to.equal('mode: rule\n');
            expect(res.headers['content-type']).to.match(/yaml/);
            expect(res.headers['access-control-expose-headers']).to.equal(
                'Content-Disposition',
            );
            const filename =
                res.headers['content-disposition'].split("UTF-8''")[1];
            expect(filename).not.to.match(/[!'()*\r\n]/);
            expect(decodeURIComponent(filename)).to.equal(name);
            expect(downloads).to.deep.equal([
                { filename: encodeURIComponent(name), platform },
            ]);
            expect(state).to.deep.equal(before);
        });
    }
    it('rejects a missing local artifact before contacting storage', async function () {
        const res = response();
        await handler({ params: { name: 'missing' } }, res);
        expect(res.statusCode).to.equal(404);
        expect(res.body.error.code).to.equal('RESOURCE_NOT_FOUND');
        expect(downloads).to.deep.equal([]);
    });
    for (const patch of [{ url: '' }, { upload: false }]) {
        it(`rejects an unavailable remote file ${JSON.stringify(
            patch,
        )}`, async function () {
            Object.assign(state[ARTIFACTS_KEY][0], patch);
            const res = response();
            await handler({ params: { name } }, res);
            expect(res.statusCode).to.equal(400);
            expect(res.body.error.code).to.equal('ARTIFACT_NOT_UPLOADED');
            expect(downloads).to.deep.equal([]);
        });
    }
    it('rejects missing credentials before contacting storage', async function () {
        state[SETTINGS_KEY].gistToken = '';
        const res = response();
        await handler({ params: { name } }, res);
        expect(res.statusCode).to.equal(400);
        expect(res.body.error.code).to.equal('MISSING_SYNC_CREDENTIALS');
        expect(downloads).to.deep.equal([]);
    });
    it('returns an upstream error without disclosing credentials or changing state', async function () {
        const before = JSON.parse(JSON.stringify(state));
        Gist.prototype.downloadArtifact = async () => {
            throw new Error('remote failure with secret');
        };
        const res = response();
        await handler({ params: { name } }, res);
        expect(res.statusCode).to.equal(502);
        expect(res.body.error.code).to.equal('FAILED_TO_DOWNLOAD_ARTIFACT');
        expect(JSON.stringify(res.body)).not.to.contain('secret');
        expect(state).to.deep.equal(before);
    });
});

describe('remote artifact storage protocol', function () {
    function manager(platform, get) {
        const value = Object.create(Gist.prototype);
        value.syncPlatform = platform;
        value.headers = { Authorization: 'secret', 'User-Agent': 'Sub-Store' };
        value.locate = async () => ({ id: '123' });
        value.http = { get };
        return value;
    }
    it('reads complete GitHub content from the authenticated API response', async function () {
        const requests = [];
        const value = manager('gist', async (path) => {
            requests.push(path);
            return {
                body: JSON.stringify({
                    files: {
                        config: { content: 'full file', truncated: false },
                    },
                }),
            };
        });
        expect(await value.downloadArtifact('config')).to.equal('full file');
        expect(requests).to.deep.equal(['/gists/123']);
    });
    it('fetches truncated GitHub content without forwarding the API token', async function () {
        const requests = [];
        const value = manager('gist', async (request) => {
            requests.push(request);
            return typeof request === 'string'
                ? {
                      body: JSON.stringify({
                          files: {
                              config: {
                                  content: 'partial',
                                  truncated: true,
                                  raw_url:
                                      'https://gist.githubusercontent.com/u/123/raw/config',
                              },
                          },
                      }),
                  }
                : { body: 'full content' };
        });
        expect(await value.downloadArtifact('config')).to.equal('full content');
        expect(requests[1]).to.deep.equal({
            url: 'https://gist.githubusercontent.com/u/123/raw/config',
            headers: { 'User-Agent': 'Sub-Store' },
        });
    });
    it('uses GitLab metadata ref and encoded filename on the authenticated API', async function () {
        const filename = encodeURIComponent('手机 配置.yaml');
        const requests = [];
        const value = manager('gitlab', async (path) => {
            requests.push(path);
            return path === '/snippets/123'
                ? {
                      body: JSON.stringify({
                          files: [
                              {
                                  path: filename,
                                  raw_url: `https://gitlab.com/-/snippets/123/raw/master/${encodeURIComponent(
                                      filename,
                                  )}`,
                              },
                          ],
                      }),
                  }
                : { body: 'gitlab file' };
        });
        expect(await value.downloadArtifact(filename)).to.equal('gitlab file');
        expect(requests).to.deep.equal([
            '/snippets/123',
            `/snippets/123/files/master/${encodeURIComponent(filename)}/raw`,
        ]);
    });
    for (const platform of ['gist', 'gitlab']) {
        it(`rejects a missing ${platform} file`, async function () {
            const value = manager(platform, async () => ({
                body: JSON.stringify({
                    files: platform === 'gitlab' ? [] : {},
                }),
            }));
            await rejects(
                () => value.downloadArtifact('missing'),
                'Remote artifact file not found',
            );
        });
    }
    it('rejects an invalid GitHub raw URL before requesting it', async function () {
        let requests = 0;
        const value = manager('gist', async () => {
            requests++;
            return {
                body: JSON.stringify({
                    files: {
                        config: {
                            truncated: true,
                            raw_url: 'file:///etc/passwd',
                        },
                    },
                }),
            };
        });
        await rejects(
            () => value.downloadArtifact('config'),
            'Remote artifact raw URL is invalid',
        );
        expect(requests).to.equal(1);
    });
    it('rejects a GitLab reference for a different snippet before requesting content', async function () {
        let requests = 0;
        const value = manager('gitlab', async () => {
            requests++;
            return {
                body: JSON.stringify({
                    files: [
                        {
                            path: 'config',
                            raw_url:
                                'https://gitlab.com/-/snippets/456/raw/main/config',
                        },
                    ],
                }),
            };
        });
        await rejects(
            () => value.downloadArtifact('config'),
            'Remote snippet file reference is invalid',
        );
        expect(requests).to.equal(1);
    });
    it('rejects a missing repository', async function () {
        const value = manager('gist', async () => {
            throw new Error('Should not request');
        });
        value.locate = async () => undefined;
        await rejects(
            () => value.downloadArtifact('config'),
            'Remote artifact repository not found',
        );
    });
});

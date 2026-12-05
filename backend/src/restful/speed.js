import { success, failed } from './response';
import { InternalServerError, RequestInvalidError } from './errors';
import {
    readSpeedHistory,
    recordSpeedResults,
    testNodes,
} from '@/utils/speed-test';
import $ from '@/core/app';

const TYPES = ['sub', 'collection', 'file'];

export default function register($app) {
    $app.route('/api/speed').get(getHistory).post(runTest);
}

function key(source) {
    const { type, name } = source || {};
    if (!TYPES.includes(type) || typeof name !== 'string' || !name) {
        return null;
    }
    return `${type}/${name}`;
}

function getHistory(req, res) {
    const historyKey = key(req.query);
    if (!historyKey) {
        return failed(
            res,
            new RequestInvalidError(
                'INVALID_SPEED_SOURCE',
                'type and name are required',
            ),
            400,
        );
    }
    success(res, readSpeedHistory(historyKey));
}

async function runTest(req, res) {
    const { nodes } = req.body || {};
    const historyKey = key(req.body);
    if (!historyKey || !Array.isArray(nodes) || !nodes.length) {
        return failed(
            res,
            new RequestInvalidError(
                'INVALID_SPEED_REQUEST',
                'type, name and a non-empty nodes array are required',
            ),
            400,
        );
    }
    try {
        const results = await testNodes(nodes);
        const history = recordSpeedResults(historyKey, results);
        success(
            res,
            results.map(({ name, ms }) => ({
                name,
                ms,
                history: history[name],
            })),
        );
    } catch (e) {
        $.error(`speed test failed: ${e.message ?? e}`);
        failed(
            res,
            new InternalServerError(
                'SPEED_TEST_FAILED',
                'Failed to run the speed test',
                `Reason: ${e.message ?? e}`,
            ),
        );
    }
}

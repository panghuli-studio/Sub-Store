import { failed } from '@/restful/response';
import { RequestInvalidError } from '@/restful/errors';

// Deletion is always permanent. `mode=archive` from older clients must fail
// instead of silently destroying what the caller expected to keep.
export function rejectUnsupportedDeleteMode(req, res) {
    const { mode } = req.query;
    if (mode == null || mode === '' || mode === 'permanent') {
        return false;
    }
    failed(
        res,
        new RequestInvalidError(
            'INVALID_DELETE_MODE',
            `Unsupported delete mode: ${mode}`,
            'Archive has been removed; deletion is permanent.',
        ),
        400,
    );
    return true;
}

const retiredKeys = [
    'theme',
    'logsMaxCount',
    'syncPlatform',
    'gistToken',
    'githubUser',
    'githubApiUrl',
    'githubApiTimeout',
    'artifactSyncBatchSize',
    'gistUpload',
    'gistDownloadTokenStrategy',
    'artifactStore',
    'artifactStoreStatus',
    'avatarUrl',
    'syncTime',
];

export function withoutRetiredSettings(settings = {}) {
    const result = { ...settings };
    for (const key of retiredKeys) delete result[key];
    if (result.appearanceSetting) {
        result.appearanceSetting = Object.fromEntries(
            Object.entries(result.appearanceSetting).filter(([key]) =>
                ['listPageViewMode', 'invalidShareFakeNode'].includes(key),
            ),
        );
    }
    return result;
}

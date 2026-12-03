const retiredKeys = [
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

export function withoutCloudSettings(settings = {}) {
    const result = { ...settings };
    for (const key of retiredKeys) delete result[key];
    if (result.appearanceSetting) {
        result.appearanceSetting = { ...result.appearanceSetting };
        delete result.appearanceSetting.istabBar;
    }
    return result;
}

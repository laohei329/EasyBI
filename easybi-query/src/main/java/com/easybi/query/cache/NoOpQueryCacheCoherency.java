package com.easybi.query.cache;

/**
 * 无 generation 跟踪；put 前始终视为仍有效（单测或未启用 coherency 时使用）。
 */
public enum NoOpQueryCacheCoherency implements QueryCacheCoherency {
    INSTANCE;

    private static final Snapshot SNAPSHOT = new Snapshot(0, 0, 0);

    @Override
    public Snapshot capture(String datasetId, String userId) {
        return SNAPSHOT;
    }

    @Override
    public boolean stillValid(Snapshot snapshot, String datasetId, String userId) {
        return true;
    }

    @Override
    public void bumpGlobal() {
        // no-op
    }

    @Override
    public void bumpDataset(String datasetId) {
        // no-op
    }

    @Override
    public void bumpUser(String userId) {
        // no-op
    }
}

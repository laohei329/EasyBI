package com.easybi.query.cache;

/**
 * 查询缓存一致性：失效（evict）与 in-flight 查询 put 之间的 generation 校验。
 */
public interface QueryCacheCoherency {

    record Snapshot(long globalGeneration, long datasetGeneration, long userGeneration) {}

    Snapshot capture(String datasetId, String userId);

    boolean stillValid(Snapshot snapshot, String datasetId, String userId);

    void bumpGlobal();

    void bumpDataset(String datasetId);

    void bumpUser(String userId);
}

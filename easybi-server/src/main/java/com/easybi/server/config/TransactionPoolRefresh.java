package com.easybi.server.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/**
 * 在事务提交后再刷新/驱逐连接池，避免回滚后池与库不一致。
 */
public final class TransactionPoolRefresh {

    private static final Logger log = LoggerFactory.getLogger(TransactionPoolRefresh.class);

    private TransactionPoolRefresh() {
    }

    public static void afterCommit(Runnable action) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    runQuietly(action);
                }
            });
        } else {
            runQuietly(action);
        }
    }

    private static void runQuietly(Runnable action) {
        try {
            action.run();
        } catch (Exception e) {
            log.warn("Post-commit pool action failed: {}", e.getMessage());
        }
    }
}

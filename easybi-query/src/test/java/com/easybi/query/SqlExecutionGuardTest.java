package com.easybi.query;

import com.easybi.common.exception.BizException;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;

class SqlExecutionGuardTest {

    @Test
    void allowsChartStyleAggregateSql() {
        assertDoesNotThrow(() -> SqlExecutionGuard.validateForExecution(
                "SELECT `region`, SUM(`amount`) AS amount FROM (SELECT * FROM orders) t "
                        + "WHERE `region` = '华东' GROUP BY 1 LIMIT 1001"));
    }

    @Test
    void allowsSqlQueryWithBlockComment() {
        assertDoesNotThrow(() -> SqlExecutionGuard.validateForExecution(
                "SELECT region FROM (SELECT id /* dims */, region FROM orders) t"));
    }

    @Test
    void rejectsInsertEvenAfterPatternPass() {
        assertThrows(BizException.class, () -> SqlExecutionGuard.validateForExecution(
                "SELECT 1 FROM t INSERT INTO x VALUES (1)"));
    }

    @Test
    void rejectsStackedStatement() {
        assertThrows(BizException.class, () -> SqlExecutionGuard.validateForExecution(
                "SELECT 1; DELETE FROM orders"));
    }

    @Test
    void rejectsNullByte() {
        assertThrows(BizException.class, () -> SqlExecutionGuard.validateForExecution(
                "SELECT 1\u0000 FROM t"));
    }
}

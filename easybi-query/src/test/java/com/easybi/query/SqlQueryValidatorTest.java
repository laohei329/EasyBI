package com.easybi.query;

import com.easybi.common.exception.BizException;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;

class SqlQueryValidatorTest {

    @Test
    void acceptsSimpleSelect() {
        assertDoesNotThrow(() -> SqlQueryValidator.validateSelectOnly("SELECT id FROM orders"));
    }

    @Test
    void rejectsInsert() {
        assertThrows(BizException.class,
                () -> SqlQueryValidator.validateSelectOnly("INSERT INTO orders VALUES (1)"));
    }

    @Test
    void rejectsMultipleStatements() {
        assertThrows(BizException.class,
                () -> SqlQueryValidator.validateSelectOnly("SELECT 1; SELECT 2"));
    }

    @Test
    void acceptsColumnNameContainingUpdateSubstring() {
        assertDoesNotThrow(() -> SqlQueryValidator.validateSelectOnly(
                "SELECT LAST_UPDATE_TIME, CREATE_TIME FROM orders"));
    }

    @Test
    void rejectsStandaloneUpdateKeyword() {
        assertThrows(BizException.class,
                () -> SqlQueryValidator.validateSelectOnly("SELECT 1 FROM t UPDATE t SET x = 1"));
    }

    @Test
    void rejectsDeleteKeyword() {
        assertThrows(BizException.class,
                () -> SqlQueryValidator.validateSelectOnly("SELECT 1 FROM t DELETE FROM t"));
    }

    @Test
    void rejectsSelectInto() {
        assertThrows(BizException.class,
                () -> SqlQueryValidator.validateSelectOnly("SELECT * INTO outfile FROM orders"));
    }

    @Test
    void rejectsMerge() {
        assertThrows(BizException.class,
                () -> SqlQueryValidator.validateSelectOnly("SELECT 1 FROM t MERGE INTO target t USING src s"));
    }

    @Test
    void rejectsCall() {
        assertThrows(BizException.class,
                () -> SqlQueryValidator.validateSelectOnly("SELECT 1 FROM t CALL proc()"));
    }

    @Test
    void rejectsExecuteImmediate() {
        assertThrows(BizException.class,
                () -> SqlQueryValidator.validateSelectOnly("SELECT 1 FROM t EXECUTE IMMEDIATE 'DROP TABLE t'"));
    }

    @Test
    void acceptsSelectIntoFileInColumnAlias() {
        assertDoesNotThrow(() -> SqlQueryValidator.validateSelectOnly(
                "SELECT select_into_flag FROM orders"));
    }

    @Test
    void rejectsNestedDeleteInFromSubquery() {
        assertThrows(BizException.class,
                () -> SqlQueryValidator.validateSelectOnly("SELECT * FROM (DELETE FROM orders) x"));
    }

    @Test
    void rejectsCommentObfuscatedDeleteKeyword() {
        assertThrows(BizException.class,
                () -> SqlQueryValidator.validateSelectOnly("SELECT 1 FROM t WHERE 1=1 UNION SELECT 1 DE/**/LETE FROM t"));
    }

    @Test
    void rejectsStackedStatementAfterSemicolon() {
        assertThrows(BizException.class,
                () -> SqlQueryValidator.validateSelectOnly("SELECT 1; DELETE FROM orders"));
    }

    @Test
    void rejectsInsertDisguisedAsSelectPrefix() {
        assertThrows(BizException.class,
                () -> SqlQueryValidator.validateSelectOnly("SELECT 1 FROM t INSERT INTO orders VALUES (1)"));
    }
}

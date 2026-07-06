package com.easybi.query;

import com.easybi.common.exception.BizException;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;

class SQLInjectionGuardTest {

    @Test
    void allowsLegitimateUnionQuery() {
        assertDoesNotThrow(() -> SQLInjectionGuard.validate(
                "SELECT a FROM t1 UNION ALL SELECT b FROM t2"));
    }

    @Test
    void blocksCommentInjectionSemicolonDash() {
        assertThrows(BizException.class, () -> SQLInjectionGuard.validate("SELECT 1;-- drop"));
    }

    @Test
    void blocksNullByte() {
        assertThrows(BizException.class, () -> SQLInjectionGuard.validate("SELECT 1\u0000 FROM t"));
    }

    @Test
    void blocksStackedSelect() {
        assertThrows(BizException.class, () -> SQLInjectionGuard.validate("SELECT 1; SELECT 2"));
    }

    @Test
    void blocksStackedDelete() {
        assertThrows(BizException.class, () -> SQLInjectionGuard.validate("SELECT 1; DELETE FROM t"));
    }

    @Test
    void allowsTrailingSemicolonOnly() {
        assertDoesNotThrow(() -> SQLInjectionGuard.validate("SELECT 1 FROM t;"));
    }

    @Test
    void allowsSemicolonInsideStringLiteral() {
        assertDoesNotThrow(() -> SQLInjectionGuard.validate("SELECT 'a;b' FROM t"));
    }

    @Test
    void allowsSqlLineCommentInSubquery() {
        assertDoesNotThrow(() -> SQLInjectionGuard.validate(
                "SELECT DISTINCT `region` FROM (SELECT id FROM t -- note) x"));
    }

    @Test
    void allowsBlockCommentInLegitimateSql() {
        assertDoesNotThrow(() -> SQLInjectionGuard.validate(
                "SELECT id FROM orders /* region filter */ WHERE status = 'open'"));
    }

    @Test
    void allowsExecKeywordOnlyInsideBlockComment() {
        assertDoesNotThrow(() -> SQLInjectionGuard.validate(
                "SELECT 1 /* legacy EXECUTE note */ FROM t"));
    }

    @Test
    void blocksXpPrefix() {
        assertThrows(BizException.class, () -> SQLInjectionGuard.validate("SELECT XP_CMDSHELL('dir')"));
    }

    @Test
    void blocksExecKeyword() {
        assertThrows(BizException.class, () -> SQLInjectionGuard.validate("SELECT 1 EXEC sp_help"));
    }

    @Test
    void blocksExecuteKeyword() {
        assertThrows(BizException.class, () -> SQLInjectionGuard.validate("SELECT 1 EXECUTE IMMEDIATE 'x'"));
    }

    @Test
    void allowsSimpleSelect() {
        assertDoesNotThrow(() -> SQLInjectionGuard.validate("SELECT id FROM orders WHERE region = '华东'"));
    }

    @Test
    void allowsSubqueryWrapper() {
        assertDoesNotThrow(() -> SQLInjectionGuard.validate(
                "SELECT SUM(amount) FROM (SELECT * FROM orders) t WHERE region = 'x'"));
    }
}

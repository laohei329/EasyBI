package com.easybi.query;

import com.easybi.common.exception.BizException;
import org.junit.jupiter.api.Test;

import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class FormulaParserTest {

    @Test
    void replacesFieldRefs() {
        String sql = FormulaParser.toSql("[amount] * [quantity]", Set.of("amount", "quantity"));
        assertEquals("_src.`amount` * _src.`quantity`", sql);
    }

    @Test
    void supportsFunctions() {
        String sql = FormulaParser.toSql("ROUND([amount], 2)", Set.of("amount"));
        assertTrue(sql.contains("ROUND"));
        assertTrue(sql.contains("_src.`amount`"));
    }

    @Test
    void rejectsUnknownField() {
        assertThrows(BizException.class,
                () -> FormulaParser.toSql("[unknown]", Set.of("amount")));
    }

    @Test
    void rejectsSqlInjection() {
        assertThrows(BizException.class,
                () -> FormulaParser.toSql("[amount]; DROP TABLE x", Set.of("amount")));
    }
}

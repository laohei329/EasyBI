package com.easybi.query;

import com.easybi.common.exception.BizException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class JoinModelSqlBuilderTest {

    private final ObjectMapper mapper = new ObjectMapper();

    @Test
    void buildsSafeSelectFromAliasField() throws Exception {
        var config = mapper.readTree("""
                {
                  "schema":"easybi",
                  "baseTable":"orders",
                  "baseAlias":"t0",
                  "selectFields":["t0.amount","t1.region"]
                }
                """);
        var relations = List.of(new JoinRelation("orders", "regions", "left",
                mapper.readTree("""
                        [{"left_field":"region_id","right_field":"id","op":"eq"}]
                        """)));
        String sql = JoinModelSqlBuilder.build(config, relations);
        assertTrue(sql.startsWith("SELECT t0.`amount`, t1.`region` FROM"));
    }

    @Test
    void rejectsRawExpressionInSelectFields() throws Exception {
        var config = mapper.readTree("""
                {
                  "baseTable":"orders",
                  "selectFields":["1; DROP TABLE orders--"]
                }
                """);
        assertThrows(BizException.class, () -> JoinModelSqlBuilder.build(config, List.of()));
    }

    @Test
    void rejectsUnknownAliasInSelectFields() throws Exception {
        var config = mapper.readTree("""
                {
                  "baseTable":"orders",
                  "baseAlias":"t0",
                  "selectFields":["t9.amount"]
                }
                """);
        assertThrows(BizException.class, () -> JoinModelSqlBuilder.build(config, List.of()));
    }

    @Test
    void safeSelectExpression_validatesFormat() {
        assertDoesNotThrow(() -> JoinModelSqlBuilder.safeSelectExpression("t0.amount", java.util.Set.of("t0")));
        assertThrows(BizException.class,
                () -> JoinModelSqlBuilder.safeSelectExpression("evil()", java.util.Set.of("t0")));
    }
}

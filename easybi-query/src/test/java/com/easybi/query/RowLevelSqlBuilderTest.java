package com.easybi.query;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.easybi.common.exception.BizException;

class RowLevelSqlBuilderTest {

    private final ObjectMapper mapper = new ObjectMapper();

    @Test
    void buildsInClause() throws Exception {
        String json = """
                {"rules":[{"field":"region","op":"in","values":["华东","华南"]}],"logic":"and"}
                """;
        List<String> conds = RowLevelSqlBuilder.buildConditions(
                mapper.readTree(json), Set.of("region", "amount"));
        assertEquals(1, conds.size());
        assertTrue(conds.get(0).contains("`region` IN ('华东', '华南')"));
    }

    @Test
    void emptyWhenNoRules() {
        assertTrue(RowLevelSqlBuilder.buildConditions(null, Set.of("region")).isEmpty());
    }

    @Test
    void rejectsUnknownOp() throws Exception {
        String json = """
                {"rules":[{"field":"region","op":"like","values":["华东"]}],"logic":"and"}
                """;
        assertThrows(BizException.class, () ->
                RowLevelSqlBuilder.buildConditions(mapper.readTree(json), Set.of("region")));
    }

    @Test
    void buildsOrLogic() throws Exception {
        String json = """
                {"rules":[
                  {"field":"region","op":"eq","values":["华东"]},
                  {"field":"region","op":"eq","values":["华南"]}
                ],"logic":"or"}
                """;
        List<String> conds = RowLevelSqlBuilder.buildConditions(
                mapper.readTree(json), Set.of("region"));
        assertEquals(1, conds.size());
        assertTrue(conds.get(0).contains(" OR "));
    }

    @Test
    void rejectsEmptyValues() throws Exception {
        String json = """
                {"rules":[{"field":"region","op":"eq","values":[]}],"logic":"and"}
                """;
        assertThrows(BizException.class, () ->
                RowLevelSqlBuilder.buildConditions(mapper.readTree(json), Set.of("region")));
    }
}

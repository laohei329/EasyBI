package com.easybi.server.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.easybi.common.exception.BizException;
import com.easybi.server.dto.DatasetFieldDto;
import com.easybi.server.entity.BiDatasetField;
import com.easybi.server.mapper.BiDatasetFieldMapper;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CalculatedFieldServiceTest {

    @Mock
    BiDatasetFieldMapper fieldMapper;

    private CalculatedFieldService service;

    @BeforeEach
    void setUp() {
        service = new CalculatedFieldService(fieldMapper, new ObjectMapper());
    }

    @Test
    void validateFormulas_allowsCalculatedFieldWhenSnapshotContainsSameNameFromPreview() {
        when(fieldMapper.selectList(any(LambdaQueryWrapper.class))).thenReturn(List.of(
                calculatedField("line_amt", "[amount] * [quantity]")
        ));

        List<DatasetFieldDto> fields = List.of(
                physical("amount"),
                physical("quantity"),
                calculated("line_amt", "[amount] * [quantity]")
        );
        String snapshot = """
                {"fields":[{"field_name":"amount"},{"field_name":"quantity"},{"field_name":"line_amt"}]}
                """;

        assertDoesNotThrow(() -> service.validateFormulas("dataset-1", fields, snapshot));
    }

    @Test
    void validateFormulas_rejectsCalculatedFieldWhenRealPhysicalColumnExists() {
        when(fieldMapper.selectList(any(LambdaQueryWrapper.class))).thenReturn(List.of());

        List<DatasetFieldDto> fields = List.of(
                physical("amount"),
                calculated("amount", "[amount] * 2")
        );
        String snapshot = """
                {"fields":[{"field_name":"amount"}]}
                """;

        assertThrows(BizException.class, () -> service.validateFormulas("dataset-1", fields, snapshot));
    }

    @Test
    void syncSnapshotAfterFieldChange_removesDeletedCalculatedFieldFromSnapshot() {
        when(fieldMapper.selectList(any(LambdaQueryWrapper.class))).thenReturn(List.of(
                calculatedField("line_amt", "[amount] * [quantity]")
        ));

        String snapshot = """
                {"fields":[{"field_name":"amount"},{"field_name":"quantity"},{"field_name":"line_amt"}]}
                """;
        List<DatasetFieldDto> fieldsWithoutCalc = List.of(
                physical("amount"),
                physical("quantity")
        );

        String pruned = service.syncSnapshotAfterFieldChange("dataset-1", snapshot, fieldsWithoutCalc);

        assertDoesNotThrow(() -> objectMapper.readTree(pruned));
        org.junit.jupiter.api.Assertions.assertFalse(pruned.contains("line_amt"));
    }

    @Test
    void pruneSnapshotFields_removesMatchingNamesOnly() {
        String snapshot = """
                {"fields":[{"field_name":"amount"},{"field_name":"line_amt"}],"columns":["amount","line_amt"]}
                """;

        String pruned = service.pruneSnapshotFields(snapshot, java.util.Set.of("line_amt"));

        org.junit.jupiter.api.Assertions.assertTrue(pruned.contains("amount"));
        org.junit.jupiter.api.Assertions.assertFalse(pruned.contains("line_amt"));
    }

    private final ObjectMapper objectMapper = new ObjectMapper();

    private static BiDatasetField calculatedField(String name, String formula) {
        BiDatasetField f = new BiDatasetField();
        f.setFieldName(name);
        f.setIsCalculated(1);
        f.setFormula(formula);
        return f;
    }

    private static DatasetFieldDto physical(String name) {
        return new DatasetFieldDto(name, name, "number", "measure", 0, false, null);
    }

    private static DatasetFieldDto calculated(String name, String formula) {
        return new DatasetFieldDto(name, name, "number", "measure", 1, true, formula);
    }
}

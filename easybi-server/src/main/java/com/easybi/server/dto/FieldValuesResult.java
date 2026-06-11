package com.easybi.server.dto;

import java.util.List;

public record FieldValuesResult(List<FieldValueItem> values, long elapsedMs) {
}

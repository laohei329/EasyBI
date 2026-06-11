package com.easybi.metadata.adapter.model;

import java.util.List;
import java.util.Map;

public record QueryResult(List<String> columns, List<Map<String, Object>> rows, long elapsedMs) {
}

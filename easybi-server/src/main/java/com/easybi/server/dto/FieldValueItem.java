package com.easybi.server.dto;

/** 筛选器字段可选值（树形筛选父节点仅用于展示分组，查询仍用 value） */
public record FieldValueItem(String value, String parentValue) {
}

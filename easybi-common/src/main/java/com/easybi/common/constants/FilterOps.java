package com.easybi.common.constants;

import java.util.Set;

/** 筛选算子白名单 */
public final class FilterOps {

    public static final String EQ = "eq";
    public static final String BETWEEN = "between";
    public static final String IN = "in";

    public static final Set<String> ALL = Set.of(EQ, BETWEEN, IN);

    private FilterOps() {
    }
}

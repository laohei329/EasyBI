package com.easybi.server.constants;

import java.util.Set;

public final class CategoryTypes {

    public static final String DATASOURCE = "datasource";
    public static final String DATASET = "dataset";
    public static final String DASHBOARD = "dashboard";

    private static final Set<String> ALL = Set.of(DATASOURCE, DATASET, DASHBOARD);

    private CategoryTypes() {
    }

    public static boolean isValid(String type) {
        return type != null && ALL.contains(type);
    }
}

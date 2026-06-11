package com.easybi.server.service;

import com.easybi.query.BaseSqlEnricher;
import org.springframework.stereotype.Component;

@Component
public class CalculatedFieldEnricher implements BaseSqlEnricher {

    private final CalculatedFieldService calculatedFieldService;

    public CalculatedFieldEnricher(CalculatedFieldService calculatedFieldService) {
        this.calculatedFieldService = calculatedFieldService;
    }

    @Override
    public String enrich(String datasetId, String baseSql, String schemaSnapshot) {
        return calculatedFieldService.enrichBaseSql(datasetId, baseSql, schemaSnapshot);
    }
}

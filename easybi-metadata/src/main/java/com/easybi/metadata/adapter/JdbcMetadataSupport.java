package com.easybi.metadata.adapter;

import com.easybi.metadata.adapter.model.ColumnVO;
import com.easybi.metadata.adapter.model.SchemaVO;
import com.easybi.metadata.adapter.model.TableVO;

import java.sql.Connection;
import java.sql.DatabaseMetaData;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * 基于 JDBC {@link DatabaseMetaData} 的库表字段发现，适用于任意 JDBC 驱动。
 */
public final class JdbcMetadataSupport {

    private static final Set<String> SYSTEM_SCHEMAS = Set.of(
            "information_schema", "mysql", "performance_schema", "sys",
            "pg_catalog", "pg_toast", "pg_temp_1",
            "dbo", "guest", "INFORMATION_SCHEMA");

    private JdbcMetadataSupport() {
    }

    public static List<SchemaVO> fetchSchemas(Connection conn) throws SQLException {
        DatabaseMetaData meta = conn.getMetaData();
        Set<String> names = new LinkedHashSet<>();

        try (ResultSet rs = meta.getSchemas()) {
            while (rs.next()) {
                String schema = rs.getString("TABLE_SCHEM");
                if (isUserObject(schema)) {
                    names.add(schema);
                }
            }
        }

        if (names.isEmpty()) {
            try (ResultSet rs = meta.getCatalogs()) {
                while (rs.next()) {
                    String catalog = rs.getString("TABLE_CAT");
                    if (isUserObject(catalog)) {
                        names.add(catalog);
                    }
                }
            }
        }

        String catalog = conn.getCatalog();
        if (names.isEmpty() && isUserObject(catalog)) {
            names.add(catalog);
        }
        String schema = conn.getSchema();
        if (names.isEmpty() && isUserObject(schema)) {
            names.add(schema);
        }

        return names.stream().map(SchemaVO::new).toList();
    }

    public static List<TableVO> fetchTables(Connection conn, String schema) throws SQLException {
        DatabaseMetaData meta = conn.getMetaData();
        List<TableVO> tables = new ArrayList<>();
        CatalogSchema cs = resolveCatalogSchema(conn, meta, schema);

        try (ResultSet rs = meta.getTables(cs.catalog(), cs.schema(), "%", new String[]{"TABLE", "VIEW"})) {
            while (rs.next()) {
                String tableSchema = rs.getString("TABLE_SCHEM");
                String tableCat = rs.getString("TABLE_CAT");
                String resolvedSchema = tableSchema != null ? tableSchema
                        : (tableCat != null ? tableCat : schema);
                tables.add(new TableVO(
                        resolvedSchema,
                        rs.getString("TABLE_NAME"),
                        rs.getString("TABLE_TYPE")));
            }
        }
        return tables;
    }

    public static List<ColumnVO> fetchColumns(Connection conn, String schema, String table) throws SQLException {
        DatabaseMetaData meta = conn.getMetaData();
        List<ColumnVO> columns = new ArrayList<>();
        CatalogSchema cs = resolveCatalogSchema(conn, meta, schema);

        try (ResultSet rs = meta.getColumns(cs.catalog(), cs.schema(), table, "%")) {
            while (rs.next()) {
                String nullable = rs.getString("IS_NULLABLE");
                columns.add(new ColumnVO(
                        rs.getString("COLUMN_NAME"),
                        rs.getString("TYPE_NAME"),
                        nullable == null || "YES".equalsIgnoreCase(nullable)));
            }
        }
        return columns;
    }

    private static boolean isUserObject(String name) {
        if (name == null || name.isBlank()) {
            return false;
        }
        return !SYSTEM_SCHEMAS.contains(name) && !SYSTEM_SCHEMAS.contains(name.toLowerCase(Locale.ROOT));
    }

    private static CatalogSchema resolveCatalogSchema(Connection conn, DatabaseMetaData meta, String schema)
            throws SQLException {
        String product = meta.getDatabaseProductName().toLowerCase(Locale.ROOT);
        if (product.contains("mysql") || product.contains("mariadb")) {
            return new CatalogSchema(schema, null);
        }
        if (product.contains("postgresql")) {
            return new CatalogSchema(conn.getCatalog(), schema);
        }
        String catalog = conn.getCatalog();
        if (catalog != null && catalog.equalsIgnoreCase(schema)) {
            return new CatalogSchema(schema, null);
        }
        if (catalog == null) {
            return new CatalogSchema(null, schema);
        }
        return new CatalogSchema(catalog, schema);
    }

    private record CatalogSchema(String catalog, String schema) {
    }
}

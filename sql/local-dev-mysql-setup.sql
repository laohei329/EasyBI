-- 手动建库（DevDatabaseBootstrap 不会自动创建，Flyway 前须先执行本脚本或 reset-local-db.ps1）
CREATE DATABASE IF NOT EXISTS easybi
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

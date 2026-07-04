#!/usr/bin/env python3
"""写入 KPI 同环比演示数据到 demo_orders（可重复执行）。"""
import os
import sys

import pymysql

HOST = os.environ.get("METADATA_DB_HOST", "127.0.0.1")
PORT = int(os.environ.get("METADATA_DB_PORT", "3306"))
USER = os.environ.get("METADATA_JDBC_USER", "root")
PASSWORD = os.environ.get("METADATA_JDBC_PASSWORD", "tMyBvsTmbV26kgaN")
DATABASE = os.environ.get("METADATA_DB_NAME", "easybi")

SEED_SQL = """
DELETE FROM demo_orders WHERE product LIKE 'KPI演示-%';

INSERT INTO demo_orders (order_date, region, product, amount, quantity) VALUES
    (CURDATE(), '华东', 'KPI演示-产品A', 3200.00, 2),
    (CURDATE(), '华北', 'KPI演示-产品B', 2800.50, 1),
    (CURDATE(), '华南', 'KPI演示-产品C', 2500.00, 2),
    (DATE_SUB(CURDATE(), INTERVAL 1 DAY), '华东', 'KPI演示-产品A', 2100.00, 2),
    (DATE_SUB(CURDATE(), INTERVAL 1 DAY), '华北', 'KPI演示-产品D', 1950.00, 1),
    (DATE_SUB(CURDATE(), INTERVAL 1 YEAR), '华东', 'KPI演示-产品A', 1800.00, 1),
    (DATE_SUB(CURDATE(), INTERVAL 1 YEAR), '华南', 'KPI演示-产品B', 1600.00, 2),
    (DATE_FORMAT(CURDATE(), '%Y-%m-01'), '华西', 'KPI演示-产品D', 4100.00, 3),
    (DATE_SUB(CURDATE(), INTERVAL 5 DAY), '华东', 'KPI演示-产品C', 3600.00, 2),
    (DATE_SUB(DATE_FORMAT(CURDATE(), '%Y-%m-01'), INTERVAL 1 MONTH), '华东', 'KPI演示-产品A', 5500.00, 3),
    (DATE_SUB(DATE_FORMAT(CURDATE(), '%Y-%m-01'), INTERVAL 15 DAY), '华北', 'KPI演示-产品B', 4800.00, 2),
    (DATE_SUB(DATE_FORMAT(CURDATE(), '%Y-%m-01'), INTERVAL 1 YEAR), '华东', 'KPI演示-产品A', 4200.00, 2),
    (DATE_SUB(DATE_SUB(DATE_FORMAT(CURDATE(), '%Y-%m-01'), INTERVAL 1 YEAR), INTERVAL 10 DAY), '华南', 'KPI演示-产品C', 3900.00, 2),
    (DATE_FORMAT(CURDATE(), '%Y-03-15'), '华北', 'KPI演示-产品D', 5200.00, 4),
    (DATE_FORMAT(CURDATE(), '%Y-01-10'), '华东', 'KPI演示-产品B', 3100.00, 2),
    (DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 1 YEAR), '%Y-04-20'), '华西', 'KPI演示-产品A', 4500.00, 3),
    (DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 1 YEAR), '%Y-08-05'), '华南', 'KPI演示-产品D', 6100.00, 4);
"""

SUMMARY_SQL = """
SELECT 'today' AS period, IFNULL(SUM(amount), 0) AS total_amount
FROM demo_orders WHERE order_date = CURDATE()
UNION ALL
SELECT 'yesterday', IFNULL(SUM(amount), 0)
FROM demo_orders WHERE order_date = DATE_SUB(CURDATE(), INTERVAL 1 DAY)
UNION ALL
SELECT 'this_month', IFNULL(SUM(amount), 0)
FROM demo_orders
WHERE DATE_FORMAT(order_date, '%Y-%m') = DATE_FORMAT(CURDATE(), '%Y-%m')
UNION ALL
SELECT 'last_month', IFNULL(SUM(amount), 0)
FROM demo_orders
WHERE DATE_FORMAT(order_date, '%Y-%m') = DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 1 MONTH), '%Y-%m');
"""


def main() -> int:
    conn = pymysql.connect(
        host=HOST,
        port=PORT,
        user=USER,
        password=PASSWORD,
        database=DATABASE,
        charset="utf8mb4",
    )
    try:
        with conn.cursor() as cur:
            for stmt in [s.strip() for s in SEED_SQL.split(";") if s.strip()]:
                cur.execute(stmt)
            conn.commit()
            cur.execute("SELECT COUNT(*) FROM demo_orders WHERE product LIKE 'KPI演示-%'")
            count = cur.fetchone()[0]
            print(f"KPI 演示数据已写入，共 {count} 行")
            cur.execute(SUMMARY_SQL)
            print("销售额汇总（含 V1 历史种子 + KPI 演示）：")
            for period, total in cur.fetchall():
                print(f"  {period}: {total}")
    except pymysql.Error as exc:
        print(f"写入失败: {exc}", file=sys.stderr)
        return 1
    finally:
        conn.close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

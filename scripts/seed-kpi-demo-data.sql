-- 手动刷新 KPI 同环比演示数据（MySQL easybi 库）
-- 用法: mysql -h127.0.0.1 -uroot -p easybi < scripts/seed-kpi-demo-data.sql

USE easybi;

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

SELECT
    'today' AS period,
    SUM(amount) AS total_amount
FROM demo_orders
WHERE order_date = CURDATE()
UNION ALL
SELECT
    'yesterday',
    SUM(amount)
FROM demo_orders
WHERE order_date = DATE_SUB(CURDATE(), INTERVAL 1 DAY)
UNION ALL
SELECT
    'this_month',
    SUM(amount)
FROM demo_orders
WHERE DATE_FORMAT(order_date, '%Y-%m') = DATE_FORMAT(CURDATE(), '%Y-%m')
UNION ALL
SELECT
    'last_month',
    SUM(amount)
FROM demo_orders
WHERE DATE_FORMAT(order_date, '%Y-%m') = DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 1 MONTH), '%Y-%m');

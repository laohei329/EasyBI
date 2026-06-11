-- =============================================================================
-- 订单级明细对账审计（修正版）
-- 范围: team=587, product=1346806, line=MY, 2026-04-20 ~ 2026-06-04
-- 用法: 依次执行【SQL-1 总体概览】和【SQL-2 字段差异汇总】
-- =============================================================================

-- =============================================================================
-- 【SQL-1】总体概览
-- =============================================================================
WITH new_data AS (
    SELECT
        o.order_id::text                   AS order_id,
        o.product_id::text                 AS product_id,
        o.team_id::text                    AS team_id,
        o.line_code,
        o.create_date,
        SUM(o.sku_cnt)                     AS day_sales_qty,
        ROUND(SUM(o.sku_seller_amt), 2)              AS seller_amt,
        ROUND(SUM(o.sku_refund_amt), 2)              AS refund_amt,
        ROUND(SUM(o.sku_last_logistics_freight), 2) AS last_logistics_freight,
        ROUND(SUM(o.sku_first_freight), 2)           AS first_freight,
        ROUND(SUM(o.sku_fee1_6), 2)                  AS fee1_6,
        ROUND(SUM(o.final_sku_cost_amt), 2)          AS cost_amt,
        ROUND(SUM(o.order_sku_ad_spend), 2)          AS ad_spend,
        ROUND(SUM(o.sku_plat_commission_amt), 2)     AS plat_commission_amt,
        ROUND(SUM(o.sku_activity_handling_amt), 2)   AS activity_handling_amt,
        ROUND(SUM(o.sku_checkout_handling_amt), 2)   AS checkout_handling_amt,
        ROUND(SUM(o.sku_vat_amt), 2)                 AS vat_amt,
        ROUND(SUM(o.sku_cps_ad_spend_amt), 2)        AS cps_ad_spend_amt,
        ROUND(SUM(o.sku_gross_profit_amt), 2)        AS gross_profit_amt
    FROM cda.ads_ord_order_detail_day o
    WHERE o.is_valid_order = '1'
      AND o.product_id IS NOT NULL
      AND o.line_code IS NOT NULL
      AND o.team_id IS NOT NULL
      AND o.team_id = '587'
      AND o.product_id = '1346806'
      AND o.create_date >= '2026-04-20'
      AND o.create_date <= '2026-06-04'
      AND o.line_code = 'MY'
    GROUP BY
        o.order_id, o.product_id, o.team_id, o.line_code, o.create_date
),

new_scope AS (
    SELECT
        order_id::text   AS order_id,
        product_id::text AS product_id,
        team_id::text    AS team_id,
        line_code,
        create_date,
        SUM(sku_cnt)     AS day_sales_qty
    FROM cda.ads_ord_order_detail_day
    WHERE is_valid_order = '1'
      AND product_id IS NOT NULL
      AND line_code IS NOT NULL
      AND team_id IS NOT NULL
      AND team_id = '587'
      AND product_id = '1346806'
      AND create_date >= '2026-04-20'
      AND create_date <= '2026-06-04'
      AND line_code = 'MY'
    GROUP BY order_id, product_id, team_id, line_code, create_date
),

old_day_ad AS (
    SELECT
        order_crt_date             AS create_date,
        product_id::text           AS product_id,
        team_code::text            AS team_id,
        line_code,
        SUM(COALESCE(ad_spend, 0)) AS day_ad_spend
    FROM cda.tb_dws_ord_third_order_product_si_mf
    WHERE team_code = 587
      AND product_id = '1346806'
      AND line_code = 'MY'
      AND order_crt_date >= '2026-04-20'
      AND order_crt_date <= '2026-06-04'
    GROUP BY order_crt_date, product_id, team_code, line_code
),

old_ord_detail AS (
    SELECT
        t.order_id::text                             AS order_id,
        substring(t.order_crt_time, 1, 10)           AS order_crt_date,
        COALESCE(t.revenue, 0)                       AS revenue,
        COALESCE(t.seller_order_amount_cny_merge, 0) AS seller_order_amount_cny,
        COALESCE(t.refund_amount_cny_merge, 0)       AS refund_amount_cny,
        COALESCE(t.first_freight_merge, 0)           AS first_freight_merge,
        COALESCE(t.first_other_fee, 0)               AS first_other_fee,
        COALESCE(t.sku_first_freight, 0)             AS sku_first_freight,
        COALESCE(t.clearance_fee, 0)                 AS clearance_fee,
        COALESCE(t.fee16, 0)                         AS fee16,
        COALESCE(t.first_freight_merge, 0)
          + COALESCE(t.first_other_fee, 0)
          + COALESCE(t.sku_first_freight, 0)
          + COALESCE(t.clearance_fee, 0)
          + COALESCE(t.fee16, 0)                     AS first_freight_total,
        COALESCE(t.freight_merge, 0)                 AS freight,
        COALESCE(t.freight_rebate_cny_merge, 0)      AS freight_rebate_cny,
        COALESCE(t.buy_cost_merge, 0)                AS buy_cost,
        COALESCE(t.cps_ad_spend, 0)                  AS cps_ad_spend,
        COALESCE(t.commission_cny_merge, 0)          AS commission_cny,
        COALESCE(t.transaction_fee_cny_merge, 0)     AS transaction_fee_cny,
        COALESCE(t.vat_cny_merge, 0)                 AS vat_cny,
        COALESCE(t.activity_fee_cny_merge, 0)        AS activity_fee_cny,
        COALESCE(t.goods_lost_fee, 0)                AS goods_lost_fee
    FROM cda.tb_dwd_ord_third_order_info_crt_df t
    INNER JOIN new_scope n
        ON t.order_id::text = n.order_id
       AND substring(t.order_crt_time, 1, 10) = n.create_date
    WHERE COALESCE(t.is_effective_order, 1) = 1
      AND COALESCE(t.order_detail::text, '') LIKE '%1346806%'
),

ord_with_ad AS (
    SELECT
        n.order_id,
        n.product_id,
        n.team_id,
        n.line_code,
        n.create_date,
        n.day_sales_qty,
        o.seller_order_amount_cny,
        o.refund_amount_cny,
        o.revenue,
        o.freight,
        o.first_freight_merge,
        o.first_other_fee,
        o.sku_first_freight,
        o.clearance_fee,
        o.fee16,
        o.first_freight_total,
        o.freight_rebate_cny,
        o.buy_cost,
        o.cps_ad_spend,
        o.commission_cny,
        o.transaction_fee_cny,
        o.vat_cny,
        o.activity_fee_cny,
        o.goods_lost_fee,
        CASE
            WHEN SUM(n.day_sales_qty) OVER (
                     PARTITION BY n.create_date, n.product_id, n.team_id, n.line_code
                 ) > 0
            THEN COALESCE(a.day_ad_spend, 0) * n.day_sales_qty
               / SUM(n.day_sales_qty) OVER (
                     PARTITION BY n.create_date, n.product_id, n.team_id, n.line_code
                 )
            ELSE COALESCE(a.day_ad_spend, 0)
               / NULLIF(
                     COUNT(*) OVER (
                         PARTITION BY n.create_date, n.product_id, n.team_id, n.line_code
                     ), 0
                 )
        END AS order_ad_spend_raw
    FROM new_scope n
    INNER JOIN old_ord_detail o
        ON n.order_id = o.order_id
       AND n.create_date = o.order_crt_date
    LEFT JOIN old_day_ad a
        ON n.create_date = a.create_date
       AND n.product_id = a.product_id
       AND n.team_id = a.team_id
       AND n.line_code = a.line_code
),

old_data AS (
    SELECT
        order_id,
        product_id,
        team_id,
        line_code,
        create_date,
        day_sales_qty,
        ROUND(seller_order_amount_cny::numeric, 2) AS seller_amt,
        ROUND(refund_amount_cny::numeric, 2)       AS refund_amt,
        ROUND(freight::numeric, 2)                 AS last_logistics_freight,
        ROUND((
            first_freight_merge + first_other_fee + sku_first_freight + clearance_fee
        )::numeric, 2)                             AS first_freight,
        ROUND(fee16::numeric, 2)                     AS fee1_6,
        ROUND(buy_cost::numeric, 2)                  AS cost_amt,
        ROUND(order_ad_spend_raw::numeric, 2)      AS ad_spend,
        ROUND(commission_cny::numeric, 2)          AS plat_commission_amt,
        ROUND(activity_fee_cny::numeric, 2)      AS activity_handling_amt,
        ROUND(transaction_fee_cny::numeric, 2)   AS checkout_handling_amt,
        ROUND(vat_cny::numeric, 2)                 AS vat_amt,
        ROUND(cps_ad_spend::numeric, 2)            AS cps_ad_spend_amt,
        ROUND((
            revenue
          - refund_amount_cny
          - (first_freight_total + freight - freight_rebate_cny)
          - buy_cost
          - order_ad_spend_raw
          - commission_cny
          - transaction_fee_cny
          - vat_cny
          - activity_fee_cny
          - goods_lost_fee
          - cps_ad_spend
        )::numeric, 2)                             AS gross_profit_amt
    FROM ord_with_ad
),

order_diff AS (
    SELECT
        COALESCE(n.order_id, o.order_id)       AS order_id,
        COALESCE(n.product_id, o.product_id)   AS product_id,
        COALESCE(n.team_id, o.team_id)         AS team_id,
        COALESCE(n.line_code, o.line_code)     AS line_code,
        COALESCE(n.create_date, o.create_date) AS create_date,
        CASE
            WHEN n.order_id IS NULL THEN 'ONLY_OLD'
            WHEN o.order_id IS NULL THEN 'ONLY_NEW'
            ELSE 'BOTH'
        END AS row_flag,
        COALESCE(n.seller_amt, 0)              AS new_seller_amt,
        COALESCE(o.seller_amt, 0)              AS old_seller_amt,
        COALESCE(n.seller_amt, 0) - COALESCE(o.seller_amt, 0) AS seller_amt_diff,
        COALESCE(n.refund_amt, 0) - COALESCE(o.refund_amt, 0) AS refund_amt_diff,
        COALESCE(n.last_logistics_freight, 0) - COALESCE(o.last_logistics_freight, 0) AS freight_diff,
        COALESCE(n.first_freight, 0) - COALESCE(o.first_freight, 0) AS first_freight_diff,
        COALESCE(n.fee1_6, 0) - COALESCE(o.fee1_6, 0) AS fee1_6_diff,
        COALESCE(n.cost_amt, 0) - COALESCE(o.cost_amt, 0) AS cost_amt_diff,
        COALESCE(n.ad_spend, 0) - COALESCE(o.ad_spend, 0) AS ad_spend_diff,
        COALESCE(n.plat_commission_amt, 0) - COALESCE(o.plat_commission_amt, 0) AS plat_comm_diff,
        COALESCE(n.activity_handling_amt, 0) - COALESCE(o.activity_handling_amt, 0) AS activity_diff,
        COALESCE(n.checkout_handling_amt, 0) - COALESCE(o.checkout_handling_amt, 0) AS checkout_diff,
        COALESCE(n.vat_amt, 0) - COALESCE(o.vat_amt, 0) AS vat_diff,
        COALESCE(n.cps_ad_spend_amt, 0) - COALESCE(o.cps_ad_spend_amt, 0) AS cps_ad_diff,
        COALESCE(n.gross_profit_amt, 0) - COALESCE(o.gross_profit_amt, 0) AS gross_profit_diff
    FROM new_data n
    FULL OUTER JOIN old_data o
        ON n.order_id = o.order_id
       AND n.product_id = o.product_id
       AND n.team_id = o.team_id
       AND n.line_code = o.line_code
       AND n.create_date = o.create_date
)

SELECT
    COUNT(*)                                              AS total_rows,
    COUNT(*) FILTER (WHERE row_flag = 'BOTH')             AS matched_rows,
    COUNT(*) FILTER (WHERE row_flag = 'ONLY_NEW')         AS only_new_rows,
    COUNT(*) FILTER (WHERE row_flag = 'ONLY_OLD')         AS only_old_rows,
    ROUND(SUM(new_seller_amt), 2)                         AS new_total_seller_amt,
    ROUND(SUM(old_seller_amt), 2)                         AS old_total_seller_amt,
    ROUND(SUM(seller_amt_diff), 2)                        AS sum_seller_amt_diff,
    ROUND(SUM(refund_amt_diff), 2)                        AS sum_refund_amt_diff,
    ROUND(SUM(freight_diff), 2)                           AS sum_freight_diff,
    ROUND(SUM(first_freight_diff), 2)                     AS sum_first_freight_diff,
    ROUND(SUM(fee1_6_diff), 2)                            AS sum_fee1_6_diff,
    ROUND(SUM(cost_amt_diff), 2)                          AS sum_cost_amt_diff,
    ROUND(SUM(ad_spend_diff), 2)                          AS sum_ad_spend_diff,
    ROUND(SUM(plat_comm_diff), 2)                         AS sum_plat_comm_diff,
    ROUND(SUM(gross_profit_diff), 2)                      AS sum_gross_profit_diff
FROM order_diff;


-- =============================================================================
-- 【SQL-2】各字段差异汇总（按绝对差额降序）
-- =============================================================================
WITH new_data AS (
    SELECT
        o.order_id::text                   AS order_id,
        o.product_id::text                 AS product_id,
        o.team_id::text                    AS team_id,
        o.line_code,
        o.create_date,
        ROUND(SUM(o.sku_seller_amt), 2)              AS seller_amt,
        ROUND(SUM(o.sku_refund_amt), 2)              AS refund_amt,
        ROUND(SUM(o.sku_last_logistics_freight), 2) AS last_logistics_freight,
        ROUND(SUM(o.sku_first_freight), 2)           AS first_freight,
        ROUND(SUM(o.sku_fee1_6), 2)                  AS fee1_6,
        ROUND(SUM(o.final_sku_cost_amt), 2)          AS cost_amt,
        ROUND(SUM(o.order_sku_ad_spend), 2)          AS ad_spend,
        ROUND(SUM(o.sku_plat_commission_amt), 2)     AS plat_commission_amt,
        ROUND(SUM(o.sku_activity_handling_amt), 2)   AS activity_handling_amt,
        ROUND(SUM(o.sku_checkout_handling_amt), 2)   AS checkout_handling_amt,
        ROUND(SUM(o.sku_vat_amt), 2)                 AS vat_amt,
        ROUND(SUM(o.sku_cps_ad_spend_amt), 2)        AS cps_ad_spend_amt,
        ROUND(SUM(o.sku_gross_profit_amt), 2)        AS gross_profit_amt
    FROM cda.ads_ord_order_detail_day o
    WHERE o.is_valid_order = '1'
      AND o.product_id IS NOT NULL
      AND o.line_code IS NOT NULL
      AND o.team_id IS NOT NULL
      AND o.team_id = '587'
      AND o.product_id = '1346806'
      AND o.create_date >= '2026-04-20'
      AND o.create_date <= '2026-06-04'
      AND o.line_code = 'MY'
    GROUP BY
        o.order_id, o.product_id, o.team_id, o.line_code, o.create_date
),

new_scope AS (
    SELECT
        order_id::text   AS order_id,
        product_id::text AS product_id,
        team_id::text    AS team_id,
        line_code,
        create_date,
        SUM(sku_cnt)     AS day_sales_qty
    FROM cda.ads_ord_order_detail_day
    WHERE is_valid_order = '1'
      AND product_id IS NOT NULL
      AND line_code IS NOT NULL
      AND team_id IS NOT NULL
      AND team_id = '587'
      AND product_id = '1346806'
      AND create_date >= '2026-04-20'
      AND create_date <= '2026-06-04'
      AND line_code = 'MY'
    GROUP BY order_id, product_id, team_id, line_code, create_date
),

old_day_ad AS (
    SELECT
        order_crt_date             AS create_date,
        product_id::text           AS product_id,
        team_code::text            AS team_id,
        line_code,
        SUM(COALESCE(ad_spend, 0)) AS day_ad_spend
    FROM cda.tb_dws_ord_third_order_product_si_mf
    WHERE team_code = 587
      AND product_id = '1346806'
      AND line_code = 'MY'
      AND order_crt_date >= '2026-04-20'
      AND order_crt_date <= '2026-06-04'
    GROUP BY order_crt_date, product_id, team_code, line_code
),

old_ord_detail AS (
    SELECT
        t.order_id::text                             AS order_id,
        substring(t.order_crt_time, 1, 10)           AS order_crt_date,
        COALESCE(t.revenue, 0)                       AS revenue,
        COALESCE(t.seller_order_amount_cny_merge, 0) AS seller_order_amount_cny,
        COALESCE(t.refund_amount_cny_merge, 0)       AS refund_amount_cny,
        COALESCE(t.first_freight_merge, 0)           AS first_freight_merge,
        COALESCE(t.first_other_fee, 0)               AS first_other_fee,
        COALESCE(t.sku_first_freight, 0)             AS sku_first_freight,
        COALESCE(t.clearance_fee, 0)                 AS clearance_fee,
        COALESCE(t.fee16, 0)                         AS fee16,
        COALESCE(t.first_freight_merge, 0)
          + COALESCE(t.first_other_fee, 0)
          + COALESCE(t.sku_first_freight, 0)
          + COALESCE(t.clearance_fee, 0)
          + COALESCE(t.fee16, 0)                     AS first_freight_total,
        COALESCE(t.freight_merge, 0)                 AS freight,
        COALESCE(t.freight_rebate_cny_merge, 0)      AS freight_rebate_cny,
        COALESCE(t.buy_cost_merge, 0)                AS buy_cost,
        COALESCE(t.cps_ad_spend, 0)                  AS cps_ad_spend,
        COALESCE(t.commission_cny_merge, 0)          AS commission_cny,
        COALESCE(t.transaction_fee_cny_merge, 0)     AS transaction_fee_cny,
        COALESCE(t.vat_cny_merge, 0)                 AS vat_cny,
        COALESCE(t.activity_fee_cny_merge, 0)        AS activity_fee_cny,
        COALESCE(t.goods_lost_fee, 0)                AS goods_lost_fee
    FROM cda.tb_dwd_ord_third_order_info_crt_df t
    INNER JOIN new_scope n
        ON t.order_id::text = n.order_id
       AND substring(t.order_crt_time, 1, 10) = n.create_date
    WHERE COALESCE(t.is_effective_order, 1) = 1
      AND COALESCE(t.order_detail::text, '') LIKE '%1346806%'
),

ord_with_ad AS (
    SELECT
        n.order_id,
        n.product_id,
        n.team_id,
        n.line_code,
        n.create_date,
        n.day_sales_qty,
        o.seller_order_amount_cny,
        o.refund_amount_cny,
        o.revenue,
        o.freight,
        o.first_freight_merge,
        o.first_other_fee,
        o.sku_first_freight,
        o.clearance_fee,
        o.fee16,
        o.first_freight_total,
        o.freight_rebate_cny,
        o.buy_cost,
        o.cps_ad_spend,
        o.commission_cny,
        o.transaction_fee_cny,
        o.vat_cny,
        o.activity_fee_cny,
        o.goods_lost_fee,
        CASE
            WHEN SUM(n.day_sales_qty) OVER (
                     PARTITION BY n.create_date, n.product_id, n.team_id, n.line_code
                 ) > 0
            THEN COALESCE(a.day_ad_spend, 0) * n.day_sales_qty
               / SUM(n.day_sales_qty) OVER (
                     PARTITION BY n.create_date, n.product_id, n.team_id, n.line_code
                 )
            ELSE COALESCE(a.day_ad_spend, 0)
               / NULLIF(
                     COUNT(*) OVER (
                         PARTITION BY n.create_date, n.product_id, n.team_id, n.line_code
                     ), 0
                 )
        END AS order_ad_spend_raw
    FROM new_scope n
    INNER JOIN old_ord_detail o
        ON n.order_id = o.order_id
       AND n.create_date = o.order_crt_date
    LEFT JOIN old_day_ad a
        ON n.create_date = a.create_date
       AND n.product_id = a.product_id
       AND n.team_id = a.team_id
       AND n.line_code = a.line_code
),

old_data AS (
    SELECT
        order_id,
        product_id,
        team_id,
        line_code,
        create_date,
        ROUND(seller_order_amount_cny::numeric, 2) AS seller_amt,
        ROUND(refund_amount_cny::numeric, 2)       AS refund_amt,
        ROUND(freight::numeric, 2)                 AS last_logistics_freight,
        ROUND((
            first_freight_merge + first_other_fee + sku_first_freight + clearance_fee
        )::numeric, 2)                             AS first_freight,
        ROUND(fee16::numeric, 2)                     AS fee1_6,
        ROUND(buy_cost::numeric, 2)                  AS cost_amt,
        ROUND(order_ad_spend_raw::numeric, 2)      AS ad_spend,
        ROUND(commission_cny::numeric, 2)          AS plat_commission_amt,
        ROUND(activity_fee_cny::numeric, 2)      AS activity_handling_amt,
        ROUND(transaction_fee_cny::numeric, 2)   AS checkout_handling_amt,
        ROUND(vat_cny::numeric, 2)                 AS vat_amt,
        ROUND(cps_ad_spend::numeric, 2)            AS cps_ad_spend_amt,
        ROUND((
            revenue
          - refund_amount_cny
          - (first_freight_total + freight - freight_rebate_cny)
          - buy_cost
          - order_ad_spend_raw
          - commission_cny
          - transaction_fee_cny
          - vat_cny
          - activity_fee_cny
          - goods_lost_fee
          - cps_ad_spend
        )::numeric, 2)                             AS gross_profit_amt
    FROM ord_with_ad
),

order_diff AS (
    SELECT
        COALESCE(n.order_id, o.order_id) AS order_id,
        CASE
            WHEN n.order_id IS NULL THEN 'ONLY_OLD'
            WHEN o.order_id IS NULL THEN 'ONLY_NEW'
            ELSE 'BOTH'
        END AS row_flag,
        COALESCE(n.seller_amt, 0) - COALESCE(o.seller_amt, 0) AS seller_amt_diff,
        COALESCE(n.refund_amt, 0) - COALESCE(o.refund_amt, 0) AS refund_amt_diff,
        COALESCE(n.last_logistics_freight, 0) - COALESCE(o.last_logistics_freight, 0) AS freight_diff,
        COALESCE(n.first_freight, 0) - COALESCE(o.first_freight, 0) AS first_freight_diff,
        COALESCE(n.fee1_6, 0) - COALESCE(o.fee1_6, 0) AS fee1_6_diff,
        COALESCE(n.cost_amt, 0) - COALESCE(o.cost_amt, 0) AS cost_amt_diff,
        COALESCE(n.ad_spend, 0) - COALESCE(o.ad_spend, 0) AS ad_spend_diff,
        COALESCE(n.plat_commission_amt, 0) - COALESCE(o.plat_commission_amt, 0) AS plat_comm_diff,
        COALESCE(n.activity_handling_amt, 0) - COALESCE(o.activity_handling_amt, 0) AS activity_diff,
        COALESCE(n.checkout_handling_amt, 0) - COALESCE(o.checkout_handling_amt, 0) AS checkout_diff,
        COALESCE(n.vat_amt, 0) - COALESCE(o.vat_amt, 0) AS vat_diff,
        COALESCE(n.cps_ad_spend_amt, 0) - COALESCE(o.cps_ad_spend_amt, 0) AS cps_ad_diff,
        COALESCE(n.gross_profit_amt, 0) - COALESCE(o.gross_profit_amt, 0) AS gross_profit_diff
    FROM new_data n
    FULL OUTER JOIN old_data o
        ON n.order_id = o.order_id
       AND n.product_id = o.product_id
       AND n.team_id = o.team_id
       AND n.line_code = o.line_code
       AND n.create_date = o.create_date
),

field_diff_summary AS (
    SELECT 'seller_amt' AS metric,
           COUNT(*) FILTER (WHERE ABS(seller_amt_diff) > 0.01) AS mismatch_cnt,
           COUNT(*) FILTER (WHERE row_flag = 'BOTH') AS matched_cnt,
           SUM(seller_amt_diff) AS sum_diff
    FROM order_diff
    UNION ALL
    SELECT 'refund_amt', COUNT(*) FILTER (WHERE ABS(refund_amt_diff) > 0.01), COUNT(*) FILTER (WHERE row_flag = 'BOTH'), SUM(refund_amt_diff) FROM order_diff
    UNION ALL
    SELECT 'last_logistics_freight', COUNT(*) FILTER (WHERE ABS(freight_diff) > 0.01), COUNT(*) FILTER (WHERE row_flag = 'BOTH'), SUM(freight_diff) FROM order_diff
    UNION ALL
    SELECT 'first_freight', COUNT(*) FILTER (WHERE ABS(first_freight_diff) > 0.01), COUNT(*) FILTER (WHERE row_flag = 'BOTH'), SUM(first_freight_diff) FROM order_diff
    UNION ALL
    SELECT 'fee1_6', COUNT(*) FILTER (WHERE ABS(fee1_6_diff) > 0.01), COUNT(*) FILTER (WHERE row_flag = 'BOTH'), SUM(fee1_6_diff) FROM order_diff
    UNION ALL
    SELECT 'cost_amt', COUNT(*) FILTER (WHERE ABS(cost_amt_diff) > 0.01), COUNT(*) FILTER (WHERE row_flag = 'BOTH'), SUM(cost_amt_diff) FROM order_diff
    UNION ALL
    SELECT 'ad_spend', COUNT(*) FILTER (WHERE ABS(ad_spend_diff) > 0.01), COUNT(*) FILTER (WHERE row_flag = 'BOTH'), SUM(ad_spend_diff) FROM order_diff
    UNION ALL
    SELECT 'plat_commission', COUNT(*) FILTER (WHERE ABS(plat_comm_diff) > 0.01), COUNT(*) FILTER (WHERE row_flag = 'BOTH'), SUM(plat_comm_diff) FROM order_diff
    UNION ALL
    SELECT 'activity_handling', COUNT(*) FILTER (WHERE ABS(activity_diff) > 0.01), COUNT(*) FILTER (WHERE row_flag = 'BOTH'), SUM(activity_diff) FROM order_diff
    UNION ALL
    SELECT 'checkout_handling', COUNT(*) FILTER (WHERE ABS(checkout_diff) > 0.01), COUNT(*) FILTER (WHERE row_flag = 'BOTH'), SUM(checkout_diff) FROM order_diff
    UNION ALL
    SELECT 'vat_amt', COUNT(*) FILTER (WHERE ABS(vat_diff) > 0.01), COUNT(*) FILTER (WHERE row_flag = 'BOTH'), SUM(vat_diff) FROM order_diff
    UNION ALL
    SELECT 'cps_ad_spend', COUNT(*) FILTER (WHERE ABS(cps_ad_diff) > 0.01), COUNT(*) FILTER (WHERE row_flag = 'BOTH'), SUM(cps_ad_diff) FROM order_diff
    UNION ALL
    SELECT 'gross_profit', COUNT(*) FILTER (WHERE ABS(gross_profit_diff) > 0.01), COUNT(*) FILTER (WHERE row_flag = 'BOTH'), SUM(gross_profit_diff) FROM order_diff
)

SELECT
    metric,
    mismatch_cnt,
    matched_cnt,
    ROUND(mismatch_cnt::numeric / NULLIF(matched_cnt, 0), 4) AS mismatch_rate,
    ROUND(sum_diff, 2) AS sum_diff
FROM field_diff_summary
ORDER BY ABS(sum_diff) DESC;

-- The forecast is made after B closes, assuming A, B, C occur in that order.
-- Keep brand-days with recorded activity in A or B. No future row counts.
WITH daily AS (
    SELECT day, brand, SUM(a)/100.0 AS a, SUM(b)/100.0 AS b, SUM(c)/100.0 AS c
    FROM reporting WHERE brand <> 'Unassigned'
    GROUP BY day, brand
), history AS (
    SELECT day, brand, a, b, c,
           AVG(c) OVER (PARTITION BY brand ORDER BY day
                        ROWS BETWEEN 5 PRECEDING AND 1 PRECEDING) AS prior_c
    FROM daily
)
SELECT * FROM history WHERE a+b>0 AND prior_c IS NOT NULL ORDER BY day, brand;

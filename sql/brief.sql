-- Evidence bundle for the monthly maintenance review.
-- Rank machines first, then reasons on the highest-downtime machine.
WITH totals AS (
    SELECT machine, plant, SUM(lost_min) AS total_minutes
    FROM machine_day
    GROUP BY machine, plant
), ranked AS (
    SELECT *, ROW_NUMBER() OVER (ORDER BY total_minutes DESC, machine) AS priority
    FROM totals
)
SELECT r.plant, r.machine, r.total_minutes, s.reason,
       SUM(s.minutes) AS reason_minutes,
       ROUND(100.0 * SUM(s.minutes) / NULLIF(r.total_minutes, 0), 1) AS share_pct,
       COUNT(*) AS event_count
FROM ranked r
JOIN stoppage s ON r.machine = s.machine
WHERE r.priority = 1
GROUP BY r.plant, r.machine, r.total_minutes, s.reason
ORDER BY reason_minutes DESC, s.reason;

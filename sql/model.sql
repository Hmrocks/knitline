PRAGMA foreign_keys = ON;
CREATE TABLE plant(code TEXT PRIMARY KEY, name TEXT UNIQUE NOT NULL);
CREATE TABLE machine(
    id TEXT PRIMARY KEY, plant TEXT NOT NULL REFERENCES plant(code),
    family TEXT NOT NULL, UNIQUE(id, plant)
);
CREATE TABLE production(
    day TEXT NOT NULL, machine TEXT NOT NULL, plant TEXT NOT NULL,
    source_id INTEGER UNIQUE NOT NULL, gross_kg INTEGER NOT NULL,
    reject_kg INTEGER NOT NULL CHECK(reject_kg BETWEEN 0 AND gross_kg),
    PRIMARY KEY(day, machine), FOREIGN KEY(machine, plant) REFERENCES machine(id, plant)
);
CREATE TABLE stoppage(
    event_id TEXT PRIMARY KEY, day TEXT NOT NULL, machine TEXT NOT NULL,
    reason TEXT NOT NULL, minutes INTEGER NOT NULL CHECK(minutes BETWEEN 1 AND 1440),
    FOREIGN KEY(day,machine) REFERENCES production(day,machine)
);
CREATE TABLE quarantine(source TEXT, source_id TEXT, issue TEXT, payload TEXT);

-- Collapse one-to-many events BEFORE joining to avoid double counting output.
CREATE VIEW machine_day AS
WITH downtime AS (
    SELECT machine, day, SUM(minutes) AS lost_min
    FROM stoppage GROUP BY machine, day
)
SELECT p.day, l.name AS plant, p.machine, m.family, p.source_id,
       p.gross_kg, p.reject_kg, p.gross_kg - p.reject_kg AS good_kg,
       COALESCE(d.lost_min,0) AS lost_min
FROM production p
JOIN machine m ON p.machine=m.id
JOIN plant l ON m.plant=l.code
LEFT JOIN downtime d ON p.machine=d.machine AND p.day=d.day;

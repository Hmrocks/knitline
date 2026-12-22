PRAGMA foreign_keys = ON;
CREATE TABLE brand(id INTEGER PRIMARY KEY, name TEXT UNIQUE NOT NULL);
CREATE TABLE fabric(id INTEGER PRIMARY KEY, name TEXT UNIQUE NOT NULL);
-- Quantities stored as hundredths. One row is one report line, not one machine.
CREATE TABLE production(
    source_row INTEGER PRIMARY KEY,
    day TEXT NOT NULL,
    brand_id INTEGER NOT NULL REFERENCES brand(id),
    fabric_id INTEGER NOT NULL REFERENCES fabric(id),
    a INTEGER NOT NULL CHECK(a>=0), b INTEGER NOT NULL CHECK(b>=0),
    c INTEGER NOT NULL CHECK(c>=0), total INTEGER NOT NULL CHECK(total=a+b+c),
    rejected INTEGER CHECK(rejected>=0)
);
CREATE TABLE issue(
    source_row INTEGER REFERENCES production(source_row),
    reason TEXT NOT NULL, PRIMARY KEY(source_row,reason)
);
CREATE VIEW reporting AS
SELECT p.source_row,p.day,b.name AS brand,f.name AS fabric,
       p.a,p.b,p.c,p.total,p.rejected
FROM production p JOIN brand b ON b.id=p.brand_id JOIN fabric f ON f.id=p.fabric_id;

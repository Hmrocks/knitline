# Knitline | Knitting factory intelligence

[Open the interactive demo](https://hmrocks.github.io/knitline/) · [Data model](sql/model.sql) · [Management query](sql/brief.sql) · [Tests](tests/test_pipeline.py)

**Which machine should maintenance investigate first, and can management trust the numbers?**

Across three simulated plants, Suzhou’s SZ-03 recorded 36.3 hours of downtime in November. Eight feeder-fault events account for **22.6 hours (62.3%)**. Review those logs before assigning a technician. The event labels alone cannot establish root cause or predict the benefit of a repair.

All records are generated for this independent portfolio project. No company data, proprietary machine specifications or production benchmarks are used.

## A one-minute walkthrough

1. Select **SZ-03** under Machines by downtime. Compare the largest stops with daily output on November 23–27.
2. Filter to **Suzhou** and **Nov 24–30**. Export the machine-day records behind the updated metrics.
3. Open **Data quality** and inspect the rejected 340 kg scrap entry against a 300 kg batch. The quarantine log always covers the full import.
4. Open **Source map** to see why multiple maintenance events never multiply production totals.

## Reproduce the demo

Use Python 3.13 with the standard library. The temporary HTTP service binds only to loopback. Run from the repository root.

```sh
python3 pipeline.py
python3 -m unittest discover -v
python3 brief.py
python3 -m http.server 8000 --bind 127.0.0.1 --directory docs
```

Open [localhost](http://127.0.0.1:8000). The checked-in dashboard also works by opening `docs/index.html` directly. GitHub Pages serves the generated snapshot. Filtering happens in the browser.

`pipeline.py` rebuilds `factory.db` and `docs/data.js` from a deterministic seed. `brief.py` opens the database read-only and emits a JSON finding with event IDs, dates, minutes and a limitation for a downstream AI assistant. No model or API key is involved.

## Data flow

```mermaid
erDiagram
    PLANT ||--o{ MACHINE : registers
    MACHINE ||--o{ PRODUCTION : reports
    PRODUCTION ||--o{ STOPPAGE : has
    PLANT {
      text code PK
      text name
    }
    MACHINE {
      text id PK
      text plant FK
      text family
    }
    PRODUCTION {
      text machine PK,FK
      date day PK
      integer source_id
      integer gross_kg
      integer reject_kg
    }
    STOPPAGE {
      text event_id PK
      text machine FK
      date day FK
      text reason
      integer minutes
    }
```

- **Production** comes from a simulated SQLite ERP. The connector trims and uppercases asset IDs, checks the plant registry and converts grams to whole kilograms. The source row ID supports reconciliation.
- **Maintenance** comes from a mock REST service using `GET /events?offset=0`. The connector follows six pages, rejects non-advancing cursors and converts seconds to whole minutes. A failed page aborts the build before snapshot publication.
- **Quality** rules keep the first valid production row per machine and date and the first valid event per ID. Invalid rows retain their source, identifier, reason and payload. The batch reconciles 546 ERP rows and 572 API rows to 540 production rows, 569 events and 9 quarantined records.
- **Reporting** aggregates events before a left join to production. Good output equals gross less scrap. Material yield divides total good weight by total gross weight. Downtime sums machine-minutes including planned service. Compare like-sized fleets or normalize for capacity before drawing plant-level conclusions.

## Boundaries and next steps

The demo assumes complete maintenance coverage, non-overlapping events per machine and a shared local business date. A missing event counts as zero minutes. Real deployment would need feed completeness checks, time intervals, review of conflicting duplicates and restricted access to rejected payloads. Only synthetic records should be published in the static snapshot.

SQLite keeps the demo reproducible. A SQL Server deployment would need driver integration, typed staging tables, a tested migration and reconciliation against the same reference totals.

AI coding assistance was used for implementation and test generation. The regression suite checks source reconciliation, API pagination, unit conversion, join cardinality, snapshot consistency and the evidence behind the management finding.

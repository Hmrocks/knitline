# Knitline · Knitting production and shift forecasting

[**Open the live dashboard**](https://hmrocks.github.io/knitline/) &nbsp; · &nbsp; [Source mappings](data/README.md) &nbsp; · &nbsp; [SQL model](sql/model.sql) &nbsp; · &nbsp; [Forecast features](sql/features.sql) &nbsp; · &nbsp; [Checks](https://github.com/Hmrocks/knitline/actions)

![Knitline — weekly output by shift for 12,569 production records across 80 reporting days](docs/overview.svg)

**How much output can we confidently attribute to each machine brand?** The answer changes depending on which file you open. In the published CSV, Fukuhara accounts for 58.0% of output. In the original workbook, only 35.9% is explicitly attributed to it.

The difference comes from **950 blank brand cells**. They account for 493,360.33 units of reported output. Knitline keeps those lines in the overall total, shows them as *Unassigned* and leaves them out of brand forecasts.

## Try it in a minute

1. In **Production**, select Santoni to explore 179 lines. Pick a month, inspect a day, then export the underlying records.
2. Open **Data quality** and select *Missing brand*. Look up a row number in the [original files](data/). The source dates, brand names and missing reject counts all affect what can be reported.
3. Open **Forecast**. Compare all brands with Santoni alone. A simple estimate beats the model on that subset.

## After Shift B, how much will Shift C produce?

The [SQL query](sql/features.sql) groups output by date and brand. The [ridge regression](forecast.py) uses Shift A, Shift B and the mean of up to five earlier Shift C observations for the same brand. It assumes A and B finish before C. The files do not contain timestamps that verify that sequence.

**August holdout** · 136 observations across six brands, scored by mean absolute error in the original reporting units. Lower is better.

- **247.21** for ridge regression
- **268.39** for repeating the current day’s Shift B output
- **380.61** for the recent Shift C average

The model reduced error by **7.9%** against repeating B overall. For the 21 eligible Santoni observations, repeating B scored **18.65** versus **46.56** for the model. This is a reason to keep the baseline visible. Output volume depends on the mix and number of machines, so the results cannot rank machine efficiency.

Training uses 295 June–July observations. Predictor scaling and weights stay fixed in August. Earlier August outcomes become available only on subsequent dates. The SQL window ends one row before the current observation. Days without prior history or positive combined A/B output are excluded. One short holdout cannot establish performance in another factory.

## Reproduce locally

Python 3.13 and its standard library are sufficient. Both source files are included for an offline build.

```sh
python3 pipeline.py
python3 -m unittest discover -v
python3 -m http.server 8000 --bind 127.0.0.1 --directory docs
```

Open [localhost](http://127.0.0.1:8000). GitHub Pages serves the same static snapshot. The browser filters it locally. For a fresh download, `python3 sources.py` checks both file hashes before replacing the local copies. Run `node tests/dashboard.cjs` to exercise the filters without a browser.

### Local reporting API

After building the database, run `python3 api.py` in another terminal. [Example request for August](http://127.0.0.1:8081/api/production?brand=Santoni&month=2022-08) returns daily output, line counts and reject-field coverage from read-only SQLite. The public demo needs no server or credentials.

### Follow a record

```mermaid
erDiagram
    BRAND ||--o{ PRODUCTION : identifies
    FABRIC ||--o{ PRODUCTION : describes
    PRODUCTION ||--o{ ISSUE : flags
    PRODUCTION {
      int source_row PK
      date day
      int brand_id FK
      int fabric_id FK
      int a
      int b
      int c
      int total
      int rejected
    }
```

Start with [the connector](sources.py), then follow [the import](pipeline.py) into the reporting view. A report line can have several issues. Joining the issue log directly into production totals would repeat those lines. This query counts each flagged record once.

```sql
SELECT brand, COUNT(*) AS flagged_lines, SUM(total) / 100.0 AS output
FROM reporting AS p
WHERE EXISTS (SELECT 1 FROM issue AS i WHERE i.source_row = p.source_row)
GROUP BY brand ORDER BY output DESC;
```

## Source and scope

Toufique Ahmed (2025), [knitting-dataset, V1](https://doi.org/10.17632/vs2vjzkw5h.1), Mendeley Data, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Transformations and definitions](data/README.md) document changes. This is an independent analysis of public reports. Brand labels do not imply company participation or endorsement.

AI tools assisted with coding and test generation. [Regression tests](tests/test_pipeline.py) cover source agreement, missing values, time leakage, model arithmetic and the published snapshot.

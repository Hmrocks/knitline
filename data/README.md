## Source files

Toufique Ahmed (2025), [knitting-dataset, V1](https://doi.org/10.17632/vs2vjzkw5h.1), Mendeley Data. Both original files are redistributed unchanged under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The dashboard data is a transformed extract under the same license. It omits lot, color and free-text fields.

The two files describe the same report lines. Treating them as independent sources of production would double the total. Match by ordinal within this pinned release and validate the date, three shift amounts and total for every pair. Stop on any difference. File checksums guard against changes in layout or row order.

### Field mapping

- **source_row** uses the Excel row number, starting at 2. It identifies a record within version 1 only.
- **day** parses the trimmed Production Date as day-month-year in both files. The metadata says 2023, while both files show June–August 2022.
- **brand** uses the workbook M/C Brand. Normalize JiunnLong to Jiunn Long. The CSV maps all 950 missing brands to Fukuhara, which the workbook cannot confirm. Retain them as Unassigned.
- **fabric** uses the prepared CSV construction label. S/J and LS/J are kept as the source codes.
- **a, b, c, total** use SHIFT-A, SHIFT-B, SHIFT-C and Shift Total. Each amount is stored as integer hundredths. Divide by 100 for display. No weight unit is inferred. Machine Total is excluded because its relationship to a report line is unclear.
- **rejected** uses Reject Qty. Preserve numeric zeros, assign NULL to blanks and non-numeric values. Flag quantities above line output. Coverage is the fraction of rows with numeric measurements.
- **issue** stores multiple review reasons per line. Gauge above 100 is a screening rule, not an engineering tolerance. The value 2468 requires confirmation.

Identical-looking lines are retained. There is no unique machine or transaction identifier to establish duplication. Missing reporting dates remain gaps.

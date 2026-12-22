"""Rebuild the reporting database and the GitHub Pages snapshot."""
import json
import sqlite3
from datetime import datetime
from decimal import Decimal, InvalidOperation

from sources import ROOT, records


def quantity(value):
    n = Decimal(str(value).strip()) * 100
    if not n.is_finite() or n < 0 or abs(n - round(n)) > Decimal('0.00001'):
        raise ValueError(f'Bad quantity: {value}')
    return round(n)


def clean(index, raw, row):
    day = datetime.strptime(row['Production Date'].strip(), '%d-%m-%Y').date().isoformat()
    amounts = [quantity(row[k]) for k in ('SHIFT-A', 'SHIFT-B', 'SHIFT-C', 'Shift Total')]
    original = [quantity(raw[k] or 0) for k in 'OPQS']
    if raw['B'].strip() != row['Production Date'].strip() or original != amounts:
        raise ValueError(f'Workbook and CSV disagree at row {index}')
    if sum(amounts[:3]) != amounts[3]:
        raise ValueError(f'Shift total mismatch at row {index}')
    flags = []
    brand = (raw.get('A') or '').strip()
    if not brand:
        brand = 'Unassigned'
        flags.append('Missing brand')
    elif brand == 'JiunnLong':
        brand = 'Jiunn Long'
        flags.append('Brand spelling')
    if brand != 'Unassigned' and brand != row['M/C Brand'].strip():
        raise ValueError(f'Brand mismatch at row {index}')
    reject = None
    if not row['Reject Qty'].strip():
        flags.append('Missing reject quantity')
    else:
        try:
            reject = quantity(row['Reject Qty'])
        except (InvalidOperation, ValueError):
            flags.append('Text in reject quantity')
    if reject is not None and reject > amounts[3]:
        flags.append('Reject above output')
    if int(row['m/c_gauge']) > 100:
        flags.append('Gauge above 100')
    return (index, day, brand, row['construction'], *amounts, reject), flags


def load(db):
    db.executescript((ROOT / 'sql/model.sql').read_text())
    brands, fabrics = {}, {}
    for (index, raw), row in records():
        record, flags = clean(index, raw, row)
        _, day, brand, fabric, *values = record
        for table, cache, key in [('brand', brands, brand), ('fabric', fabrics, fabric)]:
            if key not in cache:
                cache[key] = db.execute(f'INSERT INTO {table}(name) VALUES (?)', (key,)).lastrowid
        db.execute('INSERT INTO production VALUES (?,?,?,?,?,?,?,?,?)',
                   (index, day, brands[brand], fabrics[fabric], *values))
        db.executemany('INSERT INTO issue VALUES (?,?)', [(index, f) for f in flags])
    db.commit()


def snapshot(db):
    from forecast import backtest
    rows = db.execute('SELECT source_row,day,brand,fabric,a,b,c,rejected FROM reporting ORDER BY source_row')
    data = {'rows': [list(r) for r in rows],
            'issues': [list(r) for r in db.execute('SELECT * FROM issue ORDER BY source_row,reason')],
            'forecast': backtest(db)}
    return 'const DATA = ' + json.dumps(data, separators=(',', ':'), allow_nan=False) + ';\n'


if __name__ == '__main__':
    db = sqlite3.connect(':memory:')
    load(db)
    result = snapshot(db)
    with sqlite3.connect(ROOT / 'knitline.db') as target:
        db.backup(target)
    (ROOT / 'docs/data.js').write_text(result)

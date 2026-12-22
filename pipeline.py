"""Build a validated SQLite warehouse and publish a browser-readable snapshot."""
import json
import sqlite3
from datetime import date
from pathlib import Path
from urllib.request import urlopen

from sources import PLANTS, fixtures, service

ROOT = Path(__file__).parent


def fetch(url):
    cursor = 0
    while cursor is not None:
        with urlopen(f'{url}?offset={cursor}', timeout=5) as response:
            page = json.load(response)
        if not isinstance(page['items'], list):
            raise ValueError('Malformed page')
        yield from page['items']
        following = page['next']
        if following is not None and (type(following) is not int or following <= cursor):
            raise ValueError('Non-advancing cursor')
        cursor = following


def require(condition, message):
    if not condition:
        raise ValueError(message)


def load(db, erp, machines, events):
    db.executescript((ROOT/'sql/model.sql').read_text())
    db.executemany('INSERT INTO plant VALUES (?,?)', PLANTS)
    db.executemany('INSERT INTO machine VALUES (?,?,?)', machines)
    registry = {asset: site for asset, site, _ in machines}

    def reject(source, key, error, raw):
        db.execute('INSERT INTO quarantine VALUES (?,?,?,?)',
                   (source, key, str(error), json.dumps(raw)))

    erp.row_factory = sqlite3.Row
    for row in erp.execute('SELECT rowid AS id,* FROM output ORDER BY rowid'):
        raw = dict(row)
        try:
            asset = row['asset'].strip().upper()
            day = date.fromisoformat(row['work_date']).isoformat()
            require(registry.get(asset) == row['site'], 'Unknown machine or site mismatch')
            scale = {'kg': 1, 'g': 1000}.get(row['unit'])
            require(scale, 'Unsupported weight unit')
            gross, scrap = row['weight'], row['scrap']
            require(0 <= scrap <= gross, 'Invalid scrap weight')
            require(not (gross % scale or scrap % scale), 'Fractional kg unsupported')
            db.execute('INSERT INTO production VALUES (?,?,?,?,?,?)',
                       (day, asset, row['site'], row['id'], gross//scale, scrap//scale))
        except sqlite3.IntegrityError:
            reject('ERP', row['id'], 'Duplicate machine-day', raw)
        except (TypeError, AttributeError, ValueError) as error:
            reject('ERP', row['id'], error, raw)

    for event in events:
        try:
            seconds = event['seconds']
            require(type(seconds) is int and 0 < seconds <= 86400 and seconds % 60 == 0,
                    'Invalid duration')
            asset, day = event['asset'].strip().upper(), event['date']
            require(db.execute('SELECT 1 FROM production WHERE machine=? AND day=?',
                               (asset, day)).fetchone(), 'Missing production record')
            require(event['id'] and event['cause'].strip(), 'Missing event ID or cause')
            db.execute('INSERT INTO stoppage VALUES (?,?,?,?,?)',
                       (event['id'], day, asset, event['cause'], seconds//60))
        except sqlite3.IntegrityError:
            reject('API', event.get('id'), 'Duplicate event ID', event)
        except (KeyError, TypeError, AttributeError, ValueError) as error:
            reject('API', event.get('id'), error, event)
    db.commit()


def snapshot(db):
    db.row_factory = sqlite3.Row
    return {table: [dict(row) for row in db.execute(f'SELECT * FROM {table}')]
            for table in ('machine_day', 'stoppage', 'quarantine')}


def build():
    erp, machines, events = fixtures()
    db = sqlite3.connect(':memory:')
    try:
        with service(events) as url:
            load(db, erp, machines, fetch(url))
        data = snapshot(db)
        with sqlite3.connect(ROOT/'factory.db') as target:
            db.backup(target)
        (ROOT/'docs/data.js').write_text('const DATA = ' + json.dumps(data) + ';\n')
        print({k: len(v) for k, v in data.items()})
    finally:
        db.close()
        erp.close()


if __name__ == '__main__':
    build()

"""Repeatable ERP snapshot and a paginated mock maintenance service."""
import json
import random
import sqlite3
from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from urllib.parse import parse_qs, urlsplit

PLANTS = [('SH', 'Shanghai'), ('SZ', 'Suzhou'), ('NB', 'Ningbo')]
REASONS = ['Yarn break', 'Needle change', 'Feeder fault', 'Scheduled service']


def fixtures():
    rng = random.Random(71)
    erp = sqlite3.connect(':memory:')
    erp.execute('CREATE TABLE output(site, asset, work_date, weight, scrap, unit)')
    machines, events = [], []
    for site, _ in PLANTS:
        for number in range(1, 7):
            asset = f'{site}-{number:02}'
            machines.append((asset, site, 'Circular' if number <= 4 else 'Seamless'))
            for day in range(1, 31):
                date = f'2026-11-{day:02}'
                stops = []
                for _ in range(rng.choice([0, 1, 1, 2])):
                    stops.append((rng.choice(REASONS), rng.randint(8, 55)))
                if asset == 'SZ-03' and 23 <= day <= 27:
                    stops.append(('Feeder fault', rng.randint(210, 300)))
                for reason, minutes in stops:
                    events.append(dict(id=f'E{len(events)+1}', date=date, asset=asset,
                                       cause=reason, seconds=minutes * 60))
                factor = 1000 if site == 'SZ' else 1
                kg = round((470 if number <= 4 else 315) *
                           (1 - sum(t for _, t in stops)/1440) * rng.uniform(.88, 1.1))
                erp.execute('INSERT INTO output VALUES(?,?,?,?,?,?)',
                            (site, asset.lower(), date, kg*factor, rng.randint(2, 16)*factor,
                             'g' if factor > 1 else 'kg'))
    erp.execute('INSERT INTO output SELECT * FROM output WHERE rowid IN (3,121,415)')
    erp.executemany('INSERT INTO output VALUES(?,?,?,?,?,?)', [
        ('SH', 'sh-99', '2026-11-02', 410, 10, 'kg'),
        ('NB', 'nb-01', '2026-11-18', 300, 340, 'kg'),
        ('SZ', 'sz-04', '2026-11-28', 450, 4, 'lb')])
    events.extend([events[0], dict(events[-1], id='BAD1', seconds=-60),
                   dict(events[-1], id='BAD2', asset='NB-99')])
    return erp, machines, events


@contextmanager
def service(events):
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def do_GET(self):
            url = urlsplit(self.path)
            if url.path != '/events':
                return self.send_error(404)
            start = int(parse_qs(url.query)['offset'][0])
            end = start + 100
            body = json.dumps({'items': events[start:end],
                               'next': end if end < len(events) else None}).encode()
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.end_headers()
            self.wfile.write(body)

    with ThreadingHTTPServer(('127.0.0.1', 0), Handler) as server:
        thread = Thread(target=server.serve_forever, args=(.05,), daemon=True)
        thread.start()
        try:
            yield f'http://127.0.0.1:{server.server_port}/events'
        finally:
            server.shutdown()
            thread.join()

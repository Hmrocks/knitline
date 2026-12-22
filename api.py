"""Read-only production totals for local integrations."""
import json
import sqlite3
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.parse import parse_qs, urlsplit

from sources import ROOT


def report(db, path):
    url = urlsplit(path)
    if url.path != '/api/production':
        return 404, {'error': 'Unknown route'}
    params = parse_qs(url.query, keep_blank_values=True)
    if set(params) - {'brand', 'month'} or any(len(v) != 1 for v in params.values()):
        return 400, {'error': 'Use at most one brand and one month'}
    month = params.get('month', [None])[0]
    brand = params.get('brand', [None])[0]
    if month is not None and month not in ('2022-06', '2022-07', '2022-08'):
        return 400, {'error': 'Expected YYYY-MM within the reporting period'}
    cursor = db.execute("""
        SELECT day,brand,COUNT(*) AS lines,SUM(total)/100.0 AS output,
               COUNT(rejected) AS numeric_reject_lines
        FROM reporting
        WHERE (:brand IS NULL OR brand=:brand)
          AND (:month IS NULL OR substr(day,1,7)=:month)
        GROUP BY day,brand ORDER BY day,brand
    """, {'brand': brand, 'month': month})
    keys = [col[0] for col in cursor.description]
    return 200, [dict(zip(keys, row)) for row in cursor]


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        status, result = report(self.server.db, self.path)
        body = json.dumps(result).encode()
        self.send_response(status)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)


if __name__ == '__main__':
    with HTTPServer(('127.0.0.1', 8081), Handler) as server:
        server.db = sqlite3.connect((ROOT / 'knitline.db').as_uri() + '?mode=ro', uri=True)
        server.serve_forever()

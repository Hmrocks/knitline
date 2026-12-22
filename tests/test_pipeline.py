import io
import json
import sqlite3
import unittest
from unittest.mock import patch

from pipeline import ROOT, fetch, load, snapshot
from sources import fixtures, service


class FactoryTests(unittest.TestCase):
    def setUp(self):
        self.erp, self.registry, self.events = fixtures()
        self.db = sqlite3.connect(':memory:')
        self.addCleanup(self.erp.close)
        self.addCleanup(self.db.close)
        load(self.db, self.erp, self.registry, self.events)

    def scalar(self, query):
        return self.db.execute(query).fetchone()[0]

    def test_api_round_trip(self):
        with service(self.events) as url:
            self.assertEqual(list(fetch(url)), self.events)

    def test_cursor_guard(self):
        with patch('pipeline.urlopen', return_value=io.BytesIO(b'{"items":[],"next":0}')):
            with self.assertRaisesRegex(ValueError, 'cursor'):
                list(fetch('http://example.invalid/events'))

    def test_reconcile(self):
        count = self.erp.execute('SELECT COUNT(*) FROM output').fetchone()[0]
        self.assertEqual(self.scalar('SELECT COUNT(*) FROM production'), 540)
        self.assertEqual(self.scalar('SELECT COUNT(*) FROM quarantine'), 9)
        self.assertEqual(count + len(self.events), sum(map(len, snapshot(self.db).values())))
        self.assertEqual(self.db.execute('PRAGMA foreign_key_check').fetchall(), [])

    def test_unit_conversion(self):
        kg = self.scalar('SELECT gross_kg FROM production WHERE source_id=181')
        grams = self.erp.execute('SELECT weight FROM output WHERE rowid=181').fetchone()[0]
        self.assertEqual(kg * 1000, grams)

    def test_no_join_inflation(self):
        self.assertEqual(self.scalar('SELECT SUM(gross_kg) FROM machine_day'),
                         self.scalar('SELECT SUM(gross_kg) FROM production'))
        self.assertEqual(self.scalar('SELECT SUM(lost_min) FROM machine_day'),
                         self.scalar('SELECT SUM(minutes) FROM stoppage'))
        self.assertGreater(self.scalar('SELECT COUNT(*) FROM machine_day WHERE lost_min=0'), 0)

    def test_known_two_stop_day(self):
        self.db.execute('DELETE FROM stoppage')
        self.db.executemany('INSERT INTO stoppage VALUES (?, "2026-11-01", "SH-01", "Test", ?)',
                            [('a', 20), ('b', 35)])
        self.assertEqual(self.db.execute('SELECT lost_min FROM machine_day WHERE source_id=1')
                         .fetchall(), [(55,)])

    def test_management_finding(self):
        result = self.db.execute('''SELECT machine, SUM(lost_min) AS lost
                                    FROM machine_day GROUP BY machine ORDER BY lost DESC LIMIT 1''')
        self.assertEqual(result.fetchone(), ('SZ-03', 2177))
        self.assertEqual(self.scalar("""SELECT SUM(minutes) FROM stoppage
                                    WHERE machine='SZ-03' AND reason='Feeder fault'"""), 1357)

    def test_published_snapshot(self):
        data = (ROOT/'docs/data.js').read_text().removeprefix('const DATA = ').rstrip(';\n')
        self.assertEqual(json.loads(data), snapshot(self.db))


    def test_brief_evidence(self):
        from brief import brief
        report = brief(self.db)
        self.assertEqual(report['finding']['machine'], 'SZ-03')
        self.assertEqual(report['finding']['reason'], 'Feeder fault')
        self.assertEqual(sum(e['minutes'] for e in report['evidence']), 1357)
        self.assertEqual(len(report['evidence']), report['finding']['event_count'])

import sqlite3
import unittest
from statistics import mean

from api import report
from forecast import backtest, fit
from pipeline import clean, load, snapshot
from sources import ROOT, records, verify, CSV


class ProductionTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.db = sqlite3.connect(':memory:')
        load(cls.db)
        cls.model = backtest(cls.db)

    def one(self, sql):
        return self.db.execute(sql).fetchone()

    def test_reconcile(self):
        self.assertEqual(self.one('SELECT COUNT(*), COUNT(DISTINCT day), SUM(total), SUM(a+b+c) FROM reporting'),
                         (12569, 80, 223449154, 223449154))
        self.assertFalse(self.db.execute('PRAGMA foreign_key_check').fetchall())

    def test_source_change(self):
        with self.assertRaises(ValueError):
            verify({CSV: b'changed'})

    def test_shift_disagreement(self):
        (index, raw), row = next(records())
        with self.assertRaisesRegex(ValueError, 'disagree'):
            clean(index, raw, dict(row, **{'SHIFT-A': '18'}))

    def test_attribution(self):
        self.assertEqual(self.one("SELECT COUNT(*),SUM(total) FROM reporting WHERE brand='Unassigned'"),
                         (950, 49336033))
        self.assertEqual(self.one("SELECT COUNT(*) FROM reporting WHERE brand='Santoni'"), (179,))

    def test_missing_is_not_zero(self):
        self.assertEqual(self.one('SELECT COUNT(rejected),SUM(rejected=0),SUM(rejected>total) FROM reporting'),
                         (8120, 7822, 12))

    def test_holdout(self):
        test = self.model['test']
        self.assertEqual((self.model['train'], len(test)), (295, 136))
        self.assertTrue(all(r['day'] >= '2022-08-01' and r['brand'] != 'Unassigned' for r in test))
        for key, expected in [('prediction', 247.21), ('b', 268.39), ('prior', 380.61)]:
            self.assertAlmostEqual(mean(abs(r[key]-r['actual']) for r in test), expected, delta=.006)

    def test_no_same_day_leakage(self):
        self.db.execute('SAVEPOINT perturb')
        try:
            self.db.execute("""UPDATE production SET c=c+10000,total=total+10000
                               WHERE day='2022-08-01' AND brand_id=(SELECT id FROM brand WHERE name='Santoni')""")
            changed = backtest(self.db)['test']
            original = self.model['test']
            first = next(i for i, r in enumerate(original) if r['brand']=='Santoni')
            self.assertNotEqual(original[first]['actual'], changed[first]['actual'])
            self.assertEqual(original[first]['prediction'], changed[first]['prediction'])
        finally:
            self.db.execute('ROLLBACK TO perturb')
            self.db.execute('RELEASE perturb')

    def test_ridge_reference(self):
        # One standardized feature [-1, 1], slope 2/(2+2), intercept 1.
        estimate = fit([('', '', 0, 0, 0, 0), ('', '', 2, 0, 2, 0)], penalty=2)
        self.assertAlmostEqual(estimate(2, 0, 0), 1.5)

    def test_api(self):
        code, rows = report(self.db, '/api/production?brand=Santoni')
        self.assertEqual((code, sum(r['lines'] for r in rows)), (200, 179))
        self.assertEqual(report(self.db, '/api/production?month=2019-01')[0], 400)
        self.assertEqual(report(self.db, "/api/production?brand='OR'1'='1")[1], [])

    def test_published_snapshot(self):
        self.assertEqual(snapshot(self.db), (ROOT / 'docs/data.js').read_text())

"""Emit bounded evidence for an assistant without sending data to a model."""
import json
import sqlite3

from pipeline import ROOT


def brief(db):
    db.row_factory = sqlite3.Row
    rows = db.execute((ROOT / 'sql/brief.sql').read_text()).fetchall()
    if not rows:
        raise ValueError('No maintenance evidence')
    top = dict(rows[0])
    events = db.execute('''SELECT event_id, day, minutes FROM stoppage
                           WHERE machine=? AND reason=? ORDER BY day, event_id''',
                        (top['machine'], top['reason']))
    return {
        'question': 'Which machine and stop category warrant review first?',
        'scope': 'Synthetic November 2026, all plants, scheduled service included',
        'finding': top,
        'evidence': [dict(row) for row in events],
        'limitation': 'Recorded categories do not establish root cause or recoverable output.'
    }


if __name__ == '__main__':
    connection = sqlite3.connect((ROOT / 'factory.db').as_uri() + '?mode=ro', uri=True)
    try:
        print(json.dumps(brief(connection), indent=2))
    finally:
        connection.close()

"""Emit a narrow projection of the already validated fixture evidence, no uploads."""
import json
import runpy
import sys
from pathlib import Path

safe = Path(sys.argv[1])
checked_row = runpy.run_path('app/scripts/diagnostics/classify-tour-reload.py')['checked_row']
for retry in range(3):
    path = safe / f'attempt-{retry}.jsonl'
    if not path.exists():
        continue
    if not path.is_file() or path.is_symlink() or path.stat().st_size > 256_000:
        raise SystemExit('Non-passing: fixture log validation failed')
    selected = []
    for line in path.read_text(encoding='utf-8').splitlines():
        try:
            row = json.loads(line)
        except ValueError:
            raise SystemExit('Non-passing: fixture log validation failed') from None
        if not checked_row(row, retry):
            raise SystemExit('Non-passing: fixture log validation failed')
        if row['event'] in {'reload-start', 'reload-return', 'heading-assertion-passed', 'attempt-outcome', 'attempt-error', 'page-state', 'browser-error'} or row.get('endpoint') == 'refresh':
            selected.append(row)
    print('Fixture milestone excerpt:', json.dumps(selected[:40], separators=(',', ':')))
    if len(selected) > 40:
        print('Fixture milestone excerpt truncated by output cap.')

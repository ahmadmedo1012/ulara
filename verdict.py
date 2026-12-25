"""Filter a v3 classifier report into an explicit, fail-closed run verdict."""
import json
import sys
from pathlib import Path

STATUSES = {'passed', 'failed', 'timedOut', 'skipped', 'interrupted'}


def decide(run, summary):
    attempts = summary['attempts']
    if len(attempts) != 3:
        raise ValueError('Unexpected attempt count')
    states = []
    for retry, row in enumerate(attempts):
        if type(row['retry']) is not int or row['retry'] != retry:
            raise ValueError('Unexpected attempt index')
        status, journey = row['runnerStatus'], row['journeyPassed']
        if row['state'] == 'complete':
            if status not in STATUSES or type(journey) is not bool:
                raise ValueError('Invalid complete attempt')
            agrees = journey == (status == 'passed')
            states.append('passed' if agrees and journey else 'failed' if agrees else 'mismatch')
        elif row['state'] == 'never started' and status is None and journey is None:
            states.append('not-started')
        elif row['state'] == 'incomplete' and journey is None and (status is None or status in STATUSES):
            states.append('incomplete')
        else:
            raise ValueError('Invalid attempt state')
    shard_ok = run == {'shard': 2, 'shards': 9, 'phase': 'finished', 'exitCode': 0} and type(run['exitCode']) is int
    selection_ok = summary['journeySelected'] is True and type(summary['observedStockRetryPolicy']) is int and summary['observedStockRetryPolicy'] == 2
    # A retry success is useful evidence, but it does not make the original
    # first attempt green. Nor does a target pass override a red stock shard.
    if not shard_ok or not selection_ok:
        reason = 'shard-or-selection-not-green'
    elif states == ['passed', 'not-started', 'not-started']:
        reason = 'first-attempt-and-shard-green'
    else:
        reason = 'attempt-evidence-not-green'
    return {'result': 'pass' if reason == 'first-attempt-and-shard-green' else 'non-passing',
            'reason': reason, 'attemptVerdicts': states}


def main():
    safe = Path(sys.argv[1])
    try:
        run = json.loads((safe / 'run.json').read_text(encoding='utf-8'))
        summary = json.loads((safe / 'attempts.json').read_text(encoding='utf-8'))
        verdict = decide(run, summary)
    except (OSError, ValueError, TypeError, KeyError):
        verdict = {'result': 'non-passing', 'reason': 'missing-or-invalid-evidence', 'attemptVerdicts': []}
    (safe / 'verdict.json').write_text(json.dumps(verdict, indent=2) + '\n', encoding='utf-8')
    print('Tour diagnostic verdict:', verdict['result'], verdict['reason'], *verdict['attemptVerdicts'])
    return 0 if verdict['result'] == 'pass' else 1


if __name__ == '__main__':
    sys.exit(main())

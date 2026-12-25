"""Classify instrument-only clock records. No IDs, URLs or unchecked input is printed."""
import json
import math
from pathlib import Path
import sys

MARKS = {
    'document-init', 'restore-start', 'restore-handler', 'session-installed', 'restore-rejected',
    'restore-settled-pending', 'restore-settled', 'body-read', 'body-parsed', 'body-unparsed',
    'timeout-fired', 'fetch-start', 'fetch-response', 'fetch-timeout', 'fetch-rejected',
    'shell-seen', 'dashboard-seen', 'timer-lag', 'long-task',
}
DURATION = {'timer-lag', 'long-task'}
NETWORK = {'start', 'response', 'firstData', 'finished', 'failed'}


def exact(obj, keys):
    return type(obj) is dict and set(obj) == keys


def number(value, maximum):
    return type(value) in (int, float) and 0 <= value <= maximum and math.isfinite(value)


def align(raw):
    def reject(reason):
        return {'correlation': 'inconclusive', 'reason': reason}

    if raw is None:
        return reject('missing-capture')
    if not exact(raw, {'ambiguous', 'document', 'renderer', 'samples', 'request'}) or type(raw['ambiguous']) is not bool:
        return reject('invalid-capture')
    if raw['ambiguous']:
        return reject('multiple-or-redirected-candidates')
    r, request, samples, doc = raw['renderer'], raw['request'], raw['samples'], raw['document']
    if not number(doc, 1e10) or r is None or request is None:
        return reject('missing-document-renderer-or-request')
    if not exact(r, {'marks', 'overflow', 'longTasks'}) or type(r['overflow']) is not bool or type(r['longTasks']) is not bool:
        return reject('invalid-renderer')
    if r['overflow'] or type(r['marks']) is not list or len(r['marks']) > 96:
        return reject('renderer-overflow-or-invalid')
    marks = r['marks']
    for row in marks:
        if type(row) is not dict or type(row.get('event')) is not str or row['event'] not in MARKS:
            return reject('invalid-marker')
        duration = row['event'] in DURATION
        if not exact(row, {'event','ms','duration'} if duration else {'event','ms'}) or not number(row['ms'], 90000) or (duration and not number(row['duration'], 90000)):
            return reject('invalid-marker')
    starts = [mark['ms'] for mark in marks if mark['event'] == 'fetch-start']
    if len(starts) != 1 or sum(m['event'] == 'document-init' for m in marks) != 1:
        return reject('no-unique-renderer-refresh')
    if not exact(request, NETWORK) or not number(request['start'], 1e10) or any(t is not None and not number(t, 1e10) for t in request.values()):
        return reject('invalid-network-timestamps')
    if (request['finished'] is None) == (request['failed'] is None):
        return reject('no-unique-network-terminal')
    if type(samples) is not list or len(samples) != 3:
        return reject('missing-clock-brackets')
    bounds = []
    for sample in samples:
        if not exact(sample, {'before','renderer','after'}) or not number(sample['before'], 1e10) or not number(sample['after'], 1e10) or not number(sample['renderer'], 90000):
            return reject('invalid-clock-bracket')
        lo = sample['before'] * 1000 - sample['renderer']
        hi = sample['after'] * 1000 - sample['renderer']
        if hi < lo:
            return reject('clock-ran-backward')
        bounds.append((lo, hi))
    # A single offset must satisfy every bracket, with 1 ms for clock granularity.
    lower = max(lo - 1 for lo, _ in bounds)
    upper = min(hi + 1 for _, hi in bounds)
    if upper < lower or upper - lower > 25:
        return reject('clock-calibration-unstable-or-wide')
    offset = (lower + upper) / 2
    uncertainty = math.ceil((upper - lower) / 2 + 1)
    offset_from_document = offset - doc * 1000
    network = {key: round((value - doc)*1000) for key,value in request.items() if value is not None}
    difference = network['start'] - (starts[0] + offset_from_document)
    if any(not -uncertainty <= value <= 90000 for value in network.values()):
        return reject('projected-network-time-outside-reload-window')
    if not -uncertainty - 3 <= difference <= 15_000 + uncertainty:
        return reject('fetch-and-network-start-order-inconsistent')
    terminal = network.get('finished', network.get('failed'))
    milestone_order = not any(value is not None and value + uncertainty < network['start'] for value in network.values())
    milestone_order = milestone_order and not any(network.get(key) is not None and network[key] > terminal + uncertainty for key in ('response','firstData'))
    output = []
    for row in marks:
        when = round(row['ms'] + offset_from_document)
        if not -uncertainty <= when <= 90000:
            return reject('projected-renderer-time-outside-reload-window')
        clean = {'event': row['event'], 'ms': when}
        if row['event'] in DURATION:
            clean['durationMs'] = round(row['duration'])
        output.append(clean)
    return {'correlation': 'matched', 'ordinal': 1, 'uncertaintyMs': uncertainty,
            'networkChronologyConsistent': milestone_order, 'longTasksSupported': r['longTasks'],
            'networkMs': network, 'renderer': output}


def local_network(raw):
    # Without a unique reload/request pair we cannot safely assign this lane.
    if raw.get('ambiguous') is not False:
        return None
    request, document = raw.get('request'), raw.get('document')
    if not number(document, 1e10) or not exact(request, NETWORK) or not number(request['start'], 1e10):
        return None
    if any(value is not None and not number(value, 1e10) for value in request.values()):
        return None
    if request['finished'] is not None and request['failed'] is not None:
        return None
    deltas = {event: round((value - document) * 1000) for event, value in request.items() if value is not None}
    if any(not -15_000 <= delta <= 90_000 for delta in deltas.values()):
        return None
    return {'origin': 'cdp-document-request', 'ms': deltas}


def local_renderer(raw):
    renderer = raw.get('renderer')
    if not exact(renderer, {'marks', 'overflow', 'longTasks'}) or renderer['overflow'] is not False or type(renderer['longTasks']) is not bool:
        return None
    marks = renderer['marks']
    if type(marks) is not list or len(marks) > 96:
        return None
    for row in marks:
        if type(row) is not dict or type(row.get('event')) is not str or row['event'] not in MARKS:
            return None
        duration = row['event'] in DURATION
        if not exact(row, {'event', 'ms', 'duration'} if duration else {'event', 'ms'}):
            return None
        if not number(row['ms'], 90000) or duration and not number(row['duration'], 90000):
            return None
    inits = [mark['ms'] for mark in marks if mark['event'] == 'document-init']
    if len(inits) != 1 or sum(mark['event'] == 'fetch-start' for mark in marks) > 1:
        return None
    deltas = []
    for row in marks:
        when = round(row['ms'] - inits[0])
        if not -15_000 <= when <= 90_000:
            return None
        clean = {'event': row['event'], 'ms': when}
        if row['event'] in DURATION:
            clean['durationMs'] = round(row['duration'])
        deltas.append(clean)
    return {'origin': 'renderer-document-init', 'longTasksSupported': renderer['longTasks'], 'marks': deltas}


def compare(raw):
    result = align(raw)
    if result['correlation'] != 'inconclusive' or type(raw) is not dict:
        return result
    # Preserve either safe lane independently. Different origins are explicit;
    # consumers must not compare timestamps across lanes in this projection.
    lanes = {'alignment': 'unaligned'}
    network = local_network(raw)
    renderer = local_renderer(raw)
    if network is not None:
        lanes['network'] = network
    if renderer is not None:
        lanes['renderer'] = renderer
    if len(lanes) > 1:
        result['withinClock'] = lanes
    return result


def main():
    capture = Path(sys.argv[1])
    passing = True
    for attempt in range(3):
        path = capture / f'clock-{attempt}.json'
        try:
            if path.is_symlink() or path.stat().st_size > 30000:
                raise ValueError('bad capture file')
            report = compare(json.loads(path.read_text(encoding='utf-8')))
        except (ValueError, OSError):
            report = {'correlation': 'inconclusive', 'reason': 'missing-or-invalid-capture'}
        print('Tour common-clock:', json.dumps({'attempt': attempt, **report}, separators=(',', ':')))
        if attempt == 0:
            passing = report['correlation'] == 'matched' and report['networkChronologyConsistent'] is True
    return 0 if passing else 1


if __name__ == '__main__':
    sys.exit(main())

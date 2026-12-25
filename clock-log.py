"""Classify instrument-only clock records. No IDs, URLs or unchecked input is printed."""
import json
import math
from pathlib import Path
import sys

MARKS = {
    'document-init', 'restore-start', 'restore-handler', 'session-installed', 'restore-rejected',
    'restore-settled-pending', 'restore-settled', 'body-read', 'body-parsed', 'body-unparsed',
    'timeout-fired', 'fetch-start', 'fetch-response', 'fetch-timeout', 'fetch-rejected',
    'shell-seen', 'dashboard-seen', 'timer-lag', 'long-task', 'pre-init-long-task',
}
DURATION = {'timer-lag', 'long-task', 'pre-init-long-task'}
RENDERER = {'marks', 'overflow', 'longTasks', 'resourceCount', 'resource'}
FIXTURE_EVENTS = ('handler-enter', 'fulfill-start', 'fulfill-ack', 'fulfill-rejected')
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
    if not exact(raw, {'ambiguous', 'document', 'renderer', 'samples', 'request', 'fixture'}) or type(raw['ambiguous']) is not bool:
        return reject('invalid-capture')
    if raw['ambiguous']:
        return reject('multiple-or-redirected-candidates')
    r, request, samples, doc = raw['renderer'], raw['request'], raw['samples'], raw['document']
    if not number(doc, 1e10) or r is None or request is None:
        return reject('missing-document-renderer-or-request')
    if not exact(r, RENDERER) or type(r['overflow']) is not bool or type(r['longTasks']) is not bool:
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
    pre_init = []
    init = next(row['ms'] for row in marks if row['event'] == 'document-init')
    for row in marks:
        if row['event'] == 'pre-init-long-task':
            if row['ms'] >= init:
                return reject('invalid-pre-init-long-task')
            pre_init.append({'ms': round(row['ms'] - init), 'durationMs': round(row['duration'])})
            continue
        when = round(row['ms'] + offset_from_document)
        if not -uncertainty <= when <= 90000:
            return reject('projected-renderer-time-outside-reload-window')
        clean = {'event': row['event'], 'ms': when}
        if row['event'] in DURATION:
            clean['durationMs'] = round(row['duration'])
        output.append(clean)
    return {'correlation': 'matched', 'ordinal': 1, 'uncertaintyMs': uncertainty,
            'networkChronologyConsistent': milestone_order, 'longTasksSupported': r['longTasks'],
            'networkMs': network, 'renderer': output, 'preInitLongTasks': pre_init}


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
    if not exact(renderer, RENDERER) or renderer['overflow'] is not False or type(renderer['longTasks']) is not bool:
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


def fixture_fulfillment(raw):
    rows = raw.get('fixture')
    if type(rows) is not list or len(rows) != 3:
        return {'observation': 'inconclusive', 'reason': 'missing-duplicate-or-incomplete-fulfill'}
    for row in rows:
        if not exact(row, {'event', 'ms'}) or type(row['event']) is not str or row['event'] not in FIXTURE_EVENTS or not number(row['ms'], 90000):
            return {'observation': 'inconclusive', 'reason': 'invalid-fulfill-record'}
    events = [row['event'] for row in rows]
    ticks = [row['ms'] for row in rows]
    if tuple(events[:2]) != FIXTURE_EVENTS[:2] or events[-1] not in FIXTURE_EVENTS[2:] or ticks != sorted(ticks):
        return {'observation': 'inconclusive', 'reason': 'fulfill-order-unverified'}
    return {'observation': 'acknowledged' if events[-1] == 'fulfill-ack' else 'rejected',
            'origin': 'fixture-before-reload', 'ms': dict(zip(events, [round(tick) for tick in ticks]))}


def resource_timing(raw):
    def reject(reason):
        return {'observation': 'inconclusive', 'reason': reason}

    renderer = raw.get('renderer')
    lane = local_renderer(raw)
    if lane is None or not exact(renderer, RENDERER):
        return reject('renderer-lane-unverified')
    count = renderer['resourceCount']
    if type(count) is not int or not 0 <= count <= 2:
        return reject('invalid-resource-count')
    if count != 1:
        return reject('no-unique-resource-timing')
    res = renderer['resource']
    if not exact(res, {'start', 'request', 'response', 'end', 'redirected', 'fetch'}) or res['redirected'] is not False or res['fetch'] is not True:
        return reject('redirected-or-non-fetch-resource')
    ordered = [res[key] for key in ('start', 'request', 'response', 'end')]
    if any(not number(value, 90000) or value == 0 for value in ordered) or ordered != sorted(ordered):
        return reject('resource-timing-absent-or-out-of-order')
    marks = renderer['marks']
    begin = next(m['ms'] for m in marks if m['event'] == 'document-init')
    fetches = [m['ms'] for m in marks if m['event'] == 'fetch-start']
    callback = [m['ms'] for m in marks if m['event'] == 'fetch-response']
    bodies = [m['ms'] for m in marks if m['event'] == 'body-read']
    if len(fetches) != 1 or len(callback) > 1 or len(bodies) > 1 or (bodies and not callback):
        return reject('no-unique-renderer-callback')
    if not -5 <= res['start'] - fetches[0] <= 15000 or res['request'] < begin or (callback and callback[0] + 5 < res['response']) or (bodies and bodies[0] + 5 < res['end']):
        return reject('resource-and-renderer-order-unverified')
    output = {'observation': 'observed', 'origin': 'renderer-document-init',
              'ms': {key:round(res[key] - begin) for key in ('request','response','end')}}
    if callback:
        output['ms']['fetch-response'] = round(callback[0] - begin)
    if bodies:
        output['ms']['body-read'] = round(bodies[0] - begin)
    return output


def compare(raw):
    result = align(raw)
    if type(raw) is not dict:
        return result
    result['delivery'] = {'fixture': fixture_fulfillment(raw), 'rendererTiming': resource_timing(raw)}
    if result['correlation'] != 'inconclusive':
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


BROWSER_STATES = {'captured', 'error', 'timeout', 'missing', 'setup-error'}


def read_record(path):
    try:
        if path.is_symlink() or path.stat().st_size > 30000:
            return None, 'invalid'
        return json.loads(path.read_text(encoding='utf-8')), 'captured'
    except FileNotFoundError:
        return None, 'missing'
    except (ValueError, OSError):
        return None, 'invalid'


def assemble(base, base_status, browser, browser_status):
    valid_base = exact(base, {'ambiguous','document','request','fixture'}) and type(base['ambiguous']) is bool
    if not valid_base and base_status == 'captured':
        base_status = 'invalid'
    if not exact(browser, {'renderer','calibration'}) and browser_status == 'captured':
        browser_status = 'invalid'

    def outcome(name):
        if browser_status != 'captured':
            return browser_status, None
        value = browser[name]
        if not exact(value, {'status','value'}) or type(value['status']) is not str or value['status'] not in BROWSER_STATES:
            return 'invalid', None
        if value['status'] == 'captured':
            correct_type = type(value['value']) is (dict if name == 'renderer' else list)
            return ('captured', value['value']) if correct_type else ('invalid', None)
        return (value['status'], None) if value['value'] is None else ('invalid', None)

    renderer_status, renderer = outcome('renderer')
    calibration_status, samples = outcome('calibration')
    origin = base if valid_base else {'ambiguous': False, 'document': None, 'request': None, 'fixture': []}
    report = compare({**origin, 'renderer': renderer, 'samples': samples})
    report['captureStatus'] = {'runner': base_status, 'renderer': renderer_status, 'calibration': calibration_status}
    return report


def main():
    capture = Path(sys.argv[1])
    passing = False
    for attempt in range(3):
        base, base_status = read_record(capture / f'clock-base-{attempt}.json')
        browser, browser_status = read_record(capture / f'clock-browser-{attempt}.json')
        report = assemble(base, base_status, browser, browser_status)
        print('Tour common-clock:', json.dumps({'attempt': attempt, **report}, separators=(',', ':')))
        if attempt == 0:
            passing = (report['correlation'] == 'matched' and report['networkChronologyConsistent'] is True
                       and report['delivery']['fixture']['observation'] == 'acknowledged'
                       and report['delivery']['rendererTiming']['observation'] == 'observed')
    return 0 if passing else 1


if __name__ == '__main__':
    sys.exit(main())

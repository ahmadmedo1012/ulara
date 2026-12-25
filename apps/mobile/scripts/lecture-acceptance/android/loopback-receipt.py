#!/usr/bin/env python3
"""Fail before any app or backing service launches if loopback-only isolation is absent."""
import errno
import json
import os
import re
import signal
import sys
import ipaddress
from pathlib import Path
import socket
import struct
import subprocess

IP = '/usr/sbin/ip'
TEST_ENDPOINTS = ((socket.AF_INET, '192.0.2.1'), (socket.AF_INET6, '2001:db8::1'))


def check(condition, why):
    if not condition:
        raise RuntimeError(why)


def ip_output(*args):
    return json.loads(subprocess.check_output([IP, '-j', *args], timeout=5))


def check_network(links, routes, resolv, hosts):
    check(len(links) == 1 and links[0]['ifname'] == 'lo' and {'UP', 'LOOPBACK'} <= set(links[0]['flags']),
          'expected exactly one UP loopback device')
    check([family for family, _ in routes] == ['-4', '-6'], 'missing IPv4 or IPv6 route inventory')
    for family, rows in routes:
        network = ipaddress.ip_network('127.0.0.0/8' if family == '-4' else '::1/128')
        for row in rows:
            check(row.get('dev') == 'lo' and row.get('dst') not in (None, 'default') and
                  'gateway' not in row and 'multipath' not in row and 'via' not in row,
                  'unexpected default route, non-loopback route or forwarding next hop')
            dst = ipaddress.ip_network(row['dst'], strict=False)
            check(dst.version == network.version and dst.subnet_of(network), 'route is outside loopback')
    resolvers = [line.split('#', 1)[0].split() for line in resolv.splitlines()]
    check([row for row in resolvers if row and row[0] == 'nameserver'] == [['nameserver', '127.0.0.1']],
          'unexpected upstream resolver')
    hosts_lines = [line.split('#', 1)[0].split() for line in hosts.splitlines()]
    check([row for row in hosts_lines if row and row[0] == 'hosts:'] == [['hosts:', 'files', 'dns']],
          'unexpected host resolution policy')


def test_socket_paths():
    # Caller has already inspected every address family and confirmed there is
    # no non-loopback link. Reserved addresses are never sent outside this namespace.
    for family, destination in TEST_ENDPOINTS:
        try:
            with socket.socket(family, socket.SOCK_STREAM) as probe:
                probe.settimeout(1)
                probe.connect((destination, 443))
        except OSError as exc:
            allowed = {errno.ENETUNREACH, errno.EHOSTUNREACH}
            if family == socket.AF_INET6:
                allowed.add(errno.EAFNOSUPPORT)
            check(exc.errno in allowed, 'external socket did not fail with an immediate no-route error')
        else:
            raise RuntimeError('unexpected non-loopback TCP connection')
    with socket.socket() as server, socket.socket() as client:
        server.settimeout(1)
        client.settimeout(1)
        server.bind(('127.0.0.1', 0)); server.listen()
        client.connect(server.getsockname())
        with server.accept()[0] as peer:
            client.sendall(b'L')
            check(peer.recv(1) == b'L', 'private loopback data did not roundtrip')


def main():
    check_network(ip_output('link', 'show'),
                  [(family, ip_output(family, 'route', 'show', 'table', 'all')) for family in ('-4', '-6')],
                  Path('/etc/resolv.conf').read_text(), Path('/etc/nsswitch.conf').read_text())
    test_socket_paths()
    print(json.dumps({'interfaces': ['lo'], 'defaultRoutes': False, 'upstreamDNS': False,
                      'ipv4Egress': 'no-route', 'ipv6Egress': 'no-route or no-stack', 'loopbackTCP': 'passed'}))


def adb_listener_evidence(v4, v6, port=5037):
    # /proc stores addresses as native-endian u32 words; TCP state 0A is LISTEN.
    def binds(table):
        return [cols[1].split(':', 1)[0] for line in table.splitlines()[1:]
                if len(cols := line.split()) > 3 and cols[3] == '0A' and cols[1].endswith(f':{port:04X}')]

    def proc_address(ip):
        address = ipaddress.ip_address(ip).packed
        return ''.join(f'{word:08X}' for word in struct.unpack(f'={len(address) // 4}I', address))

    ipv4, ipv6 = binds(v4), binds(v6)
    check(ipv4 == [proc_address('127.0.0.1')], 'ADB IPv4 listener must bind exactly to 127.0.0.1')
    check(ipv6 in ([], [proc_address('::1')]), 'ADB IPv6 listener is not absent or bound exactly to ::1')
    return 'loopback' if ipv6 else 'no-listener'


def attest_adb_listener():
    try:
        v4 = Path('/proc/net/tcp').read_text()
        v6_path = Path('/proc/net/tcp6')
        try:
            v6 = v6_path.read_text()
        except FileNotFoundError:
            v6 = ''  # An unavailable IPv6 stack cannot have a listener.
        ipv6 = adb_listener_evidence(v4, v6)
    except (OSError, RuntimeError):
        sys.exit(1)  # The shell reports the fixed failure; no raw socket rows.
    print(f'android-infra adb-listener ipv4=loopback ipv6={ipv6}')


def cleanup_owned(namespace):
    check(re.fullmatch(r'ulara-lecture-[0-9]+-[0-9]+-[A-Za-z0-9]+', namespace), 'unexpected cleanup namespace')
    owned = os.stat(f'/run/netns/{namespace}')
    ids = subprocess.check_output([IP, 'netns', 'pids', namespace], timeout=5).split()
    for entry in ids:
        check(entry.isdigit(), 'invalid namespace process identifier')
        try:
            fd = os.pidfd_open(int(entry))
        except ProcessLookupError:
            continue
        try:
            current = os.stat(f'/proc/{int(entry)}/ns/net')
            if os.path.samestat(owned, current):
                signal.pidfd_send_signal(fd, signal.SIGKILL)
        except (ProcessLookupError, FileNotFoundError):
            pass
        finally:
            os.close(fd)


if __name__ == '__main__':
    if sys.argv[1:] == ['--adb-listener']:
        attest_adb_listener()
    elif sys.argv[1:2] == ['--cleanup'] and len(sys.argv) == 3:
        cleanup_owned(sys.argv[2])
    else:
        check(len(sys.argv) == 1, 'unexpected attestation argument')
        main()

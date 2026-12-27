#!/usr/bin/env bash
# Prototype: run only on a disposable GitHub-hosted Linux runner, after bootstrap.
set -euo pipefail
[[ ${GITHUB_ACTIONS:-} == true && ${RUNNER_ENVIRONMENT:-} == github-hosted && ${RUNNER_OS:-} == Linux ]] || {
  printf '%s\n' 'Refusing network namespace setup outside the disposable Linux runner.' >&2; exit 1;
}
[[ ${GITHUB_RUN_ID:-} =~ ^[0-9]+$ && ${GITHUB_RUN_ATTEMPT:-} =~ ^[0-9]+$ && ${GITHUB_SHA:-} =~ ^[0-9a-f]{40}$ && $# -eq 1 ]] || exit 1
mode=$1
case "$mode" in
  preflight) [[ -z ${SOURCE_SHA:-} ]] || exit 1 ;;
  acceptance) [[ ${SOURCE_SHA:-} =~ ^[0-9a-f]{40}$ ]] || exit 1 ;;
  *) exit 1 ;;
esac
[[ $(id -u) -gt 0 && -d ${RUNNER_TEMP:-/nonexistent} && -n ${ANDROID_HOME:-} && -n ${JAVA_HOME:-} ]]
# ADB autostarts only for socket specs it classifies as local. On Linux,
# the literal localhost selects its loopback listener; numeric IPv4 does not.
server=localhost:5037
IP=/usr/sbin/ip
for path in "$IP" /usr/bin/sudo /usr/bin/setpriv /usr/bin/timeout; do [[ -x $path ]] || exit 1; done
private=$(mktemp -d "${RUNNER_TEMP}/lecture-net.XXXXXXXX")
ns="ulara-lecture-${GITHUB_RUN_ID}-${GITHUB_RUN_ATTEMPT}-${private##*.}"
ns_dir="/etc/netns/$ns"
guard_dir="/run/$ns"
proof=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
helper="$proof/loopback-receipt.py"
created_ns=false; created_config=false; created_guard=false
cleanup() {
  status=$?
  trap - EXIT
  if "$created_ns"; then
    # Never touch jobs outside the freshly created, uniquely named namespace.
    # Match namespace inode after opening each pidfd; PID reuse cannot kill a
    # worker outside this runtime. No host-wide process signal or firewall.
    /usr/bin/sudo -n /usr/bin/python3 -I "$guard_dir/loopback-receipt.py" --cleanup "$ns" || status=1
    /usr/bin/sudo -n "$IP" netns delete "$ns" || status=1
  fi
  if "$created_config"; then /usr/bin/sudo -n /usr/bin/rm -rf -- "$ns_dir" || status=1; fi
  if "$created_guard"; then /usr/bin/sudo -n /usr/bin/rm -rf -- "$guard_dir" || status=1; fi
  rm -rf -- "$private"
  exit "$status"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
# ip netns exec bind-mounts the namespace-specific resolver files. Do not point
# at a host resolver service or inherit proxies or action credentials.
printf 'nameserver 127.0.0.1\noptions attempts:1 timeout:1\n' > "$private/resolv.conf"
awk 'BEGIN {replaced=0} /^hosts:/ {print "hosts: files dns"; replaced=1; next} {print} END {if (!replaced) print "hosts: files dns"}' /etc/nsswitch.conf > "$private/nsswitch.conf"
# iproute2 does not guarantee /etc/netns exists on a fresh runner. Open both
# parents without following symlinks, and only create our unique child.
/usr/bin/sudo -n /usr/bin/python3 -I - "$ns" <<'ULARA_NS_CONFIG_PY'
import os
import re
import stat
import sys


def prepare_namespace_config(etc, namespace, owner_uid):
    if not re.fullmatch(r"ulara-lecture-[0-9]+-[0-9]+-[A-Za-z0-9]+", namespace):
        raise ValueError("invalid namespace config name")
    flags = os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW | os.O_CLOEXEC

    def require_trusted(fd, label):
        info = os.fstat(fd)
        if info.st_uid != owner_uid or stat.S_IMODE(info.st_mode) & 0o022:
            raise ValueError(f"{label} must be owner-controlled and not group/other-writable")

    etc_fd = os.open(etc, flags)
    try:
        require_trusted(etc_fd, "/etc")
        try:
            os.mkdir("netns", mode=0o755, dir_fd=etc_fd)
        except FileExistsError:
            pass  # Validate the existing entry rather than changing it.
        netns_fd = os.open("netns", flags, dir_fd=etc_fd)
        try:
            require_trusted(netns_fd, "/etc/netns")
            # No exist_ok: a collision must never acquire or clean up another child.
            os.mkdir(namespace, mode=0o755, dir_fd=netns_fd)
        finally:
            os.close(netns_fd)
    finally:
        os.close(etc_fd)


if __name__ == "__main__":
    try:
        prepare_namespace_config("/etc", sys.argv[1], owner_uid=0)
    except ValueError as error:
        sys.exit(f"Namespace config refused: {error}")
    except OSError as error:
        sys.exit(f"Namespace config could not create a safe unique runner directory (errno {error.errno})")
ULARA_NS_CONFIG_PY
created_config=true
/usr/bin/sudo -n /usr/bin/install -m 0644 "$private/resolv.conf" "$private/nsswitch.conf" "$ns_dir/"
/usr/bin/sudo -n /usr/bin/mkdir -m 0755 "$guard_dir"
created_guard=true
/usr/bin/sudo -n /usr/bin/install -m 0644 "$helper" "$guard_dir/loopback-receipt.py"
/usr/bin/sudo -n "$IP" netns add "$ns"
created_ns=true
/usr/bin/sudo -n "$IP" -n "$ns" link set lo up

# The runtime command must start PostgreSQL, backend, media, the emulator, and
# ADB here, never reuse host processes. Dependency/bootstrap runs outside.
/usr/bin/sudo -n "$IP" netns exec "$ns" /usr/bin/setpriv \
  --reuid="$(id -u)" --regid="$(id -g)" --init-groups --bounding-set=-all --no-new-privs \
  /usr/bin/env -i PATH="$PATH" HOME="$HOME" USER="$(id -un)" \
  JAVA_HOME="$JAVA_HOME" ANDROID_HOME="$ANDROID_HOME" ANDROID_SDK_ROOT="$ANDROID_HOME" \
  ANDROID_AVD_HOME="${ANDROID_AVD_HOME:?the bootstrap must create a private AVD directory}" RUNNER_TEMP="$RUNNER_TEMP" \
  CI=true npm_config_offline=true GITHUB_ACTIONS=true GITHUB_SHA="$GITHUB_SHA" SOURCE_SHA="${SOURCE_SHA:-}" LECTURE_JOURNEY="${LECTURE_JOURNEY:-lecture}" \
  DATABASE_URL=postgresql://ulara@localhost:5433/ulara MAIL_PROVIDER=none STORAGE_DRIVER=local AI_PROVIDER=local \
  ADB_SERVER_SOCKET="tcp:$server" MAESTRO_CLI_NO_ANALYTICS=1 EXPO_NO_TELEMETRY=1 \
  /usr/bin/timeout --kill-after=10s 27m /bin/bash -ec 'python3 "$1"; exec /bin/bash "$2" "$3"' \
    lecture-net "$guard_dir/loopback-receipt.py" "$proof/isolated-runtime.sh" "$mode"

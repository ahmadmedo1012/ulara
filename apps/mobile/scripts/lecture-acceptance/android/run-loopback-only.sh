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
server=127.0.0.1:5037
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
/usr/bin/sudo -n /usr/bin/mkdir "$ns_dir"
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
  CI=true npm_config_offline=true GITHUB_ACTIONS=true GITHUB_SHA="$GITHUB_SHA" SOURCE_SHA="${SOURCE_SHA:-}" \
  DATABASE_URL=postgresql://ulara@localhost:5433/ulara MAIL_PROVIDER=none STORAGE_DRIVER=local AI_PROVIDER=local \
  ADB_SERVER_SOCKET="tcp:$server" MAESTRO_CLI_NO_ANALYTICS=1 EXPO_NO_TELEMETRY=1 \
  /usr/bin/timeout --kill-after=10s 27m /bin/bash -ec 'python3 "$1"; exec /bin/bash "$2" "$3"' \
    lecture-net "$guard_dir/loopback-receipt.py" "$proof/isolated-runtime.sh" "$mode"

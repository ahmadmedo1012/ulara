#!/usr/bin/env bash
# The disposable Postgres for CI jobs, started by hand instead of through
# `services:` so a failed image pull can be retried, from another registry if
# need be: a registry quota (toomanyrequests) does not clear by asking the same
# one again. Every failure still fails the job.
#
# The image is pinned by digest, so each source serves the same bytes or the
# pull fails. It is the official postgres:16 index, identical on all three on
# 2026-12-26. To take a newer 16.x, update DIGEST.
set -euo pipefail

DIGEST=sha256:8c56a5f8982cf54400049fdfa1887ac6c3894f9a3c2e1c96646a69a7b9751084
SOURCES=(
  public.ecr.aws/docker/library/postgres
  mirror.gcr.io/library/postgres
  docker.io/library/postgres
)
NAME=ci-postgres
BACKOFF="${PG_PULL_BACKOFF_SECONDS:-15}"

# Two rounds over the sources, with one pause between the rounds.
IMAGE=
for round in 1 2; do
  for source in "${SOURCES[@]}"; do
    if timeout 120 docker pull "$source@$DIGEST"; then
      IMAGE="$source@$DIGEST"
      break 2
    fi
    echo "::warning::could not pull from $source (round $round)"
  done
  [ "$round" = 1 ] && sleep $((2 * BACKOFF))
done
if [ -z "$IMAGE" ]; then
  echo "::error::could not pull postgres@$DIGEST from any source"
  exit 1
fi

# -h 127.0.0.1: the image's first-boot server listens on the socket only, so a
# socket probe can answer before the real server is up.
docker run -d --name "$NAME" -e POSTGRES_PASSWORD=postgres -p 5432:5432 \
  --health-cmd "pg_isready -h 127.0.0.1 -U postgres" \
  --health-interval 5s --health-timeout 5s --health-retries 10 \
  "$IMAGE"

for _ in $(seq 1 45); do
  status=$(docker inspect -f '{{.State.Health.Status}}' "$NAME")
  [ "$status" = healthy ] && exit 0
  [ "$status" = unhealthy ] && break
  sleep 2
done
echo "::error::the disposable Postgres never became healthy"
docker logs "$NAME" | tail -40
exit 1

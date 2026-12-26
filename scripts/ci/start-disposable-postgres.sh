#!/usr/bin/env bash
# The disposable Postgres for CI jobs, started by hand instead of through
# `services:` because a runner gives a service image pull only its own few
# quick retries, then fails the job at "Initialize containers" before any step
# runs. Here the pull gets five attempts with a growing pause. Every failure
# still fails the job.
set -euo pipefail

# The ECR mirror of the official image: Docker Hub rate-limits runner IPs.
IMAGE=public.ecr.aws/docker/library/postgres:16
NAME=ci-postgres
BACKOFF="${PG_PULL_BACKOFF_SECONDS:-15}"

for attempt in 1 2 3 4 5; do
  docker pull "$IMAGE" && break
  if [ "$attempt" = 5 ]; then
    echo "::error::could not pull $IMAGE after 5 attempts"
    exit 1
  fi
  echo "::warning::pull attempt $attempt failed, retrying"
  sleep $((attempt * BACKOFF))
done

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

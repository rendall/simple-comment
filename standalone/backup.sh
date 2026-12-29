#!/bin/sh
# Run from the project root with the bundled MongoDB and a running app.
set -eu
umask 077
backup=$(mktemp -d -- "${1:-..}/sc-backup.XXXXXXXX")

restart() {
  result=$?
  trap - EXIT
  if [ "$result" -ne 0 ]; then
    echo "Backup failed. Do not use $backup." >&2
  fi
  docker compose up -d --no-build --no-deps --wait --wait-timeout 120 app || {
    restart_result=$?
    echo "App restart failed. Check docker compose ps and app logs." >&2
    if [ "$result" -eq 0 ]; then result=$restart_result; fi
  }
  exit "$result"
}

docker compose stop app
trap restart EXIT
trap 'exit 1' HUP INT TERM
sh standalone/database.sh dump > "$backup/comments.archive.gz"
gzip -t "$backup/comments.archive.gz"
tar -czf "$backup/settings.tar.gz" .env .simple-comment
tar -tzf "$backup/settings.tar.gz" .env .simple-comment/mongo.env \
  .simple-comment/moderation-terms.txt >/dev/null
touch "$backup/COMPLETE"
echo "Backup complete in $backup"

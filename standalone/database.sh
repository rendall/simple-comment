#!/bin/sh
# Bundled MongoDB only. Stop writes before dumping. Restore to a new volume.
set -eu
case "${1:-}" in
  dump)
    if [ -t 1 ]; then echo "Redirect dump output to a private file." >&2; exit 1; fi
    set -- mongodump --db simple-comment
    ;;
  restore)
    if [ -t 0 ]; then echo "Redirect input from a trusted archive." >&2; exit 1; fi
    docker compose exec -T mongo mongosh --quiet simple-comment --eval '
      if (!db.auth("comment", process.env.MONGO_APP_PASSWORD).ok) quit(1)
      if (db.getCollectionNames().length) {
        print("Restore requires an empty database. Use a fresh project and volume.")
        quit(1)
      }' </dev/null
    set -- mongorestore --stopOnError --nsInclude 'simple-comment.*'
    ;;
  *) echo "Use dump or restore." >&2; exit 1 ;;
esac
# Keep the password out of process arguments. Both operations use readWrite.
docker compose exec -T mongo sh -ec '
  file=$(mktemp)
  trap '\''rm -f "$file"'\'' EXIT
  printf "password: \"%s\"\n" "$MONGO_APP_PASSWORD" > "$file"
  "$@" --username comment --authenticationDatabase simple-comment --config "$file" --archive --gzip
' sh "$@"

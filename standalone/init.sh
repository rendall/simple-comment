#!/bin/sh
# Run once from the source root. Never overwrite an existing installation.
set -euC
umask 077
if [ ! -r .env.example ] || [ -e .env ] || [ -e .simple-comment ]; then
  echo 'Run from the project root without an existing .env or .simple-comment. Restore existing settings for an upgrade.' >&2
  exit 1
fi

secret() {
  value=$(od -An -v -N32 -tx1 /dev/urandom | tr -d ' \n')
  [ "${#value}" = 64 ] || exit 1
  printf '%s' "$value"
}

app=$(secret)
root=$(secret)
signing=$(secret)
password=$(secret)
mkdir .simple-comment
{
  printf 'MONGO_INITDB_ROOT_USERNAME=operator\nMONGO_INITDB_ROOT_PASSWORD=%s\n' "$root"
  printf 'MONGO_APP_PASSWORD=%s\n' "$app"
} > .simple-comment/mongo.env
# The container runs as an unprivileged user. Only this file is mounted,
# and the private parent directory on the host remains mode 0700.
printf '# One private word or phrase per line. Recreate the app container after editing.\n' > .simple-comment/moderation-terms.txt
chmod 644 .simple-comment/moderation-terms.txt
{
  cat .env.example
  printf '\n# Installation-specific credentials. Keep these private and stable.\n'
  printf "SIMPLE_COMMENT_MODERATOR_PASSWORD='%s'\n" "$password"
  printf 'JWT_SECRET=%s\n' "$signing"
  printf "DB_CONNECTION_STRING='mongodb://comment:%s@mongo:27017/simple-comment'\n" "$app"
} > .env
echo 'Created .env and .simple-comment/. Set the owner email and review PUBLIC_URL and ALLOW_ORIGIN in .env before starting.'

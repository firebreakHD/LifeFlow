#!/bin/sh
set -eu
umask 077
if [ -f /data/options.json ]; then
  export LIFEFLOW_OPTIONS=/data/options.json
else
  export LIFEFLOW_HOST="${LIFEFLOW_HOST:-0.0.0.0}"
fi
exec /usr/local/bin/node /app/server.js

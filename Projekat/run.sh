#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

if [[ ! -f .env ]]; then
  echo "Missing .env. Copy .env.example to .env and add your OCM API key."
  exit 1
fi

docker compose up -d --wait

if [[ ! -d node_modules ]]; then
  ./bin/npm install
fi

./bin/npm run deploy
./bin/npm run invoke -- syncChargers
./bin/npm run upload
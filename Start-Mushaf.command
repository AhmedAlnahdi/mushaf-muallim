#!/bin/sh
cd "$(dirname "$0")/standalone" || exit 1
npm ci --no-audit --no-fund && npm run deploy
printf '\nPress Enter to close.'
read -r answer

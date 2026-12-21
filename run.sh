#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"
if [ ! -d "node_modules" ]; then
  echo "Installing World Radar dependencies..."
  npm install
fi

if [ ! -d "dist" ]; then
  echo "Building World Radar UI..."
  npm run build
fi

echo "Launching World Radar..."
npm start

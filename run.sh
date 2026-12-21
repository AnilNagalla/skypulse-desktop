#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"
if [ ! -d "node_modules" ]; then
  echo "Installing SkyPulse dependencies..."
  npm install
fi

if [ ! -d "dist" ]; then
  echo "Building SkyPulse UI..."
  npm run build
fi

echo "Launching SkyPulse Desktop..."
npm start

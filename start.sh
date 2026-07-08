#!/usr/bin/env bash
set -e

echo "[1/4] Installing dependencies..."
npm install

echo "[2/4] Setting up database..."
npx prisma generate
npx prisma migrate deploy

echo "[3/4] Building..."
npm run build

echo "[4/4] Starting server..."
exec node_modules/.bin/next start -p "${PORT:-3000}" -H "${HOST:-0.0.0.0}"

#!/usr/bin/env bash
cd "$(dirname "$0")" || exit 1

echo "=================================================="
echo "  Chronicles of Aethervale - Direct Game Launcher"
echo "=================================================="
echo ""

if ! command -v node >/dev/null 2>&1; then
  echo "[ERROR] Node.js is not installed."
  echo "Please install Node.js LTS from https://nodejs.org/ and double-click START-GAME.command again."
  read -r -p "Press Enter to exit..."
  exit 1
fi

if [ ! -d "node_modules" ]; then
  echo "Installing game dependencies for the first time..."
  npm install || npm install --legacy-peer-deps || {
    echo "[ERROR] Failed to install dependencies."
    read -r -p "Press Enter to exit..."
    exit 1
  }
fi

(
  sleep 2
  if command -v open >/dev/null 2>&1; then
    open "http://localhost:3000"
  elif command -v xdg-open >/dev/null 2>&1; then
    xdg-open "http://localhost:3000"
  fi
) &

echo "Starting game at http://localhost:3000 (Keep this window open while playing)"
npm run dev

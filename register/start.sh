#!/usr/bin/env bash
# Start Register v2: backend + frontend dev server

set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"

echo "Starting Register v2..."
echo ""

# Start backend
echo "[1/2] Starting FastAPI backend on :8000..."
cd "$SCRIPT_DIR/server"
pip install -q -r requirements.txt
uvicorn server:app --host 127.0.0.1 --port 8000 &
BACKEND_PID=$!

# Start frontend
echo "[2/2] Starting Vite dev server on :5173..."
cd "$SCRIPT_DIR"
npm run dev &
FRONTEND_PID=$!

echo ""
echo "Register v2 running:"
echo "  Frontend: http://localhost:5173"
echo "  Backend:  http://127.0.0.1:8000"
echo ""
echo "Press Ctrl+C to stop both servers."

trap "kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; exit 0" INT TERM
wait

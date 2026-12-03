#!/bin/bash
lsof -ti :8000 | xargs kill -9 2>/dev/null
lsof -ti :5173 | xargs kill -9 2>/dev/null

echo "Starting Python FAISS + Gemini Backend on :8000..."
./venv/bin/python -m uvicorn api:app --port 8000 &
BACKEND_PID=$!

echo "Starting React Frontend on :5173..."
(cd frontend && npm run dev) &
FRONTEND_PID=$!

trap "kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; exit" INT TERM
wait

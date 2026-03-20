#!/usr/bin/env bash
# FinSentinel — one-command local setup
set -e

echo ""
echo "  ███████╗██╗███╗   ██╗███████╗███████╗███╗   ██╗████████╗██╗███╗   ██╗███████╗██╗     "
echo "  ██╔════╝██║████╗  ██║██╔════╝██╔════╝████╗  ██║╚══██╔══╝██║████╗  ██║██╔════╝██║     "
echo "  █████╗  ██║██╔██╗ ██║███████╗█████╗  ██╔██╗ ██║   ██║   ██║██╔██╗ ██║█████╗  ██║     "
echo "  ██╔══╝  ██║██║╚██╗██║╚════██║██╔══╝  ██║╚██╗██║   ██║   ██║██║╚██╗██║██╔══╝  ██║     "
echo "  ██║     ██║██║ ╚████║███████║███████╗██║ ╚████║   ██║   ██║██║ ╚████║███████╗███████╗"
echo "  ╚═╝     ╚═╝╚═╝  ╚═══╝╚══════╝╚══════╝╚═╝  ╚═══╝   ╚═╝   ╚═╝╚═╝  ╚═══╝╚══════╝╚══════╝"
echo ""
echo "  Financial News Sentiment Classifier | github.com/TIRTH2530/financial-news-sentiment"
echo ""

# Check prerequisites
command -v python3 &>/dev/null || { echo "❌ python3 required"; exit 1; }
command -v node    &>/dev/null || { echo "❌ node required"; exit 1; }

echo "▶  Setting up Python backend..."
cd backend
python3 -m venv venv 2>/dev/null || true
source venv/bin/activate
pip install -q -r requirements.txt
echo "✅ Backend dependencies installed"

echo "▶  Starting FastAPI server on :8000..."
uvicorn main:app --host 0.0.0.0 --port 8000 --reload &
BACKEND_PID=$!
echo "  Backend PID: $BACKEND_PID"

cd ../frontend
echo "▶  Installing frontend dependencies..."
npm install --silent
echo "✅ Frontend dependencies installed"

echo "▶  Starting React dev server on :3000..."
REACT_APP_API_URL=http://localhost:8000 npm start &
FRONTEND_PID=$!

echo ""
echo "  🚀  FinSentinel is running!"
echo "  UI  → http://localhost:3000"
echo "  API → http://localhost:8000"
echo "  Docs→ http://localhost:8000/docs"
echo ""
echo "  Press Ctrl+C to stop both servers"

trap "kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; echo '  Stopped.'" EXIT
wait

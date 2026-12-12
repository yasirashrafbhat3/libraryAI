# Atria Grand LibraryAI — Semantic Book Discovery & RAG System

An end-to-end Retrieval-Augmented Generation (RAG) digital library indexing **1,878 real-world volumes** across Artificial Intelligence, Machine Learning, Computer Science, Mathematics, Physics, Economics, Philosophy, History, and Literature.

## Live Deployment
- **Frontend (Vercel):** https://library-ai-liart.vercel.app
- **Backend API (Render):** https://libraryai-sqct.onrender.com

## Architecture & Tech Stack
- **Vector Retrieval:** FAISS (`IndexFlatIP`) with 384-dimensional normalized n-gram dense embeddings (`src/embeddings.py`, `src/vector_store.py`) and pre-cached indices for sub-second startup.
- **Grounded Generation:** FastAPI (`api.py`) + Google Gemini 2.5 Flash-Lite (`src/rag_engine.py`) with strict catalogue grounding and automatic retrieval fallback.
- **Frontend & Reader UI:** React + Vite (`frontend/src/App.jsx`) featuring live semantic search, subject filtering, book cover previews, an excerpt reader modal, and external Open Library reading links.

## Run Locally
```bash
# Backend
./venv/bin/uvicorn api:app --reload --port 8000

# Frontend
cd frontend && npm install && npm run dev

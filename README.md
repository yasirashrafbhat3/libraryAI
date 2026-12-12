# Atria Grand LibraryAI — Semantic Book Discovery & RAG System

An end-to-end Retrieval-Augmented Generation (RAG) digital library indexing **1,878 real-world volumes** across Artificial Intelligence, Machine Learning, Computer Science, Mathematics, Physics, Economics, Philosophy, History, and Literature.

## Live Deployment
- **Frontend (Vercel):** https://library-ai-liart.vercel.app
- **Backend API (Render):** https://libraryai-sqct.onrender.com

## Architecture & Tech Stack
- **Vector Retrieval:** FAISS (`IndexFlatIP`) with 384-dimensional normalized n-gram dense embeddings (`src/embeddings.py`, `src/vector_store.py`) for sub-second semantic search.
- **Grounded Generation:** FastAPI (`api.py`) + Google Gemini (`src/rag_engine.py`) with strict catalogue grounding to prevent hallucinations.
- **Frontend & Reader UI:** React + Vite (`frontend/src/App.jsx`) featuring live catalogue filtering, cover previews, excerpt reader modal, and external Open Library reading links.

## Run Locally
```bash
# Backend
./venv/bin/uvicorn api:app --reload --port 8000

# Frontend
cd frontend && npm install && npm run dev
EOP

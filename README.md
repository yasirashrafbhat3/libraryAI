# LibraryAI — Semantic Academic Catalogue Assistant

A full-stack **Retrieval-Augmented Generation (RAG)** library assistant powered by **FAISS** cosine similarity search, **Gemini Embeddings (`gemini-embedding-001`)**, **Gemini 3.5 Flash-Lite**, **FastAPI**, and **React + Tailwind CSS**.

## Architecture
1. **Ingestion & Chunking (`src/data_loader.py`, `src/document_processor.py`)**: Cleans catalogue metadata and splits descriptions into overlapping 500-character chunks.
2. **Vector Store (`src/embeddings.py`, `src/vector_store.py`)**: Generates L2-normalized dense embeddings stored in a `SHA-256` disk-cached FAISS `IndexFlatIP` index.
3. **Grounded RAG Engine (`src/rag_engine.py`)**: Enforces a `0.35` cosine similarity guardrail and requires inline `[BK-XXXX]` citations.
4. **Full-Stack Interface (`api.py`, `frontend/`)**: FastAPI backend paired with a dark-mode React + Tailwind UI.

## Quick Start
1. Add `GEMINI_API_KEY=your_key` inside `.env`.
2. Launch both servers: `./start.sh`
3. Run unit tests: `./venv/bin/python -m pytest -v`

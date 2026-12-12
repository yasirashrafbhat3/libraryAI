from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional
import pandas as pd
from src.data_loader import load_and_clean_catalogue
from src.document_processor import prepare_book_documents
from src.embeddings import GeminiEmbedder
from src.vector_store import BookVectorStore
from src.rag_engine import LibraryRAGEngine

app = FastAPI(title="LibraryAI Python RAG API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

raw_df = pd.read_csv("data/sample_books.csv").fillna("")
meta_by_id = {str(r["book_id"]): r.to_dict() for _, r in raw_df.iterrows()}

df = load_and_clean_catalogue("data/sample_books.csv")
docs = prepare_book_documents(df)
embedder = GeminiEmbedder()
store = BookVectorStore()
store.build_or_load(docs, embedder)
rag = LibraryRAGEngine(vector_store=store, embedder=embedder)


class AskRequest(BaseModel):
    query: str
    subject: Optional[str] = "All"
    available_only: bool = False
    top_k: int = 6


def format_book(row_dict: dict) -> dict:
    bid = str(row_dict.get("book_id", "BK-1001"))
    extra = meta_by_id.get(bid, {})
    avail_str = str(row_dict.get("availability", "Available")).strip().lower()
    yr = str(row_dict.get("year", "2020"))
    return {
        "id": bid,
        "title": str(row_dict.get("title", "")),
        "author": str(row_dict.get("author", "")),
        "subject": str(row_dict.get("subject", "General")),
        "year": int(yr) if yr.isdigit() else 2020,
        "available": avail_str == "available",
        "coverUrl": str(extra.get("cover_url", "")),
        "readUrl": str(extra.get("read_url", "")),
        "excerpt": str(extra.get("excerpt", row_dict.get("description", ""))),
        "synopsis": str(row_dict.get("description", "")),
    }


@app.get("/api/books")
def get_books():
    records = [format_book(row.to_dict()) for _, row in df.iterrows()]
    return {"books": records, "total": len(records)}


@app.post("/api/ask")
def ask_rag(req: AskRequest):
    out = rag.ask(req.query, top_k=req.top_k, subject=req.subject)
    sources = out.get("sources", [])
    if req.available_only:
        sources = [s for s in sources if str(s.get("availability", "")).lower() == "available"]

    formatted = []
    for s in sources:
        formatted.append({
            "similarity": float(s.get("similarity_score", 0.0)),
            "book": format_book(s),
        })

    max_sim = formatted[0]["similarity"] if formatted else 0.0
    return {
        "guardrailTriggered": len(formatted) == 0,
        "maxSimilarity": max_sim,
        "results": formatted,
        "markdown": out.get("answer", ""),
        "provider": "FAISS + Gemini RAG",
    }

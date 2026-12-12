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
from src.agent_workflow import LibraryAgentOrchestrator

app = FastAPI(title="LibraryAI Python Agentic RAG API")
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
orchestrator = LibraryAgentOrchestrator(df=df, meta_by_id=meta_by_id, rag_engine=rag)


class AskRequest(BaseModel):
    query: str
    subject: Optional[str] = "All"
    author: Optional[str] = ""
    library_branch: Optional[str] = "All"
    available_only: bool = False
    top_k: int = 8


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
        "libraryBranch": str(extra.get("library_branch") or row_dict.get("library_branch") or "Atria Central Library (Hebbal)"),
        "year": int(yr) if yr.isdigit() else 2020,
        "available": avail_str == "available",
        "coverUrl": str(extra.get("cover_url", "")),
        "readUrl": str(extra.get("read_url", "")),
        "excerpt": str(extra.get("excerpt", row_dict.get("description", ""))),
        "synopsis": str(row_dict.get("description", "")),
    }


@app.get("/api/books")
def get_books(author: Optional[str] = None, subject: Optional[str] = None, library_branch: Optional[str] = None):
    records = [format_book(row.to_dict()) for _, row in df.iterrows()]
    if library_branch and library_branch != "All":
        records = [r for r in records if r["libraryBranch"] == library_branch]
    if subject and subject != "All":
        records = [r for r in records if r["subject"] == subject]
    if author and author.strip():
        q = author.strip().lower()
        records = [r for r in records if q in r["author"].lower()]
    return {"books": records, "total": len(records)}


@app.post("/api/ask")
def ask_rag(req: AskRequest):
    agent_out = orchestrator.run(
        query=req.query,
        subject=req.subject,
        author=req.author,
        library_branch=req.library_branch,
        available_only=req.available_only,
        top_k=req.top_k,
    )
    sources = agent_out.get("sources", [])
    formatted = [
        {
            "similarity": float(s.get("similarity_score", 0.0)),
            "book": format_book(s),
        }
        for s in sources
    ]

    max_sim = formatted[0]["similarity"] if formatted else 0.0
    return {
        "guardrailTriggered": len(formatted) == 0,
        "agentRoute": agent_out.get("route", "semantic_retrieval_tool"),
        "maxSimilarity": max_sim,
        "results": formatted,
        "markdown": agent_out.get("markdown", ""),
        "provider": "Agentic M1/M4 + FAISS + Gemini RAG",
    }

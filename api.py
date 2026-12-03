from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional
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
    top_k: int = 4


@app.get("/api/books")
def get_books():
    records = []
    for _, row in df.iterrows():
        avail_str = str(row.get("availability", "Available")).strip().lower()
        records.append({
            "id": str(row["book_id"]),
            "title": str(row["title"]),
            "author": str(row["author"]),
            "subject": str(row["subject"]),
            "year": int(row["year"]) if str(row.get("year", "")).isdigit() else 2024,
            "available": avail_str == "available",
            "pages": 420,
            "callNumber": f"QA76.{str(row['book_id']).replace('BK-', '')}",
            "isbn": f"978-1-4920-{str(row['book_id']).replace('BK-', '')}-0",
            "keywords": [str(row["subject"]).lower(), "academic", "libraryai"],
            "synopsis": str(row["description"]),
        })
    return {"books": records, "total": len(records)}


@app.post("/api/ask")
def ask_rag(req: AskRequest):
    out = rag.ask(req.query, top_k=req.top_k, subject=req.subject)
    sources = out.get("sources", [])
    if req.available_only:
        sources = [s for s in sources if str(s.get("availability", "")).lower() == "available"]

    formatted = []
    for s in sources:
        avail_str = str(s.get("availability", "Available")).strip().lower()
        formatted.append({
            "similarity": float(s.get("similarity_score", 0.0)),
            "book": {
                "id": str(s["book_id"]),
                "title": str(s["title"]),
                "author": str(s["author"]),
                "subject": str(s["subject"]),
                "year": int(s["year"]) if str(s.get("year", "")).isdigit() else 2024,
                "available": avail_str == "available",
                "pages": 420,
                "callNumber": f"QA76.{str(s['book_id']).replace('BK-', '')}",
                "isbn": f"978-1-4920-{str(s['book_id']).replace('BK-', '')}-0",
                "keywords": [str(s["subject"]).lower(), "faiss", "grounded"],
                "synopsis": str(s["description"]),
            },
        })

    max_sim = formatted[0]["similarity"] if formatted else 0.0
    return {
        "guardrailTriggered": len(formatted) == 0,
        "maxSimilarity": max_sim,
        "results": formatted,
        "markdown": out.get("answer", ""),
        "provider": "Python FAISS + Gemini 3.5 Flash-Lite",
    }

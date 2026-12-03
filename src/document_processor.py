from typing import List, Dict, Any
import pandas as pd


def chunk_text(text: str, max_chars: int = 500, overlap: int = 80) -> List[str]:
    cleaned = text.strip()
    if len(cleaned) <= max_chars:
        return [cleaned]
    chunks = []
    start = 0
    while start < len(cleaned):
        end = start + max_chars
        chunks.append(cleaned[start:end].strip())
        if end >= len(cleaned):
            break
        start = end - overlap
    return chunks


def prepare_book_documents(df: pd.DataFrame, max_chars: int = 500, overlap: int = 80) -> List[Dict[str, Any]]:
    documents: List[Dict[str, Any]] = []
    for _, row in df.iterrows():
        record = row.to_dict()
        desc_chunks = chunk_text(str(record["description"]), max_chars=max_chars, overlap=overlap)
        for idx, chunk in enumerate(desc_chunks):
            searchable_text = (
                f"Title: {record['title']} | "
                f"Author: {record['author']} | "
                f"Subject: {record['subject']} | "
                f"Description: {chunk}"
            )
            documents.append({
                "chunk_id": f"{record['book_id']}_chunk_{idx}",
                "book_id": record["book_id"],
                "text": searchable_text,
                "metadata": record,
            })
    return documents

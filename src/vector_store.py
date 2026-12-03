import hashlib
import json
import os
from typing import List, Dict, Any, Optional
import faiss
import numpy as np


class BookVectorStore:
    def __init__(self, cache_dir: str = "data/processed"):
        self.cache_dir = cache_dir
        os.makedirs(self.cache_dir, exist_ok=True)
        self.index: Optional[faiss.IndexFlatIP] = None
        self.documents: List[Dict[str, Any]] = []

    @staticmethod
    def compute_catalogue_hash(documents: List[Dict[str, Any]]) -> str:
        payload = json.dumps([d["text"] for d in documents], sort_keys=True).encode("utf-8")
        return hashlib.sha256(payload).hexdigest()[:16]

    def _cache_paths(self, catalogue_hash: str) -> tuple[str, str]:
        return (
            os.path.join(self.cache_dir, f"books_{catalogue_hash}.faiss"),
            os.path.join(self.cache_dir, f"books_{catalogue_hash}.json"),
        )

    def build_or_load(self, documents: List[Dict[str, Any]], embedder: Any) -> bool:
        self.documents = documents
        cat_hash = self.compute_catalogue_hash(documents)
        index_path, meta_path = self._cache_paths(cat_hash)

        if os.path.exists(index_path) and os.path.exists(meta_path):
            self.index = faiss.read_index(index_path)
            with open(meta_path, "r", encoding="utf-8") as f:
                self.documents = json.load(f)
            return True

        texts = [doc["text"] for doc in documents]
        vectors = embedder.embed_documents(texts)
        self.index = faiss.IndexFlatIP(vectors.shape[1])
        self.index.add(vectors)

        faiss.write_index(self.index, index_path)
        with open(meta_path, "w", encoding="utf-8") as f:
            json.dump(self.documents, f, ensure_ascii=False, indent=2)
        return False

    def search(
        self,
        query_vector: np.ndarray,
        top_k: int = 5,
        subject: Optional[str] = None,
        author: Optional[str] = None,
        min_score: float = 0.35,
    ) -> List[Dict[str, Any]]:
        if self.index is None or not self.documents:
            return []

        search_k = min(len(self.documents), max(top_k * 5, 25))
        scores, indices = self.index.search(query_vector, search_k)

        seen_books = set()
        results: List[Dict[str, Any]] = []

        for score, idx in zip(scores[0], indices[0]):
            if idx < 0 or idx >= len(self.documents) or float(score) < min_score:
                continue
            meta = self.documents[idx]["metadata"]
            book_id = meta["book_id"]
            if book_id in seen_books:
                continue
            if subject and subject.strip() and subject.strip().lower() != "all":
                if meta["subject"].strip().lower() != subject.strip().lower():
                    continue
            if author and author.strip() and author.strip().lower() != "all":
                if author.strip().lower() not in meta["author"].strip().lower():
                    continue

            seen_books.add(book_id)
            record = dict(meta)
            record["similarity_score"] = round(float(score), 4)
            results.append(record)
            if len(results) >= top_k:
                break
        return results

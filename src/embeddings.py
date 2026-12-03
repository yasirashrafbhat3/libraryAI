import os
import time
from typing import List
import numpy as np
from dotenv import load_dotenv
from google import genai
from google.genai import types

load_dotenv(override=True)
EMBEDDING_MODEL = "gemini-embedding-001"


class EmbeddingError(Exception):
    pass


class GeminiEmbedder:
    def __init__(self, api_key: str | None = None, model: str = EMBEDDING_MODEL):
        key = api_key or os.getenv("GEMINI_API_KEY")
        if not key or not key.strip():
            raise EmbeddingError("GEMINI_API_KEY is missing in .env")
        self.client = genai.Client(api_key=key.strip())
        self.model = model

    @staticmethod
    def _normalize(vectors: np.ndarray) -> np.ndarray:
        norms = np.linalg.norm(vectors, axis=1, keepdims=True)
        norms = np.where(norms == 0, 1.0, norms)
        return (vectors / norms).astype("float32")

    def embed_documents(self, texts: List[str], batch_size: int = 80) -> np.ndarray:
        if not texts:
            return np.empty((0, 0), dtype="float32")
        all_vectors: List[List[float]] = []
        try:
            for i in range(0, len(texts), batch_size):
                if i > 0:
                    print("Pausing 65s for free-tier rate limit...")
                    time.sleep(65)
                batch = texts[i : i + batch_size]
                response = self.client.models.embed_content(
                    model=self.model,
                    contents=batch,
                    config=types.EmbedContentConfig(task_type="RETRIEVAL_DOCUMENT"),
                )
                for emb in response.embeddings:
                    all_vectors.append(emb.values)
        except Exception as exc:
            raise EmbeddingError(f"Document embedding API call failed: {exc}") from exc
        return self._normalize(np.array(all_vectors, dtype="float32"))

    def embed_query(self, query: str) -> np.ndarray:
        if not query or not query.strip():
            raise EmbeddingError("Cannot embed an empty query.")
        try:
            response = self.client.models.embed_content(
                model=self.model,
                contents=query.strip(),
                config=types.EmbedContentConfig(task_type="RETRIEVAL_QUERY"),
            )
            vec = np.array([response.embeddings[0].values], dtype="float32")
            return self._normalize(vec)
        except Exception as exc:
            raise EmbeddingError(f"Query embedding API call failed: {exc}") from exc

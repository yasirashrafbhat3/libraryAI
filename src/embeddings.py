import hashlib
import re
import numpy as np

class EmbeddingError(Exception):
    pass

class GeminiEmbedder:
    """Pure-NumPy dense hashed n-gram embedder (zero external ML deps, zero API limits)."""
    def __init__(self, dim: int = 384):
        self.dim = dim

    def _encode_one(self, text: str) -> np.ndarray:
        vec = np.zeros(self.dim, dtype="float32")
        tokens = re.findall(r"[a-z0-9]+", text.lower())
        bigrams = [f"{tokens[i]}_{tokens[i+1]}" for i in range(len(tokens) - 1)]
        for tok in tokens + bigrams:
            h = int(hashlib.md5(tok.encode("utf-8")).hexdigest(), 16)
            idx = h % self.dim
            vec[idx] += 1.0
        norm = np.linalg.norm(vec)
        if norm > 0:
            vec /= norm
        return vec

    def embed_documents(self, texts: list[str]) -> np.ndarray:
        return np.vstack([self._encode_one(t) for t in texts]).astype("float32")

    def embed_query(self, text: str) -> np.ndarray:
        return self._encode_one(text).reshape(1, -1).astype("float32")

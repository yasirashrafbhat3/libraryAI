import hashlib
import re
import numpy as np

STOPWORDS = {
    "i", "me", "my", "want", "to", "learn", "what", "should", "the", "a", "an",
    "is", "are", "for", "on", "in", "of", "and", "or", "with", "about", "books",
    "book", "recommend", "best", "good", "please", "can", "you", "give", "find"
}

class EmbeddingError(Exception):
    pass

class GeminiEmbedder:
    """Pure-NumPy dense hashed n-gram embedder with stopword filtering."""
    def __init__(self, dim: int = 384):
        self.dim = dim

    def _encode_one(self, text: str) -> np.ndarray:
        vec = np.zeros(self.dim, dtype="float32")
        raw = re.findall(r"[a-z0-9]+", text.lower())
        tokens = [t for t in raw if t not in STOPWORDS] or raw
        bigrams = [f"{tokens[i]}_{tokens[i+1]}" for i in range(len(tokens) - 1)]
        for tok in tokens + bigrams:
            h = int(hashlib.md5(tok.encode("utf-8")).hexdigest(), 16)
            vec[h % self.dim] += 1.0
        norm = np.linalg.norm(vec)
        if norm > 0:
            vec /= norm
        return vec

    def embed_documents(self, texts: list[str]) -> np.ndarray:
        return np.vstack([self._encode_one(t) for t in texts]).astype("float32")

    def embed_query(self, text: str) -> np.ndarray:
        return self._encode_one(text).reshape(1, -1).astype("float32")

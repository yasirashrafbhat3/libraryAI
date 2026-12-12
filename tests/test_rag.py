import numpy as np
from src.data_loader import load_and_clean_catalogue
from src.document_processor import chunk_text, prepare_book_documents
from src.vector_store import BookVectorStore


class DummyEmbedder:
    def embed_documents(self, texts):
        vecs = []
        for t in texts:
            t_low = t.lower()
            v = np.array([
                1.0 if "python" in t_low else 0.1,
                1.0 if "vision" in t_low or "opencv" in t_low else 0.1,
                1.0 if "agent" in t_low or "rag" in t_low else 0.1,
            ], dtype="float32")
            vecs.append(v / np.linalg.norm(v))
        return np.array(vecs, dtype="float32")


def test_chunking_preserves_short_and_splits_long():
    assert chunk_text("Short description.", max_chars=500) == ["Short description."]
    assert len(chunk_text("A" * 1100, max_chars=500, overlap=50)) == 3


def test_vector_store_build_and_search(tmp_path):
    df = load_and_clean_catalogue("data/sample_books.csv").head(20)
    docs = prepare_book_documents(df)
    store = BookVectorStore(cache_dir=str(tmp_path))

    assert store.build_or_load(docs, DummyEmbedder()) is False
    assert store.build_or_load(docs, DummyEmbedder()) is True

    q_vec = np.array([[0.1, 1.0, 0.1]], dtype="float32")
    q_vec = q_vec / np.linalg.norm(q_vec)
    hits = store.search(q_vec, top_k=3, subject="Artificial Intelligence", min_score=0.2)
    assert len(hits) >= 1
    assert all(h["subject"] == "Artificial Intelligence" for h in hits)

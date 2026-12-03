import streamlit as st
from src.data_loader import load_and_clean_catalogue
from src.document_processor import prepare_book_documents
from src.embeddings import GeminiEmbedder
from src.vector_store import BookVectorStore
from src.rag_engine import LibraryRAGEngine

st.set_page_config(page_title="LibraryAI | Semantic Catalogue Assistant", page_icon="📚", layout="wide")

st.html("""
<style>
  .hero-box {
    background: linear-gradient(135deg, #131A26 0%, #1E293B 100%);
    border: 1px solid #334155;
    border-radius: 14px;
    padding: 22px 28px;
    margin-bottom: 18px;
  }
  .hero-title { font-size: 1.85rem; font-weight: 700; color: #F8FAFC; margin: 0; }
  .hero-sub { color: #94A3B8; font-size: 0.98rem; margin-top: 6px; }
  .badge {
    display: inline-block; background: rgba(245, 158, 11, 0.15);
    color: #FBBF24; border: 1px solid rgba(245, 158, 11, 0.4);
    padding: 2px 10px; border-radius: 999px; font-size: 0.78rem; font-weight: 600;
  }
  .answer-card {
    background: #131A26; border-left: 4px solid #F59E0B;
    border-top: 1px solid #1E293B; border-right: 1px solid #1E293B; border-bottom: 1px solid #1E293B;
    border-radius: 10px; padding: 18px 22px; margin: 12px 0 20px 0;
  }
</style>
<div class="hero-box">
  <span class="badge">FAISS COSINE RAG • GEMINI 3.5 FLASH-LITE</span>
  <div class="hero-title">📚 LibraryAI — Intelligent Catalogue Assistant</div>
  <div class="hero-sub">Semantic vector retrieval + strict citation-grounded recommendations across the academic catalogue.</div>
</div>
""")


@st.cache_resource
def init_pipeline():
    df = load_and_clean_catalogue("data/sample_books.csv")
    docs = prepare_book_documents(df)
    embedder = GeminiEmbedder()
    store = BookVectorStore()
    store.build_or_load(docs, embedder)
    rag = LibraryRAGEngine(vector_store=store, embedder=embedder)
    return df, rag


df, rag = init_pipeline()

# Sidebar metrics & quick demo prompts
with st.sidebar:
    st.markdown("### 📊 System Telemetry")
    c1, c2 = st.columns(2)
    c1.metric("Catalogue", f"{len(df)} Books")
    c2.metric("Subjects", f"{df['subject'].nunique()}")
    st.caption("Index: `FAISS IndexFlatIP` (Cached)")
    st.caption("Guardrail: `Cosine >= 0.35`")
    st.divider()
    st.markdown("### ⚡ One-Click Demo Queries")
    demos = [
        "Beginner Python books for data cleaning",
        "Building autonomous AI agents with tools",
        "Computer vision and OpenCV projects",
        "Italian pasta cooking recipes (Guardrail test)",
    ]
    for d in demos:
        if st.button(d, use_container_width=True):
            st.session_state["preset_query"] = d

tab_ai, tab_browse = st.tabs(["🤖 Ask the AI Librarian (RAG)", "🔎 Structured Catalogue Explorer"])

with tab_ai:
    col1, col2, col3 = st.columns([3, 1.2, 0.8])
    with col1:
        default_q = st.session_state.get("preset_query", "")
        query = st.text_input("Ask a question or describe what you want to read:", value=default_q, placeholder="e.g., Beginner Python books for cleaning messy datasets")
    with col2:
        subjects = ["All"] + sorted(df["subject"].dropna().unique().tolist())
        selected_subject = st.selectbox("Subject Filter", subjects)
    with col3:
        top_k = st.selectbox("Top-K", [3, 4, 5], index=1)

    if st.button("✨ Search & Generate Answer", type="primary") and query.strip():
        with st.status("Running RAG Retrieval Pipeline...", expanded=False) as status:
            st.write("1. Embedding query with `gemini-embedding-001`...")
            st.write("2. Searching FAISS cosine similarity index...")
            result = rag.ask(query, top_k=top_k, subject=selected_subject)
            st.write("3. Synthesizing grounded response with citations...")
            status.update(label="Grounded Response Ready", state="complete")

        st.markdown("#### Grounded Librarian Recommendation")
        st.markdown(f'<div class="answer-card">{result["answer"]}</div>', unsafe_allow_html=True)

        if result["sources"]:
            st.markdown("#### 📑 Retrieved Evidence & Similarity Scores")
            cols = st.columns(2)
            for idx, src in enumerate(result["sources"]):
                with cols[idx % 2]:
                    avail = src.get("availability", "Unknown")
                    icon = "🟢" if str(avail).lower() == "available" else "🔴"
                    with st.expander(f"{icon} [{src['book_id']}] {src['title']} — Match: {int(src['similarity_score']*100)}%", expanded=True):
                        st.caption(f"**Author:** {src['author']} | **Subject:** {src['subject']} | **Status:** {avail}")
                        st.progress(min(max(float(src["similarity_score"]), 0.0), 1.0))
                        st.write(src["description"])

with tab_browse:
    b1, b2 = st.columns([3, 1])
    with b1:
        search_term = st.text_input("Keyword / Title / Author filter")
    with b2:
        subj_filter = st.selectbox("Subject", ["All"] + sorted(df["subject"].dropna().unique().tolist()), key="browse_subj")

    filtered = df.copy()
    if subj_filter != "All":
        filtered = filtered[filtered["subject"] == subj_filter]
    if search_term.strip():
        q_low = search_term.strip().lower()
        mask = (
            filtered["title"].str.lower().str.contains(q_low, na=False)
            | filtered["author"].str.lower().str.contains(q_low, na=False)
            | filtered["description"].str.lower().str.contains(q_low, na=False)
        )
        filtered = filtered[mask]
    st.caption(f"Showing {len(filtered)} of {len(df)} records")
    st.dataframe(filtered, use_container_width=True, hide_index=True)

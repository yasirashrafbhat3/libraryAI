# BEAIB515 – Agentic AI Mini Project Submission Pack
**Student:** Yasir Ashraf Bhat | **USN:** 1AT24AI119 | **Institution:** Atria Institute of Technology  
**Allocated Topic (Sl. No. 55):** Library Book Discovery Agent – RAG Knowledge Assistant

---

## 1. Project Proposal Summary
- **Title:** Atria Grand LibraryAI – Agentic Book Discovery & RAG Knowledge Assistant
- **Problem Statement:** Traditional library search engines rely on brittle exact-keyword matching and fail on natural-language student queries, while standalone LLMs hallucinate fake book titles, authors, and shelf availability.
- **Aim:** Design and deploy an individual, grounded Agentic AI library assistant over a structured CSV catalogue of 3,300+ engineering, VTU/Atria syllabus, and Agentic AI volumes.
- **Objectives:**
  1. Ingest, clean, and chunk a public non-sensitive book catalogue (`data/sample_books.csv`).
  2. Build a 384-dimensional FAISS dense vector index for semantic retrieval (Module 3).
  3. Implement M1 tool-use (`structured_lookup_tool` & `semantic_retrieval_tool`) and M4 specialist roles (`CatalogRetrieverSpecialist` & `LibrarianAdvisorSpecialist`).
  4. Enforce zero-hallucination citations (`[BK-XXXX]`), exact CSV availability status, and *"Why it matches"* explanations.
  5. Validate behavior through automated `pytest` test cases and deploy full-stack (FastAPI on Render + React/Vite on Vercel).

---

## 2. System Architecture & Data Flow (M1, M3, M4, M5)
    User Query + Filters (Subject, Author, Available Only)
            |
            v
    [M1/M4] CatalogRetrieverSpecialist (src/agent_workflow.py)
       |-- Tool 1: structured_lookup_tool()  --> Exact Pandas CSV filter (Book ID / Author / Subject)
       |-- Tool 2: semantic_retrieval_tool() --> 384-d Embeddings + FAISS IndexFlatIP Top-K Search
            |
            v
    [M4] LibrarianAdvisorSpecialist (src/agent_workflow.py + src/rag_engine.py)
       --> Gemini 2.5 Flash-Lite Grounded Synthesis + Exact CSV Availability + "Why it matches"
            |
            v
    React Editorial Reader UI (Clickable [BK-XXXX] Citations, Saved Shelf, Two-Pane Reader Modal)

---

## 3. Documented Test Cases (`tests/test_rubric.py`)
| Test ID | Scenario | Input | Expected Behavior | Status |
| :--- | :--- | :--- | :--- | :--- |
| **TC-01** | Catalogue Ingestion | `GET /api/books` | Loads 3,300+ normalized records without null fields | PASS |
| **TC-02** | Semantic RAG + Explanation | `query="Agentic AI multi agent systems"` | Returns ranked books with `[BK-XXXX]` & *"Why it matches"* | PASS |
| **TC-03** | M1 Structured Lookup Tool | `query="BK-1001"` | Routes to `structured_lookup_tool` and returns exact `BK-1001` | PASS |
| **TC-04** | Author + Availability Filter | `query="algorithms", author="Cormen", available_only=True` | Returns only Cormen books with `available == True` | PASS |
| **TC-05** | Guardrail / Empty Match | `author="NonExistentAuthorXYZ123"` | Triggers guardrail cleanly with zero invented books | PASS |

---

## 4. Key Limitations & Future Scope
1. **Static CSV Snapshot:** Availability (`Available` / `Checked Out`) reflects the ingested CSV state rather than a live Koha/RFID circulation database.
2. **Cold-Start Latency:** Free-tier cloud hosting (Render) incurs a ~20–30 second spin-up delay after inactivity, mitigated via pre-cached `.faiss` index artifacts in `data/processed/`.
3. **Chapter-Level Granularity:** Retrieval operates over bibliographic descriptions and Chapter 1 highlights rather than full multi-hundred-page PDF textbook bodies.

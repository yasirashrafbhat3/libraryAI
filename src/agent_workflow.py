import re
from typing import Any, Dict, List, Optional
import pandas as pd


class LibraryTools:
    """M1 Tool-Use Layer: Exposes deterministic structured lookup and semantic retrieval tools."""

    def __init__(self, df: pd.DataFrame, meta_by_id: Dict[str, dict], rag_engine: Any):
        self.df = df
        self.meta_by_id = meta_by_id
        self.rag = rag_engine

    def _attach_branch(self, record: Dict[str, Any]) -> Dict[str, Any]:
        bid = str(record.get("book_id", ""))
        extra = self.meta_by_id.get(bid, {})
        record["library_branch"] = extra.get("library_branch") or record.get("library_branch") or "Atria Central Library (Hebbal)"
        return record

    def structured_lookup_tool(
        self,
        book_id: Optional[str] = None,
        author: Optional[str] = None,
        subject: Optional[str] = None,
        library_branch: Optional[str] = None,
        available_only: bool = False,
        limit: int = 8,
    ) -> List[Dict[str, Any]]:
        """Exact metadata lookup on the CSV catalogue by Book ID, Author, Subject, Library Branch, and Availability."""
        subset = self.df.copy()

        if book_id:
            clean_id = book_id.strip().upper()
            subset = subset[subset["book_id"].astype(str).str.upper() == clean_id]

        if author and author.strip():
            q_author = author.strip().lower()
            subset = subset[subset["author"].astype(str).str.lower().str.contains(q_author, regex=False)]

        if subject and subject != "All":
            subset = subset[subset["subject"].astype(str) == subject]

        if available_only:
            subset = subset[subset["availability"].astype(str).str.strip().str.lower() == "available"]

        results = []
        for _, row in subset.iterrows():
            record = self._attach_branch(row.to_dict())
            if library_branch and library_branch != "All" and record["library_branch"] != library_branch:
                continue
            record["similarity_score"] = 1.0
            record["retrieval_tool"] = "structured_lookup_tool"
            results.append(record)
            if len(results) >= limit:
                break
        return results

    def semantic_retrieval_tool(
        self,
        query: str,
        top_k: int = 8,
        subject: Optional[str] = "All",
        author: Optional[str] = None,
        library_branch: Optional[str] = "All",
        available_only: bool = False,
    ) -> Dict[str, Any]:
        """Dense FAISS semantic retrieval over chunked book representations."""
        needs_post_filter = bool(author or available_only or (library_branch and library_branch != "All"))
        fetch_k = top_k * 5 if needs_post_filter else top_k
        out = self.rag.ask(query, top_k=fetch_k, subject=subject)
        sources = [self._attach_branch(s) for s in out.get("sources", [])]

        if library_branch and library_branch != "All":
            sources = [s for s in sources if s.get("library_branch") == library_branch]

        if author and author.strip():
            q_author = author.strip().lower()
            sources = [s for s in sources if q_author in str(s.get("author", "")).lower()]

        if available_only:
            sources = [s for s in sources if str(s.get("availability", "")).strip().lower() == "available"]

        for s in sources:
            s["retrieval_tool"] = "semantic_retrieval_tool"

        return {
            "sources": sources[:top_k],
            "raw_answer": out.get("answer", ""),
        }


class CatalogRetrieverSpecialist:
    """M4 Specialist Role 1: Selects and invokes structured vs. semantic tools based on user intent."""

    def __init__(self, tools: LibraryTools):
        self.tools = tools

    def retrieve(
        self,
        query: str,
        subject: Optional[str] = "All",
        author: Optional[str] = None,
        library_branch: Optional[str] = "All",
        available_only: bool = False,
        top_k: int = 8,
    ) -> Dict[str, Any]:
        id_match = re.search(r"\b(BK-\d+)\b", query.strip(), re.IGNORECASE)

        if id_match:
            bid = id_match.group(1).upper()
            records = self.tools.structured_lookup_tool(
                book_id=bid,
                author=author,
                subject=subject,
                library_branch=library_branch,
                available_only=available_only,
                limit=top_k,
            )
            return {
                "route": "structured_lookup_tool (exact book_id)",
                "sources": records,
                "raw_answer": "",
            }

        if not query.strip() and (author or (subject and subject != "All") or (library_branch and library_branch != "All")):
            records = self.tools.structured_lookup_tool(
                author=author,
                subject=subject,
                library_branch=library_branch,
                available_only=available_only,
                limit=top_k,
            )
            return {
                "route": "structured_lookup_tool (metadata filter)",
                "sources": records,
                "raw_answer": "",
            }

        sem_out = self.tools.semantic_retrieval_tool(
            query=query,
            top_k=top_k,
            subject=subject,
            author=author,
            library_branch=library_branch,
            available_only=available_only,
        )
        return {
            "route": "semantic_retrieval_tool (FAISS dense search)",
            "sources": sem_out["sources"],
            "raw_answer": sem_out["raw_answer"],
        }


class LibrarianAdvisorSpecialist:
    """M4 Specialist Role 2: Enforces zero-hallucination availability & explains why each book matches."""

    def synthesize(self, query: str, retrieval_bundle: Dict[str, Any]) -> str:
        sources = retrieval_bundle.get("sources", [])
        route = retrieval_bundle.get("route", "semantic_retrieval_tool")
        base_answer = (retrieval_bundle.get("raw_answer") or "").strip()

        if not sources:
            return (
                f"No matching volumes were found in the verified CSV catalogue for \"{query}\" "
                f"under the active library/subject filters. Try switching to 'All Libraries' or broadening your search."
            )

        lines = []
        if base_answer and "structured_lookup" not in route:
            lines.append(base_answer)
            lines.append("\n**Verified Catalogue Matches & Library Availability:**")
        else:
            lines.append(f"**Verified Catalogue Results (`{route}`):**")

        for s in sources[:5]:
            bid = s.get("book_id", "BK-0000")
            title = s.get("title", "Untitled")
            author = s.get("author", "Unknown Author")
            branch = s.get("library_branch", "Atria Central Library (Hebbal)")
            avail = s.get("availability", "Available")
            desc = str(s.get("description", "")).strip()
            snippet = desc[:140] + ("..." if len(desc) > 140 else "")
            lines.append(
                f"• [{bid}] **{title}** by {author} — 📍 *{branch}* (**{avail}**). "
                f"*Why it matches:* {snippet}"
            )

        return "\n".join(lines)


class LibraryAgentOrchestrator:
    """Coordinates M1 Tool-Use and M4 Multi-Agent Specialist Roles."""

    def __init__(self, df: pd.DataFrame, meta_by_id: Dict[str, dict], rag_engine: Any):
        self.tools = LibraryTools(df=df, meta_by_id=meta_by_id, rag_engine=rag_engine)
        self.retriever_agent = CatalogRetrieverSpecialist(self.tools)
        self.advisor_agent = LibrarianAdvisorSpecialist()

    def run(
        self,
        query: str,
        subject: Optional[str] = "All",
        author: Optional[str] = None,
        library_branch: Optional[str] = "All",
        available_only: bool = False,
        top_k: int = 8,
    ) -> Dict[str, Any]:
        bundle = self.retriever_agent.retrieve(
            query=query,
            subject=subject,
            author=author,
            library_branch=library_branch,
            available_only=available_only,
            top_k=top_k,
        )
        markdown = self.advisor_agent.synthesize(query=query, retrieval_bundle=bundle)
        return {
            "route": bundle["route"],
            "sources": bundle["sources"],
            "markdown": markdown,
        }

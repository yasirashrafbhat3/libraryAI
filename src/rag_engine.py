import os
from typing import Dict, Any, Optional
from dotenv import load_dotenv
from google import genai
from google.genai import types

load_dotenv(override=True)
GENERATION_MODEL = "gemini-2.5-flash-lite"


class LibraryRAGEngine:
    def __init__(self, vector_store: Any, embedder: Any, model: str = GENERATION_MODEL):
        key = os.getenv("GEMINI_API_KEY", "").strip()
        self.client = genai.Client(api_key=key) if key else None
        self.vector_store = vector_store
        self.embedder = embedder
        self.model = model

    def ask(
        self,
        question: str,
        top_k: int = 6,
        subject: Optional[str] = None,
        author: Optional[str] = None,
    ) -> Dict[str, Any]:
        query_vec = self.embedder.embed_query(question)
        retrieved = self.vector_store.search(
            query_vec, top_k=top_k, subject=subject, author=author, min_score=0.08
        )

        if not retrieved:
            retrieved = self.vector_store.search(
                query_vec, top_k=top_k, subject=subject, author=author, min_score=0.0
            )

        if not retrieved:
            return {
                "answer": "No volumes matched that subject filter. Try switching to 'All' subjects.",
                "sources": [],
            }

        top_score = retrieved[0].get("similarity_score", 0.0)
        low_confidence = top_score < 0.25

        context_blocks = [
            f"[{b['book_id']}] Title: {b['title']} | Author: {b['author']} | "
            f"Subject: {b['subject']} | Availability: {b.get('availability', 'Unknown')} | "
            f"Description: {b['description']}"
            for b in retrieved
        ]
        context_text = "\n".join(context_blocks)

        system_prompt = (
            "You are a helpful academic library assistant. Answer ONLY using the provided "
            "library catalogue records. Cite every book using its exact ID like [BK-1001]. "
            "If the user's exact requested title is not in the catalogue, politely note that and "
            "recommend the closest related volumes from the context instead."
        )
        user_prompt = f"Catalogue Context:\n{context_text}\n\nPatron Question: {question}"

        try:
            if not self.client:
                raise RuntimeError("Missing GEMINI_API_KEY")
            response = self.client.models.generate_content(
                model=self.model,
                contents=user_prompt,
                config=types.GenerateContentConfig(
                    system_instruction=system_prompt,
                    temperature=0.2,
                ),
            )
            answer_text = response.text
        except Exception:
            prefix = (
                f"Exact title wasn't found in the archive, so here are the closest related books for \"{question}\":\n\n"
                if low_confidence
                else f"Here are the top matching volumes from the catalogue for \"{question}\":\n\n"
            )
            lines = [prefix] + [
                f"• [{b['book_id']}] {b['title']} by {b['author']} ({b['subject']}) — {b['description']}"
                for b in retrieved[:5]
            ]
            answer_text = "\n".join(lines)

        return {"answer": answer_text, "sources": retrieved}

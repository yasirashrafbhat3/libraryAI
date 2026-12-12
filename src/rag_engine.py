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
        top_k: int = 4,
        subject: Optional[str] = None,
        author: Optional[str] = None,
    ) -> Dict[str, Any]:
        query_vec = self.embedder.embed_query(question)
        retrieved = self.vector_store.search(
            query_vec, top_k=top_k, subject=subject, author=author
        )

        if not retrieved:
            return {
                "answer": "I could not find any matching books in the library catalogue for your query.",
                "sources": [],
            }

        context_blocks = []
        for b in retrieved:
            context_blocks.append(
                f"[{b['book_id']}] Title: {b['title']} | Author: {b['author']} | "
                f"Subject: {b['subject']} | Availability: {b.get('availability', 'Unknown')} | "
                f"Description: {b['description']}"
            )
        context_text = "\n".join(context_blocks)

        system_prompt = (
            "You are a helpful academic library assistant. Answer ONLY using the provided "
            "library catalogue records. Cite every book you mention using its exact ID like [BK-1001]. "
            "Do not invent books or details not present in the context."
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
            lines = [f"Here are the top matching volumes from the catalogue for \"{question}\":\n"]
            for b in retrieved[:5]:
                lines.append(f"• [{b['book_id']}] {b['title']} by {b['author']} ({b['subject']}) — {b['description']}")
            answer_text = "\n".join(lines)

        return {
            "answer": answer_text,
            "sources": retrieved,
        }

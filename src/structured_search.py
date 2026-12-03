from typing import Optional, List, Dict, Any
import pandas as pd


def search_catalogue_structured(
    df: pd.DataFrame,
    title_query: Optional[str] = None,
    author: Optional[str] = None,
    subject: Optional[str] = None,
    min_year: Optional[int] = None,
    max_year: Optional[int] = None,
    limit: int = 10,
) -> List[Dict[str, Any]]:
    """
    Performs case-insensitive structured filtering on the book catalogue.
    """
    filtered = df.copy()

    if title_query and title_query.strip():
        q = title_query.strip().lower()
        filtered = filtered[filtered["title"].str.lower().str.contains(q, regex=False)]

    if author and author.strip() and author.strip().lower() != "all":
        a = author.strip().lower()
        filtered = filtered[filtered["author"].str.lower().str.contains(a, regex=False)]

    if subject and subject.strip() and subject.strip().lower() != "all":
        s = subject.strip().lower()
        filtered = filtered[filtered["subject"].str.lower() == s]

    if min_year is not None:
        filtered = filtered[filtered["publication_year"].notna() & (filtered["publication_year"] >= min_year)]

    if max_year is not None:
        filtered = filtered[filtered["publication_year"].notna() & (filtered["publication_year"] <= max_year)]

    return filtered.head(limit).to_dict(orient="records")


def get_book_by_id(df: pd.DataFrame, book_id: str) -> Optional[Dict[str, Any]]:
    """Retrieves a single book record by its exact book_id (case-insensitive)."""
    if not book_id or not book_id.strip():
        return None
    target = book_id.strip().lower()
    matches = df[df["book_id"].str.lower() == target]
    if matches.empty:
        return None
    return matches.iloc[0].to_dict()


def get_unique_subjects(df: pd.DataFrame) -> List[str]:
    """Returns a sorted list of unique subjects in the catalogue."""
    return sorted(df["subject"].dropna().unique().tolist())


def get_unique_authors(df: pd.DataFrame) -> List[str]:
    """Returns a sorted list of unique authors in the catalogue."""
    return sorted(df["author"].dropna().unique().tolist())

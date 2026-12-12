import pytest
import pandas as pd
from src.data_loader import load_and_clean_catalogue
from src.agent_workflow import LibraryTools


def test_load_sample_catalogue():
    df = load_and_clean_catalogue("data/sample_books.csv")
    assert len(df) >= 3400


def test_missing_required_column_raises_error(tmp_path):
    bad_csv = tmp_path / "bad.csv"
    bad_csv.write_text("book_id,title\nBK-1,Only Title\n")
    with pytest.raises(Exception):
        load_and_clean_catalogue(str(bad_csv))


def test_structured_filters():
    df = load_and_clean_catalogue("data/sample_books.csv")
    tools = LibraryTools(df=df, meta_by_id={}, rag_engine=None)
    results = tools.structured_lookup_tool(author="Pascal Bornet", subject="Agentic AI")
    assert len(results) >= 1


def test_get_book_by_id():
    df = load_and_clean_catalogue("data/sample_books.csv")
    tools = LibraryTools(df=df, meta_by_id={}, rag_engine=None)
    results = tools.structured_lookup_tool(book_id="bk-1001")
    assert len(results) == 1
    assert results[0]["book_id"] == "BK-1001"

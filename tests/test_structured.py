import io
import pytest
from src.data_loader import load_and_clean_catalogue, CatalogueValidationError
from src.structured_search import search_catalogue_structured, get_book_by_id


def test_load_sample_catalogue():
    df = load_and_clean_catalogue("data/sample_books.csv")
    assert len(df) == 250
    assert "Not specified in catalogue" in df["availability"].values


def test_missing_required_column_raises_error():
    bad_csv = io.StringIO("book_id,title\nBK-001,Test Book\n")
    with pytest.raises(CatalogueValidationError):
        load_and_clean_catalogue(bad_csv)


def test_structured_filters():
    df = load_and_clean_catalogue("data/sample_books.csv")
    results = search_catalogue_structured(df, author="Eric Matthes", subject="Programming")
    assert len(results) == 1
    assert results[0]["title"] == "Python Crash Course"


def test_get_book_by_id():
    df = load_and_clean_catalogue("data/sample_books.csv")
    book = get_book_by_id(df, "bk-0008")
    assert book is not None
    assert book["title"] == "Building AI Agents with LLMs"
    assert book["availability"] == "Not specified in catalogue"

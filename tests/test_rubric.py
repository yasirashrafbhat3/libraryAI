from fastapi.testclient import TestClient
from api import app

client = TestClient(app)


def test_tc1_catalogue_loaded():
    res = client.get("/api/books")
    assert res.status_code == 200
    data = res.json()
    assert data["total"] >= 2300


def test_tc2_semantic_rag_query_with_why_explanation():
    res = client.post("/api/ask", json={"query": "Agentic AI multi agent systems", "top_k": 5})
    assert res.status_code == 200
    data = res.json()
    assert len(data["results"]) > 0
    assert "Why it matches:" in data["markdown"]
    assert "BK-" in data["markdown"]


def test_tc3_structured_lookup_by_book_id():
    res = client.post("/api/ask", json={"query": "BK-1001"})
    assert res.status_code == 200
    data = res.json()
    assert "structured_lookup_tool" in data["agentRoute"]
    assert len(data["results"]) == 1
    assert data["results"][0]["book"]["id"] == "BK-1001"


def test_tc4_author_and_availability_filters():
    res = client.post(
        "/api/ask",
        json={"query": "algorithms", "author": "Cormen", "available_only": True, "top_k": 5},
    )
    assert res.status_code == 200
    data = res.json()
    for item in data["results"]:
        assert "cormen" in item["book"]["author"].lower()
        assert item["book"]["available"] is True


def test_tc5_out_of_catalogue_guardrail():
    res = client.post(
        "/api/ask",
        json={"query": "quantum teleportation recipes", "author": "NonExistentAuthorXYZ123"},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["guardrailTriggered"] is True
    assert "No matching volumes were found" in data["markdown"]

import React, { useState, useEffect, useMemo } from "react";

const API_BASE =
  window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1"
    ? "http://127.0.0.1:8000"
    : "https://libraryai-sqct.onrender.com"\;

export default function App() {
  const [books, setBooks] = useState([]);
  const [connected, setConnected] = useState(false);
  const [loadingBooks, setLoadingBooks] = useState(true);

  const [query, setQuery] = useState("");
  const [subject, setSubject] = useState("All");
  const [availableOnly, setAvailableOnly] = useState(false);

  const [asking, setAsking] = useState(false);
  const [aiAnswer, setAiAnswer] = useState("");
  const [aiResults, setAiResults] = useState(null);
  const [selectedBook, setSelectedBook] = useState(null);

  useEffect(() => {
    let active = true;
    async function loadCatalogue() {
      try {
        const res = await fetch(`${API_BASE}/api/books`);
        if (!res.ok) throw new Error("Failed");
        const data = await res.json();
        if (active && Array.isArray(data.books)) {
          setBooks(data.books);
          setConnected(true);
        }
      } catch {
        if (active) setConnected(false);
      } finally {
        if (active) setLoadingBooks(false);
      }
    }
    loadCatalogue();
    return () => {
      active = false;
    };
  }, []);

  const subjects = useMemo(() => {
    const unique = Array.from(new Set(books.map((b) => b.subject).filter(Boolean)));
    return ["All", ...unique];
  }, [books]);

  const displayedBooks = useMemo(() => {
    if (aiResults) return aiResults.map((r) => ({ ...r.book, similarity: r.similarity }));
    return books
      .filter((b) => (subject === "All" ? true : b.subject === subject))
      .filter((b) => (availableOnly ? b.available : true))
      .filter((b) =>
        !query.trim()
          ? true
          : `${b.title} ${b.author} ${b.subject}`.toLowerCase().includes(query.toLowerCase())
      )
      .slice(0, 60);
  }, [books, aiResults, subject, availableOnly, query]);

  async function handleAsk(e) {
    e.preventDefault();
    if (!query.trim()) {
      setAiResults(null);
      setAiAnswer("");
      return;
    }
    setAsking(true);
    setAiAnswer("");
    try {
      const res = await fetch(`${API_BASE}/api/ask`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: query.trim(),
          subject,
          available_only: availableOnly,
          top_k: 8,
        }),
      });
      const data = await res.json();
      setAiAnswer(data.markdown || "");
      setAiResults(data.results || []);
      setConnected(true);
    } catch {
      setAiAnswer("Could not reach the library server. Please wait 30 seconds if it is waking up, then try again.");
    } finally {
      setAsking(false);
    }
  }

  function clearSearch() {
    setQuery("");
    setAiResults(null);
    setAiAnswer("");
  }

  return (
    <div style={{ minHeight: "100vh", background: "#FAF7F2", color: "#1F1B16", fontFamily: "Georgia, serif" }}>
      {/* Top Header */}
      <header
        style={{
          background: "#1C1917",
          color: "#FAF7F2",
          padding: "18px 32px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          borderBottom: "3px solid #B48A3E",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <span style={{ fontSize: "26px" }}>🏛️</span>
          <div>
            <h1 style={{ margin: 0, fontSize: "22px", letterSpacing: "0.5px", fontWeight: 700 }}>
              Atria Grand LibraryAI
            </h1>
            <p style={{ margin: 0, fontSize: "12px", color: "#D6C7B2", fontFamily: "system-ui, sans-serif" }}>
              {books.length > 0 ? `${books.length.toLocaleString()} Indexed Volumes` : "Academic & Classic Archive"}
            </p>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            background: "#292524",
            padding: "6px 14px",
            borderRadius: "999px",
            fontSize: "13px",
            fontFamily: "system-ui, sans-serif",
          }}
        >
          <span
            style={{
              width: "9px",
              height: "9px",
              borderRadius: "50%",
              background: connected ? "#22C55E" : "#F59E0B",
            }}
          />
          <span>{connected ? "Connected" : loadingBooks ? "Waking Server..." : "Offline"}</span>
        </div>
      </header>

      {/* Hero Search Section */}
      <section
        style={{
          maxWidth: "920px",
          margin: "0 auto",
          padding: "40px 20px 24px",
          textAlign: "center",
        }}
      >
        <h2 style={{ fontSize: "34px", margin: "0 0 10px", fontWeight: 700, color: "#1C1917" }}>
          Ask the Library Catalogue
        </h2>
        <p style={{ margin: "0 0 24px", color: "#57534E", fontSize: "16px", fontFamily: "system-ui, sans-serif" }}>
          Search across {books.length || "1,878"} real books, read key excerpts, and get AI-grounded recommendations.
        </p>

        <form onSubmit={handleAsk} style={{ display: "flex", gap: "10px", maxWidth: "740px", margin: "0 auto" }}>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ask anything... e.g., 'Best books on machine learning' or 'Physics classics'"
            style={{
              flex: 1,
              padding: "14px 18px",
              fontSize: "16px",
              borderRadius: "10px",
              border: "1px solid #D6CEC2",
              background: "#FFFFFF",
              fontFamily: "system-ui, sans-serif",
              outline: "none",
            }}
          />
          <button
            type="submit"
            disabled={asking}
            style={{
              padding: "14px 24px",
              fontSize: "15px",
              fontWeight: 600,
              borderRadius: "10px",
              border: "none",
              background: "#1C1917",
              color: "#FAF7F2",
              cursor: "pointer",
              fontFamily: "system-ui, sans-serif",
            }}
          >
            {asking ? "Searching..." : "Ask AI"}
          </button>
          {aiResults && (
            <button
              type="button"
              onClick={clearSearch}
              style={{
                padding: "14px 16px",
                fontSize: "14px",
                borderRadius: "10px",
                border: "1px solid #D6CEC2",
                background: "#EFECE6",
                color: "#1C1917",
                cursor: "pointer",
                fontFamily: "system-ui, sans-serif",
              }}
            >
              Reset
            </button>
          )}
        </form>

        {/* Subject Pills */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "center",
            gap: "8px",
            marginTop: "20px",
            fontFamily: "system-ui, sans-serif",
          }}
        >
          {subjects.map((sub) => (
            <button
              key={sub}
              onClick={() => {
                setSubject(sub);
                setAiResults(null);
                setAiAnswer("");
              }}
              style={{
                padding: "6px 14px",
                borderRadius: "999px",
                border: subject === sub ? "1px solid #1C1917" : "1px solid #D6CEC2",
                background: subject === sub ? "#1C1917" : "#FFFFFF",
                color: subject === sub ? "#FAF7F2" : "#44403C",
                fontSize: "13px",
                cursor: "pointer",
              }}
            >
              {sub}
            </button>
          ))}
          <label
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              fontSize: "13px",
              color: "#44403C",
              marginLeft: "8px",
              cursor: "pointer",
            }}
          >
            <input
              type="checkbox"
              checked={availableOnly}
              onChange={(e) => setAvailableOnly(e.target.checked)}
            />
            Available Only
          </label>
        </div>
      </section>

      {/* AI Librarian Answer Box */}
      {aiAnswer && (
        <section style={{ maxWidth: "920px", margin: "0 auto 28px", padding: "0 20px" }}>
          <div
            style={{
              background: "#FFFFFF",
              borderLeft: "4px solid #B48A3E",
              borderRadius: "10px",
              padding: "20px 24px",
              boxShadow: "0 4px 16px rgba(0,0,0,0.05)",
              fontFamily: "system-ui, sans-serif",
              lineHeight: 1.6,
            }}
          >
            <div style={{ fontSize: "12px", fontWeight: 700, color: "#B48A3E", textTransform: "uppercase", marginBottom: "6px" }}>
              Librarian Recommendation
            </div>
            <div style={{ whiteSpace: "pre-wrap", fontSize: "15px", color: "#292524" }}>{aiAnswer}</div>
          </div>
        </section>
      )}

      {/* Book Grid */}
      <main style={{ maxWidth: "1160px", margin: "0 auto", padding: "10px 20px 60px" }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "18px",
            fontFamily: "system-ui, sans-serif",
            color: "#57534E",
            fontSize: "14px",
          }}
        >
          <span>
            {aiResults
              ? `Top ${displayedBooks.length} matching books`
              : `Showing ${displayedBooks.length} books in ${subject}`}
          </span>
          <span>Click any book to read highlights & open volume</span>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))",
            gap: "20px",
          }}
        >
          {displayedBooks.map((book) => (
            <div
              key={book.id}
              onClick={() => setSelectedBook(book)}
              style={{
                background: "#FFFFFF",
                border: "1px solid #E7E0D4",
                borderRadius: "12px",
                padding: "16px",
                cursor: "pointer",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                boxShadow: "0 2px 8px rgba(0,0,0,0.03)",
              }}
            >
              <div>
                <div
                  style={{
                    height: "180px",
                    background: "#EFECE6",
                    borderRadius: "8px",
                    marginBottom: "12px",
                    overflow: "hidden",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {book.coverUrl ? (
                    <img
                      src={book.coverUrl}
                      alt={book.title}
                      style={{ width: "100%", height: "100%", objectFit: "cover" }}
                      onError={(e) => {
                        e.currentTarget.style.display = "none";
                      }}
                    />
                  ) : (
                    <div style={{ padding: "16px", textAlign: "center", color: "#78716C", fontSize: "14px" }}>
                      📖 {book.subject}
                    </div>
                  )}
                </div>

                <div
                  style={{
                    fontSize: "11px",
                    fontFamily: "system-ui, sans-serif",
                    color: "#B48A3E",
                    fontWeight: 700,
                    textTransform: "uppercase",
                    marginBottom: "4px",
                  }}
                >
                  {book.subject} • {book.year}
                </div>

                <h3 style={{ margin: "0 0 6px", fontSize: "17px", lineHeight: 1.3, color: "#1C1917" }}>
                  {book.title}
                </h3>

                <p style={{ margin: "0 0 12px", fontSize: "13px", color: "#57534E", fontFamily: "system-ui, sans-serif" }}>
                  by {book.author}
                </p>
              </div>

              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  paddingTop: "10px",
                  borderTop: "1px solid #F5F2EC",
                  fontFamily: "system-ui, sans-serif",
                  fontSize: "12px",
                }}
              >
                <span style={{ color: book.available ? "#15803D" : "#B45309", fontWeight: 600 }}>
                  {book.available ? "● Available" : "● Checked Out"}
                </span>
                <span style={{ color: "#1C1917", fontWeight: 600 }}>Read Preview →</span>
              </div>
            </div>
          ))}
        </div>
      </main>

      {/* Book Reader Modal */}
      {selectedBook && (
        <div
          onClick={() => setSelectedBook(null)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(28, 25, 23, 0.65)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "20px",
            zIndex: 50,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: "#FAF7F2",
              maxWidth: "680px",
              width: "100%",
              borderRadius: "14px",
              padding: "28px",
              maxHeight: "88vh",
              overflowY: "auto",
              border: "1px solid #D6CEC2",
              boxShadow: "0 20px 50px rgba(0,0,0,0.25)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "16px" }}>
              <div>
                <span
                  style={{
                    fontSize: "12px",
                    fontFamily: "system-ui, sans-serif",
                    color: "#B48A3E",
                    fontWeight: 700,
                    textTransform: "uppercase",
                  }}
                >
                  {selectedBook.id} • {selectedBook.subject} ({selectedBook.year})
                </span>
                <h2 style={{ margin: "6px 0", fontSize: "26px", color: "#1C1917" }}>{selectedBook.title}</h2>
                <p style={{ margin: 0, color: "#57534E", fontFamily: "system-ui, sans-serif", fontSize: "15px" }}>
                  Author: <strong>{selectedBook.author}</strong>
                </p>
              </div>
              <button
                onClick={() => setSelectedBook(null)}
                style={{
                  background: "#EFECE6",
                  border: "none",
                  borderRadius: "8px",
                  padding: "8px 12px",
                  cursor: "pointer",
                  fontWeight: 700,
                }}
              >
                ✕
              </button>
            </div>

            <div
              style={{
                marginTop: "20px",
                background: "#FFFFFF",
                border: "1px solid #E7E0D4",
                borderRadius: "10px",
                padding: "18px",
                fontFamily: "Georgia, serif",
                lineHeight: 1.7,
                fontSize: "15px",
                color: "#292524",
              }}
            >
              <div
                style={{
                  fontSize: "12px",
                  fontFamily: "system-ui, sans-serif",
                  fontWeight: 700,
                  color: "#78716C",
                  textTransform: "uppercase",
                  marginBottom: "8px",
                }}
              >
                Top Excerpt & Summary
              </div>
              <p style={{ margin: "0 0 12px" }}>{selectedBook.excerpt || selectedBook.synopsis}</p>
              <p style={{ margin: 0, color: "#57534E", fontSize: "14px" }}>{selectedBook.synopsis}</p>
            </div>

            <div
              style={{
                marginTop: "22px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                fontFamily: "system-ui, sans-serif",
              }}
            >
              <span style={{ fontSize: "13px", color: selectedBook.available ? "#15803D" : "#B45309", fontWeight: 600 }}>
                Status: {selectedBook.available ? "Available in Archive" : "Checked Out (Digital Preview Open)"}
              </span>

              {selectedBook.readUrl && (
                <a
                  href={selectedBook.readUrl}
                  target="_blank"
                  rel="noreferrer"
                  style={{
                    background: "#1C1917",
                    color: "#FAF7F2",
                    padding: "12px 20px",
                    borderRadius: "10px",
                    textDecoration: "none",
                    fontWeight: 600,
                    fontSize: "14px",
                  }}
                >
                  Open & Read Full Book ↗
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

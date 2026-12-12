import React, { useState, useEffect, useMemo } from "react";

const API_BASE =
  window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1"
    ? "http://127.0.0.1:8000"
    : "https://libraryai-sqct.onrender.com";

const QUICK_PROMPTS = [
  "Agentic AI & multi-agent systems",
  "Atria Sem 3 Data Structures & ML",
  "Atomic Habits & behavior change",
  "Quantum computing & physics",
  "Algorithms by Cormen",
];

const ATRIA_HUB = {
  id: "Atria Central Library (Hebbal)",
  name: "Atria Institute of Technology — Central Library & Information Centre",
  shortName: "Atria Central Library",
  location: "Adjacent Bangalore Baptist Hospital, Hebbal, Bengaluru – 560024",
  timings: "Mon–Sat: 8:00 AM – 8:00 PM (KOHA OPAC & VTU Consortium)",
  totalHoldings: "51,662+ Campus Volumes • VTU & Autonomous Curriculum",
  logoUrl: "https://atria.edu.in/_next/static/media/Atria-logo.257bk30d0n2ky.png",
  badgeText: "AIT",
  accent: "#B48A3E",
  description:
    "Primary campus archive featuring VTU & Atria Autonomous textbooks across AI & ML, CSE, ISE, ECE, Mechanical, Civil, MBA, MCA, and Agentic AI research.",
};

const NEARBY_HUBS = [
  {
    id: "J.R.D. Tata Memorial Library (IISc Bengaluru)",
    name: "J.R.D. Tata Memorial Library",
    org: "Indian Institute of Science (IISc)",
    distance: "4.2 km from Atria Hebbal",
    area: "CV Raman Road, Bengaluru",
    logoUrl: "https://library.iisc.ac.in/sites/default/files/IISc-jrdtml-logo_blue1.png",
    badgeText: "IISc",
    accent: "#1D4ED8",
    specialty: "Quantum Science, AI Research & Aerospace",
  },
  {
    id: "City Central Library (Malleshwaram North Zone)",
    name: "City Central Library (North Zone)",
    org: "Dept. of Public Libraries, Karnataka",
    distance: "5.1 km from Atria Hebbal",
    area: "8th Cross, Sampige Rd, Malleshwaram",
    logoUrl: "",
    badgeText: "CCL",
    accent: "#15803D",
    specialty: "Programming, Electronics & Exam Prep",
  },
  {
    id: "State Central Library (Cubbon Park)",
    name: "State Central Library",
    org: "Sheshadri Iyer Memorial Hall",
    distance: "7.8 km from Atria Hebbal",
    area: "Cubbon Park, Bengaluru",
    logoUrl: "https://imgstaticcontent.lbb.in/lbbnew/wp-content/uploads/sites/2/2017/08/04211207/StateCentralLibrary.jpg",
    badgeText: "SCL",
    accent: "#B91C1C",
    specialty: "Heritage Archive, History & Classics",
  },
  {
    id: "British Council Library (Bengaluru)",
    name: "British Council Library",
    org: "British Council Cultural Centre",
    distance: "8.2 km from Atria Hebbal",
    area: "Kasturba Road, Bengaluru",
    logoUrl: "",
    badgeText: "BCL",
    accent: "#4338CA",
    specialty: "Leadership, Strategy & Personal Growth",
  },
];

function LibraryLogo({ logoUrl, badgeText, accent, size = 48, wide = false }) {
  const [imgFailed, setImgFailed] = useState(false);

  if (logoUrl && !imgFailed) {
    return (
      <div
        style={{
          height: `${size}px`,
          width: wide ? "148px" : `${size}px`,
          borderRadius: "10px",
          background: "#FFFFFF",
          border: "1px solid #E7E0D4",
          padding: "5px 8px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
          flexShrink: 0,
        }}
      >
        <img
          src={logoUrl}
          alt={badgeText}
          onError={() => setImgFailed(true)}
          style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }}
        />
      </div>
    );
  }

  return (
    <div
      style={{
        height: `${size}px`,
        width: `${size}px`,
        borderRadius: "10px",
        background: accent,
        color: "#FFFFFF",
        fontWeight: 800,
        fontSize: "14px",
        letterSpacing: "0.5px",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
        boxShadow: "0 4px 10px rgba(0,0,0,0.12)",
      }}
    >
      {badgeText}
    </div>
  );
}

export default function App() {
  const [books, setBooks] = useState([]);
  const [connected, setConnected] = useState(false);
  const [loadingBooks, setLoadingBooks] = useState(true);

  const [query, setQuery] = useState("");
  const [selectedBranch, setSelectedBranch] = useState("All");
  const [subject, setSubject] = useState("All");
  const [authorFilter, setAuthorFilter] = useState("");
  const [availableOnly, setAvailableOnly] = useState(false);
  const [sortBy, setSortBy] = useState("featured");
  const [visibleLimit, setVisibleLimit] = useState(48);

  const [asking, setAsking] = useState(false);
  const [aiAnswer, setAiAnswer] = useState("");
  const [aiResults, setAiResults] = useState(null);
  const [agentRoute, setAgentRoute] = useState("");
  const [selectedBook, setSelectedBook] = useState(null);

  const [savedIds, setSavedIds] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("libraryai_saved") || "[]");
    } catch {
      return [];
    }
  });
  const [showSavedDrawer, setShowSavedDrawer] = useState(false);

  useEffect(() => {
    localStorage.setItem("libraryai_saved", JSON.stringify(savedIds));
  }, [savedIds]);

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

  const branchCounts = useMemo(() => {
    const counts = { All: books.length };
    books.forEach((b) => {
      const br = b.libraryBranch || ATRIA_HUB.id;
      counts[br] = (counts[br] || 0) + 1;
    });
    return counts;
  }, [books]);

  const booksById = useMemo(() => {
    const map = {};
    books.forEach((b) => {
      map[b.id] = b;
    });
    return map;
  }, [books]);

  const subjects = useMemo(() => {
    const scoped =
      selectedBranch === "All"
        ? books
        : books.filter((b) => b.libraryBranch === selectedBranch);
    const unique = Array.from(new Set(scoped.map((b) => b.subject).filter(Boolean)));
    return ["All", ...unique];
  }, [books, selectedBranch]);

  const filteredCatalogue = useMemo(() => {
    if (aiResults) {
      return aiResults.map((r) => ({ ...r.book, similarity: r.similarity }));
    }
    const list = books
      .filter((b) => (selectedBranch === "All" ? true : b.libraryBranch === selectedBranch))
      .filter((b) => (subject === "All" ? true : b.subject === subject))
      .filter((b) =>
        !authorFilter.trim()
          ? true
          : b.author.toLowerCase().includes(authorFilter.trim().toLowerCase())
      )
      .filter((b) => (availableOnly ? b.available : true))
      .filter((b) =>
        !query.trim()
          ? true
          : `${b.title} ${b.author} ${b.subject} ${b.libraryBranch || ""} ${b.synopsis || ""}`
              .toLowerCase()
              .includes(query.toLowerCase())
      );

    if (sortBy === "title") return [...list].sort((a, b) => a.title.localeCompare(b.title));
    if (sortBy === "year_desc") return [...list].sort((a, b) => (Number(b.year) || 0) - (Number(a.year) || 0));
    return list;
  }, [books, aiResults, selectedBranch, subject, authorFilter, availableOnly, query, sortBy]);

  const displayedBooks = useMemo(() => {
    if (aiResults) return filteredCatalogue;
    return filteredCatalogue.slice(0, visibleLimit);
  }, [filteredCatalogue, aiResults, visibleLimit]);

  const savedBooks = useMemo(() => savedIds.map((id) => booksById[id]).filter(Boolean), [savedIds, booksById]);

  const topSimilarity = useMemo(() => {
    if (!aiResults || aiResults.length === 0) return null;
    return Math.max(...aiResults.map((r) => Number(r.similarity) || 0));
  }, [aiResults]);

  function toggleSave(e, bookId) {
    e.stopPropagation();
    setSavedIds((prev) => (prev.includes(bookId) ? prev.filter((id) => id !== bookId) : [...prev, bookId]));
  }

  function selectBranch(branchId) {
    setSelectedBranch((prev) => (prev === branchId ? "All" : branchId));
    setSubject("All");
    setAiResults(null);
    setAiAnswer("");
    setVisibleLimit(48);
  }

  async function runSearch(searchQuery) {
    const clean = searchQuery.trim();
    if (!clean) {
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
          query: clean,
          subject,
          author: authorFilter,
          library_branch: selectedBranch,
          available_only: availableOnly,
          top_k: 8,
        }),
      });
      const data = await res.json();
      setAiAnswer(data.markdown || "");
      setAiResults(data.results || []);
      setAgentRoute(data.agentRoute || "");
      setConnected(true);
    } catch {
      setAiAnswer("Could not reach the library server. Please wait ~30 seconds if Render is waking up, then try again.");
    } finally {
      setAsking(false);
    }
  }

  function handleAsk(e) {
    e.preventDefault();
    runSearch(query);
  }

  function clearSearch() {
    setQuery("");
    setAuthorFilter("");
    setSelectedBranch("All");
    setSubject("All");
    setAiResults(null);
    setAiAnswer("");
    setAgentRoute("");
    setVisibleLimit(48);
  }

  function renderInteractiveAnswer(text) {
    const parts = text.split(/(\[BK-\d+\])/g);
    return parts.map((part, idx) => {
      const match = part.match(/^\[(BK-\d+)\]$/);
      if (match) {
        const id = match[1];
        const found = booksById[id] || aiResults?.find((r) => r.book?.id === id)?.book;
        return (
          <button
            key={idx}
            type="button"
            onClick={() => found && setSelectedBook(found)}
            title={found ? `Open "${found.title}"` : id}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "4px",
              background: "#FDF6E7",
              color: "#9A6B16",
              border: "1px solid #E5C886",
              borderRadius: "6px",
              padding: "1px 7px",
              margin: "0 2px",
              fontSize: "13px",
              fontWeight: 700,
              cursor: found ? "pointer" : "default",
              fontFamily: "inherit",
            }}
          >
            📖 {id}
          </button>
        );
      }
      return <span key={idx}>{part}</span>;
    });
  }

  return (
    <div style={{ minHeight: "100vh", background: "#F8F5EF", color: "#1C1917" }}>
      {/* Editorial Top Bar */}
      <header
        style={{
          position: "sticky",
          top: 0,
          zIndex: 30,
          background: "rgba(24, 21, 18, 0.97)",
          backdropFilter: "blur(10px)",
          color: "#FAF7F2",
          padding: "12px 28px",
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "12px",
          borderBottom: "2px solid #C8A252",
        }}
      >
        <div
          onClick={clearSearch}
          style={{ display: "flex", alignItems: "center", gap: "14px", cursor: "pointer" }}
        >
          <LibraryLogo logoUrl={ATRIA_HUB.logoUrl} badgeText="AIT" accent="#C8A252" size={42} wide />
          <div>
            <h1
              style={{
                margin: 0,
                fontSize: "20px",
                fontFamily: "'Playfair Display', Georgia, serif",
                letterSpacing: "0.3px",
                fontWeight: 700,
              }}
            >
              Atria Grand LibraryAI Network
            </h1>
            <p style={{ margin: 0, fontSize: "12px", color: "#D6C7B2" }}>
              {books.length > 0
                ? `${books.length.toLocaleString()} Indexed Volumes • Atria Hebbal + 4 Bengaluru Libraries`
                : "Atria Institute of Technology & Partner Libraries"}
            </p>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <button
            type="button"
            onClick={() => setShowSavedDrawer(true)}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              background: "#292524",
              color: "#FAF7F2",
              border: "1px solid #44403C",
              padding: "7px 14px",
              borderRadius: "999px",
              fontSize: "13px",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            <span>🔖 Saved Shelf</span>
            <span
              style={{
                background: "#C8A252",
                color: "#1C1917",
                borderRadius: "999px",
                padding: "1px 8px",
                fontSize: "12px",
                fontWeight: 700,
              }}
            >
              {savedIds.length}
            </span>
          </button>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              background: "#292524",
              padding: "7px 14px",
              borderRadius: "999px",
              fontSize: "13px",
              border: "1px solid #3A3532",
            }}
          >
            <span
              style={{
                width: "8px",
                height: "8px",
                borderRadius: "50%",
                background: connected ? "#22C55E" : "#F59E0B",
                boxShadow: connected ? "0 0 8px #22C55E" : "none",
              }}
            />
            <span>{connected ? "Archive Live" : loadingBooks ? "Waking Server..." : "Offline"}</span>
          </div>
        </div>
      </header>

      {/* Hero Search Section */}
      <section
        style={{
          background: "linear-gradient(180deg, #EFEAE0 0%, #F8F5EF 100%)",
          borderBottom: "1px solid #E7E0D4",
          padding: "36px 20px 28px",
          textAlign: "center",
        }}
      >
        <div style={{ maxWidth: "1020px", margin: "0 auto" }}>
          <div
            style={{
              display: "inline-block",
              fontSize: "11px",
              fontWeight: 700,
              letterSpacing: "1.4px",
              textTransform: "uppercase",
              color: "#9A6B16",
              background: "#FDF6E7",
              border: "1px solid #E8CFA0",
              padding: "4px 12px",
              borderRadius: "999px",
              marginBottom: "12px",
            }}
          >
            M1 Tool-Using Agent • M4 Specialist Roles • FAISS Semantic Search
          </div>

          <h2
            style={{
              fontFamily: "'Playfair Display', Georgia, serif",
              fontSize: "38px",
              margin: "0 0 10px",
              fontWeight: 700,
              color: "#181512",
              lineHeight: 1.15,
            }}
          >
            Discover Books Across Atria & Bengaluru Libraries
          </h2>
          <p style={{ margin: "0 auto 22px", maxWidth: "680px", color: "#57534E", fontSize: "15px", lineHeight: 1.5 }}>
            Search across <strong>{books.length ? books.length.toLocaleString() : "3,900+"}</strong> indexed volumes spanning Atria Institute of Technology (Hebbal), IISc JRD Tata Library, Cubbon Park State Library, Malleshwaram, and British Council Bengaluru.
          </p>

          <form
            onSubmit={handleAsk}
            style={{
              display: "flex",
              gap: "10px",
              maxWidth: "800px",
              margin: "0 auto",
              background: "#FFFFFF",
              padding: "8px",
              borderRadius: "14px",
              border: "1px solid #D6CEC2",
              boxShadow: "0 10px 30px rgba(28, 25, 23, 0.06)",
            }}
          >
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ask anything... e.g., 'Agentic AI', 'Atria Sem 3 ML', or lookup ID 'BK-1001'"
              style={{
                flex: 1,
                padding: "12px 16px",
                fontSize: "15px",
                border: "none",
                background: "transparent",
                outline: "none",
                color: "#1C1917",
              }}
            />
            {(aiResults || selectedBranch !== "All" || authorFilter) && (
              <button
                type="button"
                onClick={clearSearch}
                style={{
                  padding: "10px 16px",
                  fontSize: "13px",
                  fontWeight: 600,
                  borderRadius: "10px",
                  border: "1px solid #E7E0D4",
                  background: "#F5F2EC",
                  color: "#44403C",
                  cursor: "pointer",
                }}
              >
                Reset All
              </button>
            )}
            <button
              type="submit"
              disabled={asking}
              style={{
                padding: "12px 26px",
                fontSize: "15px",
                fontWeight: 600,
                borderRadius: "10px",
                border: "none",
                background: "#181512",
                color: "#FAF7F2",
                cursor: "pointer",
                boxShadow: "0 4px 12px rgba(24,21,18,0.2)",
              }}
            >
              {asking ? "Agent Searching..." : "Ask Librarian ✨"}
            </button>
          </form>

          {/* Curated Quick Prompts */}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "center",
              alignItems: "center",
              gap: "8px",
              marginTop: "14px",
            }}
          >
            <span style={{ fontSize: "12px", color: "#78716C", fontWeight: 600 }}>Try asking:</span>
            {QUICK_PROMPTS.map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => {
                  setQuery(sample);
                  runSearch(sample);
                }}
                style={{
                  background: "rgba(255,255,255,0.8)",
                  border: "1px solid #DFD7C8",
                  borderRadius: "999px",
                  padding: "4px 12px",
                  fontSize: "12px",
                  color: "#44403C",
                  cursor: "pointer",
                }}
              >
                “{sample}”
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Dedicated Atria Library + Nearby Bengaluru Libraries Hub */}
      <section style={{ maxWidth: "1240px", margin: "28px auto 8px", padding: "0 20px" }}>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "baseline",
            gap: "10px",
            marginBottom: "14px",
          }}
        >
          <div>
            <span style={{ fontSize: "11px", fontWeight: 700, color: "#9A6B16", textTransform: "uppercase", letterSpacing: "1px" }}>
              Institutional & City-Wide Network
            </span>
            <h3 style={{ margin: "2px 0 0", fontFamily: "'Playfair Display', Georgia, serif", fontSize: "24px", color: "#181512" }}>
              Atria Central Library & Nearby Bengaluru Libraries
            </h3>
          </div>
          <span style={{ fontSize: "13px", color: "#57534E" }}>
            Click any library card to filter its real available holdings
          </span>
        </div>

        {/* Flagship Atria Institute of Technology Library Card */}
        <div
          onClick={() => selectBranch(ATRIA_HUB.id)}
          style={{
            background: selectedBranch === ATRIA_HUB.id ? "#FDF6E7" : "#FFFFFF",
            border: selectedBranch === ATRIA_HUB.id ? "2px solid #B48A3E" : "1px solid #E2D9C8",
            borderRadius: "16px",
            padding: "20px 24px",
            marginBottom: "16px",
            cursor: "pointer",
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "18px",
            boxShadow: "0 8px 24px rgba(28, 25, 23, 0.05)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "18px", flex: 1, minWidth: "280px" }}>
            <LibraryLogo logoUrl={ATRIA_HUB.logoUrl} badgeText="AIT" accent="#B48A3E" size={62} wide />
            <div>
              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
                <span
                  style={{
                    fontSize: "11px",
                    fontWeight: 700,
                    background: "#181512",
                    color: "#F6D58E",
                    padding: "2px 9px",
                    borderRadius: "999px",
                  }}
                >
                  HOME CAMPUS ARCHIVE
                </span>
                <span style={{ fontSize: "12px", color: "#78716C", fontWeight: 600 }}>
                  📍 {ATRIA_HUB.location}
                </span>
              </div>
              <h4 style={{ margin: "2px 0 5px", fontFamily: "'Playfair Display', Georgia, serif", fontSize: "20px", color: "#181512" }}>
                {ATRIA_HUB.name}
              </h4>
              <p style={{ margin: 0, fontSize: "13px", color: "#57534E", lineHeight: 1.5 }}>
                {ATRIA_HUB.description}
              </p>
              <div style={{ marginTop: "6px", fontSize: "12px", color: "#78716C" }}>
                🕒 {ATRIA_HUB.timings} • 📚 {ATRIA_HUB.totalHoldings}
              </div>
            </div>
          </div>

          <div style={{ textAlign: "right", minWidth: "165px" }}>
            <div style={{ fontSize: "22px", fontWeight: 800, color: "#181512" }}>
              {(branchCounts[ATRIA_HUB.id] || 0).toLocaleString()}
            </div>
            <div style={{ fontSize: "12px", color: "#78716C", marginBottom: "8px" }}>Indexed Digital Records</div>
            <span
              style={{
                display: "inline-block",
                padding: "7px 14px",
                borderRadius: "999px",
                fontSize: "12px",
                fontWeight: 700,
                background: selectedBranch === ATRIA_HUB.id ? "#B48A3E" : "#181512",
                color: "#FFFFFF",
              }}
            >
              {selectedBranch === ATRIA_HUB.id ? "✓ Viewing Atria Shelf" : "Filter Atria Books →"}
            </span>
          </div>
        </div>

        {/* 4 Nearby Bengaluru Libraries Grid */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(265px, 1fr))",
            gap: "14px",
          }}
        >
          {NEARBY_HUBS.map((hub) => {
            const active = selectedBranch === hub.id;
            const count = branchCounts[hub.id] || 0;
            return (
              <div
                key={hub.id}
                onClick={() => selectBranch(hub.id)}
                className="book-card"
                style={{
                  background: active ? "#FDF6E7" : "#FFFFFF",
                  border: active ? `2px solid ${hub.accent}` : "1px solid #E7E0D4",
                  borderRadius: "14px",
                  padding: "16px",
                  cursor: "pointer",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  gap: "12px",
                }}
              >
                <div style={{ display: "flex", alignItems: "flex-start", gap: "12px" }}>
                  <LibraryLogo logoUrl={hub.logoUrl} badgeText={hub.badgeText} accent={hub.accent} size={46} />
                  <div>
                    <div style={{ fontSize: "11px", fontWeight: 700, color: hub.accent }}>
                      📍 {hub.distance}
                    </div>
                    <h4 style={{ margin: "2px 0", fontSize: "15px", fontWeight: 700, color: "#181512" }}>
                      {hub.name}
                    </h4>
                    <div style={{ fontSize: "12px", color: "#57534E" }}>{hub.org}</div>
                  </div>
                </div>

                <div style={{ fontSize: "12px", color: "#78716C", lineHeight: 1.4 }}>
                  <strong>Focus:</strong> {hub.specialty}
                  <br />
                  <span>{hub.area}</span>
                </div>

                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    paddingTop: "8px",
                    borderTop: "1px solid #F3EFE6",
                    fontSize: "12px",
                  }}
                >
                  <span style={{ fontWeight: 700, color: "#181512" }}>{count.toLocaleString()} volumes</span>
                  <span style={{ fontWeight: 700, color: active ? hub.accent : "#57534E" }}>
                    {active ? "✓ Selected" : "Browse Shelf →"}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Subject Pills */}
      <section style={{ maxWidth: "1240px", margin: "20px auto 0", padding: "0 20px" }}>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "8px",
          }}
        >
          {subjects.map((sub) => {
            const active = subject === sub;
            return (
              <button
                key={sub}
                className="pill-btn"
                onClick={() => {
                  setSubject(sub);
                  setAiResults(null);
                  setAiAnswer("");
                  setVisibleLimit(48);
                }}
                style={{
                  padding: "6px 14px",
                  borderRadius: "999px",
                  border: active ? "1px solid #181512" : "1px solid #D6CEC2",
                  background: active ? "#181512" : "#FFFFFF",
                  color: active ? "#FAF7F2" : "#44403C",
                  fontSize: "12px",
                  fontWeight: active ? 600 : 500,
                  cursor: "pointer",
                }}
              >
                {sub}
              </button>
            );
          })}
        </div>
      </section>

      {/* AI Librarian Answer Box */}
      {aiAnswer && (
        <section style={{ maxWidth: "1240px", margin: "22px auto 4px", padding: "0 20px" }}>
          <div
            style={{
              background: "#FFFFFF",
              border: "1px solid #E5DEC9",
              borderLeft: "5px solid #C8A252",
              borderRadius: "14px",
              padding: "22px 26px",
              boxShadow: "0 12px 32px rgba(28, 25, 23, 0.06)",
              lineHeight: 1.7,
            }}
          >
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "10px",
                marginBottom: "12px",
                paddingBottom: "10px",
                borderBottom: "1px solid #F3EFE6",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <span style={{ fontSize: "16px" }}>📜</span>
                <span style={{ fontSize: "12px", fontWeight: 700, color: "#9A6B16", textTransform: "uppercase", letterSpacing: "0.8px" }}>
                  Grounded Librarian Recommendation {agentRoute ? `• ${agentRoute}` : ""}
                </span>
              </div>

              {topSimilarity !== null && (
                <span
                  style={{
                    fontSize: "12px",
                    fontWeight: 600,
                    padding: "3px 10px",
                    borderRadius: "999px",
                    background: topSimilarity >= 0.25 ? "#ECFDF5" : "#FFFBEB",
                    color: topSimilarity >= 0.25 ? "#15803D" : "#B45309",
                    border: `1px solid ${topSimilarity >= 0.25 ? "#A7F3D0" : "#FDE68A"}`,
                  }}
                >
                  {topSimilarity >= 0.25
                    ? `✓ High Semantic Match (${Math.round(topSimilarity * 100)}%)`
                    : "Closest Related Archive Suggestions"}
                </span>
              )}
            </div>

            <div style={{ whiteSpace: "pre-wrap", fontSize: "15px", color: "#292524" }}>
              {renderInteractiveAnswer(aiAnswer)}
            </div>
          </div>
        </section>
      )}

      {/* Book Grid */}
      <main style={{ maxWidth: "1240px", margin: "0 auto", padding: "20px 20px 72px" }}>
        {/* Filter & Sort Toolbar */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "12px",
            marginBottom: "20px",
            padding: "12px 16px",
            background: "#FFFFFF",
            border: "1px solid #E7E0D4",
            borderRadius: "12px",
            fontSize: "13px",
            color: "#57534E",
          }}
        >
          <div>
            {aiResults ? (
              <span>
                Showing <strong>{displayedBooks.length}</strong> agent-ranked volumes for “<strong>{query}</strong>”
              </span>
            ) : (
              <span>
                Showing <strong>{displayedBooks.length}</strong> of <strong>{filteredCatalogue.length.toLocaleString()}</strong> volumes in{" "}
                <strong>{selectedBranch === "All" ? "All Bengaluru Libraries" : selectedBranch}</strong> ({subject})
              </span>
            )}
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "12px" }}>
            <input
              type="text"
              value={authorFilter}
              onChange={(e) => {
                setAuthorFilter(e.target.value);
                setAiResults(null);
              }}
              placeholder="Filter by author..."
              style={{
                padding: "6px 12px",
                borderRadius: "8px",
                border: "1px solid #D6CEC2",
                background: "#FAF7F2",
                color: "#1C1917",
                fontSize: "13px",
                width: "170px",
              }}
            />

            <label style={{ display: "inline-flex", alignItems: "center", gap: "6px", cursor: "pointer", fontWeight: 500 }}>
              <input
                type="checkbox"
                checked={availableOnly}
                onChange={(e) => setAvailableOnly(e.target.checked)}
              />
              Available Only
            </label>

            {!aiResults && (
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                style={{
                  padding: "6px 10px",
                  borderRadius: "8px",
                  border: "1px solid #D6CEC2",
                  background: "#FAF7F2",
                  color: "#1C1917",
                  fontSize: "13px",
                  cursor: "pointer",
                }}
              >
                <option value="featured">Sort: Curated Order</option>
                <option value="title">Sort: Title (A–Z)</option>
                <option value="year_desc">Sort: Newest First</option>
              </select>
            )}
          </div>
        </div>

        {/* Loading Shimmer Grid */}
        {loadingBooks && books.length === 0 ? (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: "22px" }}>
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="shimmer"
                style={{ height: "350px", background: "#EFEAE0", borderRadius: "14px", border: "1px solid #E7E0D4" }}
              />
            ))}
          </div>
        ) : (
          <>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))",
                gap: "22px",
              }}
            >
              {displayedBooks.map((book) => {
                const isSaved = savedIds.includes(book.id);
                return (
                  <div
                    key={book.id}
                    className="book-card"
                    onClick={() => setSelectedBook(book)}
                    style={{
                      background: "#FFFFFF",
                      border: "1px solid #E7E0D4",
                      borderRadius: "14px",
                      padding: "16px",
                      cursor: "pointer",
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "space-between",
                      position: "relative",
                    }}
                  >
                    <div>
                      <div
                        style={{
                          height: "205px",
                          background: "linear-gradient(145deg, #EFEAE0, #E3DCD0)",
                          borderRadius: "10px",
                          marginBottom: "12px",
                          overflow: "hidden",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          position: "relative",
                          boxShadow: "inset 4px 0 10px rgba(0,0,0,0.08)",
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
                          <div style={{ padding: "20px", textAlign: "center", color: "#57534E" }}>
                            <div style={{ fontSize: "28px", marginBottom: "6px" }}>📖</div>
                            <div style={{ fontSize: "12px", fontWeight: 600 }}>{book.subject}</div>
                          </div>
                        )}

                        {typeof book.similarity === "number" && (
                          <span
                            style={{
                              position: "absolute",
                              top: "10px",
                              left: "10px",
                              background: "rgba(24, 21, 18, 0.88)",
                              color: "#F6D58E",
                              padding: "3px 9px",
                              borderRadius: "999px",
                              fontSize: "11px",
                              fontWeight: 700,
                            }}
                          >
                            {Math.round(book.similarity * 100)}% Match
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={(e) => toggleSave(e, book.id)}
                          title={isSaved ? "Remove from Saved Shelf" : "Save to Reading List"}
                          style={{
                            position: "absolute",
                            top: "10px",
                            right: "10px",
                            width: "32px",
                            height: "32px",
                            borderRadius: "50%",
                            border: "1px solid rgba(0,0,0,0.08)",
                            background: isSaved ? "#C8A252" : "rgba(255,255,255,0.92)",
                            color: isSaved ? "#181512" : "#44403C",
                            fontSize: "14px",
                            cursor: "pointer",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            boxShadow: "0 2px 8px rgba(0,0,0,0.12)",
                          }}
                        >
                          {isSaved ? "★" : "☆"}
                        </button>
                      </div>

                      <div
                        style={{
                          fontSize: "11px",
                          color: "#57534E",
                          fontWeight: 600,
                          marginBottom: "4px",
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        🏛️ {book.libraryBranch || ATRIA_HUB.id}
                      </div>

                      <div
                        style={{
                          fontSize: "11px",
                          color: "#9A6B16",
                          fontWeight: 700,
                          textTransform: "uppercase",
                          letterSpacing: "0.4px",
                          marginBottom: "5px",
                        }}
                      >
                        {book.subject} • {book.year}
                      </div>

                      <h3
                        style={{
                          margin: "0 0 6px",
                          fontFamily: "'Playfair Display', Georgia, serif",
                          fontSize: "17px",
                          lineHeight: 1.3,
                          color: "#181512",
                          display: "-webkit-box",
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: "vertical",
                          overflow: "hidden",
                        }}
                      >
                        {book.title}
                      </h3>

                      <p style={{ margin: "0 0 12px", fontSize: "13px", color: "#57534E" }}>
                        by {book.author}
                      </p>
                    </div>

                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        paddingTop: "11px",
                        borderTop: "1px solid #F3EFE6",
                        fontSize: "12px",
                      }}
                    >
                      <span style={{ color: book.available ? "#15803D" : "#B45309", fontWeight: 600 }}>
                        {book.available ? "● Available" : "● Checked Out"}
                      </span>
                      <span style={{ color: "#181512", fontWeight: 700 }}>Inspect →</span>
                    </div>
                  </div>
                );
              })}
            </div>

            {!aiResults && visibleLimit < filteredCatalogue.length && (
              <div style={{ textAlign: "center", marginTop: "36px" }}>
                <button
                  type="button"
                  onClick={() => setVisibleLimit((v) => v + 48)}
                  style={{
                    padding: "12px 28px",
                    borderRadius: "999px",
                    border: "1px solid #181512",
                    background: "#FFFFFF",
                    color: "#181512",
                    fontSize: "14px",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  Load More Volumes ({filteredCatalogue.length - visibleLimit} remaining)
                </button>
              </div>
            )}
          </>
        )}
      </main>

      {/* Two-Pane Book Reader Modal */}
      {selectedBook && (
        <div
          onClick={() => setSelectedBook(null)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(24, 21, 18, 0.72)",
            backdropFilter: "blur(4px)",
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
              maxWidth: "760px",
              width: "100%",
              borderRadius: "16px",
              padding: "28px",
              maxHeight: "90vh",
              overflowY: "auto",
              border: "1px solid #D6CEC2",
              boxShadow: "0 24px 60px rgba(0,0,0,0.3)",
            }}
          >
            <div style={{ display: "flex", gap: "22px", flexWrap: "wrap", alignItems: "flex-start" }}>
              {selectedBook.coverUrl && (
                <img
                  src={selectedBook.coverUrl}
                  alt={selectedBook.title}
                  style={{
                    width: "130px",
                    height: "190px",
                    objectFit: "cover",
                    borderRadius: "10px",
                    boxShadow: "0 8px 20px rgba(0,0,0,0.15)",
                    flexShrink: 0,
                  }}
                />
              )}

              <div style={{ flex: 1, minWidth: "240px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px" }}>
                  <span
                    style={{
                      fontSize: "12px",
                      color: "#9A6B16",
                      fontWeight: 700,
                      textTransform: "uppercase",
                      letterSpacing: "0.6px",
                    }}
                  >
                    {selectedBook.id} • {selectedBook.subject} ({selectedBook.year})
                  </span>
                  <button
                    onClick={() => setSelectedBook(null)}
                    style={{
                      background: "#EFEAE0",
                      border: "none",
                      borderRadius: "8px",
                      padding: "7px 11px",
                      cursor: "pointer",
                      fontWeight: 700,
                    }}
                  >
                    ✕
                  </button>
                </div>

                <h2
                  style={{
                    margin: "8px 0 6px",
                    fontFamily: "'Playfair Display', Georgia, serif",
                    fontSize: "27px",
                    color: "#181512",
                    lineHeight: 1.2,
                  }}
                >
                  {selectedBook.title}
                </h2>
                <p style={{ margin: "0 0 6px", color: "#57534E", fontSize: "15px" }}>
                  Author: <strong>{selectedBook.author}</strong>
                </p>
                <p style={{ margin: "0 0 12px", color: "#181512", fontSize: "13px", fontWeight: 600 }}>
                  🏛️ Location: {selectedBook.libraryBranch || ATRIA_HUB.id}
                </p>

                <button
                  type="button"
                  onClick={(e) => toggleSave(e, selectedBook.id)}
                  style={{
                    padding: "7px 14px",
                    borderRadius: "999px",
                    border: "1px solid #D6CEC2",
                    background: savedIds.includes(selectedBook.id) ? "#FDF6E7" : "#FFFFFF",
                    color: "#181512",
                    fontSize: "13px",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  {savedIds.includes(selectedBook.id) ? "★ Saved in Reading List" : "☆ Save to Reading List"}
                </button>
              </div>
            </div>

            <div
              style={{
                marginTop: "22px",
                background: "#FFFFFF",
                border: "1px solid #E7E0D4",
                borderRadius: "12px",
                padding: "20px",
                fontFamily: "Georgia, serif",
                lineHeight: 1.75,
                fontSize: "15px",
                color: "#292524",
              }}
            >
              <div
                style={{
                  fontSize: "11px",
                  fontFamily: "'Plus Jakarta Sans', sans-serif",
                  fontWeight: 700,
                  color: "#78716C",
                  textTransform: "uppercase",
                  letterSpacing: "0.8px",
                  marginBottom: "8px",
                }}
              >
                Archival Excerpt & Synopsis
              </div>
              <p style={{ margin: "0 0 12px" }}>{selectedBook.excerpt || selectedBook.synopsis}</p>
              {selectedBook.excerpt && selectedBook.synopsis && (
                <p style={{ margin: 0, color: "#57534E", fontSize: "14px", fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                  {selectedBook.synopsis}
                </p>
              )}
            </div>

            <div
              style={{
                marginTop: "22px",
                display: "flex",
                flexWrap: "wrap",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "12px",
              }}
            >
              <span style={{ fontSize: "13px", color: selectedBook.available ? "#15803D" : "#B45309", fontWeight: 600 }}>
                Status: {selectedBook.available ? "● Available in Library" : "● Checked Out (Digital Preview Open)"}
              </span>

              {selectedBook.readUrl && (
                <a
                  href={selectedBook.readUrl}
                  target="_blank"
                  rel="noreferrer"
                  style={{
                    background: "#181512",
                    color: "#FAF7F2",
                    padding: "12px 22px",
                    borderRadius: "10px",
                    textDecoration: "none",
                    fontWeight: 600,
                    fontSize: "14px",
                  }}
                >
                  Open Full Volume on Open Library ↗
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Saved Reading List Drawer */}
      {showSavedDrawer && (
        <div
          onClick={() => setShowSavedDrawer(false)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(24, 21, 18, 0.55)",
            display: "flex",
            justifyContent: "flex-end",
            zIndex: 60,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: "400px",
              background: "#FAF7F2",
              height: "100%",
              padding: "24px",
              overflowY: "auto",
              borderLeft: "2px solid #C8A252",
              boxShadow: "-12px 0 40px rgba(0,0,0,0.2)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
              <h3 style={{ margin: 0, fontFamily: "'Playfair Display', Georgia, serif", fontSize: "22px" }}>
                Saved Reading Shelf ({savedBooks.length})
              </h3>
              <button
                onClick={() => setShowSavedDrawer(false)}
                style={{ background: "#EFEAE0", border: "none", borderRadius: "8px", padding: "6px 10px", cursor: "pointer", fontWeight: 700 }}
              >
                ✕
              </button>
            </div>

            {savedBooks.length === 0 ? (
              <p style={{ color: "#78716C", fontSize: "14px", lineHeight: 1.6 }}>
                Your reading shelf is empty. Click the <strong>☆</strong> icon on any book card to save volumes for later.
              </p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                {savedBooks.map((b) => (
                  <div
                    key={b.id}
                    onClick={() => {
                      setSelectedBook(b);
                      setShowSavedDrawer(false);
                    }}
                    style={{
                      background: "#FFFFFF",
                      border: "1px solid #E7E0D4",
                      borderRadius: "10px",
                      padding: "12px 14px",
                      cursor: "pointer",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "10px",
                    }}
                  >
                    <div>
                      <div style={{ fontSize: "11px", color: "#9A6B16", fontWeight: 700 }}>{b.libraryBranch || b.subject}</div>
                      <div style={{ fontWeight: 700, fontSize: "14px", margin: "2px 0" }}>{b.title}</div>
                      <div style={{ fontSize: "12px", color: "#57534E" }}>{b.author}</div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => toggleSave(e, b.id)}
                      style={{
                        background: "none",
                        border: "none",
                        color: "#B45309",
                        fontSize: "12px",
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

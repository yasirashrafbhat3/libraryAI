import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  BookOpen, Search, Sparkles, Database, Cpu, Layers, Filter,
  CheckCircle2, Clock, ChevronDown, ChevronUp, ArrowUpDown,
  ArrowUp, ArrowDown, X, ShieldAlert, FileText, Hash,
  Calendar, User, MapPin, Send, Loader2, RotateCcw,
  Menu, Check, Library, Compass, SlidersHorizontal,
} from 'lucide-react';

const API_BASE = import.meta.env.VITE_API_URL || (window.location.hostname === "localhost" ? "http://localhost:8000" : "https://libraryai-sqct.onrender.com");
const SIMILARITY_THRESHOLD = 0.35;

const QUICK_DEMO_PROMPTS = [
  {
    label: 'Python Data Cleaning',
    query: 'Beginner Python books for cleaning messy datasets with Pandas',
  },
  {
    label: 'Autonomous AI Agents',
    query: 'Building autonomous AI agents with tool calling and memory',
  },
  {
    label: 'Computer Vision & OpenCV',
    query: 'Practical computer vision and image processing projects',
  },
  {
    label: 'RAG & Vector Search',
    query: 'Retrieval augmented generation and semantic search systems',
  },
];

const RETRIEVAL_STEPS = [
  '1. Embedding query (gemini-embedding-001)',
  '2. Searching FAISS cosine index',
  '3. Grounding citations (gemini-3.5-flash-lite)...',
];

function GroundedMarkdown({ content, onCitationHover, onCitationClick, activeCitationId }) {
  const renderInline = (text, keyPrefix) => {
    const tokenRegex = /(\[BK-\d{4}\]|\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
    const parts = text.split(tokenRegex);

    return parts.map((part, idx) => {
      const key = `${keyPrefix}-${idx}`;
      if (/^\[BK-\d{4}\]$/.test(part)) {
        const bookId = part.slice(1, -1);
        const isHighlighted = activeCitationId === bookId;
        return (
          <button
            key={key}
            type="button"
            onMouseEnter={() => onCitationHover?.(bookId)}
            onMouseLeave={() => onCitationHover?.(null)}
            onClick={() => onCitationClick?.(bookId)}
            title={`Inspect source ${bookId}`}
            className={`mx-0.5 inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[11px] font-medium transition-all duration-150 ${
              isHighlighted
                ? 'border-amber-400 bg-amber-500/30 text-amber-200 shadow-[0_0_12px_rgba(245,158,11,0.35)]'
                : 'border-amber-500/35 bg-amber-500/15 text-amber-300 hover:border-amber-400 hover:bg-amber-500/25'
            }`}
          >
            {part}
          </button>
        );
      }
      if (part.startsWith('**') && part.endsWith('**')) {
        return <strong key={key} className="font-semibold text-slate-100">{part.slice(2, -2)}</strong>;
      }
      if (part.startsWith('*') && part.endsWith('*')) {
        return <em key={key} className="italic text-slate-300">{part.slice(1, -1)}</em>;
      }
      if (part.startsWith('`') && part.endsWith('`')) {
        return <code key={key} className="rounded bg-slate-800/90 px-1.5 py-0.5 font-mono text-xs text-amber-300">{part.slice(1, -1)}</code>;
      }
      return <React.Fragment key={key}>{part}</React.Fragment>;
    });
  };

  const lines = (content || '').split('\n');
  const blocks = [];
  let listItems = [];

  const flushList = (keyBase) => {
    if (listItems.length > 0) {
      blocks.push(
        <ul key={`list-${keyBase}`} className="my-3 space-y-2.5">
          {listItems.map((item, idx) => (
            <li key={`li-${keyBase}-${idx}`} className="flex items-start gap-2.5 text-[14px] leading-relaxed text-slate-300">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400/80" />
              <span>{renderInline(item, `li-${keyBase}-${idx}`)}</span>
            </li>
          ))}
        </ul>
      );
      listItems = [];
    }
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) { flushList(idx); return; }
    if (line.startsWith('### ') || line.startsWith('## ')) {
      flushList(idx);
      const headingText = line.replace(/^#{2,3}\s+/, '');
      blocks.push(
        <h3 key={`h-${idx}`} className="mt-4 mb-2 flex items-center gap-2 text-xs font-semibold tracking-wider text-amber-400/90 uppercase first:mt-0">
          <span className="h-3 w-0.5 rounded-full bg-amber-500" />
          {headingText}
        </h3>
      );
      return;
    }
    if (line.startsWith('- ') || line.startsWith('* ')) {
      listItems.push(line.slice(2));
      return;
    }
    flushList(idx);
    blocks.push(
      <p key={`p-${idx}`} className="my-2 text-[14px] leading-relaxed text-slate-300">
        {renderInline(line, `p-${idx}`)}
      </p>
    );
  });

  flushList('end');
  return <div className="space-y-1">{blocks}</div>;
}

export default function App() {
  const [activeMode, setActiveMode] = useState('librarian');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [catalogue, setCatalogue] = useState([]);
  const [backendConnected, setBackendConnected] = useState(false);

  const [selectedSubject, setSelectedSubject] = useState('All');
  const [availableOnly, setAvailableOnly] = useState(false);

  const [queryInput, setQueryInput] = useState(QUICK_DEMO_PROMPTS[0].query);
  const [lastSubmittedQuery, setLastSubmittedQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [retrievalStepIndex, setRetrievalStepIndex] = useState(0);
  const [ragResult, setRagResult] = useState(null);
  const [hoveredBookId, setHoveredBookId] = useState(null);
  const [pulsedBookId, setPulsedBookId] = useState(null);
  const [expandedSynopses, setExpandedSynopses] = useState({});

  const [explorerKeyword, setExplorerKeyword] = useState('');
  const [sortConfig, setSortConfig] = useState({ key: 'id', direction: 'asc' });
  const [inspectedBook, setInspectedBook] = useState(null);

  const cardRefs = useRef({});
  const searchRunId = useRef(0);

  const subjects = useMemo(() => {
    const unique = Array.from(new Set(catalogue.map((b) => b.subject))).sort();
    return ['All', ...unique];
  }, [catalogue]);

  useEffect(() => {
    fetch(`${API_BASE}/api/books`)
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data.books)) {
          setCatalogue(data.books);
          setBackendConnected(true);
        }
      })
      .catch(() => setBackendConnected(false));

    runSemanticSearch(QUICK_DEMO_PROMPTS[0].query, 'All', false, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sleep = (ms) => new Promise((res) => setTimeout(res, ms));

  const runSemanticSearch = async (
    customQuery,
    overrideSubject = selectedSubject,
    overrideAvailableOnly = availableOnly,
    instant = false
  ) => {
    const trimmed = (customQuery ?? queryInput).trim();
    if (!trimmed) return;

    const currentRun = ++searchRunId.current;
    setActiveMode('librarian');
    setQueryInput(trimmed);
    setLastSubmittedQuery(trimmed);
    setHoveredBookId(null);
    setPulsedBookId(null);
    setExpandedSynopses({});

    if (!instant) {
      setIsSearching(true);
      setRetrievalStepIndex(0);
      await sleep(220);
      if (searchRunId.current !== currentRun) return;
      setRetrievalStepIndex(1);
      await sleep(220);
      if (searchRunId.current !== currentRun) return;
      setRetrievalStepIndex(2);
    }

    try {
      const res = await fetch(`${API_BASE}/api/ask`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: trimmed,
          subject: overrideSubject,
          available_only: overrideAvailableOnly,
          top_k: 4,
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (searchRunId.current !== currentRun) return;

      setBackendConnected(true);
      setRagResult({
        guardrailTriggered: data.guardrailTriggered,
        maxSimilarity: data.maxSimilarity || 0,
        poolSize: catalogue.length || 200,
        results: data.results || [],
        markdown: data.markdown || '',
        provider: data.provider || 'Python FAISS + Gemini 3.5 Flash-Lite',
      });
    } catch {
      if (searchRunId.current !== currentRun) return;
      setBackendConnected(false);
      setRagResult({
        guardrailTriggered: true,
        maxSimilarity: 0,
        poolSize: 0,
        results: [],
        markdown: '',
        provider: 'Backend Offline — Start uvicorn api:app --port 8000',
      });
    } finally {
      if (searchRunId.current === currentRun) {
        setIsSearching(false);
      }
    }
  };

  const handleCitationClick = (bookId) => {
    setExpandedSynopses((prev) => ({ ...prev, [bookId]: true }));
    setPulsedBookId(bookId);
    const el = cardRefs.current[bookId];
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => setPulsedBookId((prev) => (prev === bookId ? null : prev)), 1800);
  };

  const toggleSynopsis = (bookId) => {
    setExpandedSynopses((prev) => ({ ...prev, [bookId]: !prev[bookId] }));
  };

  const explorerBooks = useMemo(() => {
    const kw = explorerKeyword.trim().toLowerCase();
    const filtered = catalogue.filter((book) => {
      if (selectedSubject !== 'All' && book.subject !== selectedSubject) return false;
      if (availableOnly && !book.available) return false;
      if (!kw) return true;
      return (
        book.id.toLowerCase().includes(kw) ||
        book.title.toLowerCase().includes(kw) ||
        book.author.toLowerCase().includes(kw) ||
        book.subject.toLowerCase().includes(kw) ||
        book.synopsis.toLowerCase().includes(kw)
      );
    });

    return [...filtered].sort((a, b) => {
      const { key, direction } = sortConfig;
      let cmp = 0;
      if (key === 'year') cmp = a.year - b.year;
      else if (key === 'available') cmp = Number(b.available) - Number(a.available);
      else cmp = String(a[key]).localeCompare(String(b[key]));
      return direction === 'asc' ? cmp : -cmp;
    });
  }, [catalogue, explorerKeyword, selectedSubject, availableOnly, sortConfig]);

  const handleSort = (key) => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc',
    }));
  };

  const renderSortIcon = (key) => {
    if (sortConfig.key !== key) return <ArrowUpDown className="h-3.5 w-3.5 text-slate-500" />;
    return sortConfig.direction === 'asc'
      ? <ArrowUp className="h-3.5 w-3.5 text-amber-400" />
      : <ArrowDown className="h-3.5 w-3.5 text-amber-400" />;
  };

  const SidebarContent = () => (
    <div className="flex h-full flex-col justify-between p-5">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-500/30 bg-gradient-to-br from-amber-500/20 to-amber-600/5 shadow-[0_0_20px_rgba(245,158,11,0.15)]">
              <Library className="h-4 w-4 text-amber-400" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-base font-semibold tracking-tight text-slate-100">LibraryAI</span>
                <span className="rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[9px] font-medium text-amber-400">RAG</span>
              </div>
              <p className="text-[11px] text-slate-400">Academic Catalogue AI</p>
            </div>
          </div>
          <button type="button" onClick={() => setMobileSidebarOpen(false)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-200 lg:hidden">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
            <span>Python FAISS Telemetry</span>
            <span className={`flex items-center gap-1 ${backendConnected ? 'text-emerald-400' : 'text-rose-400'}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${backendConnected ? 'animate-pulse bg-emerald-400' : 'bg-rose-400'}`} />
              {backendConnected ? 'Connected' : 'Offline'}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2">
            <div className="rounded-xl border border-[#1E293B] bg-[#131A26]/90 px-3 py-2.5">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-[11px] text-slate-400">
                  <BookOpen className="h-3.5 w-3.5 text-amber-400/80" /> Total Volumes
                </span>
                <span className="font-mono text-xs font-semibold text-slate-100">{catalogue.length || 200}</span>
              </div>
            </div>
            <div className="rounded-xl border border-[#1E293B] bg-[#131A26]/90 px-3 py-2.5">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-[11px] text-slate-400">
                  <Database className="h-3.5 w-3.5 text-sky-400/80" /> Vector Index
                </span>
                <span className="font-mono text-xs font-semibold text-slate-100">FAISS IndexFlatIP</span>
              </div>
            </div>
            <div className="rounded-xl border border-[#1E293B] bg-[#131A26]/90 px-3 py-2.5">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-[11px] text-slate-400">
                  <Cpu className="h-3.5 w-3.5 text-amber-400/80" /> Model
                </span>
                <span className="font-mono text-[11px] font-semibold text-amber-300">Gemini 3.5 Flash-Lite</span>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
              <Filter className="h-3 w-3" /> Subject Domain
            </span>
            {selectedSubject !== 'All' && (
              <button type="button" onClick={() => setSelectedSubject('All')} className="text-[11px] text-amber-400 hover:underline">Reset</button>
            )}
          </div>
          <div className="flex max-h-44 flex-wrap gap-1.5 overflow-y-auto pr-1">
            {subjects.map((subject) => {
              const active = selectedSubject === subject;
              return (
                <button
                  key={subject}
                  type="button"
                  onClick={() => setSelectedSubject(subject)}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-all ${
                    active
                      ? 'border-amber-500/50 bg-amber-500/15 text-amber-300 shadow-[0_0_12px_rgba(245,158,11,0.12)]'
                      : 'border-[#1E293B] bg-[#131A26]/60 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                  }`}
                >
                  {subject}
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-[#1E293B] bg-[#131A26]/80 p-3">
          <button type="button" onClick={() => setAvailableOnly((prev) => !prev)} className="flex w-full items-center justify-between text-left">
            <div>
              <div className="text-xs font-medium text-slate-200">Available Only</div>
              <div className="text-[11px] text-slate-500">Hide checked-out volumes</div>
            </div>
            <div className={`relative h-5 w-9 rounded-full transition-colors ${availableOnly ? 'bg-emerald-500/80' : 'bg-slate-700'}`}>
              <span className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white transition-transform ${availableOnly ? 'translate-x-4' : 'translate-x-0'}`} />
            </div>
          </button>
        </div>

        <div className="space-y-2.5">
          <div className="flex items-center gap-1.5 text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
            <Sparkles className="h-3 w-3 text-amber-400" /> Quick Demo Prompts
          </div>
          <div className="space-y-1.5">
            {QUICK_DEMO_PROMPTS.map((demo) => (
              <button
                key={demo.label}
                type="button"
                onClick={() => { setMobileSidebarOpen(false); runSemanticSearch(demo.query); }}
                className="group flex w-full flex-col rounded-xl border border-[#1E293B] bg-[#131A26]/50 px-3 py-2 text-left transition-all hover:border-amber-500/40 hover:bg-[#131A26]"
              >
                <span className="flex items-center justify-between text-xs font-medium text-slate-200 group-hover:text-amber-300">
                  {demo.label}
                  <Send className="h-3 w-3 opacity-0 transition-opacity group-hover:opacity-100" />
                </span>
                <span className="mt-0.5 line-clamp-1 text-[11px] text-slate-500">{demo.query}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#0B0F17] text-slate-200 selection:bg-amber-500/30 selection:text-amber-200">
      <div className="relative flex min-h-screen">
        <aside className="hidden w-[280px] shrink-0 border-r border-[#1E293B] bg-[#0B0F17]/95 lg:block">
          <div className="sticky top-0 h-screen overflow-y-auto"><SidebarContent /></div>
        </aside>

        {mobileSidebarOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setMobileSidebarOpen(false)} />
            <aside className="relative z-10 h-full w-[280px] overflow-y-auto border-r border-[#1E293B] bg-[#0B0F17]"><SidebarContent /></aside>
          </div>
        )}

        <main className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 border-b border-[#1E293B] bg-[#0B0F17]/85 px-4 py-3.5 backdrop-blur-xl sm:px-8">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <button type="button" onClick={() => setMobileSidebarOpen(true)} className="rounded-lg border border-[#1E293B] bg-[#131A26] p-2 text-slate-300 hover:text-white lg:hidden">
                  <Menu className="h-4 w-4" />
                </button>
                <div className="inline-flex rounded-xl border border-[#1E293B] bg-[#131A26]/90 p-1">
                  <button
                    type="button"
                    onClick={() => setActiveMode('librarian')}
                    className={`flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-all sm:text-sm ${
                      activeMode === 'librarian'
                        ? 'bg-amber-500/15 text-amber-300 shadow-[inset_0_0_0_1px_rgba(245,158,11,0.35)]'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>AI Semantic Librarian</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveMode('explorer')}
                    className={`flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-all sm:text-sm ${
                      activeMode === 'explorer'
                        ? 'bg-amber-500/15 text-amber-300 shadow-[inset_0_0_0_1px_rgba(245,158,11,0.35)]'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Compass className="h-3.5 w-3.5" />
                    <span>Structured Catalogue Explorer</span>
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2 text-xs">
                <span className="hidden items-center gap-1.5 rounded-full border border-[#1E293B] bg-[#131A26] px-3 py-1 text-slate-400 sm:inline-flex">
                  <Layers className="h-3.5 w-3.5 text-amber-400" />
                  Scope: <strong className="text-slate-200">{selectedSubject}</strong>
                </span>
                {availableOnly && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-emerald-300">
                    <CheckCircle2 className="h-3 w-3" /> Available Only
                  </span>
                )}
              </div>
            </div>
          </header>

          <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-8 sm:py-8">
            {activeMode === 'librarian' ? (
              <div className="space-y-6">
                <section className="space-y-3">
                  <div className="flex flex-col gap-1">
                    <h1 className="text-xl font-semibold tracking-tight text-slate-100 sm:text-2xl">
                      Ask the Academic Vector Catalogue
                    </h1>
                    <p className="text-xs text-slate-400 sm:text-sm">
                      Semantic retrieval powered by Python FAISS + Gemini embeddings. Minimum cosine threshold:{' '}
                      <span className="font-mono text-amber-400">{SIMILARITY_THRESHOLD.toFixed(2)}</span>.
                    </p>
                  </div>

                  <form
                    onSubmit={(e) => { e.preventDefault(); runSemanticSearch(queryInput); }}
                    className="group relative rounded-2xl border border-[#1E293B] bg-[#131A26]/90 p-2 shadow-xl transition-all focus-within:border-amber-500/50 focus-within:shadow-[0_0_32px_rgba(245,158,11,0.12)]"
                  >
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <div className="flex min-w-0 flex-1 items-center gap-3 px-2.5 py-1.5">
                        <Search className="h-4 w-4 shrink-0 text-slate-400 group-focus-within:text-amber-400" />
                        <input
                          type="text"
                          value={queryInput}
                          onChange={(e) => setQueryInput(e.target.value)}
                          placeholder="Ask a research question (e.g., Beginner Python books for data cleaning)"
                          className="w-full bg-transparent text-sm text-slate-100 placeholder-slate-500 focus:outline-none"
                        />
                      </div>

                      <div className="flex items-center justify-between gap-2 border-t border-[#1E293B] pt-2 sm:border-t-0 sm:pt-0">
                        <span className="inline-flex items-center gap-1 rounded-lg border border-[#1E293B] bg-[#0B0F17]/80 px-2.5 py-1.5 font-mono text-[11px] text-slate-300">
                          <Filter className="h-3 w-3 text-amber-400" />
                          {selectedSubject}
                        </span>

                        <button
                          type="submit"
                          disabled={isSearching || !queryInput.trim()}
                          className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 shadow-sm transition-all hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
                        >
                          {isSearching ? <><Loader2 className="h-4 w-4 animate-spin" /><span>Retrieving...</span></> : <><Sparkles className="h-4 w-4" /><span>Ask LibraryAI</span></>}
                        </button>
                      </div>
                    </div>
                  </form>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                    <span>Hover or click inline citations like <span className="font-mono text-amber-400">[BK-0093]</span> to highlight the matching source card.</span>
                    <button
                      type="button"
                      onClick={() => runSemanticSearch('Best Italian pasta carbonara recipe and cooking tips')}
                      className="inline-flex items-center gap-1 rounded-md border border-[#1E293B] bg-[#131A26]/60 px-2 py-1 text-[11px] text-slate-400 transition hover:border-amber-500/40 hover:text-amber-300"
                    >
                      <ShieldAlert className="h-3 w-3 text-amber-400" />
                      Test Out-of-Catalogue Guardrail
                    </button>
                  </div>
                </section>

                {isSearching && (
                  <div className="rounded-2xl border border-amber-500/30 bg-[#131A26]/95 p-5 shadow-lg">
                    <div className="mb-3 flex items-center justify-between">
                      <span className="flex items-center gap-2 font-mono text-xs font-medium text-amber-300">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" /> RAG Pipeline Executing
                      </span>
                      <span className="font-mono text-[11px] text-slate-400">{RETRIEVAL_STEPS[retrievalStepIndex]}</span>
                    </div>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                      {RETRIEVAL_STEPS.map((stepLabel, idx) => {
                        const completed = idx < retrievalStepIndex;
                        const active = idx === retrievalStepIndex;
                        return (
                          <div key={stepLabel} className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 font-mono text-xs ${active ? 'border-amber-500/50 bg-amber-500/10 text-amber-200' : completed ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300' : 'border-[#1E293B] bg-[#0B0F17]/60 text-slate-500'}`}>
                            {completed ? <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" /> : active ? <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-amber-400" /> : <Clock className="h-3.5 w-3.5 shrink-0 text-slate-600" />}
                            <span className="truncate">{stepLabel}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {!isSearching && ragResult && (
                  <>
                    {ragResult.guardrailTriggered ? (
                      <div className="rounded-2xl border border-amber-500/40 bg-gradient-to-br from-amber-500/10 via-[#131A26] to-[#131A26] p-6 shadow-xl">
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-amber-500/40 bg-amber-500/15">
                            <ShieldAlert className="h-5 w-5 text-amber-400" />
                          </div>
                          <div className="flex-1 space-y-2.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="rounded-md border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-300 uppercase">
                                Out-of-Catalogue Guardrail Triggered
                              </span>
                              <span className="font-mono text-xs text-slate-400">
                                Threshold: <strong className="text-amber-300">≥ {SIMILARITY_THRESHOLD.toFixed(2)}</strong> cosine similarity
                              </span>
                            </div>
                            <h2 className="text-base font-semibold text-slate-100">
                              No grounded academic sources matched “{lastSubmittedQuery}”
                            </h2>
                            <p className="text-sm leading-relaxed text-slate-300">
                              {backendConnected
                                ? 'To eliminate hallucinations, LibraryAI enforces a strict 0.35 FAISS cosine similarity floor. None of the volumes in the catalogue met the threshold for this query.'
                                : 'Start your Python FastAPI server in Terminal 2 with: uvicorn api:app --reload --port 8000'}
                            </p>
                            <div className="flex flex-wrap gap-2 pt-1">
                              {(selectedSubject !== 'All' || availableOnly) && (
                                <button type="button" onClick={() => { setSelectedSubject('All'); setAvailableOnly(false); runSemanticSearch(lastSubmittedQuery, 'All', false); }} className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-500/25">
                                  <RotateCcw className="h-3.5 w-3.5" /> Clear Filters & Retry
                                </button>
                              )}
                              <button type="button" onClick={() => runSemanticSearch(QUICK_DEMO_PROMPTS[0].query)} className="inline-flex items-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#0B0F17]/70 px-3 py-1.5 text-xs font-medium text-slate-300 hover:border-slate-600 hover:text-white">
                                <Sparkles className="h-3.5 w-3.5 text-amber-400" /> Try Python Data Cleaning Query
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-6">
                        <section className="rounded-2xl border border-[#1E293B] bg-[#131A26]/95 p-6 shadow-xl">
                          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#1E293B] pb-3.5">
                            <div className="flex items-center gap-2.5">
                              <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-amber-500/30 bg-amber-500/15">
                                <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                              </div>
                              <div>
                                <h2 className="text-sm font-semibold text-slate-100">Grounded AI Synthesis</h2>
                                <p className="text-[11px] text-slate-400">Citations verified against FAISS top-k evidence</p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="rounded-md border border-[#1E293B] bg-[#0B0F17]/80 px-2.5 py-1 font-mono text-[11px] text-slate-400">{ragResult.provider}</span>
                              <span className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 font-mono text-[11px] text-emerald-300">
                                Top Match: {Math.round(ragResult.maxSimilarity * 100)}%
                              </span>
                            </div>
                          </div>

                          <GroundedMarkdown
                            content={ragResult.markdown}
                            activeCitationId={hoveredBookId || pulsedBookId}
                            onCitationHover={setHoveredBookId}
                            onCitationClick={handleCitationClick}
                          />
                        </section>

                        <section className="space-y-3">
                          <div className="flex items-center justify-between">
                            <h3 className="flex items-center gap-2 text-xs font-semibold tracking-wider text-slate-400 uppercase">
                              <Database className="h-3.5 w-3.5 text-amber-400" />
                              Retrieved Evidence ({ragResult.results.length} Sources)
                            </h3>
                            <span className="font-mono text-[11px] text-slate-500">Threshold ≥ {SIMILARITY_THRESHOLD.toFixed(2)} Cosine</span>
                          </div>

                          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            {ragResult.results.map(({ book, similarity }) => {
                              const pct = Math.round(similarity * 100);
                              const isHovered = hoveredBookId === book.id;
                              const isPulsed = pulsedBookId === book.id;
                              const isExpanded = !!expandedSynopses[book.id];

                              return (
                                <article
                                  key={book.id}
                                  ref={(el) => { cardRefs.current[book.id] = el; }}
                                  onMouseEnter={() => setHoveredBookId(book.id)}
                                  onMouseLeave={() => setHoveredBookId(null)}
                                  className={`flex flex-col justify-between rounded-2xl border p-5 transition-all duration-200 ${
                                    isHovered || isPulsed
                                      ? 'border-amber-400/70 bg-[#172030] shadow-[0_0_28px_rgba(245,158,11,0.16)]'
                                      : 'border-[#1E293B] bg-[#131A26]/90 hover:border-slate-700'
                                  }`}
                                >
                                  <div>
                                    <div className="mb-3 flex items-center justify-between gap-3">
                                      <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/35 bg-amber-500/15 px-2 py-0.5 font-mono text-xs font-semibold text-amber-300">
                                        <Hash className="h-3 w-3" /> {book.id}
                                      </span>
                                      <div className="flex items-center gap-2.5">
                                        <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-800">
                                          <div className="h-full rounded-full bg-gradient-to-r from-amber-500 to-emerald-400" style={{ width: `${pct}%` }} />
                                        </div>
                                        <span className="font-mono text-xs font-semibold text-emerald-300">{pct}% Match</span>
                                      </div>
                                    </div>

                                    <h4 className="text-base leading-snug font-semibold text-slate-100">{book.title}</h4>
                                    <p className="mt-1 text-xs text-slate-400">by <span className="text-slate-300">{book.author}</span></p>

                                    <div className="mt-3.5 flex flex-wrap items-center gap-2">
                                      <span className="rounded-md border border-[#1E293B] bg-[#0B0F17]/70 px-2 py-0.5 text-[11px] font-medium text-slate-300">{book.subject}</span>
                                      <span className="rounded-md border border-[#1E293B] bg-[#0B0F17]/70 px-2 py-0.5 font-mono text-[11px] text-slate-400">{book.year}</span>
                                      <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${book.available ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300' : 'border-rose-500/30 bg-rose-500/10 text-rose-300'}`}>
                                        <span className={`h-1.5 w-1.5 rounded-full ${book.available ? 'bg-emerald-400' : 'bg-rose-400'}`} />
                                        {book.available ? 'Available' : 'Checked Out'}
                                      </span>
                                    </div>
                                  </div>

                                  <div className="mt-4 border-t border-[#1E293B] pt-3">
                                    <div className="flex items-center justify-between gap-2">
                                      <button type="button" onClick={() => toggleSynopsis(book.id)} className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-400 hover:text-amber-300">
                                        <FileText className="h-3.5 w-3.5" />
                                        <span>{isExpanded ? 'Hide Synopsis' : 'Expand Synopsis'}</span>
                                        {isExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                                      </button>
                                      <button type="button" onClick={() => setInspectedBook(book)} className="text-[11px] text-slate-400 underline-offset-2 hover:text-slate-200 hover:underline">
                                        Inspect Record
                                      </button>
                                    </div>
                                    {isExpanded && (
                                      <div className="mt-3 space-y-2.5 rounded-xl border border-[#1E293B] bg-[#0B0F17]/75 p-3.5 text-xs leading-relaxed text-slate-300">
                                        <p>{book.synopsis}</p>
                                      </div>
                                    )}
                                  </div>
                                </article>
                              );
                            })}
                          </div>
                        </section>
                      </div>
                    )}
                  </>
                )}
              </div>
            ) : (
              <div className="space-y-5">
                <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
                  <div>
                    <h1 className="text-xl font-semibold tracking-tight text-slate-100 sm:text-2xl">Structured Catalogue Explorer</h1>
                    <p className="text-xs text-slate-400 sm:text-sm">Filter, sort, and inspect your real CSV catalogue records.</p>
                  </div>
                  <div className="font-mono text-xs text-slate-400">
                    Showing <span className="font-semibold text-amber-300">{explorerBooks.length}</span> of {catalogue.length} records
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[#1E293B] bg-[#131A26]/90 p-3.5 sm:grid-cols-12">
                  <div className="relative sm:col-span-6">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
                    <input type="text" value={explorerKeyword} onChange={(e) => setExplorerKeyword(e.target.value)} placeholder="Instant keyword search (ID, title, author, topic)..." className="w-full rounded-xl border border-[#1E293B] bg-[#0B0F17]/90 py-2 pr-3 pl-9 text-xs text-slate-100 placeholder-slate-500 focus:border-amber-500/50 focus:outline-none sm:text-sm" />
                  </div>
                  <div className="sm:col-span-3">
                    <div className="relative">
                      <SlidersHorizontal className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                      <select value={selectedSubject} onChange={(e) => setSelectedSubject(e.target.value)} className="w-full appearance-none rounded-xl border border-[#1E293B] bg-[#0B0F17]/90 py-2 pr-8 pl-9 text-xs text-slate-200 focus:border-amber-500/50 focus:outline-none sm:text-sm">
                        {subjects.map((subj) => <option key={subj} value={subj}>{subj === 'All' ? 'All Subjects' : subj}</option>)}
                      </select>
                      <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    </div>
                  </div>
                  <div className="sm:col-span-3">
                    <select value={availableOnly ? 'available' : 'all'} onChange={(e) => setAvailableOnly(e.target.value === 'available')} className="w-full rounded-xl border border-[#1E293B] bg-[#0B0F17]/90 px-3 py-2 text-xs text-slate-200 focus:border-amber-500/50 focus:outline-none sm:text-sm">
                      <option value="all">All Availability</option>
                      <option value="available">Available Only</option>
                    </select>
                  </div>
                </div>

                <div className="overflow-hidden rounded-2xl border border-[#1E293B] bg-[#131A26]/90 shadow-xl">
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-sm">
                      <thead>
                        <tr className="border-b border-[#1E293B] bg-[#0B0F17]/70 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                          <th className="px-4 py-3.5"><button type="button" onClick={() => handleSort('id')} className="inline-flex items-center gap-1.5 hover:text-slate-200">Book ID {renderSortIcon('id')}</button></th>
                          <th className="px-4 py-3.5"><button type="button" onClick={() => handleSort('title')} className="inline-flex items-center gap-1.5 hover:text-slate-200">Title & Author {renderSortIcon('title')}</button></th>
                          <th className="px-4 py-3.5"><button type="button" onClick={() => handleSort('subject')} className="inline-flex items-center gap-1.5 hover:text-slate-200">Subject {renderSortIcon('subject')}</button></th>
                          <th className="px-4 py-3.5"><button type="button" onClick={() => handleSort('year')} className="inline-flex items-center gap-1.5 hover:text-slate-200">Year {renderSortIcon('year')}</button></th>
                          <th className="px-4 py-3.5"><button type="button" onClick={() => handleSort('available')} className="inline-flex items-center gap-1.5 hover:text-slate-200">Status {renderSortIcon('available')}</button></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#1E293B]">
                        {explorerBooks.map((book) => (
                          <tr key={book.id} onClick={() => setInspectedBook(book)} className="cursor-pointer transition-colors hover:bg-[#192233]">
                            <td className="px-4 py-3.5 align-top whitespace-nowrap"><span className="rounded border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 font-mono text-xs font-medium text-amber-300">{book.id}</span></td>
                            <td className="px-4 py-3.5 align-top">
                              <div className="font-medium text-slate-100">{book.title}</div>
                              <div className="mt-0.5 text-xs text-slate-400">{book.author}</div>
                            </td>
                            <td className="px-4 py-3.5 align-top whitespace-nowrap"><span className="rounded-md border border-[#1E293B] bg-[#0B0F17]/70 px-2.5 py-1 text-xs text-slate-300">{book.subject}</span></td>
                            <td className="px-4 py-3.5 align-top font-mono text-xs whitespace-nowrap text-slate-300">{book.year}</td>
                            <td className="px-4 py-3.5 align-top whitespace-nowrap">
                              <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${book.available ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300' : 'border-rose-500/30 bg-rose-500/10 text-rose-300'}`}>
                                <span className={`h-1.5 w-1.5 rounded-full ${book.available ? 'bg-emerald-400' : 'bg-rose-400'}`} />
                                {book.available ? 'Available' : 'Checked Out'}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>

      {inspectedBook && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="fixed inset-0 bg-black/65 backdrop-blur-sm" onClick={() => setInspectedBook(null)} />
          <aside className="relative z-10 flex h-full w-full max-w-md flex-col justify-between overflow-y-auto border-l border-[#1E293B] bg-[#0F1520] p-6 shadow-2xl">
            <div className="space-y-6">
              <div className="flex items-start justify-between gap-4 border-b border-[#1E293B] pb-4">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="rounded-md border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 font-mono text-xs font-semibold text-amber-300">{inspectedBook.id}</span>
                    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${inspectedBook.available ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300' : 'border-rose-500/30 bg-rose-500/10 text-rose-300'}`}>
                      {inspectedBook.available ? 'Available' : 'Checked Out'}
                    </span>
                  </div>
                  <h2 className="text-lg font-semibold leading-snug text-slate-100">{inspectedBook.title}</h2>
                </div>
                <button type="button" onClick={() => setInspectedBook(null)} className="rounded-lg border border-[#1E293B] bg-[#131A26] p-1.5 text-slate-400 hover:text-white">
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-[#1E293B] bg-[#131A26]/80 p-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400"><User className="h-3.5 w-3.5 text-amber-400" /> Author</div>
                  <div className="mt-1 text-xs font-medium text-slate-100">{inspectedBook.author}</div>
                </div>
                <div className="rounded-xl border border-[#1E293B] bg-[#131A26]/80 p-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400"><Calendar className="h-3.5 w-3.5 text-amber-400" /> Published</div>
                  <div className="mt-1 font-mono text-xs font-medium text-slate-100">{inspectedBook.year}</div>
                </div>
                <div className="rounded-xl border border-[#1E293B] bg-[#131A26]/80 p-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400"><MapPin className="h-3.5 w-3.5 text-sky-400" /> Call Number</div>
                  <div className="mt-1 font-mono text-[11px] font-medium text-slate-200">{inspectedBook.callNumber}</div>
                </div>
                <div className="rounded-xl border border-[#1E293B] bg-[#131A26]/80 p-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400"><Hash className="h-3.5 w-3.5 text-sky-400" /> ISBN</div>
                  <div className="mt-1 font-mono text-[11px] font-medium text-slate-200">{inspectedBook.isbn}</div>
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-semibold tracking-wider text-slate-400 uppercase">Catalogue Description</h3>
                <p className="rounded-xl border border-[#1E293B] bg-[#131A26]/70 p-4 text-sm leading-relaxed text-slate-300">{inspectedBook.synopsis}</p>
              </div>
            </div>

            <div className="mt-6 border-t border-[#1E293B] pt-4">
              <button
                type="button"
                onClick={() => {
                  const target = inspectedBook;
                  setInspectedBook(null);
                  setSelectedSubject('All');
                  setAvailableOnly(false);
                  runSemanticSearch(`Summarize key topics and related books for ${target.id} ${target.title}`, 'All', false);
                }}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-amber-400"
              >
                <Sparkles className="h-4 w-4" /> Ask LibraryAI About This Volume
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

"use client";

import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  FileCheck2,
  FileSearch,
  FileUp,
  Loader2,
  LogOut,
  MessageSquareText,
  RefreshCw,
  Search,
  Sparkles,
} from "lucide-react";

type SyncStats = {
  added: number;
  modified: number;
  deleted: number;
  reindexed?: number;
  skipped: number;
};

type SourceCitation = {
  file_name: string;
  page_number: number | null;
  chunk_index: number | null;
  label: string;
};

type QueryResponse = {
  answer: string;
  sources: SourceCitation[];
};

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, "") ||
  "http://localhost:8000";

export default function Home() {
  const [token, setToken] = useState<string | null>(null);
  const [launching, setLaunching] = useState(false);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [question, setQuestion] = useState("");
  const [nResults, setNResults] = useState(5);
  const [answer, setAnswer] = useState("");
  const [displayedAnswer, setDisplayedAnswer] = useState("");
  const [sources, setSources] = useState<SourceCitation[]>([]);
  const [stats, setStats] = useState<SyncStats | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState("");
  const [uploading, setUploading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const busy = uploading || syncing || asking;

  const sourceSummary = useMemo(() => {
    if (sources.length === 0) return "";
    return sources
      .map((s) => (s.page_number ? `${s.file_name} p.${s.page_number}` : s.file_name))
      .join(", ");
  }, [sources]);

  useEffect(() => {
    const stored = window.localStorage.getItem("rag-token");
    if (stored) setToken(stored);
  }, []);

  useEffect(() => {
    if (!answer) {
      setDisplayedAnswer("");
      return;
    }

    const words = answer.split(/(\s+)/);
    let index = 0;
    setDisplayedAnswer("");

    const timer = window.setInterval(() => {
      index += 1;
      setDisplayedAnswer(words.slice(0, index).join(""));

      if (index >= words.length) {
        window.clearInterval(timer);
      }
    }, 28);

    return () => window.clearInterval(timer);
  }, [answer]);

  async function handleTryDemo() {
    setLaunching(true);
    setError("");
    try {
      const res = await fetch(`${API_BASE_URL}/auth/demo`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Could not start demo");
      window.localStorage.setItem("rag-token", data.token);
      setToken(data.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reach the server. Make sure the backend is running.");
    } finally {
      setLaunching(false);
    }
  }

  function handleLogout() {
    window.localStorage.removeItem("rag-token");
    setToken(null);
    setAnswer("");
    setDisplayedAnswer("");
    setSources([]);
    setStats(null);
    setUploadedFileName("");
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    setSelectedFile(e.target.files?.[0] ?? null);
    setUploadedFileName("");
    clearMessages();
  }

  async function handleUpload(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selectedFile) { setError("Choose a PDF or Word document first."); return; }
    setUploading(true);
    clearMessages();
    setUploadedFileName("");
    const body = new FormData();
    body.append("file", selectedFile);
    try {
      const data = await request<{ stats: SyncStats; file: string }>("/upload", { method: "POST", body });
      setStats(data.stats);
      setUploadedFileName(data.file);
      setNotice("Document uploaded and indexed successfully.");
    } catch (err) {
      setError(messageFromError(err));
    } finally {
      setUploading(false);
    }
  }

  async function handleSync() {
    setSyncing(true);
    clearMessages();
    try {
      const data = await request<{ stats: SyncStats }>("/sync", { method: "POST" });
      setStats(data.stats);
      setNotice("Document index refreshed.");
    } catch (err) {
      setError(messageFromError(err));
    } finally {
      setSyncing(false);
    }
  }

  async function handleQuestion(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!question.trim()) { setError("Enter a question."); return; }
    setAsking(true);
    clearMessages();
    setAnswer("");
    setDisplayedAnswer("");
    setSources([]);
    try {
      const data = await request<QueryResponse>("/query", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: question.trim(), n_results: nResults }),
      });
      setAnswer(data.answer);
      setSources(data.sources);
    } catch (err) {
      setError(messageFromError(err));
    } finally {
      setAsking(false);
    }
  }

  async function request<T>(path: string, init: RequestInit): Promise<T> {
    const headers = new Headers(init.headers);
    headers.set("Authorization", `Bearer ${token}`);
    const res = await fetch(`${API_BASE_URL}${path}`, { ...init, headers });
    const text = await res.text();
    const data = text ? JSON.parse(text) : {};
    if (res.status === 401) { handleLogout(); throw new Error("Session expired. Please try again."); }
    if (!res.ok) throw new Error(data.detail || `Request failed with ${res.status}`);
    return data as T;
  }

  function clearMessages() { setError(""); setNotice(""); }
  function messageFromError(err: unknown) {
    return err instanceof Error ? err.message : "Something went wrong.";
  }

  if (!token) {
    return (
      <main className="landing-shell">
        <section className="landing-hero">
          <p className="eyebrow">InsightVault AI</p>
          <h1>
            Ask questions.<br />
            Get grounded answers.
          </h1>
          <p className="landing-sub">
            Upload your documents and get AI-powered answers with source citations.
            Built with RAG, ChromaDB, and local LLMs.
          </p>

          <div className="landing-features">
            <div className="feature-card">
              <div className="feature-icon">
                <FileUp size={22} />
              </div>
              <strong>Upload</strong>
              <span>Drop in PDFs or Word docs. They get chunked, embedded, and indexed automatically.</span>
            </div>
            <div className="feature-card">
              <div className="feature-icon">
                <Search size={22} />
              </div>
              <strong>Ask</strong>
              <span>Type any question. The system retrieves the most relevant passages from your docs.</span>
            </div>
            <div className="feature-card">
              <div className="feature-icon">
                <Sparkles size={22} />
              </div>
              <strong>Get Answers</strong>
              <span>Receive grounded answers with exact page citations — powered by a local LLM.</span>
            </div>
          </div>

          <button
            className="primary-button cta-button"
            onClick={handleTryDemo}
            disabled={launching}
          >
            {launching ? (
              <Loader2 className="spin" size={20} />
            ) : (
              <Sparkles size={20} />
            )}
            {launching ? "Connecting..." : "Try Demo"}
          </button>

          {error && (
            <div className="message error landing-error">
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
          )}

          <p className="landing-footer-note">
            No signup required. Runs entirely on your local machine.
          </p>
        </section>
      </main>
    );
  }

  return (
    <main className="shell">
      <section className="topbar">
        <div>
          <p className="eyebrow">InsightVault AI</p>
          <h1>Document Intelligence</h1>
        </div>
        <button className="secondary-button" onClick={handleLogout}>
          <LogOut size={16} />
          Back to Home
        </button>
      </section>

      <section className="workspace">
        <aside className="side-panel">
          <form className="panel-block" onSubmit={handleUpload}>
            <label className={uploadedFileName ? "file-drop file-drop-success" : "file-drop"}>
              {uploadedFileName ? <FileCheck2 size={24} /> : <FileUp size={22} />}
              <span>{uploadedFileName || selectedFile?.name || "Choose a document"}</span>
              {uploadedFileName && <small>Uploaded and indexed</small>}
              <input type="file" accept=".pdf,.doc,.docx" onChange={handleFileChange} />
            </label>
            <button className="primary-button" type="submit" disabled={busy}>
              {uploading ? <Loader2 className="spin" size={18} /> : <FileUp size={18} />}
              Upload &amp; Index
            </button>
          </form>

          <button className="secondary-button" type="button" onClick={handleSync} disabled={busy}>
            {syncing ? <Loader2 className="spin" size={18} /> : <RefreshCw size={18} />}
            Sync Documents
          </button>

          {stats && (
            <div className="stats-grid" aria-label="Sync statistics">
              <Stat label="Added" value={stats.added} />
              <Stat label="Modified" value={stats.modified} />
              <Stat label="Deleted" value={stats.deleted} />
              <Stat label="Reindexed" value={stats.reindexed ?? 0} />
              <Stat label="Skipped" value={stats.skipped} />
            </div>
          )}
        </aside>

        <section className="main-panel">
          <form className="question-form" onSubmit={handleQuestion}>
            <label className="field">
              <span><MessageSquareText size={16} />Ask a question</span>
              <textarea
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="What would you like to know about your documents?"
                rows={4}
              />
            </label>
            <div className="query-controls">
              <label className="compact-field">
                <span>Results</span>
                <input
                  type="number" min={1} max={12} value={nResults}
                  onChange={(e) => setNResults(Number(e.target.value))}
                />
              </label>
              <button className="primary-button ask-button" type="submit" disabled={busy}>
                {asking ? <Loader2 className="spin" size={18} /> : <Search size={18} />}
                {asking ? "Searching..." : "Ask"}
              </button>
            </div>
          </form>

          {(error || notice) && (
            <div className={error ? "message error" : "message success"}>
              {error ? <AlertCircle size={18} /> : <CheckCircle2 size={18} />}
              <span>{error || notice}</span>
            </div>
          )}

          <section className="answer-panel">
            <div className="answer-header">
              <h2><Sparkles size={16} style={{ verticalAlign: "middle", marginRight: 6 }} />Answer</h2>
              {sourceSummary && <p>{sourceSummary}</p>}
            </div>
            <div className="answer-body">
              {displayedAnswer ? (
                <p className="typed-answer">
                  {displayedAnswer}
                  {displayedAnswer.length < answer.length && <span className="typing-caret" />}
                </p>
              ) : asking ? (
                <div className="empty-state active-wait">
                  <Loader2 className="spin" size={32} />
                  <strong>Searching your documents</strong>
                  <span>Retrieving the best passages before drafting the answer.</span>
                </div>
              ) : (
                <div className="empty-state">
                  <div className="empty-icon">
                    <BookOpen size={30} />
                  </div>
                  <strong>Ready for grounded answers</strong>
                  <span>Upload a document, ask a question, and AI-powered citations will appear here.</span>
                </div>
              )}
            </div>
          </section>

          {sources.length > 0 && (
            <section className="sources-panel">
              <h2><FileSearch size={16} style={{ verticalAlign: "middle", marginRight: 6 }} />Sources</h2>
              <div className="source-list">
                {sources.map((source) => (
                  <article className="source-item" key={source.label}>
                    <strong>{source.file_name}</strong>
                    <span>{source.page_number ? `Page ${source.page_number}` : "Full document"}</span>
                    <span>Chunk {source.chunk_index ?? "N/A"}</span>
                  </article>
                ))}
              </div>
            </section>
          )}
        </section>
      </section>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="stat">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

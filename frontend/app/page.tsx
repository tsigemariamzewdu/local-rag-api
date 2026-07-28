"use client";

import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  FileUp,
  Loader2,
  MessageSquareText,
  RefreshCw,
  Search,
  Shield,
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
  const [apiKey, setApiKey] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [question, setQuestion] = useState("");
  const [nResults, setNResults] = useState(5);
  const [answer, setAnswer] = useState("");
  const [sources, setSources] = useState<SourceCitation[]>([]);
  const [stats, setStats] = useState<SyncStats | null>(null);
  const [uploading, setUploading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const busy = uploading || syncing || asking;

  const sourceSummary = useMemo(() => {
    if (sources.length === 0) {
      return "";
    }

    return sources
      .map((source) =>
        source.page_number
          ? `${source.file_name} p.${source.page_number}`
          : source.file_name,
      )
      .join(", ");
  }, [sources]);

  useEffect(() => {
    const storedKey = window.localStorage.getItem("rag-api-key");
    if (storedKey) {
      setApiKey(storedKey);
    }
  }, []);

  function updateApiKey(value: string) {
    setApiKey(value);
    window.localStorage.setItem("rag-api-key", value);
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    setSelectedFile(event.target.files?.[0] ?? null);
    clearMessages();
  }

  async function handleUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedFile) {
      setError("Choose a PDF or Word document first.");
      return;
    }

    setUploading(true);
    clearMessages();

    const body = new FormData();
    body.append("file", selectedFile);

    try {
      const data = await request<{ stats: SyncStats; file: string }>("/upload", {
        method: "POST",
        body,
      });
      setStats(data.stats);
      setNotice(`${data.file} uploaded and indexed.`);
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
      const data = await request<{ stats: SyncStats }>("/sync", {
        method: "POST",
      });
      setStats(data.stats);
      setNotice("Document index refreshed.");
    } catch (err) {
      setError(messageFromError(err));
    } finally {
      setSyncing(false);
    }
  }

  async function handleQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!question.trim()) {
      setError("Enter a question.");
      return;
    }

    setAsking(true);
    clearMessages();

    try {
      const data = await request<QueryResponse>("/query", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          question: question.trim(),
          n_results: nResults,
        }),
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
    if (!apiKey.trim()) {
      throw new Error("Enter the backend API key.");
    }

    const headers = new Headers(init.headers);
    headers.set("X-API-Key", apiKey.trim());

    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers,
    });

    const text = await response.text();
    const data = text ? JSON.parse(text) : {};

    if (!response.ok) {
      throw new Error(data.detail || `Request failed with ${response.status}`);
    }

    return data as T;
  }

  function clearMessages() {
    setError("");
    setNotice("");
  }

  function messageFromError(err: unknown) {
    return err instanceof Error ? err.message : "Something went wrong.";
  }

  return (
    <main className="shell">
      <section className="topbar">
        <div>
          <p className="eyebrow">RAG Portfolio</p>
          <h1>Document Q&A</h1>
        </div>
        <div className="api-pill" title="Backend API base URL">
          {API_BASE_URL}
        </div>
      </section>

      <section className="workspace">
        <aside className="side-panel">
          <label className="field">
            <span>
              <Shield size={16} />
              API Key
            </span>
            <input
              type="password"
              value={apiKey}
              onChange={(event) => updateApiKey(event.target.value)}
              placeholder="X-API-Key"
              autoComplete="off"
            />
          </label>

          <form className="panel-block" onSubmit={handleUpload}>
            <label className="file-drop">
              <FileUp size={22} />
              <span>{selectedFile ? selectedFile.name : "Choose document"}</span>
              <input
                type="file"
                accept=".pdf,.doc,.docx"
                onChange={handleFileChange}
              />
            </label>
            <button className="primary-button" type="submit" disabled={busy}>
              {uploading ? <Loader2 className="spin" size={18} /> : <FileUp size={18} />}
              Upload
            </button>
          </form>

          <button className="secondary-button" type="button" onClick={handleSync} disabled={busy}>
            {syncing ? <Loader2 className="spin" size={18} /> : <RefreshCw size={18} />}
            Sync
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
              <span>
                <MessageSquareText size={16} />
                Question
              </span>
              <textarea
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                placeholder="Ask about your uploaded documents..."
                rows={5}
              />
            </label>

            <div className="query-controls">
              <label className="compact-field">
                <span>Results</span>
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={nResults}
                  onChange={(event) => setNResults(Number(event.target.value))}
                />
              </label>
              <button className="primary-button ask-button" type="submit" disabled={busy}>
                {asking ? <Loader2 className="spin" size={18} /> : <Search size={18} />}
                Ask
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
              <h2>Answer</h2>
              {sourceSummary && <p>{sourceSummary}</p>}
            </div>
            <div className="answer-body">
              {answer ? (
                <p>{answer}</p>
              ) : (
                <p className="empty-state">Answers appear here after a query.</p>
              )}
            </div>
          </section>

          {sources.length > 0 && (
            <section className="sources-panel">
              <h2>Sources</h2>
              <div className="source-list">
                {sources.map((source) => (
                  <article className="source-item" key={source.label}>
                    <strong>{source.file_name}</strong>
                    <span>
                      {source.page_number
                        ? `Page ${source.page_number}`
                        : "Page unavailable"}
                    </span>
                    <span>Chunk {source.chunk_index ?? "unknown"}</span>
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

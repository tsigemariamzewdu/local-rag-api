# InsightVault AI

A full-stack RAG (Retrieval-Augmented Generation) application that lets you upload documents and ask natural-language questions — receiving AI-generated answers grounded in your content with source citations.

![Next.js](https://img.shields.io/badge/Next.js-black?logo=next.js)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white)
![ChromaDB](https://img.shields.io/badge/ChromaDB-purple)
![Ollama](https://img.shields.io/badge/Ollama-black)

## Features

- **Document Upload** — Drop in PDFs or Word docs. They're parsed, chunked, embedded, and indexed automatically.
- **Semantic Search** — Ask questions in plain English. ChromaDB finds the most relevant passages via vector similarity.
- **Grounded Answers** — A local LLM generates answers from retrieved context only, with exact page citations.
- **Live Sync** — Detects added, modified, and deleted files. Keeps the vector index in sync with your documents.
- **Fully Local** — Runs entirely on your machine with Ollama. No external API keys or cloud dependencies.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js, React, TypeScript |
| Backend | FastAPI, Python |
| Vector DB | ChromaDB (persistent) |
| Database | SQLite via SQLAlchemy Async |
| LLM Runtime | Ollama (`llama3.1:8b`) |
| Embeddings | Ollama (`nomic-embed-text`) |
| Document Parsing | LangChain (PyPDFLoader, Docx2txtLoader) |
| Orchestration | Docker Compose |

## Architecture

```
Upload → Parse → Chunk → Embed → Store in ChromaDB
                                        ↓
Question → Embed → Vector Search → Retrieve Chunks → LLM → Answer + Citations
```

## Quick Start

### Prerequisites

- Python 3.10+
- Node.js 18+
- [Ollama](https://ollama.ai) installed and running

### 1. Pull the Ollama models

```bash
ollama pull llama3.1:8b
ollama pull nomic-embed-text
```

### 2. Start the backend

```bash
cp .env.example .env        # edit with your settings
pip install -r requirements.txt
uvicorn app.main:app --reload
```

Backend runs at `http://localhost:8000`.

### 3. Start the frontend

```bash
cd frontend
npm install
cp .env.example .env.local
npm run dev
```

Frontend runs at `http://localhost:3000`.

### Docker (alternative)

```bash
docker compose up --build
```

Then start the frontend separately with `npm run dev`.

## How It Works

1. **Upload** — A document is saved to the `docs/` folder and validated by file type.
2. **Parse & Chunk** — LangChain extracts text and splits it into ~500-character chunks with 50-character overlap.
3. **Embed** — Ollama's `nomic-embed-text` model generates a vector embedding for each chunk.
4. **Store** — Chunks, embeddings, and metadata are stored in ChromaDB. File state is tracked in SQLite.
5. **Query** — A question is embedded and matched against stored vectors via cosine similarity.
6. **Answer** — The top chunks are sent as context to `llama3.1:8b`, which generates a grounded answer with source labels.

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/health` | Health check |
| `POST` | `/auth/demo` | Get a demo token (no auth required) |
| `POST` | `/auth/login` | Authenticate with API key |
| `POST` | `/upload` | Upload and index a document |
| `POST` | `/sync` | Re-scan docs folder and update index |
| `POST` | `/query` | Ask a question, get an answer with sources |

## Project Structure

```
app/                        # FastAPI backend
├── api/                    # Route handlers (auth, upload, sync, query)
├── core/                   # Parser, sync engine
├── db/                     # SQLite registry, ChromaDB vector store
├── auth.py                 # JWT authentication
├── config.py               # Environment config
└── main.py                 # App entry point

frontend/                   # Next.js frontend
├── app/
│   ├── page.tsx            # Single-page UI (landing + workspace)
│   ├── globals.css         # All styles
│   └── layout.tsx          # Root layout
└── package.json

docs/                       # Uploaded documents (gitignored)
chroma_store/               # Vector database (gitignored)
```

## Design Decisions

- **Ollama over OpenAI** — Fully local inference. No API costs, no data leaves your machine.
- **ChromaDB over Pinecone/Weaviate** — Lightweight, persistent, zero-config vector store ideal for local-first apps.
- **SQLite file tracking** — SHA-256 hashing prevents re-indexing unchanged documents. Old vector chunks are cleaned up on file modification or deletion.
- **Single-page UI** — Minimal clicks from landing page to AI answer. Optimized for demo flow.

## License

MIT

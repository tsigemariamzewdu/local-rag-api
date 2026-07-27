# RAG Portfolio Project Prompt

This repository's master reference for development goals and architecture.

## System Role

Senior Backend & AI Engineer

## Project Objective

Design and implement a production-ready, fault-tolerant Retrieval-Augmented Generation (RAG) API using Python. The system must move beyond basic script execution by implementing idempotent data ingestion, a dual-database state management system, secure endpoints, and resilient error handling.

## Core Technical Stack

- API Framework: FastAPI
- Orchestration: LangChain
- Vector Database: Qdrant or ChromaDB
- State Management: SQLite or PostgreSQL
- Resilience/Retries: tenacity (Python)
- File Parsing: PyPDFLoader, python-docx

## Phase 1: The Idempotent Sync Engine (Data Pipeline)

Develop a background ingestion pipeline that processes local directories of documents (PDF, DOCX) ensuring absolute idempotency.

1. State Tracking (SQL): Maintain a `DocumentRegistry` table storing `file_path`, `sha256_hash`, `last_modified`, and an array of `vector_chunk_ids`.
2. File Hashing: Calculate the SHA-256 checksum for every file in the target directory.
3. Sync Logic:

- New Files: Parse, chunk, embed, store in Vector DB, and record the hash/chunk IDs in SQL.
- Unchanged Files: If the hash matches the SQL record, skip processing entirely.
- Modified Files: If the hash differs, retrieve old chunk IDs from SQL, delete them from the Vector DB, process the new file, and update SQL.
- Deleted Files: If a file is in SQL but missing from disk, delete its chunks from the Vector DB and remove the SQL row.

4. Metadata: Attach strict metadata to every text chunk, such as `file_name`, `chunk_id`, and `hash`, before embedding.

## Phase 2: Secure and Resilient API (FastAPI)

Expose the RAG system via a secure, modular REST API.

1. Authentication: Implement a dependency-injected security layer requiring a valid API key or JWT bearer token for all `/upload`, `/sync`, and `/query` endpoints.
2. Fault Tolerance: Wrap all external network calls, including embeddings API, LLM API, and remote vector DBs, in `try/except` blocks using the `tenacity` library for exponential backoff retries.
3. Graceful Degradation: Ensure that if an LLM provider experiences prolonged downtime, the application catches the failure and returns a structured HTTP 503 error without crashing the server or worker loops.

## Development Constraints

- Write modular, object-oriented or functional Python code.
- Separate concerns cleanly: database connections, routing, parsing, and LLM interactions must be in isolated modules.
- Provide robust logging for the sync engine to track added, modified, and deleted files during each run.

import uuid
import chromadb
from langchain_ollama import OllamaEmbeddings
from app.config import CHROMA_PATH, OLLAMA_BASE_URL, OLLAMA_EMBED_MODEL
from app.core.parser import INDEX_SCHEMA_VERSION

_embeddings = OllamaEmbeddings(base_url=OLLAMA_BASE_URL, model=OLLAMA_EMBED_MODEL)
_client = chromadb.PersistentClient(path=CHROMA_PATH)
_collection = _client.get_or_create_collection("rag_docs")


def add_chunks(chunks: list[dict]) -> list[str]:
    """Embed and store chunks. Returns list of assigned chunk IDs."""
    ids = [str(uuid.uuid4()) for _ in chunks]
    texts = [c["text"] for c in chunks]
    metadatas = [c["metadata"] for c in chunks]
    embeddings = _embeddings.embed_documents(texts)
    _collection.add(ids=ids, embeddings=embeddings, documents=texts, metadatas=metadatas)
    return ids


def delete_chunks(chunk_ids: list[str]):
    if chunk_ids:
        _collection.delete(ids=chunk_ids)


def needs_reindex_for_schema(chunk_ids: list[str]) -> bool:
    if not chunk_ids:
        return True

    stored = _collection.get(ids=chunk_ids, include=["metadatas"])
    metadatas = stored.get("metadatas") or []

    if len(metadatas) != len(chunk_ids):
        return True

    return any(meta.get("index_schema_version") != INDEX_SCHEMA_VERSION for meta in metadatas)


def query_collection(query: str, n_results: int = 5) -> list[dict]:
    embedding = _embeddings.embed_query(query)
    results = _collection.query(query_embeddings=[embedding], n_results=n_results)
    return [
        {"text": doc, "metadata": meta}
        for doc, meta in zip(results["documents"][0], results["metadatas"][0])
    ]

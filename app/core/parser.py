import hashlib
from pathlib import Path
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_community.document_loaders import PyPDFLoader, Docx2txtLoader

CHUNK_SIZE    = 500
CHUNK_OVERLAP = 50
INDEX_SCHEMA_VERSION = "2026-07-page-citations"

_splitter = RecursiveCharacterTextSplitter(chunk_size=CHUNK_SIZE, chunk_overlap=CHUNK_OVERLAP)


def compute_sha256(file_path: str) -> str:
    h = hashlib.sha256()
    with open(file_path, "rb") as f:
        for block in iter(lambda: f.read(65536), b""):
            h.update(block)
    return h.hexdigest()


def parse_file(file_path: str) -> list[dict]:
    """Returns list of {text, metadata} dicts ready for embedding."""
    path = Path(file_path)
    suffix = path.suffix.lower()

    if suffix == ".pdf":
        loader = PyPDFLoader(file_path)
    elif suffix in (".docx", ".doc"):
        loader = Docx2txtLoader(file_path)
    else:
        raise ValueError(f"Unsupported file type: {suffix}")

    docs = loader.load()
    chunks = _splitter.split_documents(docs)
    file_hash = compute_sha256(file_path)

    return [
        {
            "text": chunk.page_content,
            "metadata": _build_metadata(path, file_path, file_hash, i, chunk.metadata),
        }
        for i, chunk in enumerate(chunks)
    ]


def _build_metadata(path: Path, file_path: str, file_hash: str, chunk_index: int,
                    loader_metadata: dict) -> dict:
    metadata = {
        "file_name": path.name,
        "file_path": file_path,
        "chunk_index": chunk_index,
        "hash": file_hash,
        "index_schema_version": INDEX_SCHEMA_VERSION,
    }

    page = loader_metadata.get("page")
    if isinstance(page, int):
        metadata["page_number"] = page + 1

    return metadata

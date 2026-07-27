import hashlib
import os
from pathlib import Path
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_community.document_loaders import PyPDFLoader, Docx2txtLoader

CHUNK_SIZE    = 500
CHUNK_OVERLAP = 50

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
            "metadata": {
                "file_name": path.name,
                "file_path": file_path,
                "chunk_index": i,
                "hash": file_hash,
            },
        }
        for i, chunk in enumerate(chunks)
    ]

from dotenv import load_dotenv
import os

load_dotenv()

API_KEY        = os.getenv("API_KEY")
JWT_SECRET     = os.getenv("JWT_SECRET")
CHROMA_PATH    = os.getenv("CHROMA_PATH", "./chroma_store")
DATABASE_URL   = os.getenv("DATABASE_URL", "sqlite+aiosqlite:///./rag_state.db")
DOCS_DIR       = os.getenv("DOCS_DIR", "./docs")
OLLAMA_BASE_URL   = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434")
OLLAMA_MODEL      = os.getenv("OLLAMA_MODEL", "llama3.1:8b")
OLLAMA_EMBED_MODEL = os.getenv("OLLAMA_EMBED_MODEL", "nomic-embed-text")
CORS_ORIGINS = [
    origin.strip()
    for origin in os.getenv("CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000").split(",")
    if origin.strip()
]

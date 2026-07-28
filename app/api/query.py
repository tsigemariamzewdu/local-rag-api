from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from tenacity import retry, stop_after_attempt, wait_exponential, RetryError
from langchain_ollama import ChatOllama
from langchain_core.messages import HumanMessage, SystemMessage
from app.auth import require_api_key
from app.config import OLLAMA_BASE_URL, OLLAMA_MODEL
from app.db.vector import query_collection

router = APIRouter()

_llm = ChatOllama(base_url=OLLAMA_BASE_URL, model=OLLAMA_MODEL)


class QueryRequest(BaseModel):
    question: str
    n_results: int = 5


class SourceCitation(BaseModel):
    file_name: str
    page_number: int | None = None
    chunk_index: int | None = None
    label: str


@retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=2, max=10))
def _call_llm(messages: list) -> str:
    return _llm.invoke(messages).content


@router.post("/query", dependencies=[Depends(require_api_key)])
async def query(request: QueryRequest):
    results = query_collection(request.question, n_results=request.n_results)

    if not results:
        raise HTTPException(status_code=404, detail="No relevant documents found")

    sources = _build_sources(results)
    context = "\n\n".join(
        f"[{_source_label(r['metadata'])}]\n{r['text']}"
        for r in results
    )
    messages = [
        SystemMessage(
            content=(
                "You are a helpful assistant. Answer using only the provided context. "
                "When useful, mention the source label for supporting facts."
            )
        ),
        HumanMessage(content=f"Context:\n{context}\n\nQuestion: {request.question}"),
    ]

    try:
        answer = _call_llm(messages)
    except RetryError:
        raise HTTPException(status_code=503, detail="LLM service unavailable. Please try again later.")

    return {
        "answer": answer,
        "sources": sources,
    }


def _build_sources(results: list[dict]) -> list[dict]:
    seen = set()
    sources = []

    for result in results:
        metadata = result["metadata"]
        citation = SourceCitation(
            file_name=metadata["file_name"],
            page_number=metadata.get("page_number"),
            chunk_index=metadata.get("chunk_index"),
            label=_source_label(metadata),
        )
        key = (citation.file_name, citation.page_number, citation.chunk_index)

        if key not in seen:
            seen.add(key)
            sources.append(citation.dict())

    return sources


def _source_label(metadata: dict) -> str:
    file_name = metadata["file_name"]
    chunk_index = metadata.get("chunk_index")
    page_number = metadata.get("page_number")

    if page_number is not None:
        return f"{file_name}, page {page_number}, chunk {chunk_index}"

    return f"{file_name}, chunk {chunk_index}"

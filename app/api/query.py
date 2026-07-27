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


@retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=2, max=10))
def _call_llm(messages: list) -> str:
    return _llm.invoke(messages).content


@router.post("/query", dependencies=[Depends(require_api_key)])
async def query(request: QueryRequest):
    results = query_collection(request.question, n_results=request.n_results)

    if not results:
        raise HTTPException(status_code=404, detail="No relevant documents found")

    context = "\n\n".join(r["text"] for r in results)
    messages = [
        SystemMessage(content="You are a helpful assistant. Answer using only the provided context."),
        HumanMessage(content=f"Context:\n{context}\n\nQuestion: {request.question}"),
    ]

    try:
        answer = _call_llm(messages)
    except RetryError:
        raise HTTPException(status_code=503, detail="LLM service unavailable. Please try again later.")

    return {
        "answer": answer,
        "sources": [r["metadata"]["file_name"] for r in results],
    }

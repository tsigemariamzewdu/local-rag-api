import shutil
from pathlib import Path
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from app.auth import require_api_key
from app.config import DOCS_DIR
from app.core.sync_engine import run_sync
from app.db.sql import init_db

router = APIRouter()


@router.post("/upload", dependencies=[Depends(require_api_key)])
async def upload_document(file: UploadFile = File(...)):
    suffix = Path(file.filename).suffix.lower()
    if suffix not in {".pdf", ".docx", ".doc"}:
        raise HTTPException(status_code=400, detail="Only PDF and DOCX files are supported")

    dest = Path(DOCS_DIR) / file.filename
    dest.parent.mkdir(parents=True, exist_ok=True)

    with dest.open("wb") as f:
        shutil.copyfileobj(file.file, f)

    await init_db()
    stats = await run_sync()
    return {"status": "ok", "file": file.filename, "stats": stats}

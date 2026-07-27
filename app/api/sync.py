from fastapi import APIRouter, Depends, HTTPException
from app.auth import require_api_key
from app.core.sync_engine import run_sync
from app.db.sql import init_db

router = APIRouter()


@router.post("/sync", dependencies=[Depends(require_api_key)])
async def sync_documents():
    await init_db()
    try:
        stats = await run_sync()
        return {"status": "ok", "stats": stats}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

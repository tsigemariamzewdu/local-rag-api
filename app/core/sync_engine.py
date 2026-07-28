import json
import logging
import os
from pathlib import Path

from app.config import DOCS_DIR
from app.core.parser import compute_sha256, parse_file
from app.db.sql import AsyncSessionLocal, get_all_records, get_record, upsert_record, delete_record
from app.db.vector import add_chunks, delete_chunks, needs_reindex_for_schema

logger = logging.getLogger(__name__)


async def run_sync() -> dict:
    docs_path = Path(DOCS_DIR)
    supported = {".pdf", ".docx", ".doc"}

    disk_files = {
        str(p.resolve()): p
        for p in docs_path.rglob("*")
        if p.suffix.lower() in supported
    }

    stats = {"added": 0, "modified": 0, "deleted": 0, "reindexed": 0, "skipped": 0}

    async with AsyncSessionLocal() as session:
        db_records = await get_all_records(session)
        db_map = {r.file_path: r for r in db_records}

        # Handle deleted files
        for db_path in list(db_map):
            if db_path not in disk_files:
                chunk_ids = json.loads(db_map[db_path].vector_chunk_ids)
                delete_chunks(chunk_ids)
                await delete_record(session, db_path)
                logger.info(f"DELETED: {db_path}")
                stats["deleted"] += 1

        # Handle new and modified files
        for abs_path, p in disk_files.items():
            current_hash = compute_sha256(abs_path)
            last_modified = os.path.getmtime(abs_path)
            record = await get_record(session, abs_path)

            if record is None:
                chunks = parse_file(abs_path)
                ids = add_chunks(chunks)
                await upsert_record(session, abs_path, current_hash, last_modified, ids)
                logger.info(f"ADDED: {abs_path} ({len(ids)} chunks)")
                stats["added"] += 1

            elif record.sha256_hash != current_hash:
                old_ids = json.loads(record.vector_chunk_ids)
                delete_chunks(old_ids)
                chunks = parse_file(abs_path)
                ids = add_chunks(chunks)
                await upsert_record(session, abs_path, current_hash, last_modified, ids)
                logger.info(f"MODIFIED: {abs_path} ({len(ids)} chunks)")
                stats["modified"] += 1

            elif needs_reindex_for_schema(json.loads(record.vector_chunk_ids)):
                old_ids = json.loads(record.vector_chunk_ids)
                delete_chunks(old_ids)
                chunks = parse_file(abs_path)
                ids = add_chunks(chunks)
                await upsert_record(session, abs_path, current_hash, last_modified, ids)
                logger.info(f"REINDEXED: {abs_path} ({len(ids)} chunks)")
                stats["reindexed"] += 1

            else:
                logger.debug(f"SKIPPED: {abs_path}")
                stats["skipped"] += 1

    return stats

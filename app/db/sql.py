import json
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import DeclarativeBase, sessionmaker
from sqlalchemy import Column, String, Float, Text, select, delete
from app.config import DATABASE_URL

engine = create_async_engine(DATABASE_URL, echo=False)
AsyncSessionLocal = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


class DocumentRegistry(Base):
    __tablename__ = "document_registry"

    file_path      = Column(String, primary_key=True)
    sha256_hash    = Column(String, nullable=False)
    last_modified  = Column(Float, nullable=False)
    vector_chunk_ids = Column(Text, nullable=False, default="[]")  # JSON list


async def init_db():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)


async def get_record(session: AsyncSession, file_path: str) -> DocumentRegistry | None:
    result = await session.execute(select(DocumentRegistry).where(DocumentRegistry.file_path == file_path))
    return result.scalar_one_or_none()


async def upsert_record(session: AsyncSession, file_path: str, sha256_hash: str,
                        last_modified: float, chunk_ids: list[str]):
    record = await get_record(session, file_path)
    if record:
        record.sha256_hash = sha256_hash
        record.last_modified = last_modified
        record.vector_chunk_ids = json.dumps(chunk_ids)
    else:
        session.add(DocumentRegistry(
            file_path=file_path,
            sha256_hash=sha256_hash,
            last_modified=last_modified,
            vector_chunk_ids=json.dumps(chunk_ids),
        ))
    await session.commit()


async def delete_record(session: AsyncSession, file_path: str):
    await session.execute(delete(DocumentRegistry).where(DocumentRegistry.file_path == file_path))
    await session.commit()


async def get_all_records(session: AsyncSession) -> list[DocumentRegistry]:
    result = await session.execute(select(DocumentRegistry))
    return result.scalars().all()

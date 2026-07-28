from datetime import datetime, timedelta
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from jose import jwt, JWTError
from app.config import API_KEY, JWT_SECRET

_bearer = HTTPBearer()
_ALGORITHM = "HS256"
_EXPIRE_HOURS = 12


def create_token() -> str:
    payload = {"exp": datetime.utcnow() + timedelta(hours=_EXPIRE_HOURS)}
    return jwt.encode(payload, JWT_SECRET, algorithm=_ALGORITHM)


async def require_auth(credentials: HTTPAuthorizationCredentials = Depends(_bearer)):
    try:
        jwt.decode(credentials.credentials, JWT_SECRET, algorithms=[_ALGORITHM])
    except JWTError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired token")

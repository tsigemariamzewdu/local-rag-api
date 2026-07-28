from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel
from app.auth import create_token
from app.config import API_KEY

router = APIRouter()


class LoginRequest(BaseModel):
    password: str


@router.post("/auth/login")
async def login(body: LoginRequest):
    if body.password != API_KEY:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid password")
    return {"token": create_token()}


@router.post("/auth/demo")
async def demo():
    return {"token": create_token()}

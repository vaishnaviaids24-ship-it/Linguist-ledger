from fastapi import APIRouter, HTTPException
from app.models.schemas import UserCreate, UserLogin, Token, UserOut
from app.models.database import get_db
from app.services.auth_service import (
    create_access_token,
    hash_password,
    needs_rehash,
    verify_password,
)

router = APIRouter()

@router.post("/register", response_model=Token)
def register(user: UserCreate):
    if len(user.username.strip()) < 3:
        raise HTTPException(400, "Username must be at least 3 characters")
    if len(user.password) < 6:
        raise HTTPException(400, "Password must be at least 6 characters")

    conn = get_db()
    try:
        existing = conn.execute(
            "SELECT id FROM users WHERE username = ?", (user.username.strip(),)
        ).fetchone()
        if existing:
            raise HTTPException(400, "Username already taken")

        hashed = hash_password(user.password)
        cursor = conn.execute(
            "INSERT INTO users (username, hashed_password) VALUES (?, ?)",
            (user.username.strip(), hashed)
        )
        conn.commit()
        user_id = cursor.lastrowid
        new_user = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        token = create_access_token({"user_id": user_id, "username": user.username.strip()})
        return Token(
            access_token=token,
            token_type="bearer",
            user=UserOut(id=new_user["id"], username=new_user["username"], created_at=new_user["created_at"])
        )
    finally:
        conn.close()

@router.post("/login", response_model=Token)
def login(user: UserLogin):
    conn = get_db()
    try:
        db_user = conn.execute(
            "SELECT * FROM users WHERE username = ?", (user.username.strip(),)
        ).fetchone()
        if not db_user:
            raise HTTPException(401, "Invalid username or password")
        stored_hash = db_user["hashed_password"]
        if not verify_password(user.password, stored_hash):
            raise HTTPException(401, "Invalid username or password")
        if needs_rehash(stored_hash):
            conn.execute(
                "UPDATE users SET hashed_password = ? WHERE id = ?",
                (hash_password(user.password), db_user["id"])
            )
            conn.commit()

        token = create_access_token({"user_id": db_user["id"], "username": db_user["username"]})
        return Token(
            access_token=token,
            token_type="bearer",
            user=UserOut(id=db_user["id"], username=db_user["username"], created_at=db_user["created_at"])
        )
    finally:
        conn.close()

@router.get("/me", response_model=UserOut)
def me(current_user: dict = __import__('fastapi', fromlist=['Depends']).Depends(
    __import__('app.services.auth_service', fromlist=['get_current_user']).get_current_user
)):
    conn = get_db()
    try:
        user = conn.execute("SELECT * FROM users WHERE id = ?", (current_user["user_id"],)).fetchone()
        if not user:
            raise HTTPException(404, "User not found")
        return UserOut(id=user["id"], username=user["username"], created_at=user["created_at"])
    finally:
        conn.close()

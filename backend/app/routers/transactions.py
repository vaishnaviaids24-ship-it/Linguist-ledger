from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from typing import Optional
from datetime import datetime
from app.models.database import get_db
from app.services.auth_service import get_current_user

router = APIRouter()

class TransactionCreate(BaseModel):
    amount: float
    category: str = "Other"
    description: Optional[str] = None
    transaction_type: str  # Debit or Credit
    timestamp: Optional[str] = None

class TransactionOut(BaseModel):
    id: int
    user_id: int
    amount: float
    category: str
    description: Optional[str]
    transaction_type: str
    timestamp: str

@router.get("/", response_model=list[TransactionOut])
def get_transactions(
    category: Optional[str] = Query(None),
    transaction_type: Optional[str] = Query(None),
    date_from: Optional[str] = Query(None),
    date_to: Optional[str] = Query(None),
    limit: int = Query(100, le=500),
    current_user: dict = Depends(get_current_user)
):
    conn = get_db()
    try:
        query = "SELECT * FROM transactions WHERE user_id = ?"
        params = [current_user["user_id"]]

        if category:
            query += " AND category = ?"
            params.append(category)
        if transaction_type:
            query += " AND transaction_type = ?"
            params.append(transaction_type)
        if date_from:
            query += " AND date(timestamp) >= ?"
            params.append(date_from)
        if date_to:
            query += " AND date(timestamp) <= ?"
            params.append(date_to)

        query += " ORDER BY timestamp DESC LIMIT ?"
        params.append(limit)

        rows = conn.execute(query, params).fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()

@router.post("/", response_model=TransactionOut)
def create_transaction(
    txn: TransactionCreate,
    current_user: dict = Depends(get_current_user)
):
    if txn.amount <= 0:
        raise HTTPException(400, "Amount must be positive")
    if txn.transaction_type not in ("Debit", "Credit"):
        raise HTTPException(400, "transaction_type must be 'Debit' or 'Credit'")

    ts = txn.timestamp or datetime.now().isoformat()
    conn = get_db()
    try:
        cursor = conn.execute(
            """INSERT INTO transactions (user_id, amount, category, description, transaction_type, timestamp)
               VALUES (?, ?, ?, ?, ?, ?)""",
            (current_user["user_id"], txn.amount, txn.category,
             txn.description, txn.transaction_type, ts)
        )
        conn.commit()
        row = conn.execute("SELECT * FROM transactions WHERE id = ?", (cursor.lastrowid,)).fetchone()
        return dict(row)
    finally:
        conn.close()

@router.delete("/{txn_id}")
def delete_transaction(txn_id: int, current_user: dict = Depends(get_current_user)):
    conn = get_db()
    try:
        row = conn.execute(
            "SELECT * FROM transactions WHERE id = ? AND user_id = ?",
            (txn_id, current_user["user_id"])
        ).fetchone()
        if not row:
            raise HTTPException(404, "Transaction not found")
        conn.execute("DELETE FROM transactions WHERE id = ?", (txn_id,))
        conn.commit()
        return {"message": "Deleted"}
    finally:
        conn.close()

@router.get("/stats/summary")
def get_stats(current_user: dict = Depends(get_current_user)):
    conn = get_db()
    try:
        uid = current_user["user_id"]
        total_debit = conn.execute(
            "SELECT COALESCE(SUM(amount),0) FROM transactions WHERE user_id=? AND transaction_type='Debit'", (uid,)
        ).fetchone()[0]
        total_credit = conn.execute(
            "SELECT COALESCE(SUM(amount),0) FROM transactions WHERE user_id=? AND transaction_type='Credit'", (uid,)
        ).fetchone()[0]
        count = conn.execute(
            "SELECT COUNT(*) FROM transactions WHERE user_id=?", (uid,)
        ).fetchone()[0]
        by_category = conn.execute(
            """SELECT category, SUM(amount) as total FROM transactions
               WHERE user_id=? AND transaction_type='Debit'
               GROUP BY category ORDER BY total DESC""", (uid,)
        ).fetchall()
        return {
            "total_debit": round(total_debit, 2),
            "total_credit": round(total_credit, 2),
            "net": round(total_credit - total_debit, 2),
            "count": count,
            "by_category": {r["category"]: round(r["total"], 2) for r in by_category}
        }
    finally:
        conn.close()

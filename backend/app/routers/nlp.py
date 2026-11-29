from fastapi import APIRouter, Depends, UploadFile, File, HTTPException
from pydantic import BaseModel
from typing import Optional
import os
import tempfile
from app.models.database import get_db
from app.services.auth_service import get_current_user
from app.services.nlp_service import process_nl_message, CATEGORIES, CATEGORY_MAP

router = APIRouter()

class NLRequest(BaseModel):
    message: str

class NLResponse(BaseModel):
    intent: str
    response: str
    transaction_saved: bool = False
    transaction_id: Optional[int] = None
    query_result: Optional[dict] = None

def get_user_stats(user_id: int, conn) -> dict:
    total_debit = conn.execute(
        "SELECT COALESCE(SUM(amount),0) FROM transactions WHERE user_id=? AND transaction_type='Debit'", (user_id,)
    ).fetchone()[0]
    total_credit = conn.execute(
        "SELECT COALESCE(SUM(amount),0) FROM transactions WHERE user_id=? AND transaction_type='Credit'", (user_id,)
    ).fetchone()[0]
    count = conn.execute("SELECT COUNT(*) FROM transactions WHERE user_id=?", (user_id,)).fetchone()[0]
    by_cat = conn.execute(
        """SELECT category, SUM(amount) as total FROM transactions
           WHERE user_id=? AND transaction_type='Debit' GROUP BY category""", (user_id,)
    ).fetchall()
    return {
        "total_debit": round(total_debit, 2),
        "total_credit": round(total_credit, 2),
        "net": round(total_credit - total_debit, 2),
        "count": count,
        "by_category": {r["category"]: round(r["total"], 2) for r in by_cat}
    }

@router.post("/voice-to-budget", response_model=NLResponse)
async def voice_to_budget(
    request: NLRequest,
    current_user: dict = Depends(get_current_user)
):
    """
    Main endpoint: NL text → Intent Router → NL-to-SQL → Execute → NL Response
    Flow: message → Gemini AI → intent (record/query/clarify) → DB op → response
    """
    conn = get_db()
    try:
        user_id = current_user["user_id"]

        # Fetch recent transactions for context
        rows = conn.execute(
            "SELECT * FROM transactions WHERE user_id=? ORDER BY timestamp DESC LIMIT 50",
            (user_id,)
        ).fetchall()
        transactions = [dict(r) for r in rows]

        # Fetch stats for context
        stats = get_user_stats(user_id, conn)

        # Call AI
        result = await process_nl_message(request.message, transactions, stats)

        intent = result.get("intent", "error")
        ai_response = result.get("response", "I didn't understand that. Please try again.")

        # ── RECORD INTENT ──────────────────────────────────────────────
        if intent == "record" and "data" in result:
            data = result["data"]
            amount = float(data.get("amount", 0))
            if amount <= 0:
                return NLResponse(intent="clarify", response="I couldn't detect a valid amount. Could you rephrase?")

            # Validate that the user actually exists in the DB before inserting.
            # If the DB was recreated after the token was issued, the user_id from
            # the JWT won't match any row and SQLite raises a FOREIGN KEY constraint error.
            user_exists = conn.execute(
                "SELECT 1 FROM users WHERE id = ?", (user_id,)
            ).fetchone()
            if not user_exists:
                raise HTTPException(
                    status_code=401,
                    detail="Session is no longer valid — your account was not found. Please log in again."
                )

            cursor = conn.execute(
                """INSERT INTO transactions (user_id, amount, category, description, transaction_type, timestamp)
                   VALUES (?, ?, ?, ?, ?, ?)""",
                (
                    user_id,
                    amount,
                    data.get("category", "Other"),
                    data.get("description", request.message[:200]),
                    data.get("transaction_type", "Debit"),
                    data.get("timestamp") or __import__('datetime').datetime.now().isoformat()
                )
            )
            conn.commit()
            return NLResponse(
                intent="record",
                response=ai_response,
                transaction_saved=True,
                transaction_id=cursor.lastrowid
            )

        # ── QUERY INTENT ───────────────────────────────────────────────
        elif intent == "query":
            filters     = result.get("filter", {})
            query_type  = result.get("query_type", "sum")

            # ── BREAKDOWN: aggregate by category ───────────────────────
            if query_type == "breakdown":
                q = """SELECT category, COUNT(*) as cnt, SUM(amount) as total
                        FROM transactions
                        WHERE user_id = ? AND transaction_type = 'Debit'"""
                params = [user_id]
                if filters.get("date_from"):
                    q += " AND date(timestamp) >= ?"
                    params.append(filters["date_from"])
                if filters.get("date_to"):
                    q += " AND date(timestamp) <= ?"
                    params.append(filters["date_to"])
                q += " GROUP BY category ORDER BY total DESC"

                rows = conn.execute(q, params).fetchall()
                by_cat = [{
                    "category": r["category"],
                    "count": r["cnt"],
                    "total": round(r["total"], 2)
                } for r in rows]
                grand_total = sum(r["total"] for r in by_cat)
                ai_response = f"Here is your spending breakdown across {len(by_cat)} categories (Total: \u20b9{grand_total:,.2f})."
                return NLResponse(
                    intent="query",
                    response=ai_response,
                    query_result={
                        "type": "breakdown",
                        "total": round(grand_total, 2),
                        "count": len(by_cat),
                        "by_category": by_cat
                    }
                )

            # ── REGULAR FILTERED QUERY ─────────────────────────────────
            query = "SELECT * FROM transactions WHERE user_id = ?"
            params = [user_id]

            if filters.get("category"):
                cat_filter = filters["category"].lower()
                matched_cat = None
                
                # Check exact category match (case insensitive)
                for c in CATEGORIES:
                    if c.lower() == cat_filter:
                        matched_cat = c
                        break
                        
                # Check keywords in CATEGORY_MAP
                if not matched_cat:
                    for c, keywords in CATEGORY_MAP.items():
                        if cat_filter in keywords or any(kw in cat_filter for kw in keywords):
                            matched_cat = c
                            break
                            
                # Fallback to what AI provided
                if not matched_cat:
                    matched_cat = filters["category"]

                query += " AND category COLLATE NOCASE = ?"
                params.append(matched_cat)
            if filters.get("transaction_type"):
                query += " AND transaction_type = ?"
                params.append(filters["transaction_type"])
            if filters.get("date_from"):
                query += " AND date(timestamp) >= ?"
                params.append(filters["date_from"])
            if filters.get("date_to"):
                query += " AND date(timestamp) <= ?"
                params.append(filters["date_to"])

            rows = conn.execute(query, params).fetchall()
            txns = [dict(r) for r in rows]
            total = sum(t["amount"] for t in txns)
            count = len(txns)

            if "\u20b9" not in ai_response and total > 0:
                cat = filters.get("category", "all categories")
                ai_response = f"You have spent \u20b9{total:,.2f} across {count} transaction(s) on {cat}."

            txns_to_return = [] if query_type in ["sum", "count"] else txns[:10]

            return NLResponse(
                intent="query",
                response=ai_response,
                query_result={"type": query_type, "total": round(total, 2), "count": count, "transactions": txns_to_return}
            )

        # ── CLARIFY / OTHER ────────────────────────────────────────────
        else:
            return NLResponse(intent=intent, response=ai_response)

    finally:
        conn.close()

@router.post("/speech-to-text")
async def speech_to_text(audio: UploadFile = File(...), current_user: dict = Depends(get_current_user)):
    """
    Speech-to-Text using Google Speech Recognition (via SpeechRecognition library)
    """
    try:
        import speech_recognition as sr
    except ImportError:
        raise HTTPException(500, "speech_recognition not installed. Run: pip install SpeechRecognition")

    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
        content = await audio.read()
        tmp.write(content)
        tmp_path = tmp.name

    try:
        recognizer = sr.Recognizer()
        with sr.AudioFile(tmp_path) as source:
            audio_data = recognizer.record(source)
        text = recognizer.recognize_google(audio_data, language="en-IN")
        return {"text": text, "confidence": "high"}
    except sr.UnknownValueError:
        raise HTTPException(400, "Could not understand audio. Please speak clearly.")
    except sr.RequestError as e:
        raise HTTPException(503, f"Speech recognition service error: {str(e)}")
    finally:
        os.unlink(tmp_path)

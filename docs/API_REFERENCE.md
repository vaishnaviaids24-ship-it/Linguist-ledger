# Linguist-Ledger — API Reference

Base URL: `http://localhost:8000/api`
Interactive docs: `http://localhost:8000/docs`

---

## Auth

### POST /auth/register
Register a new user.

**Body:**
```json
{ "username": "alice", "password": "secret123" }
```
**Response:**
```json
{
  "access_token": "<jwt>",
  "token_type": "bearer",
  "user": { "id": 1, "username": "alice", "created_at": "2024-01-15T10:00:00" }
}
```

### POST /auth/login
Login with credentials.

**Body:** `{ "username": "alice", "password": "secret123" }`  
**Response:** same as register

### GET /auth/me
Get current user. Requires `Authorization: Bearer <token>`.

---

## Transactions

All endpoints require `Authorization: Bearer <token>`.

### GET /transactions/
List transactions for the current user.

**Query params:**
- `category` — filter by category
- `transaction_type` — `Debit` or `Credit`
- `date_from` — ISO date string
- `date_to` — ISO date string
- `limit` — max results (default 100)

### POST /transactions/
Manually create a transaction.

**Body:**
```json
{
  "amount": 500.0,
  "category": "Grocery",
  "description": "Weekly vegetables",
  "transaction_type": "Debit",
  "timestamp": "2024-01-15T14:30:00"
}
```

### DELETE /transactions/{id}
Delete a transaction by ID.

### GET /transactions/stats/summary
Aggregate stats for the current user.

**Response:**
```json
{
  "total_debit": 12500.00,
  "total_credit": 45000.00,
  "net": 32500.00,
  "count": 47,
  "by_category": {
    "Grocery": 3200.00,
    "Food": 2100.00,
    "Transport": 1800.00
  }
}
```

---

## NLP

### POST /nlp/voice-to-budget
Main NL-to-SQL pipeline endpoint.

**Body:** `{ "message": "I paid 500rs for groceries today" }`

**Response (record):**
```json
{
  "intent": "record",
  "response": "✓ Logged ₹500.00 for Grocery. Veggie run noted!",
  "transaction_saved": true,
  "transaction_id": 23,
  "query_result": null
}
```

**Response (query):**
```json
{
  "intent": "query",
  "response": "You spent ₹3,200.00 on Grocery across 8 transactions this month.",
  "transaction_saved": false,
  "transaction_id": null,
  "query_result": {
    "total": 3200.0,
    "count": 8,
    "transactions": [...]
  }
}
```

**Response (clarify):**
```json
{
  "intent": "clarify",
  "response": "I noticed an amount of ₹50. What was it spent on? (Food, Transport, Grocery…)",
  "transaction_saved": false,
  "transaction_id": null,
  "query_result": null
}
```

### POST /nlp/speech-to-text
Upload a WAV audio file for transcription.

**Form data:** `audio` — WAV file  
**Response:** `{ "text": "I paid five hundred rupees for groceries", "confidence": "high" }`

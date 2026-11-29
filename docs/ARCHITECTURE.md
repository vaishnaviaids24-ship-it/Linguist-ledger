# Linguist-Ledger — Architecture

## System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        BROWSER (React + Vite)                   │
│                                                                 │
│  ┌──────────┐  ┌──────────────────┐  ┌──────────────────────┐  │
│  │  Login / │  │  Chat Console    │  │  Transactions /      │  │
│  │  Register│  │  (NL → Budget)   │  │  Overview (Charts)   │  │
│  └──────────┘  └──────────────────┘  └──────────────────────┘  │
│         │              │                        │               │
│         └──────────────┴────────────────────────┘               │
│                        │ Axios (JWT Bearer)                     │
└────────────────────────┼────────────────────────────────────────┘
                         │ HTTP /api/*
┌────────────────────────┼────────────────────────────────────────┐
│              FastAPI Backend (Python)                           │
│                        │                                        │
│         ┌──────────────┼──────────────────┐                    │
│         ▼              ▼                  ▼                    │
│   /auth/*         /transactions/*    /nlp/voice-to-budget      │
│   register        list, create       ┌─────────────────────┐   │
│   login           delete, stats      │  NL-to-SQL Pipeline │   │
│   me                                 │                     │   │
│                                      │  1. Auth verify     │   │
│                                      │  2. Fetch context   │   │
│                                      │  3. Gemini AI call  │   │
│                                      │  4. Intent router   │   │
│                                      │     record → INSERT │   │
│                                      │     query  → SELECT │   │
│                                      │     clarify → ask   │   │
│                                      │  5. DB execution    │   │
│                                      │  6. NL response     │   │
│                                      └─────────────────────┘   │
│                        │                                        │
│                        ▼                                        │
│              ┌──────────────────┐                              │
│              │    SQLite DB     │                              │
│              │  users           │                              │
│              │  transactions    │                              │
│              └──────────────────┘                              │
│                        │                                        │
│                        ▼                                        │
│              ┌──────────────────┐                              │
│              │  Gemini 1.5 Flash│  (external API)              │
│              │  NL-to-SQL       │                              │
│              └──────────────────┘                              │
└─────────────────────────────────────────────────────────────────┘
```

## NL-to-SQL Pipeline Detail

```
User: "I bought 1kg tomatoes for 100rs"
          │
          ▼
    ┌───────────────────────────────────────┐
    │           Intent Router               │
    │  Gemini reads: amount=100, item=tomato│
    │  → intent: "record"                  │
    └───────────────┬───────────────────────┘
                    │
                    ▼
    ┌───────────────────────────────────────┐
    │         NL-to-SQL Extraction          │
    │  amount:           100.0              │
    │  category:         Grocery            │
    │  description:      1kg tomatoes       │
    │  transaction_type: Debit              │
    │  timestamp:        2024-01-15T...     │
    └───────────────┬───────────────────────┘
                    │
                    ▼
    ┌───────────────────────────────────────┐
    │          SQL Execution                │
    │  INSERT INTO transactions             │
    │  (user_id, amount, category,          │
    │   description, transaction_type,      │
    │   timestamp)                          │
    │  VALUES (42, 100.0, 'Grocery',        │
    │   '1kg tomatoes', 'Debit', '...')     │
    └───────────────┬───────────────────────┘
                    │
                    ▼
    ┌───────────────────────────────────────┐
    │         Response Formatter            │
    │  "✓ Logged ₹100.00 for Grocery.      │
    │   1kg tomatoes recorded!"            │
    └───────────────────────────────────────┘
```

## Edge Cases Handled

| Edge Case | Handling |
|-----------|----------|
| Ambiguous amount | intent=clarify → "What did you spend it on?" |
| Currency variants | "100rs" / "hundred rupees" / "1k" → 100.0 |
| Date context | "yesterday" → datetime.now() - 1 day |
| Negative queries | Compute total minus filtered category |
| No results | Returns count=0, total=0.0 with friendly message |
| Gemini unavailable | Falls back to rule-based parser |
| Invalid JSON from AI | Caught, fallback parser used |

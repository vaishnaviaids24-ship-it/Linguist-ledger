import os
import json
import re
from datetime import datetime, timedelta
from typing import Optional
import google.generativeai as genai
from dotenv import load_dotenv

load_dotenv()
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")

CATEGORIES = [
    "Groceries", "Food & Dining", "Transport & Travel", "Subscriptions", "Housing & Rent",
    "Utilities & Bills", "Entertainment", "Health & Fitness", "Shopping", "Personal Care",
    "Education", "Investments", "Salary", "Freelance/Business", "Gift/Transfer", "Refund", "Other"
]

CATEGORY_MAP = {
    'Groceries': ['grocery', 'groceries', 'vegetables', 'veggies', 'tomato', 'onion', 'milk', 'supermarket', 'mart', 'ration'],
    'Food & Dining': ['food', 'lunch', 'dinner', 'breakfast', 'restaurant', 'swiggy', 'zomato', 'pizza', 'burger', 'chai', 'coffee', 'eat', 'cafe', 'dining', 'snacks'],
    'Transport & Travel': ['uber', 'ola', 'auto', 'bus', 'train', 'metro', 'petrol', 'fuel', 'cab', 'taxi', 'transport', 'flight', 'ticket', 'hotel', 'travel', 'rickshaw'],
    'Subscriptions': ['netflix', 'amazon prime', 'spotify', 'subscription', 'hotstar', 'disney', 'youtube premium'],
    'Housing & Rent': ['rent', 'house', 'apartment', 'pg', 'hostel', 'maintenance', 'brokerage'],
    'Utilities & Bills': ['electricity', 'water', 'internet', 'broadband', 'gas', 'utility', 'bill', 'recharge', 'jio', 'airtel', 'wifi'],
    'Entertainment': ['movie', 'cinema', 'concert', 'game', 'entertainment', 'park', 'event'],
    'Health & Fitness': ['medicine', 'doctor', 'hospital', 'pharmacy', 'medical', 'health', 'gym', 'chemist', 'workout', 'fitness'],
    'Shopping': ['shopping', 'clothes', 'amazon', 'flipkart', 'shirt', 'shoes', 'dress', 'bought', 'electronics', 'phone', 'laptop', 'myntra', 'apparel'],
    'Personal Care': ['salon', 'haircut', 'cosmetics', 'beauty', 'spa', 'makeup', 'skincare'],
    'Education': ['course', 'book', 'tuition', 'school', 'college', 'fee', 'udemy', 'coursera', 'class'],
    'Investments': ['investment', 'mutual fund', 'sip', 'stock', 'shares', 'fd', 'deposit', 'crypto', 'gold'],
    'Salary': ['salary', 'wages', 'paycheck', 'stipend', 'bonus'],
    'Freelance/Business': ['freelance', 'client', 'project', 'business', 'consulting'],
    'Gift/Transfer': ['gift', 'transfer', 'sent to', 'received from', 'friend', 'family', 'shagun'],
    'Refund': ['refund', 'cashback', 'returned'],
}

SYSTEM_PROMPT = """You are Linguist-Ledger AI, an NL-to-SQL intent engine for personal budget management in India.

DATABASE SCHEMA:
Table: transactions
Columns: id (INTEGER PK), user_id (INTEGER), amount (REAL), category (TEXT),
         description (TEXT), transaction_type (TEXT: 'Debit'|'Credit'), timestamp (TEXT ISO8601)

VALID CATEGORIES: Groceries, Food & Dining, Transport & Travel, Subscriptions, Housing & Rent,
                  Utilities & Bills, Entertainment, Health & Fitness, Shopping, Personal Care,
                  Education, Investments, Salary, Freelance/Business, Gift/Transfer, Refund, Other

RULES:
1. Currency normalization: "100rs", "100 rupees", "hundred rupees", "1k", "100 bucks", "₹100" → float
2. Date context (relative to TODAY): "today", "yesterday", "this week", "last week", "this month", "last month"
3. DEBIT (spending/purchase) triggers: bought, spent, paid, purchased, ordered, got [item] for [price], picked up, grabbed
   - "got TV for 18000" = buying a TV = Debit
   - "got groceries for 500" = bought groceries = Debit
   - "got medicine for 200" = purchased medicine = Debit
4. CREDIT (earnings/income) triggers: received, salary, income, earned, got paid, got salary, refund, credited, deposited
   - "got salary of 45000" = received salary = Credit
   - "got 5000 from client" = received payment = Credit
   - "got refund" = Credit
   CRITICAL DISAMBIGUATION: If "got" is followed by a tangible item/product (TV, phone, shoes, groceries, etc.) and a price, it is a PURCHASE = Debit.
   Only treat "got" as Credit if it clearly refers to receiving money (salary, payment, refund, from someone).
5. If amount present but NO category → intent = "clarify"
6. For negative queries like "how much did I NOT spend on X" → compute total minus category amount
7. Always return ONLY valid JSON, no markdown fences, no preamble

RESPONSE FORMATS:

For recording a transaction:
{
  "intent": "record",
  "data": {
    "amount": <float>,
    "category": "<one of VALID CATEGORIES>",
    "description": "<concise description>",
    "transaction_type": "Debit" or "Credit",
    "timestamp": "<ISO8601 datetime>"
  },
  "response": "<warm confirmation in natural English with rupee symbol>"
}

For querying/retrieval:
{
  "intent": "query",
  "query_type": "sum" | "count" | "list" | "single" | "breakdown",
  "filter": {
    "category": "<category or null>",
    "transaction_type": "Debit" | "Credit" | null,
    "date_from": "<ISO date or null>",
    "date_to": "<ISO date or null>"
  },
  "response": "<answer computed from the user stats provided>"
}

Use query_type "breakdown" when the user asks for spending across ALL categories
(e.g. "how much did I spend on each category", "show category breakdown", "spending by category").
For breakdown queries set category to null and transaction_type to "Debit".

For ambiguous/incomplete input:
{
  "intent": "clarify",
  "response": "<specific clarifying question>"
}
"""

def get_date_range(period: str):
    today = datetime.now().date()
    if period == "today":
        return str(today), str(today)
    elif period == "yesterday":
        y = today - timedelta(days=1)
        return str(y), str(y)
    elif period in ("this_week", "last_7_days"):
        return str(today - timedelta(days=7)), str(today)
    elif period == "this_month":
        start = today.replace(day=1)
        return str(start), str(today)
    elif period == "last_month":
        first_this = today.replace(day=1)
        last_last = first_this - timedelta(days=1)
        first_last = last_last.replace(day=1)
        return str(first_last), str(last_last)
    return None, None

def normalize_amount(text: str) -> Optional[float]:
    """Normalize various currency expressions to float"""
    text = text.lower().strip()
    # Handle "k" suffix
    text = re.sub(r'(\d+(?:\.\d+)?)\s*k\b', lambda m: str(float(m.group(1)) * 1000), text)
    # Remove currency words/symbols
    for word in ['rupees', 'rupee', 'rs', '₹', 'bucks', 'buck', 'inr']:
        text = text.replace(word, '')
    # Handle written numbers
    num_words = {'hundred': '100', 'thousand': '1000', 'lakh': '100000'}
    for word, val in num_words.items():
        text = text.replace(word, val)
    text = text.strip()
    try:
        return float(text)
    except ValueError:
        return None

def build_context_message(user_message: str, transactions: list, stats: dict, today: str) -> str:
    """Build a rich context message for the AI"""
    tx_lines = []
    for t in transactions[-30:]:  # last 30 transactions
        tx_lines.append(
            f"{t['timestamp'][:10]}|{t['transaction_type']}|{t['category']}|₹{t['amount']}|{t['description']}"
        )
    tx_context = "\n".join(tx_lines) if tx_lines else "No transactions yet."

    cat_breakdown = json.dumps(stats.get("by_category", {}), ensure_ascii=False)

    return f"""TODAY: {today}

USER FINANCIAL SUMMARY:
- Total Spent (Debits): ₹{stats.get('total_debit', 0):.2f}
- Total Received (Credits): ₹{stats.get('total_credit', 0):.2f}
- Net Balance: ₹{stats.get('net', 0):.2f}
- Transaction Count: {stats.get('count', 0)}
- Spending by Category: {cat_breakdown}

RECENT TRANSACTIONS (newest first):
{tx_context}

USER MESSAGE: {user_message}"""

async def process_nl_message(
    user_message: str,
    transactions: list,
    stats: dict
) -> dict:
    """Main NLP processing function"""
    today = datetime.now().strftime("%Y-%m-%d")

    if not GEMINI_API_KEY or GEMINI_API_KEY == "":
        # Fallback: simple rule-based parser when no API key
        return fallback_parser(user_message, today)

    try:
        genai.configure(api_key=GEMINI_API_KEY)
        model = genai.GenerativeModel(
            model_name="gemini-1.5-flash",
            system_instruction=SYSTEM_PROMPT
        )
        context_msg = build_context_message(user_message, transactions, stats, today)
        response = model.generate_content(context_msg)
        raw = response.text.strip()
        # Strip markdown fences if present
        raw = re.sub(r'^```json\s*', '', raw)
        raw = re.sub(r'\s*```$', '', raw)
        parsed = json.loads(raw)
        return parsed
    except json.JSONDecodeError as e:
        return {"intent": "error", "response": f"AI returned invalid JSON: {str(e)}. Raw: {raw[:200]}"}
    except Exception as e:
        # Fallback to rule-based
        return fallback_parser(user_message, today)

def fallback_parser(text: str, today: str) -> dict:
    """Rule-based fallback parser when Gemini API is unavailable"""
    text_lower = text.lower()

    # Strong query intent signals — leading question words or question phrases
    # Does NOT require '?' so queries like "how much did I spend on each category" work
    QUERY_STARTERS = [
        'how much', 'how many', 'show me', 'show my', 'show all',
        'list my', 'list all', 'what is', 'what are', 'what was',
        'give me', 'total spent', 'total received', 'summary',
    ]
    # These words are valid query signals only when NOT preceded by a verb of action
    # ("spent 200" = record, but a sentence starting with them as context clues below)
    QUESTION_WORDS = ['how', 'what', 'show', 'list', 'summary', 'breakdown', 'report']

    is_breakdown = any(p in text_lower for p in [
        'each category', 'by category', 'per category', 'category breakdown',
        'category wise', 'categorywise', 'all categories', 'breakdown'
    ])

    is_query = (
        is_breakdown
        or any(qs in text_lower for qs in QUERY_STARTERS)
        or (text_lower.split()[0] in QUESTION_WORDS if text_lower.split() else False)
        or '?' in text
    )

    if is_query:
        # Breakdown query — no specific category, show all
        if is_breakdown:
            date_from, date_to = None, None
            if 'this month' in text_lower:
                date_from, date_to = get_date_range('this_month')
            elif 'last month' in text_lower:
                date_from, date_to = get_date_range('last_month')
            elif 'this week' in text_lower or 'last week' in text_lower:
                date_from, date_to = get_date_range('this_week')
            elif 'today' in text_lower:
                date_from, date_to = get_date_range('today')
            return {
                "intent": "query",
                "query_type": "breakdown",
                "filter": {
                    "category": None,
                    "transaction_type": "Debit",
                    "date_from": date_from,
                    "date_to": date_to
                },
                "response": "Here is your spending breakdown by category."
            }

        # Regular filtered query
        is_list = any(p in text_lower for p in [
            'list ', 'show all', 'show my transactions', 'show me transactions',
            'all transactions', 'recent transactions', 'latest transactions',
        ]) or 'show me' in text_lower
        is_count = any(p in text_lower for p in ['how many', 'count ', 'number of'])

        category = None
        for cat, keywords in CATEGORY_MAP.items():
            if any(kw in text_lower for kw in keywords):
                category = cat
                break
        if not category:
            for cat in CATEGORIES:
                if cat.lower() in text_lower:
                    category = cat
                    break

        date_from, date_to = None, None
        if 'this month' in text_lower:
            date_from, date_to = get_date_range('this_month')
        elif 'last month' in text_lower:
            date_from, date_to = get_date_range('last_month')
        elif 'this week' in text_lower or 'last week' in text_lower:
            date_from, date_to = get_date_range('this_week')
        elif 'today' in text_lower:
            date_from, date_to = get_date_range('today')

        # Decide if asking about credits or debits
        tx_type = "Debit"
        if any(w in text_lower for w in ['earn', 'income', 'salary', 'credit', 'received']):
            tx_type = "Credit"

        if is_list:
            query_type = "list"
        elif is_count:
            query_type = "count"
        else:
            query_type = "sum"

        # A general list should include both debits and credits.
        if (is_list or is_count) and not any(w in text_lower for w in [
            'spent', 'expense', 'expenses', 'debit', 'income', 'salary',
            'credit', 'received', 'earnings', 'earn',
        ]):
            tx_type = None

        return {
            "intent": "query",
            "query_type": query_type,
            "filter": {
                "category": category,
                "transaction_type": tx_type,
                "date_from": date_from,
                "date_to": date_to
            },
            "response": "Here is your spending summary based on your transactions."
        }

    # Extract amount using regex
    amount_match = re.search(r'[\₹]?\s*(\d+(?:\.\d+)?)\s*(?:rs|rupees?|bucks?|k)?', text_lower)
    if not amount_match:
        return {
            "intent": "clarify",
            "response": "I couldn't detect an amount. Could you rephrase? E.g. 'I paid 200rs for groceries'"
        }

    amount = float(amount_match.group(1))
    if 'k' in text_lower[amount_match.start():amount_match.end()+2]:
        amount *= 1000

    # Detect transaction type
    # "got" alone is ambiguous — only treat as credit with financial receipt context
    credit_strong = ['received', 'salary', 'income', 'earned', 'refund', 'credited', 'deposited', 'got paid', 'got salary']
    is_credit_strong = any(w in text_lower for w in credit_strong)
    # "got X from someone" pattern = credit; "got X for price" = debit (purchase)
    got_credit_pattern = bool(re.search(r'\bgot\b.{0,30}\bfrom\b', text_lower)) and not bool(re.search(r'\bgot\b.{0,40}\bfor\b.{0,10}\d', text_lower))
    is_credit = is_credit_strong or got_credit_pattern
    tx_type = 'Credit' if is_credit else 'Debit'

    # Detect category
    category = 'Other'
    for cat, keywords in CATEGORY_MAP.items():
        if any(kw in text_lower for kw in keywords):
            category = cat
            break
    if category == 'Other':
        for cat in CATEGORIES:
            if cat.lower() in text_lower:
                category = cat
                break

    # If no category found and it's a debit → clarify
    if category == 'Other' and tx_type == 'Debit' and 'other' not in text_lower:
        pass  # keep Other as default

    # Detect date
    timestamp = datetime.now().isoformat()
    if 'yesterday' in text_lower:
        timestamp = (datetime.now() - timedelta(days=1)).isoformat()
    elif 'last week' in text_lower:
        timestamp = (datetime.now() - timedelta(days=7)).isoformat()

    # Build description
    description = text[:100]  # Use original message as description

    return {
        "intent": "record",
        "data": {
            "amount": amount,
            "category": category,
            "description": description,
            "transaction_type": tx_type,
            "timestamp": timestamp
        },
        "response": f"✓ Logged ₹{amount:.2f} for {category}. {'Debit' if tx_type == 'Debit' else 'Credit'} recorded!"
    }

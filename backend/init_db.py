"""
Standalone database initialization script.
Run: python init_db.py
"""
import sqlite3
import os

DB_PATH = os.path.join(os.path.dirname(__file__), "ledger.db")

def init():
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()

    c.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            hashed_password TEXT NOT NULL,
            created_at TEXT DEFAULT (datetime('now'))
        )
    """)

    c.execute("""
        CREATE TABLE IF NOT EXISTS transactions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            amount REAL NOT NULL,
            category TEXT NOT NULL DEFAULT 'Other',
            description TEXT,
            transaction_type TEXT NOT NULL CHECK(transaction_type IN ('Debit','Credit')),
            timestamp TEXT DEFAULT (datetime('now')),
            FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
        )
    """)

    # Sample data for demonstration
    c.execute("SELECT COUNT(*) FROM users").fetchone()
    
    conn.commit()
    conn.close()
    print(f"OK Database created at: {DB_PATH}")
    print("Tables: users, transactions")
    print("Ready to use!")

if __name__ == "__main__":
    init()

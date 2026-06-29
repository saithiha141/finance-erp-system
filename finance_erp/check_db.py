import sqlite3, os

db = "erp_data.db"
if not os.path.exists(db):
    exit(0)

try:
    conn = sqlite3.connect(db)
    row = conn.execute("SELECT COUNT(*) FROM users WHERE username='admin'").fetchone()
    count = row[0] if row else 0
    conn.close()
    if count == 0:
        os.remove(db)
        print("Removed stale database (no admin user found)")
    else:
        print("Database OK")
except Exception as e:
    conn.close()
    if os.path.exists(db):
        os.remove(db)
        print(f"Removed corrupted database: {e}")

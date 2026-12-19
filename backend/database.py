import os
from pathlib import Path
import mysql.connector

MYSQL_CONFIG = {
    "host": os.environ.get("DB_HOST", "127.0.0.1"),
    "port": int(os.environ.get("DB_PORT", "3306")),
    "user": os.environ.get("DB_USER", "root"),
    "password": os.environ.get("DB_PASSWORD", ""),
    "database": os.environ.get("DB_NAME", "smart_brand_fusion"),
    "charset": "utf8mb4",
}

SCHEMA_PATH = Path(__file__).resolve().parent / "schema.sql"


def get_connection(use_database=True):
    """Create a MySQL connection to XAMPP MariaDB/MySQL."""
    cfg = dict(MYSQL_CONFIG)
    if not use_database:
        cfg.pop("database", None)
    return mysql.connector.connect(**cfg)


def init_database():
    """Create the smart_brand_fusion database, 10 tables, and sample data if needed."""
    sql_text = SCHEMA_PATH.read_text(encoding="utf-8")
    conn = get_connection(use_database=False)
    try:
        cursor = conn.cursor()
        # Execute statements separated by semicolons
        statements = [stmt.strip() for stmt in sql_text.split(";") if stmt.strip()]
        for stmt in statements:
            cursor.execute(stmt)
        conn.commit()
    finally:
        cursor.close()
        conn.close()


if __name__ == "__main__":
    init_database()
    print("Initialized XAMPP MySQL database 'smart_brand_fusion' successfully.")

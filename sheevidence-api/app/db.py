from contextlib import contextmanager
from typing import Any

from psycopg.rows import dict_row
from psycopg.types.json import Jsonb
from psycopg_pool import ConnectionPool

from .config import DATABASE_URL

# prepare_threshold=None keeps it working through Supabase's connection pooler.
pool = ConnectionPool(
    DATABASE_URL,
    min_size=1,
    max_size=8,
    open=False,
    kwargs={"row_factory": dict_row, "prepare_threshold": None, "autocommit": True},
)


def open_pool() -> None:
    pool.open(wait=True, timeout=30)


def close_pool() -> None:
    pool.close()


def all_rows(sql: str, params: Any = None) -> list[dict]:
    with pool.connection() as conn:
        return conn.execute(sql, params).fetchall()


def one(sql: str, params: Any = None) -> dict | None:
    with pool.connection() as conn:
        return conn.execute(sql, params).fetchone()


def run(sql: str, params: Any = None) -> None:
    with pool.connection() as conn:
        conn.execute(sql, params)


@contextmanager
def transaction():
    with pool.connection() as conn:
        with conn.transaction():
            yield conn


__all__ = ["Jsonb", "all_rows", "one", "run", "transaction", "open_pool", "close_pool"]
"""SQLite WAL storage for translation cache and multi-tier glossary."""

from __future__ import annotations

import json
import sqlite3
import threading
import time
from pathlib import Path
from typing import Any


SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS translation_cache (
    cache_key       TEXT PRIMARY KEY,
    book_id         TEXT NOT NULL DEFAULT '',
    source_type     TEXT NOT NULL DEFAULT '',
    src_lang        TEXT NOT NULL,
    dst_lang        TEXT NOT NULL,
    backend         TEXT NOT NULL,
    model_id        TEXT NOT NULL,
    style_id        TEXT NOT NULL,
    glossary_hash   TEXT NOT NULL,
    prompt_version  TEXT NOT NULL,
    src_chars       INTEGER NOT NULL,
    translated_text TEXT NOT NULL,
    meta_json       TEXT NOT NULL DEFAULT '{}',
    created_at      INTEGER NOT NULL,
    last_hit_at     INTEGER NOT NULL,
    hit_count       INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_cache_book_id ON translation_cache(book_id);
CREATE INDEX IF NOT EXISTS idx_cache_last_hit ON translation_cache(last_hit_at);

CREATE TABLE IF NOT EXISTS glossary_entries (
    book_id     TEXT NOT NULL,
    src         TEXT NOT NULL,
    dst         TEXT NOT NULL,
    kind        TEXT NOT NULL DEFAULT 'term',
    note        TEXT NOT NULL DEFAULT '',
    priority    INTEGER NOT NULL DEFAULT 0,
    updated_at  INTEGER NOT NULL,
    PRIMARY KEY (book_id, src)
);
CREATE INDEX IF NOT EXISTS idx_glossary_book ON glossary_entries(book_id);

CREATE TABLE IF NOT EXISTS book_profiles (
    book_id          TEXT PRIMARY KEY,
    title            TEXT NOT NULL DEFAULT '',
    author           TEXT NOT NULL DEFAULT '',
    suggested_style  TEXT NOT NULL DEFAULT '',
    book_prompt      TEXT NOT NULL DEFAULT '',
    summary          TEXT NOT NULL DEFAULT '',
    source_chapters  INTEGER NOT NULL DEFAULT 0,
    model_used       TEXT NOT NULL DEFAULT '',
    updated_at       INTEGER NOT NULL
);
"""


class BridgeStorage:
    """Thread-safe SQLite WAL storage."""

    def __init__(self, db_path: str | Path, max_cache_entries: int = 5000) -> None:
        self.db_path = Path(db_path)
        self.max_cache_entries = max(10, int(max_cache_entries))
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._lock = threading.RLock()
        self._conn = sqlite3.connect(str(self.db_path), check_same_thread=False, timeout=10.0)
        self._conn.row_factory = sqlite3.Row
        self._init_db()

    def _init_db(self) -> None:
        with self._lock:
            self._conn.execute("PRAGMA journal_mode=WAL;")
            self._conn.execute("PRAGMA synchronous=NORMAL;")
            self._conn.execute("PRAGMA busy_timeout=5000;")
            self._conn.executescript(SCHEMA_SQL)
            self._conn.commit()

    def close(self) -> None:
        with self._lock:
            self._conn.close()

    def get_journal_mode(self) -> str:
        with self._lock:
            row = self._conn.execute("PRAGMA journal_mode;").fetchone()
            return str(row[0]).lower() if row else ""

    # ── Translation Cache ──────────────────────────────────────────────

    def get_cache(self, cache_key: str) -> dict[str, Any] | None:
        now = int(time.time())
        with self._lock:
            row = self._conn.execute(
                """
                SELECT cache_key, book_id, source_type, src_lang, dst_lang,
                       backend, model_id, style_id, glossary_hash, prompt_version,
                       src_chars, translated_text, meta_json, created_at, last_hit_at, hit_count
                FROM translation_cache
                WHERE cache_key = ?
                """,
                (cache_key,),
            ).fetchone()
            if not row:
                return None
            self._conn.execute(
                "UPDATE translation_cache SET last_hit_at = ?, hit_count = hit_count + 1 WHERE cache_key = ?",
                (now, cache_key),
            )
            self._conn.commit()
            try:
                meta = json.loads(row["meta_json"] or "{}")
            except json.JSONDecodeError:
                meta = {}
            return {
                "cache_key": row["cache_key"],
                "book_id": row["book_id"],
                "source_type": row["source_type"],
                "src_lang": row["src_lang"],
                "dst_lang": row["dst_lang"],
                "backend": row["backend"],
                "model_id": row["model_id"],
                "style_id": row["style_id"],
                "glossary_hash": row["glossary_hash"],
                "prompt_version": row["prompt_version"],
                "src_chars": int(row["src_chars"]),
                "translated_text": row["translated_text"],
                "meta": meta,
                "created_at": int(row["created_at"]),
                "last_hit_at": now,
                "hit_count": int(row["hit_count"]) + 1,
            }

    def put_cache(
        self,
        *,
        cache_key: str,
        book_id: str,
        source_type: str,
        src_lang: str,
        dst_lang: str,
        backend: str,
        model_id: str,
        style_id: str,
        glossary_hash: str,
        prompt_version: str,
        src_chars: int,
        translated_text: str,
        meta: dict[str, Any] | None = None,
    ) -> None:
        now = int(time.time())
        meta_json = json.dumps(meta or {}, ensure_ascii=False)
        with self._lock:
            self._conn.execute(
                """
                INSERT INTO translation_cache (
                    cache_key, book_id, source_type, src_lang, dst_lang,
                    backend, model_id, style_id, glossary_hash, prompt_version,
                    src_chars, translated_text, meta_json, created_at, last_hit_at, hit_count
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
                ON CONFLICT(cache_key) DO UPDATE SET
                    book_id = excluded.book_id,
                    source_type = excluded.source_type,
                    src_lang = excluded.src_lang,
                    dst_lang = excluded.dst_lang,
                    backend = excluded.backend,
                    model_id = excluded.model_id,
                    style_id = excluded.style_id,
                    glossary_hash = excluded.glossary_hash,
                    prompt_version = excluded.prompt_version,
                    src_chars = excluded.src_chars,
                    translated_text = excluded.translated_text,
                    meta_json = excluded.meta_json,
                    last_hit_at = excluded.last_hit_at
                """,
                (
                    cache_key,
                    book_id,
                    source_type,
                    src_lang,
                    dst_lang,
                    backend,
                    model_id,
                    style_id,
                    glossary_hash,
                    prompt_version,
                    int(src_chars),
                    translated_text,
                    meta_json,
                    now,
                    now,
                ),
            )
            self._evict_lru_locked()
            self._conn.commit()

    def _evict_lru_locked(self) -> int:
        total_row = self._conn.execute("SELECT COUNT(*) FROM translation_cache").fetchone()
        total = int(total_row[0]) if total_row else 0
        if total <= self.max_cache_entries:
            return 0
        overflow = total - self.max_cache_entries
        to_delete = max(overflow, max(1, int(self.max_cache_entries * 0.1)))
        cur = self._conn.execute(
            """
            DELETE FROM translation_cache
            WHERE cache_key IN (
                SELECT cache_key FROM translation_cache
                ORDER BY last_hit_at ASC, created_at ASC
                LIMIT ?
            )
            """,
            (to_delete,),
        )
        return cur.rowcount

    def delete_cache(
        self,
        *,
        book_id: str | None = None,
        cache_key: str | None = None,
        delete_all: bool = False,
    ) -> int:
        with self._lock:
            if delete_all:
                cur = self._conn.execute("DELETE FROM translation_cache")
            elif cache_key:
                cur = self._conn.execute(
                    "DELETE FROM translation_cache WHERE cache_key = ?", (cache_key,)
                )
            elif book_id is not None:
                cur = self._conn.execute(
                    "DELETE FROM translation_cache WHERE book_id = ?", (book_id,)
                )
            else:
                return 0
            self._conn.commit()
            return cur.rowcount

    def cache_stats(self, book_id: str | None = None) -> dict[str, Any]:
        with self._lock:
            if book_id:
                total_row = self._conn.execute(
                    "SELECT COUNT(*) FROM translation_cache WHERE book_id = ?", (book_id,)
                ).fetchone()
                by_book_rows = self._conn.execute(
                    """
                    SELECT book_id, COUNT(*) AS entries, COALESCE(SUM(hit_count), 0) AS hits
                    FROM translation_cache
                    WHERE book_id = ?
                    GROUP BY book_id
                    """,
                    (book_id,),
                ).fetchall()
            else:
                total_row = self._conn.execute(
                    "SELECT COUNT(*) FROM translation_cache"
                ).fetchone()
                by_book_rows = self._conn.execute(
                    """
                    SELECT book_id, COUNT(*) AS entries, COALESCE(SUM(hit_count), 0) AS hits
                    FROM translation_cache
                    GROUP BY book_id
                    ORDER BY entries DESC
                    LIMIT 100
                    """
                ).fetchall()

        db_size = 0
        for suffix in ("", "-wal", "-shm"):
            p = Path(str(self.db_path) + suffix)
            if p.exists():
                db_size += p.stat().st_size

        return {
            "total_entries": int(total_row[0]) if total_row else 0,
            "db_size_bytes": db_size,
            "by_book": [
                {
                    "book_id": str(r["book_id"]),
                    "entries": int(r["entries"]),
                    "hits": int(r["hits"]),
                }
                for r in by_book_rows
            ],
        }

    # ── Glossary Entries ───────────────────────────────────────────────

    def list_glossary(
        self, book_id: str, query: str | None = None, limit: int = 500
    ) -> list[dict[str, Any]]:
        safe_limit = max(1, min(5000, int(limit)))
        with self._lock:
            if query:
                like = f"%{query.strip()}%"
                rows = self._conn.execute(
                    """
                    SELECT book_id, src, dst, kind, note, priority, updated_at
                    FROM glossary_entries
                    WHERE book_id = ? AND (src LIKE ? OR dst LIKE ? OR note LIKE ?)
                    ORDER BY priority DESC, LENGTH(src) DESC, src ASC
                    LIMIT ?
                    """,
                    (book_id, like, like, like, safe_limit),
                ).fetchall()
            else:
                rows = self._conn.execute(
                    """
                    SELECT book_id, src, dst, kind, note, priority, updated_at
                    FROM glossary_entries
                    WHERE book_id = ?
                    ORDER BY priority DESC, LENGTH(src) DESC, src ASC
                    LIMIT ?
                    """,
                    (book_id, safe_limit),
                ).fetchall()
        return [
            {
                "src": str(r["src"]),
                "dst": str(r["dst"]),
                "kind": str(r["kind"]),
                "note": str(r["note"]),
                "priority": int(r["priority"]),
                "updated_at": int(r["updated_at"]),
            }
            for r in rows
        ]

    def upsert_glossary(
        self,
        book_id: str,
        items: list[dict[str, Any]],
        mode: str = "merge",
    ) -> tuple[int, int]:
        now = int(time.time())
        cleaned: list[tuple[str, str, str, str, str, int, int]] = []
        for item in items:
            src = str(item.get("src") or "").strip()
            dst = str(item.get("dst") or "").strip()
            if not src or not dst:
                continue
            kind = str(item.get("kind") or "term").strip() or "term"
            note = str(item.get("note") or "").strip()
            priority = int(item.get("priority") or 0)
            cleaned.append((book_id, src, dst, kind, note, priority, now))

        with self._lock:
            if mode == "replace":
                self._conn.execute(
                    "DELETE FROM glossary_entries WHERE book_id = ?", (book_id,)
                )
            if cleaned:
                self._conn.executemany(
                    """
                    INSERT INTO glossary_entries (book_id, src, dst, kind, note, priority, updated_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                    ON CONFLICT(book_id, src) DO UPDATE SET
                        dst = excluded.dst,
                        kind = excluded.kind,
                        note = excluded.note,
                        priority = excluded.priority,
                        updated_at = excluded.updated_at
                    """,
                    cleaned,
                )
            total_row = self._conn.execute(
                "SELECT COUNT(*) FROM glossary_entries WHERE book_id = ?", (book_id,)
            ).fetchone()
            self._conn.commit()
            return len(cleaned), int(total_row[0]) if total_row else 0

    def delete_glossary(self, book_id: str, src: str | None = None) -> int:
        with self._lock:
            if src is not None:
                cur = self._conn.execute(
                    "DELETE FROM glossary_entries WHERE book_id = ? AND src = ?",
                    (book_id, src),
                )
            else:
                cur = self._conn.execute(
                    "DELETE FROM glossary_entries WHERE book_id = ?", (book_id,)
                )
            self._conn.commit()
            return cur.rowcount

    # ── Book Profiles ─────────────────────────────────────────────────

    def get_book_profile(self, book_id: str) -> dict[str, Any] | None:
        bid = str(book_id or "").strip()
        if not bid:
            return None
        with self._lock:
            row = self._conn.execute(
                """
                SELECT book_id, title, author, suggested_style, book_prompt,
                       summary, source_chapters, model_used, updated_at
                FROM book_profiles
                WHERE book_id = ?
                """,
                (bid,),
            ).fetchone()
        if not row:
            return None
        return {
            "book_id": str(row["book_id"]),
            "title": str(row["title"]),
            "author": str(row["author"]),
            "suggested_style": str(row["suggested_style"]),
            "book_prompt": str(row["book_prompt"]),
            "summary": str(row["summary"]),
            "source_chapters": int(row["source_chapters"]),
            "model_used": str(row["model_used"]),
            "updated_at": int(row["updated_at"]),
        }

    def upsert_book_profile(
        self,
        book_id: str,
        *,
        title: str = "",
        author: str = "",
        suggested_style: str = "",
        book_prompt: str = "",
        summary: str = "",
        source_chapters: int = 0,
        model_used: str = "",
    ) -> dict[str, Any]:
        bid = str(book_id or "").strip()
        now = int(time.time())
        clean = {
            "book_id": bid,
            "title": str(title or "").strip(),
            "author": str(author or "").strip(),
            "suggested_style": str(suggested_style or "").strip(),
            "book_prompt": str(book_prompt or "").strip(),
            "summary": str(summary or "").strip(),
            "source_chapters": max(0, int(source_chapters or 0)),
            "model_used": str(model_used or "").strip(),
            "updated_at": now,
        }
        with self._lock:
            self._conn.execute(
                """
                INSERT INTO book_profiles (
                    book_id, title, author, suggested_style, book_prompt,
                    summary, source_chapters, model_used, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(book_id) DO UPDATE SET
                    title = excluded.title,
                    author = excluded.author,
                    suggested_style = excluded.suggested_style,
                    book_prompt = excluded.book_prompt,
                    summary = excluded.summary,
                    source_chapters = excluded.source_chapters,
                    model_used = excluded.model_used,
                    updated_at = excluded.updated_at
                """,
                (
                    clean["book_id"],
                    clean["title"],
                    clean["author"],
                    clean["suggested_style"],
                    clean["book_prompt"],
                    clean["summary"],
                    clean["source_chapters"],
                    clean["model_used"],
                    clean["updated_at"],
                ),
            )
            self._conn.commit()
        return clean

    def delete_book_profile(self, book_id: str) -> int:
        bid = str(book_id or "").strip()
        if not bid:
            return 0
        with self._lock:
            cur = self._conn.execute(
                "DELETE FROM book_profiles WHERE book_id = ?", (bid,)
            )
            self._conn.commit()
            return cur.rowcount

    def summary_counts(self) -> dict[str, int]:
        with self._lock:
            cache_row = self._conn.execute("SELECT COUNT(*) FROM translation_cache").fetchone()
            gloss_row = self._conn.execute("SELECT COUNT(*) FROM glossary_entries").fetchone()
            prof_row = self._conn.execute("SELECT COUNT(*) FROM book_profiles").fetchone()
        return {
            "cache_entries": int(cache_row[0]) if cache_row else 0,
            "glossary_entries": int(gloss_row[0]) if gloss_row else 0,
            "book_profiles": int(prof_row[0]) if prof_row else 0,
        }

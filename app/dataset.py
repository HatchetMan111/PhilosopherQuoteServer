"""Datensatz-Loader und Abfrage-Logik für Philosopher Quotes.

Der Datensatz (gmalmeida/philosopher-quotes, CC-BY 4.0, Sagius) besteht aus
fünf JSONL-Dateien – eine pro Sprache – mit identischen IDs pro Zeile.
Die Dateien werden beim Start einmal in den Speicher geladen (~7 MB).
"""
from __future__ import annotations

import json
import os
import random
import threading
from pathlib import Path
from typing import Any

LANGS: list[str] = ["en", "de", "fr", "pt", "es"]
LANG_NAMES: dict[str, str] = {
    "en": "English",
    "de": "Deutsch",
    "fr": "Français",
    "pt": "Português",
    "es": "Español",
}
DATASET_REPO = "https://github.com/gmalmeida/philosopher-quotes"
DATASET_ATTRIBUTION = "Sagius (https://sagius.app)"
DATASET_LICENSE = "CC-BY-4.0"
DEFAULT_LIMIT = 24
MAX_LIMIT = 100


def _project_root() -> Path:
    return Path(__file__).resolve().parent.parent


def _read_commit() -> str | None:
    env_commit = os.environ.get("PQ_DATASET_COMMIT", "").strip()
    if env_commit:
        return env_commit
    commit_file = os.environ.get("PQ_DATASET_COMMIT_FILE", "").strip()
    candidates = [Path(commit_file)] if commit_file else []
    candidates.append(_project_root() / "dataset_commit.txt")
    for path in candidates:
        try:
            value = path.read_text(encoding="utf-8").strip()
            if value:
                return value
        except OSError:
            continue
    return None


def _normalize_row(raw: Any, lang: str) -> dict[str, Any] | None:
    if not isinstance(raw, dict):
        return None
    text = raw.get("text")
    author = raw.get("author")
    author_slug = raw.get("author_slug")
    if not isinstance(text, str) or not text.strip():
        return None
    if not isinstance(author, str) or not author.strip():
        return None
    if not isinstance(author_slug, str) or not author_slug.strip():
        return None
    quote_id = raw.get("id")
    if not isinstance(quote_id, int):
        try:
            quote_id = int(quote_id)
        except (TypeError, ValueError):
            return None
    death_year = raw.get("author_death_year")
    if isinstance(death_year, str):
        try:
            death_year = int(death_year)
        except ValueError:
            pass
    return {
        "id": quote_id,
        "lang": lang,
        "text": text.strip(),
        "author": author.strip(),
        "author_slug": author_slug.strip(),
        "school": str(raw.get("school") or "unknown"),
        "category": str(raw.get("category") or "general"),
        "author_death_year": death_year,
    }


class DatasetStore:
    """Hält den Datensatz im Speicher und beantwortet API-Abfragen."""

    def __init__(self) -> None:
        self._lock = threading.RLock()
        self.data_dir: Path | None = None
        self.loaded: bool = False
        self.error: str | None = None
        self.commit: str | None = None
        self.quotes: dict[str, list[dict[str, Any]]] = {}
        self.by_id: dict[str, dict[int, dict[str, Any]]] = {}
        self.ids_by_lang: dict[str, set[int]] = {}
        self.langs_loaded: list[str] = []
        self.counts: dict[str, int] = {}
        self.authors_by_lang: dict[str, list[dict[str, Any]]] = {}
        self.meta: dict[str, Any] = {}

    # ── Laden ───────────────────────────────────────────────────────────────
    def default_data_dir(self) -> Path:
        env_dir = os.environ.get("PQ_DATA_DIR", "").strip()
        if env_dir:
            return Path(env_dir)
        return _project_root() / "dataset" / "data"

    def load_default(self) -> "DatasetStore":
        return self.load(self.default_data_dir())

    def load(self, data_dir: Path | str) -> "DatasetStore":
        data_dir = Path(data_dir)
        with self._lock:
            self.data_dir = data_dir
            self.commit = _read_commit()
            self.error = None
            self.quotes = {}
            self.by_id = {}
            self.ids_by_lang = {}
            self.langs_loaded = []
            self.counts = {}
            self.authors_by_lang = {}
            self.meta = {}

            if not data_dir.is_dir():
                self.loaded = False
                self.error = f"Datensatz-Verzeichnis nicht gefunden: {data_dir}"
                return self

            loaded_any = False
            for lang in LANGS:
                path = data_dir / f"quotes-{lang}.jsonl"
                if not path.is_file():
                    continue
                rows: list[dict[str, Any]] = []
                by_id: dict[int, dict[str, Any]] = {}
                try:
                    with path.open("r", encoding="utf-8") as fh:
                        for line in fh:
                            line = line.strip()
                            if not line:
                                continue
                            try:
                                raw = json.loads(line)
                            except json.JSONDecodeError:
                                continue
                            quote = _normalize_row(raw, lang)
                            if quote is None:
                                continue
                            if quote["id"] in by_id:
                                continue
                            rows.append(quote)
                            by_id[quote["id"]] = quote
                except OSError as exc:
                    self.error = f"Fehler beim Lesen von {path.name}: {exc}"
                    continue
                if not rows:
                    continue
                rows.sort(key=lambda q: q["id"])
                self.quotes[lang] = rows
                self.by_id[lang] = by_id
                self.ids_by_lang[lang] = set(by_id)
                self.counts[lang] = len(rows)
                self.langs_loaded.append(lang)
                self.authors_by_lang[lang] = self._build_authors(lang, rows)
                loaded_any = True

            # Bevorzugte Reihenfolge der Sprachen beibehalten.
            self.langs_loaded = [lang for lang in LANGS if lang in self.quotes]
            self.loaded = loaded_any
            if not loaded_any and not self.error:
                self.error = f"Keine Datendateien (quotes-*.jsonl) in {data_dir} gefunden"
            if loaded_any:
                self.meta = self._build_meta()
            return self

    @staticmethod
    def _build_authors(lang: str, rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
        grouped: dict[str, dict[str, Any]] = {}
        for quote in rows:
            slug = quote["author_slug"]
            entry = grouped.get(slug)
            if entry is None:
                entry = {
                    "slug": slug,
                    "name": quote["author"],
                    "count": 0,
                    "school": quote["school"],
                    "death_year": quote["author_death_year"],
                }
                grouped[slug] = entry
            entry["count"] += 1
        authors = list(grouped.values())
        authors.sort(key=lambda a: (-a["count"], a["name"].casefold()))
        return authors

    def _build_meta(self) -> dict[str, Any]:
        reference_lang = "en" if "en" in self.quotes else self.langs_loaded[0]
        rows = self.quotes[reference_lang]
        base_ids = self.ids_by_lang[reference_lang]
        school_counts: dict[str, int] = {}
        category_counts: dict[str, int] = {}
        for quote in rows:
            school_counts[quote["school"]] = school_counts.get(quote["school"], 0) + 1
            category_counts[quote["category"]] = category_counts.get(quote["category"], 0) + 1
        schools = [
            {"key": key, "count": count}
            for key, count in sorted(school_counts.items(), key=lambda kv: (-kv[1], kv[0]))
        ]
        categories = [
            {"key": key, "count": count}
            for key, count in sorted(category_counts.items(), key=lambda kv: (-kv[1], kv[0]))
        ]
        authors = self.authors_by_lang.get(reference_lang, [])
        return {
            "langs": list(self.langs_loaded),
            "lang_names": {lang: LANG_NAMES.get(lang, lang) for lang in self.langs_loaded},
            "counts": {lang: self.counts.get(lang, 0) for lang in self.langs_loaded},
            "base_quotes": len(base_ids),
            "total_quotes": sum(self.counts.values()),
            "authors_count": len(authors),
            "schools": schools,
            "categories": categories,
            "dataset": {
                "repo": DATASET_REPO,
                "commit": self.commit,
                "license": DATASET_LICENSE,
                "attribution": DATASET_ATTRIBUTION,
            },
        }

    # ── Abfragen ────────────────────────────────────────────────────────────
    def has_lang(self, lang: str) -> bool:
        return lang in self.quotes

    def _require_lang(self, lang: str) -> list[dict[str, Any]]:
        if lang not in self.quotes:
            supported = ", ".join(self.langs_loaded) or "keine"
            raise ValueError(f"Sprache '{lang}' nicht verfügbar (unterstützt: {supported})")
        return self.quotes[lang]

    @staticmethod
    def _matches(quote: dict[str, Any], q: str, author: str, school: str, category: str) -> bool:
        if author and quote["author_slug"] != author:
            return False
        if school and quote["school"] != school:
            return False
        if category and quote["category"] != category:
            return False
        if q:
            haystack = f"{quote['text']} {quote['author']}".casefold()
            tokens = q.casefold().split()
            if any(token not in haystack for token in tokens):
                return False
        return True

    def query_quotes(
        self,
        *,
        lang: str,
        q: str = "",
        author: str = "",
        school: str = "",
        category: str = "",
        limit: int = DEFAULT_LIMIT,
        offset: int = 0,
    ) -> dict[str, Any]:
        rows = self._require_lang(lang)
        q = q.strip()
        author = author.strip()
        school = school.strip()
        category = category.strip()
        limit = max(1, min(int(limit), MAX_LIMIT))
        offset = max(0, int(offset))

        matched = [
            quote
            for quote in rows
            if self._matches(quote, q, author, school, category)
        ]
        total = len(matched)
        items = matched[offset : offset + limit]
        return {
            "lang": lang,
            "total": total,
            "limit": limit,
            "offset": offset,
            "has_more": offset + len(items) < total,
            "items": items,
        }

    def random_quote(
        self,
        *,
        lang: str,
        author: str = "",
        school: str = "",
        category: str = "",
        exclude: int | None = None,
    ) -> dict[str, Any] | None:
        rows = self._require_lang(lang)
        candidates = [
            quote
            for quote in rows
            if self._matches(quote, "", author.strip(), school.strip(), category.strip())
        ]
        if not candidates:
            return None
        if exclude is not None and len(candidates) > 1:
            filtered = [q for q in candidates if q["id"] != exclude]
            if filtered:
                candidates = filtered
        return random.choice(candidates)

    def get_translations(self, quote_id: int) -> dict[str, Any] | None:
        translations: dict[str, dict[str, Any]] = {}
        for lang in self.langs_loaded:
            quote = self.by_id.get(lang, {}).get(quote_id)
            if quote is not None:
                translations[lang] = quote
        if not translations:
            return None
        return {
            "id": quote_id,
            "available_langs": list(translations.keys()),
            "translations": translations,
        }

    def list_authors(self, *, lang: str, q: str = "") -> dict[str, Any]:
        self._require_lang(lang)
        authors = self.authors_by_lang.get(lang, [])
        query = q.strip().casefold()
        if query:
            authors = [a for a in authors if query in a["name"].casefold() or query in a["slug"]]
        return {"lang": lang, "total": len(authors), "items": authors}

    def stats(self) -> dict[str, Any]:
        return {
            "loaded": self.loaded,
            "error": self.error,
            "langs": list(self.langs_loaded),
            "counts": {lang: self.counts.get(lang, 0) for lang in self.langs_loaded},
            "total_quotes": sum(self.counts.values()),
            "base_quotes": len(self.by_id.get("en", {})),
            "authors": len(self.authors_by_lang.get("en", [])) if "en" in self.authors_by_lang else (
                len(self.authors_by_lang[self.langs_loaded[0]]) if self.langs_loaded else 0
            ),
            "dataset_commit": self.commit,
        }


# Modulweiter Store; Tests können ihn über store.load(<temporäres Verzeichnis>) neu laden.
store = DatasetStore()
store.load_default()

"""Philosopher Quotes – FastAPI-Backend.

Liefert:
- /health                 Health-Check für Installer/Monitoring
- /api/meta               Sprachen, Autoren, Schulen, Kategorien, Datensatz-Infos
- /api/quotes             Suche/Filter mit Pagination
- /api/random             Zufallszitat (optional gefiltert)
- /api/authors            Autorenliste
- /api/quote/{id}         Alle Sprachfassungen eines Zitats
- /manifest.webmanifest, /sw.js, /icons/*, /assets/*, SPA-Fallback
"""
from __future__ import annotations

import mimetypes
import os
from pathlib import Path

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse, Response

from .dataset import DEFAULT_LIMIT, LANGS, MAX_LIMIT, store

APP_VERSION = "1.0.0"
APP_DIR = Path(__file__).resolve().parent
DIST_DIR = Path(
    os.environ.get("PQ_DIST_DIR") or (APP_DIR.parent / "frontend" / "dist")
)

app = FastAPI(
    title="Philosopher Quotes",
    version=APP_VERSION,
    description=(
        "Multilinguale Sammlung gemeinfreier Philosophen-Zitate "
        "(Daten: Sagius, CC-BY 4.0)."
    ),
)
app.add_middleware(GZipMiddleware, minimum_size=800)


# ── Hilfsfunktionen ─────────────────────────────────────────────────────────
def _lang_or_400(lang: str) -> str:
    lang = (lang or "").strip().lower()
    if not store.loaded:
        raise HTTPException(status_code=503, detail=store.error or "Datensatz nicht geladen")
    if lang not in store.langs_loaded:
        supported = ", ".join(store.langs_loaded)
        raise HTTPException(
            status_code=400,
            detail=f"Sprache '{lang}' nicht verfügbar. Unterstützt: {supported}",
        )
    return lang


def _dist_file(rel_path: str, base: Path | None = None) -> Path | None:
    base = (base or DIST_DIR).resolve()
    target = (base / rel_path).resolve()
    try:
        target.relative_to(base)
    except ValueError:
        return None
    if not target.is_file():
        return None
    return target


def _serve_dist(
    rel_path: str,
    *,
    base: Path | None = None,
    media_type: str | None = None,
    cache_control: str = "no-cache",
    extra_headers: dict[str, str] | None = None,
) -> Response:
    target = _dist_file(rel_path, base)
    if target is None:
        raise HTTPException(status_code=404, detail="Not found")
    if media_type is None:
        media_type = mimetypes.guess_type(target.name)[0] or "application/octet-stream"
    headers = {"Cache-Control": cache_control}
    if extra_headers:
        headers.update(extra_headers)
    return FileResponse(target, media_type=media_type, headers=headers)


# ── Health & Meta ───────────────────────────────────────────────────────────
@app.get("/health")
def health() -> Response:
    stats = store.stats()
    if not store.loaded:
        return JSONResponse(
            status_code=503,
            content={
                "status": "degraded",
                "app": "philosopher-quotes",
                "version": APP_VERSION,
                "error": store.error,
            },
        )
    return JSONResponse(
        status_code=200,
        content={
            "status": "ok",
            "app": "philosopher-quotes",
            "version": APP_VERSION,
            "langs": stats["langs"],
            "total_quotes": stats["total_quotes"],
            "authors": stats["authors"],
            "dataset_commit": stats["dataset_commit"],
        },
    )


@app.get("/api/meta")
def api_meta() -> dict:
    if not store.loaded:
        raise HTTPException(status_code=503, detail=store.error or "Datensatz nicht geladen")
    return {
        "app": "philosopher-quotes",
        "version": APP_VERSION,
        **store.meta,
    }


# ── Zitate ──────────────────────────────────────────────────────────────────
@app.get("/api/quotes")
def api_quotes(
    lang: str = Query(default="en"),
    q: str = Query(default="", max_length=200),
    author: str = Query(default="", max_length=100),
    school: str = Query(default="", max_length=100),
    category: str = Query(default="", max_length=100),
    limit: int = Query(default=DEFAULT_LIMIT, ge=1, le=MAX_LIMIT),
    offset: int = Query(default=0, ge=0),
) -> dict:
    lang = _lang_or_400(lang)
    return store.query_quotes(
        lang=lang,
        q=q,
        author=author,
        school=school,
        category=category,
        limit=limit,
        offset=offset,
    )


@app.get("/api/random")
def api_random(
    lang: str = Query(default="en"),
    author: str = Query(default="", max_length=100),
    school: str = Query(default="", max_length=100),
    category: str = Query(default="", max_length=100),
    exclude: int | None = Query(default=None),
) -> dict:
    lang = _lang_or_400(lang)
    quote = store.random_quote(
        lang=lang,
        author=author,
        school=school,
        category=category,
        exclude=exclude,
    )
    if quote is None:
        raise HTTPException(status_code=404, detail="Keine passenden Zitate gefunden")
    return {"quote": quote}


@app.get("/api/authors")
def api_authors(
    lang: str = Query(default="en"),
    q: str = Query(default="", max_length=120),
) -> dict:
    lang = _lang_or_400(lang)
    return store.list_authors(lang=lang, q=q)


@app.get("/api/quote/{quote_id}")
def api_quote(quote_id: int) -> dict:
    if not store.loaded:
        raise HTTPException(status_code=503, detail=store.error or "Datensatz nicht geladen")
    result = store.get_translations(quote_id)
    if result is None:
        raise HTTPException(status_code=404, detail=f"Zitat {quote_id} nicht gefunden")
    return result


@app.get("/api/{unknown_path:path}")
def api_not_found(unknown_path: str) -> JSONResponse:
    return JSONResponse(status_code=404, content={"detail": f"Unbekannter API-Pfad: /api/{unknown_path}"})


# ── PWA & statische Dateien ────────────────────────────────────────────────
@app.get("/manifest.webmanifest")
def manifest() -> Response:
    return _serve_dist(
        "manifest.webmanifest",
        media_type="application/manifest+json",
        cache_control="no-cache",
    )


@app.get("/sw.js")
def service_worker() -> Response:
    return _serve_dist(
        "sw.js",
        media_type="application/javascript",
        cache_control="no-cache",
        extra_headers={"Service-Worker-Allowed": "/"},
    )


@app.get("/favicon.svg")
def favicon_svg() -> Response:
    return _serve_dist("favicon.svg", media_type="image/svg+xml", cache_control="public, max-age=86400")


@app.get("/favicon.ico")
def favicon_ico() -> Response:
    target = _dist_file("favicon.ico")
    if target is None:
        ico = _dist_file("icons/favicon-32.png")
        if ico is None:
            raise HTTPException(status_code=404, detail="Not found")
        return FileResponse(ico, media_type="image/png", headers={"Cache-Control": "public, max-age=86400"})
    return FileResponse(target, media_type="image/x-icon", headers={"Cache-Control": "public, max-age=86400"})


@app.get("/assets/{asset_path:path}")
def assets(asset_path: str) -> Response:
    return _serve_dist(
        asset_path,
        base=DIST_DIR / "assets",
        cache_control="public, max-age=31536000, immutable",
    )


@app.get("/icons/{icon_path:path}")
def icons(icon_path: str) -> Response:
    return _serve_dist(
        icon_path,
        base=DIST_DIR / "icons",
        cache_control="no-cache",
    )


@app.get("/{full_path:path}")
def spa_fallback(full_path: str) -> Response:
    """Liefert die React-SPA; unbekannte Dateipfade bleiben 404."""
    if full_path.startswith("api/") or full_path == "api":
        return JSONResponse(status_code=404, content={"detail": "Not found"})
    # Direkte Datei im dist-Root (z. B. robots.txt) ausliefern.
    if "." in Path(full_path).name:
        target = _dist_file(full_path)
        if target is not None:
            return FileResponse(
                target,
                media_type=mimetypes.guess_type(target.name)[0] or "application/octet-stream",
                headers={"Cache-Control": "no-cache"},
            )
        return JSONResponse(status_code=404, content={"detail": "Not found"})
    index = DIST_DIR / "index.html"
    if not index.is_file():
        return HTMLResponse(
            status_code=503,
            content=(
                "<!doctype html><meta charset='utf-8'><title>Philosopher Quotes</title>"
                "<body style='font-family:system-ui;padding:2rem'>"
                "<h1>Frontend nicht gebaut</h1>"
                "<p>Bitte <code>cd frontend &amp;&amp; npm ci &amp;&amp; npm run build</code> ausführen.</p>"
            ),
        )
    return FileResponse(
        index,
        media_type="text/html",
        headers={"Cache-Control": "no-cache"},
    )

"""API-Tests für Philosopher Quotes (pytest)."""
from __future__ import annotations

import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.dataset import store
from app.main import DIST_DIR, app

client = TestClient(app)


def _write_jsonl(path: Path, rows: list[dict | str]) -> None:
    lines = []
    for row in rows:
        lines.append(row if isinstance(row, str) else json.dumps(row, ensure_ascii=False))
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")


def _quote(
    qid: int,
    lang: str,
    text: str,
    author: str,
    slug: str,
    school: str,
    category: str,
    death_year: int,
) -> dict:
    return {
        "id": qid,
        "lang": lang,
        "text": text,
        "author": author,
        "author_slug": slug,
        "school": school,
        "category": category,
        "author_death_year": death_year,
    }


DATASET_DIR: Path | None = None


@pytest.fixture(autouse=True, scope="module")
def sample_dataset(tmp_path_factory: pytest.TempPathFactory):
    global DATASET_DIR
    tmp = tmp_path_factory.mktemp("dataset")
    DATASET_DIR = tmp
    en = [
        _quote(1, "en", "We suffer more often in imagination than in reality.", "Seneca", "seneca", "stoicism", "courage", -65),
        _quote(2, "en", "The unexamined life is not worth living.", "Socrates", "socrates", "ancientGreek", "learning", -399),
        _quote(3, "en", "Happiness depends upon ourselves.", "Aristotle", "aristotle", "ancientGreek", "positive", -322),
        _quote(4, "en", "I think, therefore I am.", "René Descartes", "renedescartes", "rationalism", "learning", 1650),
        _quote(5, "en", "Man is condemned to be free.", "Jean-Paul Sartre", "jeanpaulsartre", "existentialism", "courage", 1980),
        _quote(6, "en", "The limits of my language mean the limits of my world.", "Ludwig Wittgenstein", "ludwigwittgenstein", "analyticPhilosophy", "learning", 1951),
        "kaputte zeile ohne json",
        _quote(6, "en", "Doppelte ID wird ignoriert.", "Ludwig Wittgenstein", "ludwigwittgenstein", "analyticPhilosophy", "learning", 1951),
    ]
    de = [
        _quote(1, "de", "Wir leiden öfter in der Einbildung als in der Wirklichkeit.", "Seneca", "seneca", "stoicism", "courage", -65),
        _quote(2, "de", "Das ungeprüfte Leben ist nicht lebenswert.", "Sokrates", "socrates", "ancientGreek", "learning", -399),
        _quote(3, "de", "Das Glück hängt von uns selbst ab.", "Aristoteles", "aristotle", "ancientGreek", "positive", -322),
    ]
    fr = [
        _quote(1, "fr", "Nous souffrons plus souvent en imagination qu'en réalité.", "Sénèque", "seneca", "stoicism", "courage", -65),
    ]
    _write_jsonl(tmp / "quotes-en.jsonl", en)
    _write_jsonl(tmp / "quotes-de.jsonl", de)
    _write_jsonl(tmp / "quotes-fr.jsonl", fr)
    # pt/es fehlen absichtlich: der Store muss auch mit weniger Sprachen laufen.
    old_commit = store.commit
    store.load(tmp)
    store.commit = "testcommit123"
    store.meta["dataset"]["commit"] = "testcommit123"
    yield tmp
    store.commit = old_commit


def test_health_ok():
    res = client.get("/health")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "ok"
    assert data["app"] == "philosopher-quotes"
    assert data["langs"] == ["en", "de", "fr"]
    assert data["total_quotes"] == 6 + 3 + 1
    assert data["authors"] == 6
    assert data["dataset_commit"] == "testcommit123"


def test_health_degraded_when_no_dataset(tmp_path):
    store.load(tmp_path / "fehlt")
    res = client.get("/health")
    assert res.status_code == 503
    assert res.json()["status"] == "degraded"
    # Fixture-Daten wiederherstellen für die folgenden Tests.
    assert DATASET_DIR is not None
    store.load(DATASET_DIR)
    store.meta["dataset"]["commit"] = "testcommit123"
    assert client.get("/health").status_code == 200


def test_meta():
    res = client.get("/api/meta")
    assert res.status_code == 200
    data = res.json()
    assert data["langs"] == ["en", "de", "fr"]
    assert data["counts"] == {"en": 6, "de": 3, "fr": 1}
    assert data["base_quotes"] == 6
    assert data["total_quotes"] == 10
    assert data["authors_count"] == 6
    schools = {item["key"]: item["count"] for item in data["schools"]}
    assert schools["ancientGreek"] == 2
    assert schools["stoicism"] == 1
    categories = {item["key"]: item["count"] for item in data["categories"]}
    assert categories["learning"] == 3
    assert data["dataset"]["license"] == "CC-BY-4.0"
    assert "Sagius" in data["dataset"]["attribution"]
    assert data["dataset"]["commit"] == "testcommit123"


def test_quotes_default_en():
    res = client.get("/api/quotes", params={"lang": "en"})
    assert res.status_code == 200
    data = res.json()
    assert data["total"] == 6
    assert len(data["items"]) == 6
    assert data["has_more"] is False
    assert data["items"][0]["id"] == 1


def test_quotes_filters_and_pagination():
    res = client.get("/api/quotes", params={"lang": "en", "school": "ancientGreek"})
    data = res.json()
    assert data["total"] == 2
    assert {q["author"] for q in data["items"]} == {"Socrates", "Aristotle"}

    res = client.get("/api/quotes", params={"lang": "en", "category": "courage"})
    assert [q["id"] for q in res.json()["items"]] == [1, 5]

    res = client.get("/api/quotes", params={"lang": "en", "author": "renedescartes"})
    assert [q["id"] for q in res.json()["items"]] == [4]

    res = client.get("/api/quotes", params={"lang": "en", "limit": 2, "offset": 2})
    data = res.json()
    assert data["total"] == 6
    assert [q["id"] for q in data["items"]] == [3, 4]
    assert data["has_more"] is True

    res = client.get("/api/quotes", params={"lang": "en", "offset": 99})
    data = res.json()
    assert data["items"] == []
    assert data["has_more"] is False


def test_quotes_search_tokens_casefold():
    res = client.get("/api/quotes", params={"lang": "en", "q": "UNEXAMINED living"})
    data = res.json()
    assert data["total"] == 1
    assert data["items"][0]["author"] == "Socrates"

    res = client.get("/api/quotes", params={"lang": "en", "q": "descartes"})
    assert res.json()["total"] == 1

    res = client.get("/api/quotes", params={"lang": "de", "q": "glück"})
    data = res.json()
    assert data["total"] == 1
    assert data["items"][0]["id"] == 3

    res = client.get("/api/quotes", params={"lang": "en", "q": "gibtesnicht"})
    assert res.json()["total"] == 0


def test_quotes_invalid_lang_and_bounds():
    res = client.get("/api/quotes", params={"lang": "xx"})
    assert res.status_code == 400
    assert "xx" in res.json()["detail"]

    res = client.get("/api/quotes", params={"lang": "en", "limit": 101})
    assert res.status_code == 422
    res = client.get("/api/quotes", params={"lang": "en", "limit": 0})
    assert res.status_code == 422
    res = client.get("/api/quotes", params={"lang": "en", "offset": -1})
    assert res.status_code == 422


def test_random_filter_and_exclude():
    res = client.get("/api/random", params={"lang": "en", "school": "ancientGreek"})
    assert res.status_code == 200
    quote = res.json()["quote"]
    assert quote["author"] in {"Socrates", "Aristotle"}

    # exclude blendet die eine verbleibende Möglichkeit aus -> andere kommt.
    res = client.get("/api/random", params={"lang": "en", "author": "seneca", "exclude": 1})
    assert res.status_code == 200
    assert res.json()["quote"]["id"] == 1  # einziger Treffer wird trotzdem geliefert

    res = client.get("/api/random", params={"lang": "en", "category": "courage", "exclude": 1})
    assert res.json()["quote"]["id"] == 5

    res = client.get("/api/random", params={"lang": "en", "author": "gibtesnicht"})
    assert res.status_code == 404
    res = client.get("/api/random", params={"lang": "zz"})
    assert res.status_code == 400


def test_authors():
    res = client.get("/api/authors", params={"lang": "en"})
    data = res.json()
    assert data["total"] == 6
    first = data["items"][0]
    assert first["slug"] == "aristotle"  # alphabetisch bei gleichem Count
    assert first["count"] == 1
    assert first["death_year"] == -322

    res = client.get("/api/authors", params={"lang": "en", "q": "soc"})
    data = res.json()
    assert [a["slug"] for a in data["items"]] == ["socrates"]

    res = client.get("/api/authors", params={"lang": "de"})
    assert res.json()["total"] == 3


def test_quote_translations():
    res = client.get("/api/quote/1")
    assert res.status_code == 200
    data = res.json()
    assert data["id"] == 1
    assert data["available_langs"] == ["en", "de", "fr"]
    assert data["translations"]["de"]["author"] == "Seneca"
    assert "Wir leiden" in data["translations"]["de"]["text"]

    res = client.get("/api/quote/3")
    data = res.json()
    assert data["available_langs"] == ["en", "de"]

    res = client.get("/api/quote/999")
    assert res.status_code == 404
    res = client.get("/api/quote/keinezahl")
    assert res.status_code == 422


def test_unknown_api_route_is_json_404():
    res = client.get("/api/does-not-exist")
    assert res.status_code == 404
    assert res.headers["content-type"].startswith("application/json")
    assert "detail" in res.json()


_BUILT = (DIST_DIR / "index.html").is_file()


@pytest.mark.skipif(not _BUILT, reason="Frontend noch nicht gebaut (npm run build)")
def test_pwa_assets_and_headers():
    res = client.get("/manifest.webmanifest")
    assert res.status_code == 200
    assert "manifest+json" in res.headers["content-type"]
    assert res.headers["cache-control"] == "no-cache"
    manifest = res.json()
    assert manifest["display"] == "standalone"
    assert manifest["start_url"] == "/"
    sizes = {icon["sizes"] for icon in manifest["icons"]}
    assert {"192x192", "512x512"} <= sizes
    assert any(icon.get("purpose") == "maskable" for icon in manifest["icons"])

    res = client.get("/sw.js")
    assert res.status_code == 200
    assert res.headers["cache-control"] == "no-cache"
    assert res.headers["service-worker-allowed"] == "/"
    assert "philoquotes-" in res.text

    for path in [
        "/icons/icon-192.png",
        "/icons/icon-512.png",
        "/icons/icon-maskable-512.png",
        "/icons/apple-touch-icon-180.png",
        "/favicon.svg",
    ]:
        res = client.get(path)
        assert res.status_code == 200, path

    res = client.get("/icons/nicht-da.png")
    assert res.status_code == 404


@pytest.mark.skipif(not _BUILT, reason="Frontend noch nicht gebaut (npm run build)")
def test_spa_routes_and_unknown_file():
    for route in ["/", "/explore", "/authors", "/favorites", "/about"]:
        res = client.get(route)
        assert res.status_code == 200, route
        assert "text/html" in res.headers["content-type"]
        assert res.headers["cache-control"] == "no-cache"
        assert "manifest.webmanifest" in res.text

    res = client.get("/gibtsnicht.js")
    assert res.status_code == 404

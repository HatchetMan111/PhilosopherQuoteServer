#!/usr/bin/env python3
"""UI-, Responsive- und PWA-Verifikation für Philosopher Quotes.

Prüft gegen eine laufende Instanz (lokal oder Live-CT):
- Mobile 320/360/375/390/414/430 px: kein horizontaler Overflow, Inputs >= 16 px,
  Touch-Ziele >= 40 px, overflow-x: clip, overscroll-behavior-x: none.
- Desktop 768/1024/1280/1440/1920 px: Layout ohne Überläufe, Sidebar sichtbar,
  :focus-visible und Hover-Zustände.
- PWA: Manifest, Meta-Tags, Icons (192/512/maskable, apple-touch-icon 180),
  Service Worker + Offline-Shell (nur im Secure Context, z. B. localhost/HTTPS).
- Funktion: Suche/Filter/Pagination, Favoriten, Übersetzungs-Modal, Autoren,
  Sprachwechsel, Theme-Wechsel; Screenshots für die visuelle Prüfung.

Aufruf:
  python3 harness/ui_check.py --base-url http://localhost:8783 --screenshots harness/screenshots
  python3 harness/ui_check.py --base-url http://10.120.1.11:8783 --screenshots /tmp/pq-live-shots
"""
from __future__ import annotations

import argparse
import json
import sys
import urllib.request
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright

MOBILE_WIDTHS = [320, 360, 375, 390, 414, 430]
DESKTOP_WIDTHS = [(768, 900), (1024, 768), (1280, 800), (1440, 900), (1920, 1080)]
ROUTES = ["/", "/explore", "/authors", "/favorites", "/about"]

AUDIT_JS = r"""
() => {
  const vw = window.innerWidth;
  const de = document.documentElement;
  const overflowers = [];
  for (const el of document.querySelectorAll('body *')) {
    if (el.closest('.sr-only')) continue;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 1 && r.height < 1) continue;
    if (r.right > vw + 0.5 || r.left < -0.5) {
      const cls = typeof el.className === 'string' ? el.className : (el.className.baseVal || '');
      overflowers.push(`${el.tagName.toLowerCase()}.${cls.trim().split(/\s+/).join('.')} [${r.left.toFixed(1)}, ${r.right.toFixed(1)}]`);
    }
  }
  const visible = (el) => {
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && r.height > 0;
  };
  const smallFonts = [...document.querySelectorAll('input, select, textarea')]
    .filter((el) => visible(el) && parseFloat(getComputedStyle(el).fontSize) < 16)
    .map((el) => `${el.tagName}#${el.id}.${el.className} ${getComputedStyle(el).fontSize}`);
  const smallTargets = [...document.querySelectorAll('button, select, input, a.nav-link, a.author-card, a.theme-tile, a.cta-card, a.brand')]
    .filter((el) => {
      if (!visible(el) || el.closest('.sr-only')) return false;
      const r = el.getBoundingClientRect();
      return r.height < 40 - 0.5 || r.width < 40 - 0.5;
    })
    .map((el) => {
      const r = el.getBoundingClientRect();
      return `${el.tagName}.${String(el.className).trim().split(/\s+/).join('.')} ${r.width.toFixed(1)}x${r.height.toFixed(1)}`;
    });
  window.scrollTo(200, 0);
  const scrollX = window.scrollX;
  window.scrollTo(0, 0);
  return {
    vw,
    docScrollWidth: de.scrollWidth,
    bodyScrollWidth: document.body.scrollWidth,
    overflowers: overflowers.slice(0, 12),
    smallFonts: smallFonts.slice(0, 12),
    smallTargets: smallTargets.slice(0, 12),
    scrollX,
    htmlOverflowX: getComputedStyle(de).overflowX,
    bodyOverflowX: getComputedStyle(document.body).overflowX,
    htmlOverscroll: getComputedStyle(de).overscrollBehaviorX,
    bodyOverscroll: getComputedStyle(document.body).overscrollBehaviorX,
  };
}
"""

MODAL_AUDIT_JS = r"""
() => {
  const modal = document.querySelector('.modal');
  if (!modal) return { present: false };
  const r = modal.getBoundingClientRect();
  const close = modal.querySelector('.modal-head .icon-btn');
  const cr = close ? close.getBoundingClientRect() : null;
  const body = modal.querySelector('.modal-body');
  return {
    present: true,
    left: r.left,
    right: r.right,
    top: r.top,
    bottom: r.bottom,
    vw: window.innerWidth,
    vh: window.innerHeight,
    close: cr ? { left: cr.left, top: cr.top, right: cr.right, bottom: cr.bottom } : null,
    scrollHeight: body ? body.scrollHeight : 0,
    clientHeight: body ? body.clientHeight : 0,
    translations: modal.querySelectorAll('.translation').length,
    current: modal.querySelectorAll('.translation.is-current').length,
  };
}
"""


class Checker:
    def __init__(self) -> None:
        self.failures: list[str] = []
        self.passes = 0

    def ok(self, condition: bool, message: str) -> bool:
        if condition:
            self.passes += 1
            print(f"  [OK] {message}")
            return True
        self.failures.append(message)
        print(f"  [FAIL] {message}")
        return False

    def fail(self, message: str) -> None:
        self.failures.append(message)
        print(f"  [FAIL] {message}")


def http_get(url: str, timeout: float = 15.0) -> tuple[int, dict[str, str], bytes]:
    req = urllib.request.Request(url, headers={"User-Agent": "philosopher-quotes-ui-check/1.0"})
    with urllib.request.urlopen(req, timeout=timeout) as res:
        headers = {k.lower(): v for k, v in res.headers.items()}
        return res.status, headers, res.read()


def settle(page, timeout: int = 15000) -> None:
    page.wait_for_selector(".app-shell", timeout=timeout)
    page.wait_for_function(
        "() => !document.querySelector('.spinner')",
        timeout=timeout,
    )
    page.wait_for_timeout(250)


def screenshot(page, shots: Path, name: str, full_page: bool = False) -> None:
    shots.mkdir(parents=True, exist_ok=True)
    page.screenshot(path=str(shots / name), full_page=full_page)
    print(f"  [SHOT] {shots / name}")


def audit_layout(page, chk: Checker, label: str, width: int) -> None:
    info = page.evaluate(AUDIT_JS)
    chk.ok(info["docScrollWidth"] <= width, f"{label}: documentElement.scrollWidth <= {width} ({info['docScrollWidth']})")
    chk.ok(info["bodyScrollWidth"] <= width, f"{label}: body.scrollWidth <= {width} ({info['bodyScrollWidth']})")
    chk.ok(info["scrollX"] == 0, f"{label}: window.scrollTo(200,0) -> scrollX 0 ({info['scrollX']})")
    chk.ok(not info["overflowers"], f"{label}: keine Elemente außerhalb des Viewports ({info['overflowers']})")
    chk.ok(not info["smallFonts"], f"{label}: Inputs/Selects >= 16px ({info['smallFonts']})")
    chk.ok(not info["smallTargets"], f"{label}: Touch-Ziele >= 40px ({info['smallTargets']})")
    chk.ok(info["htmlOverflowX"] == "clip", f"{label}: html overflow-x clip ({info['htmlOverflowX']})")
    chk.ok(info["bodyOverflowX"] == "clip", f"{label}: body overflow-x clip ({info['bodyOverflowX']})")
    chk.ok(info["htmlOverscroll"] == "none", f"{label}: html overscroll-behavior-x none ({info['htmlOverscroll']})")
    chk.ok(info["bodyOverscroll"] == "none", f"{label}: body overscroll-behavior-x none ({info['bodyOverscroll']})")


def attach_error_collectors(page, bucket: list[str], label: str) -> None:
    def on_pageerror(error):
        bucket.append(f"{label}: pageerror {error}")

    def on_console(msg):
        if msg.type == "error":
            text = msg.text
            if "favicon" in text.lower():
                return
            bucket.append(f"{label}: console.error {text}")

    page.on("pageerror", on_pageerror)
    page.on("console", on_console)


def audit_modal(page, chk: Checker, label: str) -> dict:
    info = page.evaluate(MODAL_AUDIT_JS)
    chk.ok(info.get("present", False), f"{label}: Modal vorhanden")
    if not info.get("present"):
        return info
    chk.ok(info["left"] >= -0.5 and info["right"] <= info["vw"] + 0.5, f"{label}: Modal horizontal im Viewport ({info['left']:.1f}..{info['right']:.1f} / {info['vw']})")
    chk.ok(info["top"] >= -0.5 and info["bottom"] <= info["vh"] + 0.5, f"{label}: Modal vertikal im Viewport ({info['top']:.1f}..{info['bottom']:.1f} / {info['vh']})")
    if info.get("close"):
        c = info["close"]
        chk.ok(c["left"] >= 0 and c["right"] <= info["vw"] + 0.5 and c["top"] >= 0 and c["bottom"] <= info["vh"] + 0.5, f"{label}: Schließen-Button erreichbar")
    chk.ok(info["translations"] == 5, f"{label}: 5 Sprachfassungen im Modal ({info['translations']})")
    chk.ok(info["current"] == 1, f"{label}: aktuelle Sprache markiert ({info['current']})")
    return info


def run_mobile_and_desktop_audits(browser, base: str, shots: Path, chk: Checker) -> None:
    print("\n== Mobile-Audit (320-430 px) ==")
    for width in MOBILE_WIDTHS:
        label = f"mobile {width}"
        context = browser.new_context(
            viewport={"width": width, "height": 844},
            is_mobile=True,
            has_touch=True,
            device_scale_factor=3,
            locale="en-US",
        )
        errors: list[str] = []
        page = context.new_page()
        attach_error_collectors(page, errors, label)
        for route in ROUTES:
            page.goto(f"{base}{route}", wait_until="domcontentloaded")
            settle(page)
            chk.ok(
                page.locator(".state-panel--error").count() == 0,
                f"{label} {route}: keine Fehlermeldung sichtbar",
            )
            chk.ok(
                page.evaluate("() => getComputedStyle(document.querySelector('.bottom-nav')).display") == "flex",
                f"{label} {route}: Bottom-Nav sichtbar",
            )
            chk.ok(
                page.evaluate("() => getComputedStyle(document.querySelector('.sidebar')).display") == "none",
                f"{label} {route}: Sidebar ausgeblendet",
            )
            audit_layout(page, chk, f"{label} {route}", width)
            if width in (320, 390):
                name = {
                    "/": f"mobile-{width}-home.png",
                    "/explore": f"mobile-{width}-explore.png",
                    "/authors": f"mobile-{width}-authors.png",
                    "/favorites": f"mobile-{width}-favorites-empty.png",
                    "/about": f"mobile-{width}-about.png",
                }[route]
                if width == 390 or route in ("/", "/explore", "/about"):
                    screenshot(page, shots, name, full_page=route in ("/", "/about"))
        chk.ok(not errors, f"{label}: keine JS-/Konsolenfehler ({errors[:3]})")
        context.close()

    print("\n== Desktop-Audit (768-1920 px) ==")
    for width, height in DESKTOP_WIDTHS:
        label = f"desktop {width}x{height}"
        context = browser.new_context(viewport={"width": width, "height": height}, locale="en-US")
        errors: list[str] = []
        page = context.new_page()
        attach_error_collectors(page, errors, label)
        for route in ROUTES:
            page.goto(f"{base}{route}", wait_until="domcontentloaded")
            settle(page)
            chk.ok(
                page.locator(".state-panel--error").count() == 0,
                f"{label} {route}: keine Fehlermeldung sichtbar",
            )
            chk.ok(
                page.evaluate("() => getComputedStyle(document.querySelector('.sidebar')).display") == "flex",
                f"{label} {route}: Sidebar sichtbar",
            )
            chk.ok(
                page.evaluate("() => getComputedStyle(document.querySelector('.bottom-nav')).display") == "none",
                f"{label} {route}: Bottom-Nav ausgeblendet",
            )
            audit_layout(page, chk, f"{label} {route}", width)
            if width in (768, 1440):
                name = {
                    "/": f"desktop-{width}-home.png",
                    "/explore": f"desktop-{width}-explore.png",
                    "/authors": f"desktop-{width}-authors.png",
                    "/favorites": f"desktop-{width}-favorites-empty.png",
                    "/about": f"desktop-{width}-about.png",
                }[route]
                if width == 1440 or route in ("/", "/explore"):
                    screenshot(page, shots, name, full_page=route in ("/", "/about"))
        chk.ok(not errors, f"{label}: keine JS-/Konsolenfehler ({errors[:3]})")
        context.close()


def run_interaction_checks(browser, base: str, shots: Path, chk: Checker) -> None:
    print("\n== Funktionale UI-Checks (Desktop 1280 px) ==")
    context = browser.new_context(viewport={"width": 1280, "height": 800}, locale="en-US")
    errors: list[str] = []
    page = context.new_page()
    attach_error_collectors(page, errors, "interaction")

    # Startseite: Zitatkarte vorhanden
    page.goto(f"{base}/", wait_until="domcontentloaded")
    settle(page)
    chk.ok(page.locator(".hero-panel .quote-card").count() == 1, "Startseite zeigt Zitatkarte")
    chk.ok(page.locator(".stats-grid .stat-card").count() == 3, "Startseite zeigt 3 Statistik-Karten")
    chk.ok(page.locator(".theme-grid .theme-tile").count() >= 4, "Startseite zeigt Themen-Kacheln")

    # Entdecken: 24 Karten, Load more -> 48, Autor-Filter, Reset
    page.goto(f"{base}/explore", wait_until="domcontentloaded")
    settle(page)
    page.wait_for_function("() => document.querySelectorAll('.quote-card').length === 24", timeout=15000)
    chk.ok(page.locator(".quote-card").count() == 24, "Explore: erste Seite mit 24 Zitaten")
    page.locator(".load-more-row button").click()
    page.wait_for_function("() => document.querySelectorAll('.quote-card').length === 48", timeout=15000)
    chk.ok(page.locator(".quote-card").count() == 48, "Explore: 'Mehr laden' liefert 48 Karten")

    page.select_option("#explore-author", "socrates")
    page.wait_for_function(
        """() => {
          const names = [...document.querySelectorAll('.quote-card .author-name')].map((el) => el.textContent.trim());
          return names.length > 0 && names.every((name) => name.includes('Socrates'));
        }""",
        timeout=15000,
    )
    chk.ok(page.locator(".quote-card").count() == 13, "Explore: Autor-Filter Sokrates liefert 13 Zitate")
    chk.ok(page.locator(".end-note").count() == 1, "Explore: Endhinweis bei vollständiger Liste")
    page.locator(".result-bar button").click()
    page.wait_for_function("() => document.querySelectorAll('.quote-card').length === 24", timeout=15000)
    chk.ok(page.locator("#explore-author").input_value() == "", "Explore: Filter zurücksetzen")

    # Favorit speichern und Favoriten-Seite anzeigen
    card = page.locator(".quote-card").first
    favorite_text = card.locator(".quote-text").inner_text()
    card.locator("button[aria-pressed]").click()
    page.wait_for_function("() => document.querySelector('.quote-card button[aria-pressed]').getAttribute('aria-pressed') === 'true'")
    fav_count = page.evaluate("() => JSON.parse(localStorage.getItem('pq.favorites') || '[]').length")
    chk.ok(fav_count == 1, f"Favorit in localStorage gespeichert ({fav_count})")
    page.locator('.sidebar a[href="/favorites"]').click()
    settle(page)
    chk.ok(page.locator(".quote-card").count() == 1, "Favoriten-Seite zeigt gespeichertes Zitat")
    chk.ok(page.locator(".quote-card .quote-text").first.inner_text() == favorite_text, "Favoritstext stimmt überein")
    screenshot(page, shots, "desktop-1280-favorites.png")

    # Übersetzungs-Modal
    page.locator(".quote-card .quote-actions .btn").last.click()
    page.wait_for_selector(".modal .translation", timeout=15000)
    step_modal = audit_modal(page, chk, "Desktop-Modal")
    chk.ok(step_modal.get("translations") == 5, "Desktop-Modal zeigt 5 Sprachen")
    screenshot(page, shots, "desktop-1280-modal.png")
    page.locator(".modal-head .icon-btn").click()
    page.wait_for_function("() => !document.querySelector('.modal')")
    page.locator(".quote-card .quote-actions .btn").last.click()
    page.wait_for_selector(".modal .translation", timeout=15000)
    page.keyboard.press("Escape")
    page.wait_for_function("() => !document.querySelector('.modal')")
    chk.ok(page.locator(".modal").count() == 0, "Modal schließt per Button und Escape")

    # Autoren: 160, Suche, Klick -> Explore gefiltert
    page.locator('.sidebar a[href="/authors"]').click()
    settle(page)
    page.wait_for_function("() => document.querySelectorAll('.author-card').length === 160", timeout=15000)
    chk.ok(page.locator(".author-card").count() == 160, "Autoren-Seite zeigt 160 Autoren")
    page.fill("#authors-search", "Nietzsche")
    page.wait_for_function(
        """() => {
          const cards = [...document.querySelectorAll('.author-card')];
          return cards.length > 0 && cards.every((c) => c.textContent.includes('Nietzsche'));
        }""",
        timeout=15000,
    )
    chk.ok(page.locator(".author-card").count() >= 1, "Autorensuche findet Nietzsche")
    page.locator(".author-card").first.click()
    page.wait_for_url("**/explore?author=friedrichnietzsche")
    page.wait_for_function(
        """() => {
          const names = [...document.querySelectorAll('.quote-card .author-name')].map((el) => el.textContent.trim());
          return names.length === 24 && names.every((name) => name === 'Friedrich Nietzsche');
        }""",
        timeout=15000,
    )
    chk.ok(page.locator("#explore-author").input_value() == "friedrichnietzsche", "Autorenklick filtert Explore per URL")
    chk.ok(page.locator(".load-more-row button").count() == 1, "Nietzsche (106) zeigt 'Mehr laden'")

    # Sprachwechsel + Theme
    page.locator('.sidebar .nav-link[href="/"]').click()
    settle(page)
    page.wait_for_selector(".hero-panel .quote-card")
    page.select_option("#lang-select-desktop", "de")
    page.wait_for_function("() => document.documentElement.lang === 'de'")
    page.wait_for_function("() => document.querySelector('.eyebrow')?.textContent.includes('Zitat des Augenblicks')")
    chk.ok(page.evaluate("() => localStorage.getItem('pq.lang')") == "de", "Sprachwechsel auf Deutsch gespeichert")
    chk.ok(page.locator('.sidebar a[href="/explore"]').inner_text().strip() == "Entdecken", "Navigation auf Deutsch")
    page.select_option("#lang-select-desktop", "en")

    before_theme = page.evaluate("() => document.documentElement.dataset.theme")
    page.locator(".sidebar .btn-theme").click()
    page.wait_for_function("(prev) => document.documentElement.dataset.theme !== prev", arg=before_theme)
    after_theme = page.evaluate("() => document.documentElement.dataset.theme")
    chk.ok(after_theme in ("light", "dark") and after_theme != before_theme, f"Theme-Wechsel {before_theme} -> {after_theme}")
    page.locator(".sidebar .btn-theme").click()
    page.wait_for_function("(prev) => document.documentElement.dataset.theme === prev", arg=before_theme)

    # :focus-visible und Hover
    page.evaluate("() => document.activeElement && document.activeElement.blur()")
    focused_ok = False
    for _ in range(8):
        page.keyboard.press("Tab")
        info = page.evaluate(
            """() => {
              const el = document.activeElement;
              if (!el) return { ok: false };
              const cs = getComputedStyle(el);
              return {
                ok: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0,
                tag: el.tagName,
                cls: String(el.className),
                outline: `${cs.outlineStyle} ${cs.outlineWidth}`,
              };
            }"""
        )
        if info.get("ok"):
            focused_ok = True
            break
    chk.ok(focused_ok, "Desktop: :focus-visible Outline bei Tab-Navigation sichtbar")
    hover_supported = page.evaluate("() => matchMedia('(hover: hover)').matches")
    if hover_supported:
        link = page.locator('.sidebar a[href="/explore"]')
        before_bg = link.evaluate("(el) => getComputedStyle(el).backgroundColor")
        link.hover()
        page.wait_for_timeout(200)
        after_bg = link.evaluate("(el) => getComputedStyle(el).backgroundColor")
        chk.ok(before_bg != after_bg, f"Desktop: Hover-Zustand ändert Hintergrund ({before_bg} -> {after_bg})")
    else:
        print("  [INFO] Hover-Media-Query im Headless-Kontext nicht aktiv – CSS-Regel @media (hover:hover) vorhanden")

    chk.ok(not errors, f"Interaktion: keine JS-/Konsolenfehler ({errors[:3]})")
    context.close()


def run_mobile_modal_check(browser, base: str, shots: Path, chk: Checker) -> None:
    print("\n== Mobiles Modal + Favoriten (320/390 px) ==")
    for width in (320, 390):
        label = f"mobile {width}"
        context = browser.new_context(
            viewport={"width": width, "height": 844},
            is_mobile=True,
            has_touch=True,
            device_scale_factor=3,
            locale="en-US",
        )
        page = context.new_page()
        page.goto(f"{base}/explore", wait_until="domcontentloaded")
        settle(page)
        page.wait_for_function("() => document.querySelectorAll('.quote-card').length === 24", timeout=15000)
        card = page.locator(".quote-card").first
        card.locator("button[aria-pressed]").click()
        page.wait_for_function("() => document.querySelector('.quote-card button[aria-pressed]').getAttribute('aria-pressed') === 'true'")
        page.goto(f"{base}/favorites", wait_until="domcontentloaded")
        settle(page)
        chk.ok(page.locator(".quote-card").count() == 1, f"{label}: Favoriten-Seite mit Karte")
        if width == 390:
            screenshot(page, shots, "mobile-390-favorites.png")
        page.locator(".quote-card .quote-actions .btn").last.click()
        page.wait_for_selector(".modal .translation", timeout=15000)
        audit_modal(page, chk, f"{label} Modal")
        page.screenshot(path=str(shots / f"mobile-{width}-modal.png"))
        print(f"  [SHOT] {shots / f'mobile-{width}-modal.png'}")
        page.locator(".modal-head .icon-btn").click()
        page.wait_for_function("() => !document.querySelector('.modal')")
        context.close()


def run_pwa_checks(browser, base: str, chk: Checker) -> None:
    print("\n== PWA-Checks (Manifest, Icons, Meta, SW/Offline im Secure Context) ==")
    parsed = urlparse(base)
    secure = parsed.scheme == "https" or parsed.hostname in ("localhost", "127.0.0.1", "::1")
    print(f"  Secure Context: {secure} (base={base})")

    status, headers, body = http_get(f"{base}/manifest.webmanifest")
    chk.ok(status == 200, "manifest.webmanifest HTTP 200")
    chk.ok("manifest+json" in headers.get("content-type", ""), f"Manifest Content-Type ({headers.get('content-type')})")
    chk.ok(headers.get("cache-control") == "no-cache", f"Manifest Cache-Control no-cache ({headers.get('cache-control')})")
    manifest = json.loads(body.decode("utf-8"))
    for field in ("name", "short_name", "start_url", "scope", "display", "theme_color", "background_color"):
        chk.ok(bool(manifest.get(field)), f"Manifest-Feld {field} gesetzt")
    chk.ok(manifest.get("display") == "standalone", "Manifest display=standalone")
    chk.ok(manifest.get("start_url") == "/" and manifest.get("scope") == "/", "Manifest start_url/scope = /")
    icons = manifest.get("icons", [])
    sizes = {icon.get("sizes") for icon in icons}
    chk.ok({"192x192", "512x512"} <= sizes, "Manifest Icons 192x192 und 512x512")
    chk.ok(any(i.get("purpose") == "maskable" and i.get("sizes") == "512x512" for i in icons), "Manifest enthält maskable 512x512")
    for icon in icons:
        src = icon["src"]
        st, hd, _ = http_get(f"{base}{src}")
        chk.ok(st == 200 and "image/png" in hd.get("content-type", ""), f"Icon {src} HTTP 200 PNG")
        chk.ok(hd.get("cache-control") == "no-cache", f"Icon {src} Cache-Control no-cache ({hd.get('cache-control')})")

    status, headers, body = http_get(f"{base}/sw.js")
    chk.ok(status == 200 and "javascript" in headers.get("content-type", ""), f"sw.js HTTP 200 JS ({headers.get('content-type')})")
    chk.ok(headers.get("cache-control") == "no-cache", f"sw.js Cache-Control no-cache ({headers.get('cache-control')})")
    chk.ok(headers.get("service-worker-allowed") == "/", "sw.js Service-Worker-Allowed /")
    sw_text = body.decode("utf-8", errors="replace")
    chk.ok("request.method !== 'GET'" in sw_text or "request.method !== \"GET\"" in sw_text, "sw.js ignoriert non-GET")
    chk.ok("'/api/'" in sw_text and "isApiRequest" in sw_text, "sw.js cached /api/* nicht")
    chk.ok("request.mode === 'navigate'" in sw_text and "INDEX_URL" in sw_text, "sw.js hat SPA-Navigate-Fallback")
    chk.ok("philoquotes-" in sw_text and "caches.delete" in sw_text, "sw.js versioniert Caches und löscht alte")

    context = browser.new_context(viewport={"width": 1280, "height": 800}, locale="en-US")
    page = context.new_page()
    errors: list[str] = []
    attach_error_collectors(page, errors, "pwa")
    page.goto(f"{base}/", wait_until="domcontentloaded")
    settle(page)

    pwa_info = page.evaluate(
        """async () => {
          const manifestLink = document.querySelector('link[rel="manifest"]');
          const manifestUrl = manifestLink ? manifestLink.href : null;
          let manifestStatus = 0;
          let manifestData = null;
          if (manifestUrl) {
            const res = await fetch(manifestUrl);
            manifestStatus = res.status;
            manifestData = await res.json();
          }
          const imgInfo = (src) => new Promise((resolve) => {
            const img = new Image();
            img.onload = () => resolve({ src, ok: true, w: img.naturalWidth, h: img.naturalHeight });
            img.onerror = () => resolve({ src, ok: false, w: 0, h: 0 });
            img.src = new URL(src, location.origin).href;
          });
          const iconChecks = [];
          for (const icon of (manifestData?.icons || [])) {
            const res = await fetch(new URL(icon.src, location.origin));
            const img = await imgInfo(icon.src);
            iconChecks.push({ src: icon.src, sizes: icon.sizes, purpose: icon.purpose || 'any', fetchStatus: res.status, ...img });
          }
          const appleLink = document.querySelector('link[rel="apple-touch-icon"]');
          const appleInfo = appleLink ? await imgInfo(appleLink.getAttribute('href')) : null;
          const appleRes = appleLink ? await fetch(appleLink.href) : null;
          const faviconLink = document.querySelector('link[rel="icon"]');
          const faviconRes = faviconLink ? await fetch(faviconLink.href) : null;
          const meta = (name) => document.querySelector(`meta[name="${name}"]`)?.getAttribute('content') || null;
          return {
            manifestLinked: !!manifestLink,
            manifestHref: manifestLink?.getAttribute('href'),
            manifestUrl,
            manifestStatus,
            manifest: manifestData,
            iconChecks,
            appleLink: appleLink ? { href: appleLink.getAttribute('href'), sizes: appleLink.getAttribute('sizes'), fetchStatus: appleRes?.status } : null,
            appleInfo,
            favicon: faviconLink ? { href: faviconLink.getAttribute('href'), fetchStatus: faviconRes?.status } : null,
            viewport: meta('viewport'),
            themeColor: meta('theme-color'),
            description: meta('description'),
            appleCapable: meta('apple-mobile-web-app-capable'),
            appleStatusBar: meta('apple-mobile-web-app-status-bar-style'),
            appleTitle: meta('apple-mobile-web-app-title'),
            mobileCapable: meta('mobile-web-app-capable'),
          };
        }"""
    )
    chk.ok(pwa_info["manifestLinked"], "index.html verlinkt Manifest")
    chk.ok(pwa_info["manifestStatus"] == 200, f"Manifest per fetch 200 ({pwa_info['manifestStatus']})")
    m = pwa_info["manifest"] or {}
    chk.ok(all(m.get(k) for k in ("name", "short_name", "start_url", "scope", "theme_color", "background_color")), "Manifest Pflichtfelder im Browser")
    chk.ok(m.get("display") == "standalone", "Manifest display standalone im Browser")
    for icon in pwa_info["iconChecks"]:
        expected = int(str(icon["sizes"]).split("x")[0])
        chk.ok(icon["ok"] and icon["w"] == expected and icon["h"] == expected, f"Icon {icon['src']} lädt mit {expected}px (naturalWidth={icon['w']}, {icon['purpose']})")
    chk.ok(pwa_info["appleLink"] is not None and pwa_info["appleInfo"]["w"] == 180 and pwa_info["appleInfo"]["h"] == 180, "apple-touch-icon 180x180 lädt")
    chk.ok(pwa_info["favicon"] is not None and pwa_info["favicon"]["fetchStatus"] == 200, "Favicon erreichbar")
    chk.ok("viewport-fit=cover" in (pwa_info["viewport"] or ""), "viewport enthält viewport-fit=cover")
    chk.ok(bool(pwa_info["themeColor"]), f"theme-color meta ({pwa_info['themeColor']})")
    chk.ok(pwa_info["themeColor"] == m.get("theme_color"), "theme-color meta passt zum Manifest")
    chk.ok(bool(pwa_info["description"]), "description meta vorhanden")
    chk.ok(pwa_info["appleCapable"] == "yes", "apple-mobile-web-app-capable=yes")
    chk.ok(bool(pwa_info["appleStatusBar"]), "apple-mobile-web-app-status-bar-style vorhanden")
    chk.ok(bool(pwa_info["appleTitle"]), "apple-mobile-web-app-title vorhanden")
    chk.ok(pwa_info["mobileCapable"] == "yes", "mobile-web-app-capable=yes")

    if not secure:
        print("  [INFO] Kein Secure Context (LAN-HTTP): Service Worker/Offline-Test wird übersprungen; Manifest/Icons/Metas sind geprüft.")
        chk.ok(not errors, f"PWA-Seite ohne JS-Fehler ({errors[:3]})")
        context.close()
        return

    page.wait_for_function(
        """async () => {
          if (!('serviceWorker' in navigator)) return false;
          const reg = await navigator.serviceWorker.getRegistration('/');
          return !!(reg && reg.active);
        }""",
        timeout=15000,
    )
    page.reload(wait_until="domcontentloaded")
    settle(page)
    page.wait_for_function("() => !!navigator.serviceWorker.controller", timeout=15000)
    chk.ok(True, "Service Worker registriert, aktiv und kontrolliert die Seite")

    cache_info = page.evaluate(
        """async () => {
          const names = await caches.keys();
          const entries = [];
          for (const name of names) {
            const cache = await caches.open(name);
            for (const req of await cache.keys()) entries.push(req.url);
          }
          return { names, entries };
        }"""
    )
    chk.ok(any(n.startswith("philoquotes-") for n in cache_info["names"]), f"Versionierter Cache vorhanden ({cache_info['names']})")
    api_cache = [u for u in cache_info["entries"] if "/api/" in urlparse(u).path or urlparse(u).path == "/health"]
    chk.ok(not api_cache, f"Keine API-Antworten im Cache ({api_cache[:3]})")
    chk.ok(any(urlparse(u).path == "/index.html" for u in cache_info["entries"]), "index.html ist precacht")
    chk.ok(any(urlparse(u).path.startswith("/assets/") for u in cache_info["entries"]), "JS/CSS-Bundles sind precacht")
    chk.ok(any(urlparse(u).path.startswith("/icons/") for u in cache_info["entries"]), "Icons sind precacht")

    # Offline: SPA-Deep-Link auf /about muss die App-Shell aus dem Cache laden.
    page.goto(f"{base}/about", wait_until="domcontentloaded")
    settle(page)
    context.set_offline(True)
    try:
        page.reload(wait_until="domcontentloaded", timeout=15000)
    except Exception as exc:  # noqa: BLE001
        chk.fail(f"Offline-Reload warf Fehler: {exc}")
    page.wait_for_selector(".app-shell", timeout=10000)
    chk.ok(page.locator(".app-shell").count() == 1, "Offline-Reload zeigt App-Shell (kein Browser-Fehler)")
    chk.ok(page.locator(".page-title").count() >= 1, "Offline-Reload rendert SPA-Inhalt (Route /about)")
    offline_text = page.locator("body").inner_text()
    chk.ok("About this collection" in offline_text, "Offline-Shell zeigt die About-Route")
    context.set_offline(False)
    # Während des Offline-Tests sind Netzwerkfehler der API erwartet und kein SW-Fehler.
    errors[:] = [e for e in errors if "ERR_INTERNET_DISCONNECTED" not in e and "Failed to load resource" not in e]
    page.goto(f"{base}/", wait_until="domcontentloaded")
    settle(page)
    chk.ok(not errors, f"PWA/SW-Checks ohne JS-Fehler ({errors[:3]})")
    context.close()


def main() -> int:
    parser = argparse.ArgumentParser(description="UI-/PWA-Check für Philosopher Quotes")
    parser.add_argument("--base-url", default="http://localhost:8783", help="laufende Instanz")
    parser.add_argument("--screenshots", default="harness/screenshots", help="Zielverzeichnis für Screenshots")
    parser.add_argument("--skip-sw", action="store_true", help="Service-Worker/Offline-Test überspringen")
    args = parser.parse_args()

    base = args.base_url.rstrip("/")
    shots = Path(args.screenshots)
    shots.mkdir(parents=True, exist_ok=True)
    chk = Checker()

    # Erreichbarkeit vorab
    try:
        st, _, body = http_get(f"{base}/health")
        health = json.loads(body)
        print(f"Health: HTTP {st} {health.get('status')} – {health.get('total_quotes')} Zitate, {health.get('authors')} Autoren")
        if st != 200 or health.get("status") != "ok":
            chk.fail(f"/health nicht ok: {st} {health}")
    except Exception as exc:  # noqa: BLE001
        print(f"[FAIL] Instanz nicht erreichbar unter {base}: {exc}")
        return 2

    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True)
        try:
            run_mobile_and_desktop_audits(browser, base, shots, chk)
            run_interaction_checks(browser, base, shots, chk)
            run_mobile_modal_check(browser, base, shots, chk)
            if args.skip_sw:
                print("\n== PWA-Checks (ohne SW/Offline) ==")
                run_pwa_checks(browser, base, chk)
            else:
                run_pwa_checks(browser, base, chk)
        finally:
            browser.close()

    print("\n================ UI-CHECK ERGEBNIS ================")
    print(f"Bestanden: {chk.passes}  Fehlgeschlagen: {len(chk.failures)}")
    for failure in chk.failures:
        print(f"  - {failure}")
    print("Screenshots:", shots)
    if chk.failures:
        print("ERGEBNIS: FAIL")
        return 1
    print("ERGEBNIS: PASS")
    return 0


if __name__ == "__main__":
    sys.exit(main())

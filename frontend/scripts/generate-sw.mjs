#!/usr/bin/env node
// Erzeugt dist/sw.js nach `vite build`: precacht die App-Shell + alle
// gebauten Assets mit einem Content-Hash als Cache-Version. /api/* und
// non-GET werden nie gecacht; Navigationen fallen auf index.html zurück.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const distDir = fileURLToPath(new URL('../dist', import.meta.url));

function walk(dir) {
  const files = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) files.push(...walk(full));
    else files.push(full);
  }
  return files;
}

const files = walk(distDir)
  .map((full) => relative(distDir, full).split(sep).join('/'))
  .filter((rel) => rel !== 'sw.js' && !rel.endsWith('.map'))
  .sort();

const precache = ['/', ...files.map((rel) => (rel.startsWith('/') ? rel : `/${rel}`))];
const hash = createHash('sha256');
hash.update(precache.join('\n'));
for (const rel of files) hash.update(readFileSync(join(distDir, rel)));

const version = hash.digest('hex').slice(0, 12);
const cacheName = `philoquotes-${version}`;

const sw = `/* Philosopher Quotes Service Worker – automatisch erzeugt (${version}) */
const CACHE_NAME = ${JSON.stringify(cacheName)};
const PRECACHE_URLS = ${JSON.stringify(precache, null, 2)};
const INDEX_URL = '/index.html';
const OFFLINE_FALLBACK = '/';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('philoquotes-') && key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

function isApiRequest(url) {
  return (
    url.pathname.startsWith('/api/') ||
    url.pathname === '/api' ||
    url.pathname === '/health'
  );
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (isApiRequest(url)) return; // API immer direkt ans Netz – nie cachen.

  // Navigationen (SPA-Routen): Netz zuerst, offline auf gecachte Shell fallen.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(INDEX_URL, copy));
          }
          return response;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE_NAME);
          return (
            (await cache.match(INDEX_URL)) ||
            (await cache.match(OFFLINE_FALLBACK)) ||
            new Response('<h1>Offline</h1>', {
              status: 503,
              headers: { 'Content-Type': 'text/html; charset=utf-8' },
            })
          );
        })
    );
    return;
  }

  // Statische Assets: Cache zuerst, dann Netz (und nachladen).
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response && response.ok && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      });
    })
  );
});
`;

writeFileSync(join(distDir, 'sw.js'), sw, 'utf8');
console.log(`sw.js geschrieben (${cacheName}, ${precache.length} Einträge)`);

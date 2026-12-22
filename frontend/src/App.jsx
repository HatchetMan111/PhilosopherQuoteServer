import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, copyText } from './api.js';
import {
  LANGS,
  categoryLabel,
  detectLang,
  detectTheme,
  formatDeathYear,
  initials,
  quoteCountLabel,
  schoolLabel,
  translate,
} from './i18n.js';

const FAVORITES_KEY = 'pq.favorites';
const PAGE_SIZE = 24;
const KNOWN_ROUTES = ['/', '/explore', '/authors', '/favorites', '/about'];

// ── Icons (dekorativ, Beschriftung steht in den Buttons) ─────────────────────
function Icon({ name, size = 18, filled = false }) {
  const base = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': 'true',
    focusable: 'false',
    className: 'icon',
  };
  switch (name) {
    case 'home':
      return (
        <svg {...base}>
          <path d="M3 11.5 12 4l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
        </svg>
      );
    case 'explore':
      return (
        <svg {...base}>
          <circle cx="11" cy="11" r="6.5" />
          <path d="m15.8 15.8 4.7 4.7" />
        </svg>
      );
    case 'authors':
      return (
        <svg {...base}>
          <circle cx="12" cy="8" r="3.5" />
          <path d="M5 20c0-3.5 3.1-6 7-6s7 2.5 7 6" />
        </svg>
      );
    case 'star':
      return (
        <svg {...base}>
          <path
            d="m12 3.2 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17.2l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"
            fill={filled ? 'currentColor' : 'none'}
          />
        </svg>
      );
    case 'about':
      return (
        <svg {...base}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 11v5" />
          <circle cx="12" cy="7.6" r="0.9" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'copy':
      return (
        <svg {...base}>
          <rect x="8.5" y="8.5" width="11" height="12" rx="2" />
          <path d="M15.5 8.5V5.8a1.8 1.8 0 0 0-1.8-1.8H5.8A1.8 1.8 0 0 0 4 5.8v8.4a1.8 1.8 0 0 0 1.8 1.8h2.7" />
        </svg>
      );
    case 'globe':
      return (
        <svg {...base}>
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z" />
        </svg>
      );
    case 'sun':
      return (
        <svg {...base}>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6" />
        </svg>
      );
    case 'moon':
      return (
        <svg {...base}>
          <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" />
        </svg>
      );
    case 'close':
      return (
        <svg {...base}>
          <path d="m6 6 12 12M18 6 6 18" />
        </svg>
      );
    case 'arrow':
      return (
        <svg {...base}>
          <path d="M5 12h14M13 6l6 6-6 6" />
        </svg>
      );
    default:
      return null;
  }
}

// ── Routing-Helfer ───────────────────────────────────────────────────────────
function normalizePath(pathname) {
  let path = (pathname || '/').replace(/\/+$/, '') || '/';
  if (path === '/index.html') path = '/';
  return path;
}

function useRoute() {
  const [loc, setLoc] = useState(() => ({
    path: normalizePath(window.location.pathname),
    search: window.location.search,
  }));

  useEffect(() => {
    const onPop = () => {
      setLoc({
        path: normalizePath(window.location.pathname),
        search: window.location.search,
      });
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback((to, { replace = false } = {}) => {
    if (replace) window.history.replaceState({}, '', to);
    else window.history.pushState({}, '', to);
    setLoc({ path: normalizePath(window.location.pathname), search: window.location.search });
    window.scrollTo(0, 0);
  }, []);

  return [loc, navigate];
}

function useLinkClick(navigate) {
  return useCallback(
    (to) => (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
      if (event.currentTarget && event.currentTarget.target === '_blank') return;
      event.preventDefault();
      navigate(to);
    },
    [navigate]
  );
}

// ── Favoriten (nur localStorage, keine Server-Seite) ─────────────────────────
function loadFavorites() {
  try {
    const raw = window.localStorage.getItem(FAVORITES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item) =>
        item &&
        typeof item.id === 'number' &&
        typeof item.text === 'string' &&
        typeof item.author === 'string'
    );
  } catch {
    return [];
  }
}

function snapshotQuote(quote, lang) {
  return {
    id: quote.id,
    lang: quote.lang || lang,
    text: quote.text,
    author: quote.author,
    author_slug: quote.author_slug,
    school: quote.school,
    category: quote.category,
    author_death_year: quote.author_death_year,
  };
}

// ── Gemeinsame UI-Bausteine ──────────────────────────────────────────────────
function LoadingBlock({ label }) {
  return (
    <div className="state-panel" role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

function ErrorBlock({ message, retryLabel, onRetry }) {
  return (
    <div className="state-panel state-panel--error" role="alert">
      <p className="state-title">{message}</p>
      {onRetry && (
        <button type="button" className="btn" onClick={onRetry}>
          {retryLabel}
        </button>
      )}
    </div>
  );
}

function QuoteCard({
  quote,
  lang,
  t,
  isFavorite,
  onToggleFavorite,
  onOpenTranslations,
  onCopy,
  copiedId,
  feature = false,
  showLang = false,
}) {
  const death = formatDeathYear(quote.author_death_year, lang, t);
  const langInfo = LANGS.find((item) => item.code === quote.lang);
  return (
    <article className={`quote-card${feature ? ' quote-card--feature' : ''}`} data-quote-id={quote.id}>
      <span className="quote-glyph" aria-hidden="true">
        “
      </span>
      <p className="quote-text">{quote.text}</p>
      <div className="quote-meta">
        <span className="author-name">{quote.author}</span>
        {death && <span className="badge">{death}</span>}
        <span className="badge">{schoolLabel(quote.school, lang)}</span>
        <span className="badge">{categoryLabel(quote.category, lang)}</span>
        {showLang && langInfo && <span className="badge badge--accent">{langInfo.name}</span>}
      </div>
      <div className="quote-actions">
        <button
          type="button"
          className="btn"
          onClick={() => onCopy(quote)}
          aria-label={`${t('actions.copy')}: ${quote.author}`}
        >
          <Icon name="copy" size={16} />
          {copiedId === quote.id ? t('actions.copied') : t('actions.copy')}
        </button>
        <button
          type="button"
          className={`btn${isFavorite ? ' is-active' : ''}`}
          onClick={() => onToggleFavorite(quote)}
          aria-pressed={isFavorite}
          aria-label={isFavorite ? t('actions.unfavorite') : t('actions.favorite')}
        >
          <Icon name="star" size={16} filled={isFavorite} />
          {isFavorite ? t('actions.unfavorite') : t('actions.favorite')}
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => onOpenTranslations(quote)}
        >
          <Icon name="globe" size={16} />
          {t('actions.allLanguages')}
        </button>
      </div>
    </article>
  );
}

// ── Seite: Start ─────────────────────────────────────────────────────────────
function HomePage({
  lang,
  t,
  meta,
  metaError,
  onRetryMeta,
  linkClick,
  isFavorite,
  onToggleFavorite,
  onOpenTranslations,
  onCopy,
  copiedId,
}) {
  const [quote, setQuote] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const requestRef = useRef(0);

  const loadRandom = useCallback(
    (excludeId) => {
      const requestId = ++requestRef.current;
      setLoading(true);
      setError('');
      api('/api/random', { lang, exclude: excludeId })
        .then((data) => {
          if (requestRef.current !== requestId) return;
          setQuote(data.quote);
          setLoading(false);
        })
        .catch((err) => {
          if (requestRef.current !== requestId) return;
          setError(err.message);
          setLoading(false);
        });
    },
    [lang]
  );

  useEffect(() => {
    loadRandom();
  }, [loadRandom]);

  const themes = meta ? meta.categories.slice(0, 8) : [];

  return (
    <div className="page">
      <section className="hero-panel" aria-labelledby="home-eyebrow">
        <p className="eyebrow" id="home-eyebrow">
          {t('home.eyebrow')}
        </p>
        {loading && !quote && <LoadingBlock label={t('home.loadingQuote')} />}
        {error && !loading && (
          <ErrorBlock message={error || t('common.loadError')} retryLabel={t('common.retry')} onRetry={() => loadRandom()} />
        )}
        {quote && (
          <>
            <QuoteCard
              quote={quote}
              lang={lang}
              t={t}
              feature
              isFavorite={isFavorite(quote.id)}
              onToggleFavorite={onToggleFavorite}
              onOpenTranslations={onOpenTranslations}
              onCopy={onCopy}
              copiedId={copiedId}
            />
            <div className="hero-actions">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => loadRandom(quote.id)}
                disabled={loading}
              >
                {loading ? t('actions.loadingShort') : t('actions.newQuote')}
              </button>
            </div>
          </>
        )}
      </section>

      {meta && (
        <div className="stats-grid" aria-label={t('home.eyebrow')}>
          <div className="stat-card">
            <div className="stat-value">{meta.base_quotes.toLocaleString(lang)}</div>
            <div className="stat-label">{t('home.statsQuotes')}</div>
          </div>
          <div className="stat-card">
            <div className="stat-value">{meta.authors_count.toLocaleString(lang)}</div>
            <div className="stat-label">{t('home.statsAuthors')}</div>
          </div>
          <div className="stat-card">
            <div className="stat-value">{meta.langs.length}</div>
            <div className="stat-label">{t('home.statsLangs')}</div>
          </div>
        </div>
      )}
      {metaError && <ErrorBlock message={metaError} retryLabel={t('common.retry')} onRetry={onRetryMeta} />}

      {meta && themes.length > 0 && (
        <section className="section-block" aria-labelledby="themes-title">
          <h2 className="section-title" id="themes-title">
            {t('home.themes')}
          </h2>
          <div className="theme-grid">
            {themes.map((item) => {
              const to = `/explore?category=${encodeURIComponent(item.key)}`;
              return (
                <a key={item.key} className="theme-tile" href={to} onClick={linkClick(to)}>
                  <span className="theme-name">{categoryLabel(item.key, lang)}</span>
                  <span className="theme-count">{item.count}</span>
                </a>
              );
            })}
          </div>
        </section>
      )}

      <section className="cta-grid" aria-label={t('nav.explore')}>
        <a className="cta-card" href="/explore" onClick={linkClick('/explore')}>
          <span className="cta-title">{t('home.browseAll')}</span>
          <span className="cta-hint">{t('home.browseAllHint')}</span>
        </a>
        <a className="cta-card" href="/authors" onClick={linkClick('/authors')}>
          <span className="cta-title">{t('home.discoverAuthors')}</span>
          <span className="cta-hint">{t('home.discoverAuthorsHint')}</span>
        </a>
      </section>
    </div>
  );
}

// ── Seite: Entdecken ─────────────────────────────────────────────────────────
function ExplorePage({
  lang,
  t,
  meta,
  initialSearch,
  isFavorite,
  onToggleFavorite,
  onOpenTranslations,
  onCopy,
  copiedId,
}) {
  const initial = useMemo(() => new URLSearchParams(initialSearch), [initialSearch]);
  const [q, setQ] = useState(initial.get('q') || '');
  const [author, setAuthor] = useState(initial.get('author') || '');
  const [school, setSchool] = useState(initial.get('school') || '');
  const [category, setCategory] = useState(initial.get('category') || '');
  const [authors, setAuthors] = useState([]);

  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [reloadTick, setReloadTick] = useState(0);
  const filterRef = useRef({ lang, q, author, school, category });
  filterRef.current = { lang, q, author, school, category };
  const requestSeq = useRef(0);

  useEffect(() => {
    let alive = true;
    api('/api/authors', { lang })
      .then((data) => {
        if (alive) setAuthors(data.items || []);
      })
      .catch(() => {
        if (alive) setAuthors([]);
      });
    return () => {
      alive = false;
    };
  }, [lang]);

  useEffect(() => {
    const controller = new AbortController();
    const seq = ++requestSeq.current;
    const timer = setTimeout(
      () => {
        setLoading(true);
        setError('');
        api(
          '/api/quotes',
          { lang, q, author, school, category, limit: PAGE_SIZE, offset: 0 },
          controller.signal
        )
          .then((data) => {
            if (seq !== requestSeq.current) return;
            setItems(data.items);
            setTotal(data.total);
            setHasMore(data.has_more);
            setLoading(false);
          })
          .catch((err) => {
            if (err.name === 'AbortError' || seq !== requestSeq.current) return;
            setError(err.message || t('explore.error'));
            setLoading(false);
          });
      },
      q !== initial.get('q') || author !== initial.get('author') || school !== initial.get('school') || category !== initial.get('category') ? 180 : 0
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
    // initial.get(...) ist stabil, da die Seite per key bei Query-Wechsel neu mountet.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang, q, author, school, category, reloadTick]);

  const loadMore = async () => {
    if (loadingMore || !hasMore) return;
    const snapshot = { ...filterRef.current };
    setLoadingMore(true);
    try {
      const data = await api('/api/quotes', {
        ...snapshot,
        limit: PAGE_SIZE,
        offset: items.length,
      });
      if (
        snapshot.lang !== filterRef.current.lang ||
        snapshot.q !== filterRef.current.q ||
        snapshot.author !== filterRef.current.author ||
        snapshot.school !== filterRef.current.school ||
        snapshot.category !== filterRef.current.category
      ) {
        return;
      }
      setItems((prev) => {
        const seen = new Set(prev.map((item) => item.id));
        return [...prev, ...data.items.filter((item) => !seen.has(item.id))];
      });
      setTotal(data.total);
      setHasMore(data.has_more);
    } catch (err) {
      setError(err.message || t('explore.error'));
    } finally {
      setLoadingMore(false);
    }
  };

  const hasFilters = Boolean(q || author || school || category);
  const resetFilters = () => {
    setQ('');
    setAuthor('');
    setSchool('');
    setCategory('');
  };

  const schools = meta ? meta.schools : [];
  const categories = meta ? meta.categories : [];

  return (
    <div className="page">
      <header className="page-head">
        <h1 className="page-title">{t('explore.title')}</h1>
        <p className="page-subtitle">{t('explore.subtitle')}</p>
      </header>

      <div className="filters" role="search">
        <div className="field filter-search">
          <label className="sr-only" htmlFor="explore-search">
            {t('explore.searchPlaceholder')}
          </label>
          <input
            id="explore-search"
            className="text-input"
            type="search"
            value={q}
            onChange={(event) => setQ(event.target.value)}
            placeholder={t('explore.searchPlaceholder')}
            autoComplete="off"
          />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="explore-author">
            {t('explore.authorLabel')}
          </label>
          <select
            id="explore-author"
            className="control-select"
            value={author}
            onChange={(event) => setAuthor(event.target.value)}
          >
            <option value="">{t('explore.allAuthors')}</option>
            {authors.map((item) => (
              <option key={item.slug} value={item.slug}>
                {item.name} ({item.count})
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label className="field-label" htmlFor="explore-school">
            {t('explore.schoolLabel')}
          </label>
          <select
            id="explore-school"
            className="control-select"
            value={school}
            onChange={(event) => setSchool(event.target.value)}
          >
            <option value="">{t('explore.allSchools')}</option>
            {schools.map((item) => (
              <option key={item.key} value={item.key}>
                {schoolLabel(item.key, lang)} ({item.count})
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label className="field-label" htmlFor="explore-category">
            {t('explore.categoryLabel')}
          </label>
          <select
            id="explore-category"
            className="control-select"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          >
            <option value="">{t('explore.allCategories')}</option>
            {categories.map((item) => (
              <option key={item.key} value={item.key}>
                {categoryLabel(item.key, lang)} ({item.count})
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="result-bar">
        <span aria-live="polite">
          {!loading && !error && items.length > 0
            ? t('explore.showing', { shown: items.length, total })
            : ''}
        </span>
        {hasFilters && (
          <button type="button" className="btn" onClick={resetFilters}>
            {t('explore.reset')}
          </button>
        )}
      </div>

      {loading && items.length === 0 && <LoadingBlock label={t('explore.loading')} />}
      {error && (
        <ErrorBlock
          message={error || t('explore.error')}
          retryLabel={t('common.retry')}
          onRetry={() => setReloadTick((value) => value + 1)}
        />
      )}
      {!loading && !error && items.length === 0 && (
        <div className="state-panel">
          <p className="state-title">{t('explore.noResults')}</p>
          <p className="state-hint">{t('explore.noResultsHint')}</p>
          {hasFilters && (
            <button type="button" className="btn" onClick={resetFilters}>
              {t('explore.reset')}
            </button>
          )}
        </div>
      )}

      {items.length > 0 && (
        <>
          <div className={`quote-grid${loading ? ' is-refreshing' : ''}`} aria-busy={loading}>
            {items.map((quote) => (
              <QuoteCard
                key={quote.id}
                quote={quote}
                lang={lang}
                t={t}
                isFavorite={isFavorite(quote.id)}
                onToggleFavorite={onToggleFavorite}
                onOpenTranslations={onOpenTranslations}
                onCopy={onCopy}
                copiedId={copiedId}
              />
            ))}
          </div>
          {hasMore && (
            <div className="load-more-row">
              <button type="button" className="btn btn-primary" onClick={loadMore} disabled={loadingMore}>
                {loadingMore ? t('explore.loading') : t('explore.loadMore')}
              </button>
            </div>
          )}
          {!hasMore && !loading && <p className="end-note">{t('explore.allLoaded')}</p>}
        </>
      )}
    </div>
  );
}

// ── Seite: Autoren ───────────────────────────────────────────────────────────
function AuthorsPage({ lang, t, linkClick }) {
  const [q, setQ] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadTick, setReloadTick] = useState(0);
  const seqRef = useRef(0);

  useEffect(() => {
    const seq = ++seqRef.current;
    setLoading(true);
    setError('');
    const timer = setTimeout(
      () => {
        api('/api/authors', { lang, q })
          .then((result) => {
            if (seq !== seqRef.current) return;
            setData(result);
            setLoading(false);
          })
          .catch((err) => {
            if (seq !== seqRef.current) return;
            setError(err.message);
            setLoading(false);
          });
      },
      q ? 180 : 0
    );
    return () => clearTimeout(timer);
  }, [lang, q, reloadTick]);

  const authors = data ? data.items : [];

  return (
    <div className="page">
      <header className="page-head">
        <h1 className="page-title">{t('authors.title')}</h1>
        <p className="page-subtitle">{t('authors.subtitle')}</p>
      </header>

      <div className="filters filters--single" role="search">
        <div className="field filter-search">
          <label className="sr-only" htmlFor="authors-search">
            {t('authors.searchPlaceholder')}
          </label>
          <input
            id="authors-search"
            className="text-input"
            type="search"
            value={q}
            onChange={(event) => setQ(event.target.value)}
            placeholder={t('authors.searchPlaceholder')}
            autoComplete="off"
          />
        </div>
      </div>

      {loading && !data && <LoadingBlock label={t('common.loading')} />}
      {error && (
        <ErrorBlock
          message={error || t('common.loadError')}
          retryLabel={t('common.retry')}
          onRetry={() => setReloadTick((value) => value + 1)}
        />
      )}
      {!loading && !error && authors.length === 0 && (
        <div className="state-panel">
          <p className="state-title">{t('authors.noResults')}</p>
        </div>
      )}

      {!error && authors.length > 0 && (
        <div className={`author-grid${loading ? ' is-refreshing' : ''}`} aria-busy={loading}>
          {authors.map((author) => {
            const to = `/explore?author=${encodeURIComponent(author.slug)}`;
            const death = formatDeathYear(author.death_year, lang, t);
            return (
              <a key={author.slug} className="author-card" href={to} onClick={linkClick(to)}>
                <span className="author-avatar" aria-hidden="true">
                  {initials(author.name)}
                </span>
                <span className="author-info">
                  <span className="author-card-name">{author.name}</span>
                  <span className="author-card-meta">
                    {schoolLabel(author.school, lang)}
                    {death ? ` · ${death}` : ''}
                  </span>
                  <span className="author-card-count">{quoteCountLabel(lang, author.count, t)}</span>
                </span>
              </a>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ── Seite: Favoriten ─────────────────────────────────────────────────────────
function FavoritesPage({
  lang,
  t,
  navigate,
  linkClick,
  favorites,
  onClearFavorites,
  isFavorite,
  onToggleFavorite,
  onOpenTranslations,
  onCopy,
  copiedId,
}) {
  const handleClear = () => {
    if (window.confirm(t('favorites.clearConfirm'))) onClearFavorites();
  };

  return (
    <div className="page">
      <header className="page-head page-head--row">
        <div>
          <h1 className="page-title">{t('favorites.title')}</h1>
          <p className="page-subtitle">{t('favorites.subtitle')}</p>
        </div>
        {favorites.length > 0 && (
          <button type="button" className="btn" onClick={handleClear}>
            {t('favorites.clearAll')}
          </button>
        )}
      </header>

      {favorites.length === 0 ? (
        <div className="state-panel">
          <span className="empty-icon" aria-hidden="true">
            <Icon name="star" size={28} />
          </span>
          <p className="state-title">{t('favorites.emptyTitle')}</p>
          <p className="state-hint">{t('favorites.emptyHint')}</p>
          <button type="button" className="btn btn-primary" onClick={() => navigate('/explore')}>
            {t('favorites.emptyCta')}
          </button>
        </div>
      ) : (
        <div className="quote-grid">
          {favorites.map((quote) => (
            <QuoteCard
              key={quote.id}
              quote={quote}
              lang={lang}
              t={t}
              showLang
              isFavorite={isFavorite(quote.id)}
              onToggleFavorite={onToggleFavorite}
              onOpenTranslations={onOpenTranslations}
              onCopy={onCopy}
              copiedId={copiedId}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ── Seite: Über ──────────────────────────────────────────────────────────────
function AboutPage({ t, meta }) {
  const version = meta ? meta.version : '1.0.0';
  const commit = meta && meta.dataset && meta.dataset.commit ? meta.dataset.commit : '—';
  return (
    <div className="page">
      <header className="page-head">
        <h1 className="page-title">{t('about.title')}</h1>
        <p className="page-subtitle">{t('about.subtitle')}</p>
      </header>

      <div className="about-grid">
        <section className="prose-card">
          <h2>{t('about.collectionTitle')}</h2>
          <p>{t('about.collectionP1')}</p>
          <p>{t('about.collectionP2')}</p>
        </section>

        <section className="prose-card">
          <h2>{t('about.licenseTitle')}</h2>
          <p>{t('about.licenseP1')}</p>
          <p>{t('about.licenseP2')}</p>
          <div className="info-list">
            <div>
              <span>{t('about.datasetRepo')}:</span>
              <a
                href="https://github.com/gmalmeida/philosopher-quotes"
                target="_blank"
                rel="noopener noreferrer"
              >
                gmalmeida/philosopher-quotes
              </a>
            </div>
            <div>
              <span>{t('about.attributionLink')}:</span>
              <a href="https://sagius.app" target="_blank" rel="noopener noreferrer">
                sagius.app
              </a>
            </div>
            <div>
              <span>CC-BY 4.0:</span>
              <a
                href="https://creativecommons.org/licenses/by/4.0/"
                target="_blank"
                rel="noopener noreferrer"
              >
                creativecommons.org/licenses/by/4.0
              </a>
            </div>
          </div>
        </section>

        <section className="prose-card">
          <h2>{t('about.techTitle')}</h2>
          <p>{t('about.techP1')}</p>
          <p>{t('about.techP2')}</p>
          <div className="info-list">
            <div>
              <span>{t('about.apiHealth')}:</span>
              <a href="/health" target="_blank" rel="noopener noreferrer">
                /health
              </a>
            </div>
            <div>
              <span>{t('about.version')}:</span>
              <span>{version}</span>
            </div>
            <div>
              <span>Dataset-Commit:</span>
              <span className="mono">{commit}</span>
            </div>
          </div>
        </section>

        <section className="prose-card">
          <h2>{t('about.pwaTitle')}</h2>
          <p>{t('about.pwaP1')}</p>
          <p>{t('about.pwaP2')}</p>
        </section>
      </div>
    </div>
  );
}

// ── Übersetzungs-Modal ───────────────────────────────────────────────────────
function TranslationModal({ quote, lang, t, onClose }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [retryTick, setRetryTick] = useState(0);
  const closeRef = useRef(null);

  useEffect(() => {
    let alive = true;
    setData(null);
    setError('');
    api(`/api/quote/${quote.id}`)
      .then((result) => {
        if (alive) setData(result);
      })
      .catch((err) => {
        if (alive) setError(err.message);
      });
    return () => {
      alive = false;
    };
  }, [quote.id, retryTick]);

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (closeRef.current) closeRef.current.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div className="modal-head">
          <h2 className="modal-title" id="modal-title">
            {t('modal.title')}
          </h2>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label={t('modal.close')}
            ref={closeRef}
          >
            <Icon name="close" size={20} />
          </button>
        </div>
        <div className="modal-body">
          {error ? (
            <ErrorBlock
              message={error || t('modal.error')}
              retryLabel={t('common.retry')}
              onRetry={() => setRetryTick((value) => value + 1)}
            />
          ) : !data ? (
            <LoadingBlock label={t('modal.loading')} />
          ) : (
            <>
              {LANGS.filter((item) => data.translations[item.code]).map((item) => {
                const translation = data.translations[item.code];
                const current = item.code === lang;
                return (
                  <section
                    key={item.code}
                    className={`translation${current ? ' is-current' : ''}`}
                    lang={item.code}
                  >
                    <div className="translation-head">
                      <span className="translation-lang">{item.name}</span>
                      {current && <span className="badge badge--accent">{t('modal.current')}</span>}
                    </div>
                    <p className="translation-text">{translation.text}</p>
                    <p className="translation-author">— {translation.author}</p>
                  </section>
                );
              })}
              <p className="modal-note">{t('modal.machineNote')}</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ── App-Wurzel ───────────────────────────────────────────────────────────────
export default function App() {
  const [loc, navigate] = useRoute();
  const linkClick = useLinkClick(navigate);

  const [lang, setLang] = useState(detectLang);
  const [theme, setTheme] = useState(detectTheme);
  const [meta, setMeta] = useState(null);
  const [metaError, setMetaError] = useState('');
  const [favorites, setFavorites] = useState(loadFavorites);
  const [modalQuote, setModalQuote] = useState(null);
  const [copiedId, setCopiedId] = useState(null);
  const copyTimer = useRef(null);

  const t = useMemo(() => (key, vars) => translate(lang, key, vars), [lang]);

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      window.localStorage.setItem('pq.lang', lang);
    } catch {
      /* localStorage blockiert */
    }
  }, [lang]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', theme === 'light' ? '#f5efe3' : '#0c1017');
    try {
      window.localStorage.setItem('pq.theme', theme);
    } catch {
      /* localStorage blockiert */
    }
  }, [theme]);

  useEffect(() => {
    try {
      window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
    } catch {
      /* localStorage blockiert */
    }
  }, [favorites]);

  const loadMeta = useCallback(() => {
    setMetaError('');
    api('/api/meta')
      .then(setMeta)
      .catch((err) => setMetaError(err.message || t('common.loadError')));
    // t hängt an lang; Fehlermeldung wird beim Retry mit aktueller Sprache gesetzt.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    loadMeta();
  }, [loadMeta]);

  useEffect(
    () => () => {
      if (copyTimer.current) clearTimeout(copyTimer.current);
    },
    []
  );

  const isFavorite = useCallback(
    (id) => favorites.some((item) => item.id === id),
    [favorites]
  );

  const toggleFavorite = useCallback(
    (quote) => {
      setFavorites((prev) => {
        if (prev.some((item) => item.id === quote.id)) {
          return prev.filter((item) => item.id !== quote.id);
        }
        return [snapshotQuote(quote, lang), ...prev];
      });
    },
    [lang]
  );

  const handleCopy = useCallback(
    async (quote) => {
      const ok = await copyText(`${quote.text} — ${quote.author}`);
      if (ok) {
        setCopiedId(quote.id);
        if (copyTimer.current) clearTimeout(copyTimer.current);
        copyTimer.current = setTimeout(() => setCopiedId(null), 1600);
      }
    },
    []
  );

  const openTranslations = useCallback((quote) => setModalQuote(quote), []);
  const closeTranslations = useCallback(() => setModalQuote(null), []);
  const clearFavorites = useCallback(() => setFavorites([]), []);

  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));

  const navItems = [
    { path: '/', key: 'nav.home', icon: 'home' },
    { path: '/explore', key: 'nav.explore', icon: 'explore' },
    { path: '/authors', key: 'nav.authors', icon: 'authors' },
    { path: '/favorites', key: 'nav.favorites', icon: 'star' },
    { path: '/about', key: 'nav.about', icon: 'about' },
  ];

  const brand = (
    <a className="brand" href="/" onClick={linkClick('/')} aria-label={t('brand')}>
      <span className="brand-mark" aria-hidden="true">
        “
      </span>
      <span className="brand-text brand-long">{t('brand')}</span>
      <span className="brand-text brand-short">{t('shortBrand')}</span>
    </a>
  );

  const renderNavLinks = (variant) =>
    navItems.map((item) => {
      const active = loc.path === item.path;
      return (
        <a
          key={item.path}
          href={item.path}
          className={`nav-link${active ? ' active' : ''}`}
          aria-current={active ? 'page' : undefined}
          onClick={linkClick(item.path)}
        >
          <Icon name={item.icon} size={variant === 'bottom' ? 20 : 18} filled={item.icon === 'star' && active} />
          <span>{t(item.key)}</span>
        </a>
      );
    });

  const languageSelect = (id, mobile = false) => (
    <select
      id={id}
      className={`control-select${mobile ? ' control-select--mobile' : ''}`}
      value={lang}
      onChange={(event) => setLang(event.target.value)}
      aria-label={t('language.label')}
    >
      {LANGS.map((item) => (
        <option key={item.code} value={item.code}>
          {mobile ? item.short : item.name}
        </option>
      ))}
    </select>
  );

  const themeButton = (mobile = false) => (
    <button
      type="button"
      className={mobile ? 'icon-btn' : 'btn btn-theme'}
      onClick={toggleTheme}
      aria-label={theme === 'dark' ? t('theme.toLight') : t('theme.toDark')}
      title={theme === 'dark' ? t('theme.toLight') : t('theme.toDark')}
    >
      <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={18} />
      {!mobile && <span>{theme === 'dark' ? t('theme.toLight') : t('theme.toDark')}</span>}
    </button>
  );

  let page;
  if (loc.path === '/') {
    page = (
      <HomePage
        lang={lang}
        t={t}
        meta={meta}
        metaError={metaError}
        onRetryMeta={loadMeta}
        linkClick={linkClick}
        isFavorite={isFavorite}
        onToggleFavorite={toggleFavorite}
        onOpenTranslations={openTranslations}
        onCopy={handleCopy}
        copiedId={copiedId}
      />
    );
  } else if (loc.path === '/explore') {
    page = (
      <ExplorePage
        key={loc.search}
        lang={lang}
        t={t}
        meta={meta}
        initialSearch={loc.search}
        isFavorite={isFavorite}
        onToggleFavorite={toggleFavorite}
        onOpenTranslations={openTranslations}
        onCopy={handleCopy}
        copiedId={copiedId}
      />
    );
  } else if (loc.path === '/authors') {
    page = <AuthorsPage lang={lang} t={t} linkClick={linkClick} />;
  } else if (loc.path === '/favorites') {
    page = (
      <FavoritesPage
        lang={lang}
        t={t}
        navigate={navigate}
        linkClick={linkClick}
        favorites={favorites}
        onClearFavorites={clearFavorites}
        isFavorite={isFavorite}
        onToggleFavorite={toggleFavorite}
        onOpenTranslations={openTranslations}
        onCopy={handleCopy}
        copiedId={copiedId}
      />
    );
  } else if (loc.path === '/about') {
    page = <AboutPage t={t} meta={meta} />;
  } else {
    page = (
      <div className="page">
        <header className="page-head">
          <h1 className="page-title">404</h1>
          <p className="page-subtitle">{t('explore.noResults')}</p>
        </header>
        <button type="button" className="btn btn-primary" onClick={() => navigate('/')}>
          {t('nav.home')}
        </button>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        {brand}
        <p className="sidebar-tagline">{t('tagline')}</p>
        <nav className="sidebar-nav" aria-label={t('brand')}>
          {renderNavLinks('sidebar')}
        </nav>
        <div className="sidebar-footer">
          <div className="control-block">
            <label className="control-label" htmlFor="lang-select-desktop">
              {t('language.label')}
            </label>
            {languageSelect('lang-select-desktop')}
          </div>
          {themeButton(false)}
          <p className="sidebar-note">
            {t('home.attribution')}
            <br />
            <a
              href="https://github.com/gmalmeida/philosopher-quotes"
              target="_blank"
              rel="noopener noreferrer"
            >
              gmalmeida/philosopher-quotes
            </a>
          </p>
        </div>
      </aside>

      <div className="main-col">
        <header className="mobile-header">
          {brand}
          <div className="mobile-controls">
            {languageSelect('lang-select-mobile', true)}
            {themeButton(true)}
          </div>
        </header>

        <main className="content">
          {page}
          <footer className="site-footer">
            <p>{t('home.attribution')}</p>
            <p>
              <a
                href="https://github.com/gmalmeida/philosopher-quotes"
                target="_blank"
                rel="noopener noreferrer"
              >
                gmalmeida/philosopher-quotes
              </a>
              {' · '}
              <a href="https://sagius.app" target="_blank" rel="noopener noreferrer">
                Sagius
              </a>
              {' · '}
              <a href="/about" onClick={linkClick('/about')}>
                {t('nav.about')}
              </a>
            </p>
          </footer>
        </main>

        <nav className="bottom-nav" aria-label={t('brand')}>
          {renderNavLinks('bottom')}
        </nav>
      </div>

      {modalQuote && (
        <TranslationModal quote={modalQuote} lang={lang} t={t} onClose={closeTranslations} />
      )}
    </div>
  );
}

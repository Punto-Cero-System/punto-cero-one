/**
 * IntelligentFeed — Wave 12 SOCIAL-FIRST feed with "Ver más" pagination.
 *
 * - Consumes /api/content-sources/mixed-feed with `offset` pagination.
 * - Initial page shows 12 items (10-15 range) — kept low to avoid mounting
 *   many card components at once and to reduce memory footprint.
 * - Next batch is loaded ON-CLICK (no infinite scroll) so we don't fetch
 *   or render anything the user hasn't explicitly asked for.
 * - Preserves scroll position across route changes (sessionStorage).
 * - Lazy-loads images inside cards (loading="lazy" on <img>).
 */
import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Loader, RefreshCw, MapPin, Sparkles, ChevronDown, AlertCircle } from 'lucide-react';
import { contentSourcesService } from '../../services/feedService';
import ContentCard from './cards/ContentCard';
import './communityFx.css';

const NAVY = '#0B1F3A';
const PAGE_SIZE = 12;                 // 10-15 range per user directive
const CACHE_KEY = 'pc_intelligent_feed_cache_v1';
const CACHE_TTL_MS = 10 * 60 * 1000;  // 10 min

const readCache = () => {
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || Date.now() - (parsed.ts || 0) > CACHE_TTL_MS) return null;
    return parsed;
  } catch { return null; }
};

const writeCache = (payload) => {
  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify({ ...payload, ts: Date.now() }));
  } catch { /* ignore quota */ }
};

const clearCache = () => {
  try { sessionStorage.removeItem(CACHE_KEY); } catch { /* ignore */ }
};

const IntelligentFeed = ({ limit = PAGE_SIZE, country }) => {
  const cached = readCache();
  const [items, setItems] = useState(cached?.items || []);
  const [offset, setOffset] = useState(cached?.next_offset || 0);
  const [hasMore, setHasMore] = useState(cached ? cached.next_offset != null : true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [meta, setMeta] = useState({
    resolved_country_label: cached?.resolved_country_label || null,
    distribution: cached?.distribution || {},
  });
  const inflight = useRef(false);
  const hasMoreRef = useRef(hasMore);
  const offsetRef = useRef(offset);

  useEffect(() => { hasMoreRef.current = hasMore; }, [hasMore]);
  useEffect(() => { offsetRef.current = offset; }, [offset]);

  const loadPage = useCallback(async (nextOffset, replace = false) => {
    if (inflight.current) return;
    if (!replace && !hasMoreRef.current) return;
    inflight.current = true;
    setLoading(true);
    setError('');
    try {
      const data = await contentSourcesService.mixedFeed({ limit, offset: nextOffset, country });
      const incoming = data.items || [];
      setItems((prev) => {
        if (replace) return incoming;
        // Dedupe by kind+id to avoid duplicates across pages
        const seen = new Set(prev.map((p) => `${p.kind}:${p.id}`));
        const merged = [...prev, ...incoming.filter((p) => !seen.has(`${p.kind}:${p.id}`))];
        return merged;
      });
      const newOffset = data.next_offset;
      offsetRef.current = newOffset || 0;
      setOffset(newOffset || 0);
      hasMoreRef.current = newOffset != null;
      setHasMore(newOffset != null);
      setMeta({
        resolved_country_label: data.resolved_country_label,
        distribution: data.distribution || {},
      });
    } catch (e) {
      setError(e.message || 'No se pudo cargar el feed');
      hasMoreRef.current = false;
      setHasMore(false);
    } finally {
      setLoading(false);
      inflight.current = false;
    }
  }, [limit, country]);

  // Initial load — only fetch if there's no valid cache
  useEffect(() => {
    if (items.length === 0) {
      loadPage(0, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persist to sessionStorage whenever items change (debounced via effect).
  // IMPORTANT: preserve any scrollY that the scroll-saver effect stored on
  // the same cache object — otherwise this write wipes it and the
  // restore-on-back path finds scrollY = undefined.
  useEffect(() => {
    if (items.length === 0) return;
    let existingScrollY;
    try {
      const raw = sessionStorage.getItem(CACHE_KEY);
      if (raw) { existingScrollY = JSON.parse(raw).scrollY; }
    } catch { /* ignore */ }
    writeCache({
      items,
      next_offset: hasMore ? offset : null,
      resolved_country_label: meta.resolved_country_label,
      distribution: meta.distribution,
      scrollY: existingScrollY,
    });
  }, [items, offset, hasMore, meta.distribution, meta.resolved_country_label]);

  // Restore scroll position on mount if we came back with a cache.
  // Also disable native browser scroll restoration so it doesn't fight
  // ours when the user hits Back — this is the main reason our target
  // was previously overridden by the browser's own scroll snapshot.
  useEffect(() => {
    let prevRestoration = null;
    try {
      if ('scrollRestoration' in window.history) {
        prevRestoration = window.history.scrollRestoration;
        window.history.scrollRestoration = 'manual';
      }
    } catch { /* ignore */ }

    const target = cached?.scrollY;
    let cancelled = false;
    if (target != null && target >= 100 && items.length > 0) {
      let attempts = 0;
      const maxAttempts = 50; // ~5s total
      const tick = () => {
        if (cancelled) return;
        window.scrollTo({ top: target, behavior: 'auto' });
        attempts += 1;
        const reached = Math.abs(window.scrollY - target) <= 60;
        if (!reached && attempts < maxAttempts) {
          setTimeout(tick, 100);
        }
      };
      const raf = requestAnimationFrame(() => setTimeout(tick, 30));
      return () => {
        cancelled = true;
        cancelAnimationFrame(raf);
        try {
          if (prevRestoration && 'scrollRestoration' in window.history) {
            window.history.scrollRestoration = prevRestoration;
          }
        } catch { /* ignore */ }
      };
    }
    return () => {
      cancelled = true;
      try {
        if (prevRestoration && 'scrollRestoration' in window.history) {
          window.history.scrollRestoration = prevRestoration;
        }
      } catch { /* ignore */ }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Save scrollY continuously (throttled) so we always have a fresh
  // snapshot. On click, we snapshot immediately AND freeze further
  // saves until unmount — this prevents post-click DOM shrinkage (from
  // React Router swapping page components) from overwriting the good
  // value with a clamped smaller scrollY.
  useEffect(() => {
    let frozen = false;
    let ticking = false;
    const doSave = (force = false) => {
      if (frozen && !force) return;
      // Only save scrollY when we're actually on the home feed route.
      // Otherwise another mounted IntelligentFeed (or a stale listener
      // firing during route transition) would clobber the good value
      // with a smaller clamped scrollY from the new page.
      try {
        if (window.location.pathname !== '/') return;
      } catch { /* ignore */ }
      try {
        const raw = sessionStorage.getItem(CACHE_KEY);
        if (!raw) return;
        const p = JSON.parse(raw);
        p.scrollY = window.scrollY;
        sessionStorage.setItem(CACHE_KEY, JSON.stringify(p));
      } catch { /* ignore */ }
    };
    const onScroll = () => {
      if (frozen) return;
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(() => { ticking = false; doSave(); });
      }
    };
    const onClickCapture = () => {
      // Save the CURRENT scroll (before any navigation-induced shrink),
      // then freeze so nothing else can overwrite it.
      doSave(true);
      frozen = true;
    };
    const onBeforeUnload = () => doSave(true);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('beforeunload', onBeforeUnload);
    document.addEventListener('click', onClickCapture, true);
    return () => {
      window.removeEventListener('scroll', onScroll);
      // P0.3 — the handler used to be an inline arrow, so it could never be
      // removed: every mount leaked a listener writing to sessionStorage.
      window.removeEventListener('beforeunload', onBeforeUnload);
      document.removeEventListener('click', onClickCapture, true);
    };
  }, []);

  // NO IntersectionObserver — pagination is now click-driven so we never
  // load a batch the user hasn't asked for. See "Ver más" button below.

  const refresh = () => {
    clearCache();
    setItems([]);
    setOffset(0);
    setHasMore(true);
    hasMoreRef.current = true;
    offsetRef.current = 0;
    loadPage(0, true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Ver más — append the next batch without touching scroll position.
  // React preserves scroll when appending nodes below the viewport, so no
  // manual scrollTo is needed here.
  const loadMore = () => {
    if (loading || !hasMoreRef.current) return;
    loadPage(offsetRef.current);
  };

  return (
    <div data-testid="intelligent-feed" style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', flexWrap: 'wrap' }}>
        <span data-testid="intelligent-feed-badge" className="pc-fx-sparkle" style={{
          display: 'inline-flex', alignItems: 'center', gap: 5,
          padding: '0.32rem 0.7rem', borderRadius: 100,
          background: 'linear-gradient(135deg, rgba(139,92,246,0.15), rgba(34,211,238,0.15))',
          color: '#5B21B6', fontSize: '0.65rem', fontWeight: 800, letterSpacing: '0.16em',
        }}>
          <Sparkles size={11} /> FEED INTELIGENTE
        </span>
        {meta.resolved_country_label && (
          <span data-testid="intelligent-feed-region" style={{
            display: 'inline-flex', alignItems: 'center', gap: 5,
            padding: '0.3rem 0.6rem', borderRadius: 100,
            background: 'rgba(0,200,150,0.09)', color: '#00825E',
            fontSize: '0.65rem', fontWeight: 700, letterSpacing: '0.12em',
            border: '1px solid rgba(0,200,150,0.2)',
          }}>
            <MapPin size={11} /> {meta.resolved_country_label.toUpperCase()}
          </span>
        )}
        <button data-testid="intelligent-feed-refresh" onClick={refresh}
          disabled={loading}
          className="pc-fx-btn pc-fx-btn--ghost"
          style={{
            marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: 5,
            padding: '0.35rem 0.65rem', borderRadius: 100,
            background: 'transparent', border: '1px solid rgba(11,31,58,0.12)',
            color: NAVY, fontSize: '0.7rem', fontWeight: 700, cursor: loading ? 'wait' : 'pointer',
          }}>
          <RefreshCw size={11} className={loading ? 'pc-spin' : ''} /> Actualizar
        </button>
        <style>{`.pc-spin { animation: pcSpin 1s linear infinite; } @keyframes pcSpin { to { transform: rotate(360deg); } }`}</style>
      </div>

      {loading && items.length === 0 && (
        <div data-testid="intelligent-feed-loading" style={{
          padding: '1.15rem 1.15rem 1.4rem',
          background: '#FFFFFF', borderRadius: 16,
          border: '1px solid rgba(11,31,58,0.06)',
          boxShadow: '0 8px 28px rgba(11,31,58,0.05)',
          minHeight: 600, display: 'flex', flexDirection: 'column', gap: '0.85rem',
          color: 'rgba(11,31,58,0.5)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.85rem', padding: '0.35rem 0' }}>
            <Loader size={16} className="pc-spin" style={{ marginRight: 8 }} />
            Componiendo tu feed personalizado…
          </div>
          {[0, 1, 2].map((i) => (
            <div key={i} aria-hidden="true" style={{
              border: '1px solid rgba(11,31,58,0.05)', borderRadius: 14,
              padding: '1rem 1.1rem', display: 'flex', flexDirection: 'column', gap: '0.6rem',
            }}>
              <div style={{ display: 'flex', gap: '0.7rem', alignItems: 'center' }}>
                <div className="pc-fx-skel" style={{ width: 40, height: 40, borderRadius: '50%' }} />
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div className="pc-fx-skel" style={{ width: '38%', height: 11 }} />
                  <div className="pc-fx-skel" style={{ width: '24%', height: 9 }} />
                </div>
              </div>
              <div className="pc-fx-skel" style={{ width: '100%', height: 11 }} />
              <div className="pc-fx-skel" style={{ width: '82%', height: 11 }} />
              {i === 0 && <div className="pc-fx-skel" style={{ width: '100%', height: 140, borderRadius: 12 }} />}
            </div>
          ))}
        </div>
      )}

      {error && items.length === 0 && (
        <div data-testid="intelligent-feed-error" className="pc-fx-error" style={{
          padding: '0.9rem 1rem', borderRadius: 12,
          background: 'rgba(255,90,90,0.08)', color: '#B91C1C',
          border: '1px solid rgba(255,90,90,0.25)', fontSize: '0.85rem',
        }}><AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} aria-hidden="true" /><span>{error}</span></div>
      )}

      {items.length > 0 && (
        <div data-testid="intelligent-feed-grid" style={{
          display: 'flex', flexDirection: 'column', gap: '0.85rem',
        }}>
          {items.map((it, idx) => {
            const layout = it.layout || 'medium';
            return (
              <div key={`${it.kind}-${it.id || idx}`}
                className="pc-fx-enter"
                style={{ animationDelay: `${Math.min(idx % limit, 8) * 55}ms` }}
                data-testid={`feed-slot-${layout}-${idx}`}
                data-layout={layout}
                data-kind={it.kind}>
                <ContentCard item={it} layout={layout} />
              </div>
            );
          })}
        </div>
      )}

      {/* Ver más publicaciones — click-driven pagination */}
      {hasMore && items.length > 0 && (
        <div style={{ padding: '0.9rem 0 0.4rem', display: 'flex', justifyContent: 'center' }}>
          <button
            data-testid="intelligent-feed-load-more"
            onClick={loadMore}
            disabled={loading}
            className="pc-fx-btn"
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 8,
              padding: '0.7rem 1.2rem', borderRadius: 100,
              background: loading ? 'rgba(11,31,58,0.06)' : '#FFFFFF',
              border: '1px solid rgba(11,31,58,0.12)',
              color: NAVY, fontSize: '0.82rem', fontWeight: 700,
              cursor: loading ? 'wait' : 'pointer',
              boxShadow: '0 4px 14px rgba(11,31,58,0.06)',
              transition: 'background 120ms ease, transform 120ms ease',
            }}
            onMouseEnter={(e) => { if (!loading) e.currentTarget.style.background = 'rgba(11,31,58,0.03)'; }}
            onMouseLeave={(e) => { if (!loading) e.currentTarget.style.background = '#FFFFFF'; }}>
            {loading
              ? <><Loader size={14} className="pc-spin" /> Cargando…</>
              : <><ChevronDown size={14} /> Ver más publicaciones</>}
          </button>
        </div>
      )}

      {!hasMore && items.length > 0 && (
        <div data-testid="intelligent-feed-end" className="pc-fx-end" style={{
          padding: '1.2rem', textAlign: 'center',
          color: 'rgba(11,31,58,0.4)', fontSize: '0.75rem', fontWeight: 700,
          letterSpacing: '0.14em', textTransform: 'uppercase',
        }}>· Has llegado al final del feed ·</div>
      )}

      {!loading && items.length === 0 && !error && (
        <div data-testid="intelligent-feed-empty" style={{
          padding: '2rem 1.5rem', textAlign: 'center', borderRadius: 16,
          background: '#FFFFFF', border: '1px dashed rgba(11,31,58,0.12)',
          color: 'rgba(11,31,58,0.6)', fontSize: '0.9rem',
        }}>
          <div style={{ fontWeight: 700, color: NAVY, marginBottom: '0.35rem' }}>
            Descubre contenido que te inspire a participar.
          </div>
          <div style={{ fontSize: '0.82rem', marginBottom: '0.9rem' }}>
            Aún no hay contenido para tu región. Explora la comunidad o las empresas mientras tanto.
          </div>
          <div style={{ display: 'flex', gap: '0.55rem', justifyContent: 'center', flexWrap: 'wrap' }}>
            <a href="/comunidad" data-testid="intelligent-feed-empty-community"
              style={{ padding: '0.55rem 1rem', borderRadius: 100, background: NAVY, color: '#FFFFFF', fontWeight: 700, fontSize: '0.78rem', textDecoration: 'none' }}>
              Ver comunidad
            </a>
            <a href="/empresas" data-testid="intelligent-feed-empty-companies"
              style={{ padding: '0.55rem 1rem', borderRadius: 100, background: '#FFFFFF', color: NAVY, fontWeight: 700, fontSize: '0.78rem', textDecoration: 'none', border: '1px solid rgba(11,31,58,0.15)' }}>
              Explorar empresas
            </a>
          </div>
        </div>
      )}
    </div>
  );
};

export default IntelligentFeed;

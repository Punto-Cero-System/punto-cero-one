/**
 * LiveWidgets — real external data (Crypto, FX, Weather, RSS, YouTube).
 *
 * Each widget is fully self-contained and safely renders in any status
 * (ACTIVE, MOCK, CONFIG_PENDING, ERROR). A small badge tells the user which
 * mode is currently active — this is critical for building trust while some
 * integrations are still awaiting API keys.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { Bitcoin, CloudSun, DollarSign, Newspaper, Youtube, WifiOff, Settings2, CloudOff, Clock, SearchX } from 'lucide-react';
import { widgetsService } from '../../services/widgetsService';
import './intelligenceFx.css';

const NAVY = '#0B1F3A';

const STATUS_STYLE = {
  ACTIVE:         { bg: 'rgba(0,200,150,0.12)', color: '#00A277', label: 'LIVE' },
  MOCK:           { bg: 'rgba(11,31,58,0.08)',  color: 'rgba(11,31,58,0.6)', label: 'NO DISPONIBLE' },
  CONFIG_PENDING: { bg: 'rgba(245,158,11,0.14)', color: '#B45309', label: 'PENDIENTE' },
  ERROR:          { bg: 'rgba(239,68,68,0.12)',  color: '#B91C1C', label: 'NO DISPONIBLE' },
};

const StatusBadge = ({ status }) => {
  const s = STATUS_STYLE[status] || STATUS_STYLE.MOCK;
  return (
    <span data-testid={`widget-status-${status}`}
      className={`pc-ix-badge${status === 'ACTIVE' ? ' pc-ix-badge--live' : ''}`}
      style={{
        background: s.bg, color: s.color, fontSize: '0.55rem', fontWeight: 800,
        padding: '2px 6px', borderRadius: 100, letterSpacing: '0.14em',
      }}>{s.label}</span>
  );
};

/**
 * IntegrationState — honest, shared state panel for every integration.
 * kind: 'loading' | 'error' (connection) | 'config' (pending configuration)
 *       | 'unavailable' (provider down / only demo data) | 'pending'
 *       (no data source exists yet) | 'empty' (source OK, no results).
 */
const STATE_META = {
  error:       { icon: WifiOff,   title: 'Error de conexión',         text: 'No se pudo contactar con el servicio.' },
  config:      { icon: Settings2, title: 'Configuración pendiente',   text: 'Esta integración todavía no está activada.' },
  unavailable: { icon: CloudOff,  title: 'Servicio no disponible',    text: 'El proveedor externo no respondió. No mostramos datos que no estén verificados.' },
  pending:     { icon: Clock,     title: 'Fuente pendiente',          text: 'Este módulo se activará cuando exista una fuente de datos real.' },
  empty:       { icon: SearchX,   title: 'Sin resultados',            text: 'No hay elementos disponibles en este momento.' },
};

export const IntegrationState = ({ kind, title, text, onRetry, compact = false, testid }) => {
  if (kind === 'loading') {
    return (
      <div data-testid={testid || 'integration-state-loading'} aria-busy="true" role="status"
        style={{ display: 'flex', flexDirection: 'column', gap: 7, padding: compact ? '0.2rem 0' : '1rem 0' }}>
        <span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>Cargando…</span>
        <div className="pc-ix-skel" style={{ height: 12, width: '70%' }} />
        <div className="pc-ix-skel" style={{ height: 12, width: '90%' }} />
        <div className="pc-ix-skel" style={{ height: 12, width: '55%' }} />
      </div>
    );
  }
  const m = STATE_META[kind] || STATE_META.unavailable;
  const Icon = m.icon;
  return (
    <div data-testid={testid || `integration-state-${kind}`} role="status"
      className={`pc-ix-state pc-ix-state--${kind}${compact ? ' pc-ix-state--compact' : ''}`}>
      <span className="pc-ix-state-icon" aria-hidden="true"><Icon size={compact ? 15 : 19} /></span>
      <div style={{ fontSize: compact ? '0.74rem' : '0.9rem', fontWeight: 700, color: NAVY }}>{title || m.title}</div>
      <div style={{ fontSize: compact ? '0.66rem' : '0.8rem', color: 'rgba(11,31,58,0.6)', lineHeight: 1.45, maxWidth: 420 }}>
        {text || m.text}
      </div>
      {onRetry && (
        <button type="button" onClick={onRetry} className="pc-ix-retry" data-testid={`${testid || `integration-state-${kind}`}-retry`}>
          Reintentar
        </button>
      )}
    </div>
  );
};

/**
 * Maps the real widget response to a UI state. Data is only rendered when the
 * provider reports ACTIVE: MOCK and CONFIG_PENDING payloads carry demo data
 * that must never be presented as real information.
 */
const resolveState = ({ loading, resp }) => {
  if (loading) return 'loading';
  if (!resp) return 'error';
  if (resp.status === 'ACTIVE') return 'ok';
  if (resp.status === 'CONFIG_PENDING') return 'config';
  return 'unavailable'; // ERROR or MOCK
};

// Internal diagnostics only (never rendered). Silent in production builds.
const logDiagnostic = (source, resp) => {
  if (process.env.NODE_ENV === 'production') return;
  if (!resp || resp.status === 'ACTIVE') return;
  // eslint-disable-next-line no-console
  console.info(`[integrations] ${source}: status=${resp.status}${resp.error ? ` error=${resp.error}` : ''}`);
};

const WidgetShell = ({ title, icon, status, testid, children }) => (
  <div data-testid={testid} className="pc-ix-widget" style={{
    background: '#FFFFFF', borderRadius: 16,
    border: '1px solid rgba(11,31,58,0.06)',
    padding: '0.9rem 1rem 0.75rem',
    boxShadow: '0 4px 20px rgba(11,31,58,0.04)',
  }}>
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      marginBottom: '0.55rem',
    }}>
      <div style={{
        display: 'flex', alignItems: 'center', gap: '0.4rem',
        fontSize: '0.62rem', letterSpacing: '0.2em', fontWeight: 700, color: 'rgba(11,31,58,0.55)',
      }}>
        {icon} <span>{title.toUpperCase()}</span>
      </div>
      {status && <StatusBadge status={status} />}
    </div>
    {children}
  </div>
);

/** Renders children only for real (ACTIVE) data; otherwise an honest state. */
const WidgetBody = ({ state, onRetry, testid, children }) => (
  state === 'ok'
    ? children
    : <IntegrationState kind={state} compact onRetry={state === 'error' || state === 'unavailable' ? onRetry : undefined}
        testid={`${testid}-state`} />
);

const useWidget = (loader, source) => {
  const [state, setState] = useState({ loading: true, resp: null });
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => { setState({ loading: true, resp: null }); setTick((t) => t + 1); }, []);
  useEffect(() => {
    let cancelled = false;
    loader().then((resp) => { if (!cancelled) { logDiagnostic(source, resp); setState({ loading: false, resp }); } })
            .catch(() => { if (!cancelled) setState({ loading: false, resp: null }); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick]);
  return { ...state, ui: resolveState(state), reload };
};

export const CryptoLiveWidget = () => {
  const { resp, ui, reload } = useWidget(() => widgetsService.crypto(), 'crypto');
  const d = resp?.data || {};
  const fmt = (n) => (typeof n === 'number' ? n.toLocaleString('en-US', { maximumFractionDigits: 0 }) : '—');
  return (
    <WidgetShell title="Cripto · Punto Cero" icon={<Bitcoin size={14} />} status={resp?.status} testid="live-widget-crypto">
      <WidgetBody state={ui} onRetry={reload} testid="live-widget-crypto">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
          <Row label="Bitcoin" value={`US$ ${fmt(d?.bitcoin?.usd)}`} testid="crypto-bitcoin" />
          <Row label="Ethereum" value={`US$ ${fmt(d?.ethereum?.usd)}`} testid="crypto-ethereum" />
        </div>
      </WidgetBody>
    </WidgetShell>
  );
};

export const FxLiveWidget = () => {
  const { resp, ui, reload } = useWidget(() => widgetsService.fx({ targets: 'COP,MXN,ARS,CLP' }), 'fx');
  const rates = resp?.data?.rates || {};
  const fmt = (n) => (typeof n === 'number' ? n.toLocaleString('es-CO', { maximumFractionDigits: 0 }) : '—');
  return (
    <WidgetShell title="Divisas · USD" icon={<DollarSign size={14} />} status={resp?.status} testid="live-widget-fx">
      <WidgetBody state={ui} onRetry={reload} testid="live-widget-fx">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.35rem' }}>
          {['COP', 'MXN', 'ARS', 'CLP'].map((c) => (
            <div key={c} data-testid={`fx-${c}`} className="pc-ix-cell" style={{ padding: '0.35rem 0.5rem', borderRadius: 8, background: 'rgba(11,31,58,0.03)' }}>
              <div style={{ fontSize: '0.62rem', color: 'rgba(11,31,58,0.55)', fontWeight: 700 }}>{c}</div>
              <div className="pc-ix-num" style={{ fontSize: '0.85rem', fontWeight: 700, color: NAVY }}>{fmt(rates[c])}</div>
            </div>
          ))}
        </div>
      </WidgetBody>
    </WidgetShell>
  );
};

export const WeatherLiveWidget = ({ city = 'Bogota,CO' }) => {
  const { resp, ui, reload } = useWidget(() => widgetsService.weather(city), 'weather');
  const d = resp?.data || {};
  const temp = d?.main?.temp;
  // The provider's city name is only trusted when the data is real (ACTIVE).
  const label = ui === 'ok' && d?.name ? d.name : city;
  return (
    <WidgetShell title={`Clima · ${label}`} icon={<CloudSun size={14} />} status={resp?.status} testid="live-widget-weather">
      <WidgetBody state={ui} onRetry={reload} testid="live-widget-weather">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
          <div className="pc-ix-num" style={{ fontSize: '1.5rem', fontWeight: 800, color: NAVY }}>
            {typeof temp === 'number' ? `${Math.round(temp)}°` : '—'}
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: '0.78rem', color: NAVY, fontWeight: 600, textTransform: 'capitalize' }}>
              {d?.weather?.[0]?.description || 'sin datos'}
            </div>
            <div style={{ fontSize: '0.68rem', color: 'rgba(11,31,58,0.55)' }}>
              humedad {d?.main?.humidity ?? '—'}% · viento {d?.wind?.speed ?? '—'} m/s
            </div>
          </div>
        </div>
      </WidgetBody>
    </WidgetShell>
  );
};

export const RssLiveWidget = ({ feedKey = 'noticias', title = 'Noticias en vivo' }) => {
  const { resp, ui, reload } = useWidget(() => widgetsService.rss({ feed_key: feedKey, limit: 4 }), `rss:${feedKey}`);
  const items = ui === 'ok' ? (resp?.data?.items || []) : [];
  return (
    <WidgetShell title={title} icon={<Newspaper size={14} />} status={resp?.status} testid="live-widget-rss">
      <WidgetBody state={ui} onRetry={reload} testid="live-widget-rss">
        {items.length === 0 && (
          <div style={{ fontSize: '0.72rem', color: 'rgba(11,31,58,0.55)' }}>
            Sin ítems en el feed en este momento.
          </div>
        )}
        {items.map((it, i) => (
          <a key={`${it.link}-${i}`} href={it.link} target="_blank" rel="noopener noreferrer"
            data-testid={`rss-item-${i}`} className="pc-ix-row"
            style={{ display: 'block', padding: '0.4rem 0.3rem', textDecoration: 'none',
                     borderBottom: i < items.length - 1 ? '1px solid rgba(11,31,58,0.05)' : 'none' }}>
            <div style={{ fontSize: '0.82rem', fontWeight: 600, color: NAVY, lineHeight: 1.3,
                          overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
              {it.title}
            </div>
            {it.published && (
              <div style={{ fontSize: '0.62rem', color: 'rgba(11,31,58,0.5)', marginTop: 2 }}>
                {it.published.slice(0, 16)}
              </div>
            )}
          </a>
        ))}
        {items.length > 0 && (
          <a href="/noticias" data-testid="rss-see-all"
            style={{
              display: 'block', textAlign: 'center', marginTop: '0.5rem',
              padding: '0.35rem 0', fontSize: '0.72rem', fontWeight: 700,
              color: '#00A277', textDecoration: 'none', letterSpacing: '0.06em',
            }}>Ver todas las noticias →</a>
        )}
      </WidgetBody>
    </WidgetShell>
  );
};

export const YoutubeLiveWidget = () => {
  const { resp, ui, reload } = useWidget(() => widgetsService.youtube(), 'youtube');
  const items = ui === 'ok' ? (resp?.data?.items || []) : [];
  return (
    <WidgetShell title="Videos" icon={<Youtube size={14} />} status={resp?.status} testid="live-widget-youtube">
      <WidgetBody state={ui} onRetry={reload} testid="live-widget-youtube">
        {items.length === 0 && (
          <IntegrationState kind="empty" compact testid="live-widget-youtube-empty"
            text="Todavía no hay videos publicados en el canal del ecosistema." />
        )}
        {items.slice(0, 3).map((v, i) => (
          <a key={v.videoId || i} href={`https://www.youtube.com/watch?v=${v.videoId}`}
            target="_blank" rel="noopener noreferrer" data-testid={`yt-item-${i}`} className="pc-ix-row"
            style={{ display: 'flex', gap: '0.55rem', padding: '0.4rem 0.3rem', textDecoration: 'none' }}>
            <div style={{ width: 56, height: 40, borderRadius: 6, overflow: 'hidden',
                          background: NAVY, flexShrink: 0 }}>
              {v.thumbnail && <img src={v.thumbnail} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: '0.75rem', fontWeight: 600, color: NAVY, lineHeight: 1.25,
                            overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
                {v.title}
              </div>
              <div style={{ fontSize: '0.62rem', color: 'rgba(11,31,58,0.5)', marginTop: 1 }}>
                {v.channelTitle}
              </div>
            </div>
          </a>
        ))}
      </WidgetBody>
    </WidgetShell>
  );
};

const Row = ({ label, value, testid }) => (
  <div data-testid={testid} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                                     padding: '0.3rem 0', borderBottom: '1px solid rgba(11,31,58,0.05)' }}>
    <span style={{ fontSize: '0.78rem', color: NAVY, fontWeight: 600 }}>{label}</span>
    <span className="pc-ix-num" style={{ fontSize: '0.82rem', color: NAVY, fontWeight: 700 }}>{value}</span>
  </div>
);

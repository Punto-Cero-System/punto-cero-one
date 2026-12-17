import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Sparkles } from 'lucide-react';
import CategoryPage, { NAVY } from '../components/CategoryPage';
import { contentSourcesService } from '../services/feedService';
import AiToolCard from '../components/community/cards/AiToolCard';
import { IntegrationState } from '../components/community/LiveWidgets';
import useOrbitalField from '../components/hero/useOrbitalField';
import '../components/community/intelligenceFx.css';

/** Orbital field for the /ia hero only (shared hook, no duplicated logic). */
const AiHeroField = () => {
  const hostRef = useRef(null);
  const canvasRef = useRef(null);
  const reduce = !!useReducedMotion();
  useOrbitalField(canvasRef, hostRef, reduce, { density: 0.55, seed: 4242 });
  return (
    <div ref={hostRef} className="pc-ix-hero-field" aria-hidden="true" data-testid="ai-hero-field">
      <canvas ref={canvasRef} />
    </div>
  );
};

/**
 * AiPage — Wave 12 Centro IA.
 * Uses the Content Sources System registry. NO chat, NO API keys, NO
 * external APIs consumed. Just a curated discovery centre of IA tools
 * with descriptions, use-cases, categories and click-out URLs.
 */
const AiPage = () => {
  const [tools, setTools] = useState([]);
  const [category, setCategory] = useState(null);
  // 'loading' | 'ready' | 'error' — the empty state is only shown once the
  // catalogue has really loaded (it used to flash while loading / on errors).
  const [status, setStatus] = useState('loading');
  const chipsId = useId();

  const load = useCallback(() => {
    setStatus('loading');
    contentSourcesService.aiTools()
      .then((d) => { setTools(d.items || []); setStatus('ready'); })
      .catch(() => { setTools([]); setStatus('error'); });
  }, []);

  useEffect(() => { load(); }, [load]);

  const categories = useMemo(() => {
    const s = new Set(tools.map((t) => t.category).filter(Boolean));
    return Array.from(s);
  }, [tools]);

  const visible = category ? tools.filter((t) => t.category === category) : tools;

  return (
    <CategoryPage
      icon="ai"
      eyebrow="Centro de Inteligencia Artificial"
      title="Descubre las herramientas de IA que están cambiando el trabajo"
      subtitle="Curación de herramientas por caso de uso. No chateamos con IA aquí; te llevamos directo a las mejores."
      testid="ai-page"
      heroDecor={<AiHeroField />}
    >
      <motion.div
        initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
        className="pc-ix-panel"
        style={{
          padding: '0.9rem 1.15rem', borderRadius: 14,
          background: 'linear-gradient(120deg, rgba(139,92,246,0.08), rgba(34,211,238,0.08))',
          border: '1px solid rgba(139,92,246,0.16)',
          display: 'flex', gap: '0.65rem', alignItems: 'center', flexWrap: 'wrap',
          marginBottom: '1rem',
        }}>
        <Sparkles size={16} color="#5B21B6" />
        <span style={{ fontWeight: 700, color: '#5B21B6', fontSize: '0.85rem' }}>
          Filtrar por caso de uso:
        </span>
        <CategoryChip label="Todas" active={!category} onClick={() => setCategory(null)} groupId={chipsId} />
        {categories.map((c) => (
          <CategoryChip key={c} label={c} active={category === c} onClick={() => setCategory(c)} groupId={chipsId} />
        ))}
      </motion.div>

      <div data-testid="ai-tools-grid" style={{
        display: 'grid', gap: '1rem',
        gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
      }}>
        {status === 'ready' && visible.map((t, i) => (
          <div key={t.id} className="pc-ix-enter" style={{ animationDelay: `${Math.min(i, 8) * 60}ms` }}>
            <AiToolCard item={t} />
          </div>
        ))}
        {status === 'loading' && [0, 1, 2].map((i) => (
          <div key={i} data-testid="ai-tools-loading" aria-busy="true" style={{
            background: '#FFFFFF', borderRadius: 16, border: '1px solid rgba(11,31,58,0.06)',
            padding: '1.1rem', display: 'flex', flexDirection: 'column', gap: 10,
          }}>
            <div className="pc-ix-skel" style={{ width: 70, height: 18, borderRadius: 100 }} />
            <div className="pc-ix-skel" style={{ width: '65%', height: 14 }} />
            <div className="pc-ix-skel" style={{ width: '95%', height: 11 }} />
            <div className="pc-ix-skel" style={{ width: '80%', height: 11 }} />
            <div className="pc-ix-skel" style={{ width: 130, height: 30, borderRadius: 100, marginTop: 6 }} />
          </div>
        ))}
      </div>

      {status === 'error' && (
        <IntegrationState kind="error" testid="ai-error" onRetry={load}
          text="No se pudo cargar el catálogo de herramientas de IA." />
      )}

      {status === 'ready' && tools.length === 0 && (
        <IntegrationState kind="empty" testid="ai-catalog-empty"
          text="El catálogo de herramientas de IA todavía no tiene elementos publicados." />
      )}

            {status === 'ready' && tools.length > 0 && visible.length === 0 && (
              <div data-testid="ai-empty" style={{
                padding: '2rem', textAlign: 'center', borderRadius: 14,
                background: '#FFFFFF', border: '1px dashed rgba(11,31,58,0.12)',
                color: 'rgba(11,31,58,0.6)',
              }}>
                <div style={{ fontSize: '0.9rem', fontWeight: 700, color: NAVY, marginBottom: '0.35rem' }}>
                  No hay herramientas para este filtro
                </div>
                <div style={{ fontSize: '0.8rem', marginBottom: '0.85rem' }}>
                  Quita los filtros activos o explora todo el catálogo de IA.
                </div>
                <button
                  type="button"
                  onClick={() => setCategory(null)}
                  data-testid="ai-empty-cta-reset"
                  style={{
                    display: 'inline-flex', padding: '0.45rem 0.95rem', borderRadius: 100,
                    background: '#00C896', color: NAVY, border: 'none',
                    fontSize: '0.76rem', fontWeight: 800, cursor: 'pointer',
                  }}
                >
                  Ver todas las herramientas
                </button>
              </div>
            )}
    </CategoryPage>
  );
};

const CategoryChip = ({ label, active, onClick, groupId }) => {
  const reduce = useReducedMotion();
  return (
    <button onClick={onClick}
      data-testid={`ai-category-${(label || 'all').toLowerCase().replace(/\s+/g, '-')}`}
      className={`pc-ix-chip${active ? ' is-active' : ''}`}
      style={{
        padding: '0.3rem 0.75rem', borderRadius: 100, cursor: 'pointer',
        // Active fill is painted by the sliding indicator.
        background: 'transparent',
        border: `1px solid ${active ? 'transparent' : 'rgba(11,31,58,0.12)'}`,
        color: active ? '#5B21B6' : NAVY,
        fontSize: '0.72rem', fontWeight: 700,
      }}>
      {active && (
        <motion.span layoutId={`pc-ai-chip-${groupId}`} className="pc-ix-chip-indicator" aria-hidden="true"
          transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 34 }} />
      )}
      {label}
    </button>
  );
};

export default AiPage;

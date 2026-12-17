import React, { useRef } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { ArrowRight, ExternalLink, Globe, Layers, Users, Stethoscope, Smile, Brain, HeartPulse } from 'lucide-react';
import AppIcon from './community/AppIcon';
import useOrbitalField from './hero/useOrbitalField';
import './community/intelligenceFx.css';

/**
 * PrimarySlides — Punto Cero One's main slider content.
 * 6 handcrafted slides that reuse the messaging of the original landing
 * (Bloque 1 → "Sistema que evoluciona progresivamente") but with a modern,
 * feed-friendly composition: full-width, no black gutters, aligned padding,
 * distinct palettes per slide, subtle motion, generous whitespace.
 *
 * Technological layer (shared by every slide through SlideShell / SlideGrid,
 * slide contents untouched): orbital particle field with depth and
 * connections (useOrbitalField — same implementation as HeroSection), fine
 * technical grid, soft emerald halo, staggered entrance of eyebrow → title →
 * lead → CTAs, refined CTA hover/focus states. Honours prefers-reduced-motion.
 *
 * Exports:
 *  - `PRIMARY_SLIDES` — array ready to feed into <SlideCarousel slides={...} />
 */

const EASE = [0.22, 1, 0.36, 1];

/* Scoped styles for the shared technological layer + CTA states. */
const SLIDE_FX_CSS = `
  .pc-slide-grid-bg {
    position: absolute; inset: 0; z-index: 1; pointer-events: none;
    background-image:
      linear-gradient(rgba(0,200,150,0.045) 1px, transparent 1px),
      linear-gradient(90deg, rgba(0,200,150,0.045) 1px, transparent 1px);
    background-size: 64px 64px;
    background-position: center center;
    -webkit-mask-image: radial-gradient(ellipse 70% 65% at 62% 50%, #000 0%, transparent 80%);
            mask-image: radial-gradient(ellipse 70% 65% at 62% 50%, #000 0%, transparent 80%);
  }
  .pc-slide-halo {
    position: absolute; z-index: 1; pointer-events: none;
    top: 50%; right: 6%; width: min(560px, 70vw); height: min(560px, 70vw);
    transform: translateY(-50%); border-radius: 50%;
    background: radial-gradient(circle, rgba(0,200,150,0.11) 0%, rgba(212,175,55,0.035) 40%, transparent 66%);
    filter: blur(12px);
  }
  .pc-slide-visual { animation: pcSlideVisualIn 1s cubic-bezier(0.22,1,0.36,1) 0.38s both; }
  @keyframes pcSlideVisualIn {
    from { opacity: 0; transform: translateY(14px) scale(0.97); filter: blur(6px); }
    to   { opacity: 1; transform: none; filter: none; }
  }
  .pc-slide-cta {
    position: relative; overflow: hidden; isolation: isolate;
    transition: transform .3s cubic-bezier(0.22,1,0.36,1), box-shadow .35s ease,
                border-color .35s ease, background-color .35s ease;
  }
  .pc-slide-cta:hover { transform: translateY(-2px); }
  .pc-slide-cta:active { transform: translateY(0) scale(0.98); }
  .pc-slide-cta:focus-visible { outline: 2px solid #00C896; outline-offset: 3px; }
  .pc-slide-cta--primary:hover {
    box-shadow: 0 14px 36px rgba(0,200,150,0.30), 0 0 0 1px rgba(0,200,150,0.45) !important;
  }
  .pc-slide-cta--primary::after {
    content: ''; position: absolute; top: 0; left: -70%; width: 45%; height: 100%;
    background: linear-gradient(100deg, transparent, rgba(0,200,150,0.22), transparent);
    transform: skewX(-20deg); transition: left .75s ease; z-index: -1; pointer-events: none;
  }
  .pc-slide-cta--primary:hover::after { left: 125%; }
  .pc-slide-cta--ghost { -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px); }
  .pc-slide-cta--ghost:hover {
    border-color: rgba(0,200,150,0.6) !important;
    background: rgba(255,255,255,0.06) !important;
    box-shadow: inset 0 0 20px rgba(0,200,150,0.08), 0 10px 28px rgba(0,0,0,0.25);
  }
  @media (max-width: 900px) {
    .pc-slide-halo { top: 30%; right: 50%; transform: translate(50%, -50%); width: 80vw; height: 80vw; }
    .pc-slide-grid-bg {
      -webkit-mask-image: radial-gradient(ellipse 85% 60% at 50% 40%, #000 0%, transparent 80%);
              mask-image: radial-gradient(ellipse 85% 60% at 50% 40%, #000 0%, transparent 80%);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .pc-slide-visual { animation: none; }
    .pc-slide-cta, .pc-slide-cta--primary::after { transition: none; }
    .pc-slide-cta:hover, .pc-slide-cta:active { transform: none; }
    .pc-slide-cta--primary::after { display: none; }
  }
`;

/* Entrance choreography shared by every slide (eyebrow → title → lead → CTAs). */
const useSlideVariants = () => {
  const reduce = !!useReducedMotion();
  const container = {
    hidden: {},
    show: { transition: { staggerChildren: reduce ? 0.04 : 0.12, delayChildren: reduce ? 0 : 0.15 } },
  };
  const item = reduce
    ? { hidden: { opacity: 0 }, show: { opacity: 1, transition: { duration: 0.35 } } }
    : {
      hidden: { opacity: 0, y: 18, filter: 'blur(6px)' },
      show: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 0.8, ease: EASE } },
    };
  const title = reduce
    ? item
    : {
      hidden: { opacity: 0, y: 26, filter: 'blur(10px)' },
      show: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 1.05, ease: EASE } },
    };
  return { container, item, title };
};

const SlideShell = ({ background, image, imageOverlay, children, id }) => {
  const hostRef = useRef(null);
  const canvasRef = useRef(null);
  const reduceMotion = !!useReducedMotion();
  useOrbitalField(canvasRef, hostRef, reduceMotion, { density: 0.7 });

  return (
    <div
      ref={hostRef}
      data-slide-id={id}
      style={{
        width: '100%', height: '100%',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        background,
        position: 'relative',
        overflow: 'hidden',
        color: '#FFFFFF',
      }}
    >
      <style>{SLIDE_FX_CSS}</style>
      {image && (
        <>
          <div style={{
            position: 'absolute', inset: 0,
            backgroundImage: `url(${image})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            filter: 'saturate(1.1) contrast(1.05)',
            opacity: 0.55,
            zIndex: 0,
          }} />
          <div style={{
            position: 'absolute', inset: 0,
            background: imageOverlay || 'linear-gradient(120deg, rgba(11,31,58,0.85) 0%, rgba(11,31,58,0.55) 55%, rgba(11,31,58,0.9) 100%)',
            zIndex: 1,
          }} />
        </>
      )}
      {/* Technological depth layer — grid, orbital field, halo */}
      <div className="pc-slide-grid-bg" aria-hidden="true" />
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        data-testid={`slide-orbital-canvas-${id}`}
        style={{
          position: 'absolute', inset: 0, width: '100%', height: '100%',
          zIndex: 1, pointerEvents: 'none',
        }}
      />
      <div className="pc-slide-halo" aria-hidden="true" />
      {children}
    </div>
  );
};

const SlideGrid = ({ children }) => {
  const { container } = useSlideVariants();
  return (
    <motion.div
      className="pc-slide-grid"
      variants={container}
      initial="hidden"
      animate="show"
      style={{
        width: '100%',
        maxWidth: 1200,
        margin: '0 auto',
        padding: 'clamp(1.75rem, 4vw, 3.5rem)',
        display: 'grid',
        gridTemplateColumns: '1.15fr 1fr',
        gap: 'clamp(1.5rem, 4vw, 3.5rem)',
        alignItems: 'center',
        position: 'relative',
        zIndex: 2,
      }}
    >
      {children}
      <style>{`
        @media (max-width: 900px) {
          .pc-slide-grid { grid-template-columns: 1fr !important; text-align: center; }
          .pc-slide-visual { order: -1; }
        }
      `}</style>
    </motion.div>
  );
};

const Eyebrow = ({ color = '#00C896', children }) => {
  const { item } = useSlideVariants();
  return (
    <motion.div variants={item} style={{
      display: 'inline-flex', alignItems: 'center', gap: '0.5rem',
      padding: '0.35rem 0.85rem', borderRadius: 100,
      background: `${color}14`, border: `1px solid ${color}55`,
      color, fontSize: '0.62rem', letterSpacing: '0.22em',
      fontWeight: 700, marginBottom: '1.15rem',
      WebkitBackdropFilter: 'blur(8px)', backdropFilter: 'blur(8px)',
    }}>
      <span style={{
        width: 6, height: 6, borderRadius: '50%', background: color,
        boxShadow: `0 0 8px ${color}`,
      }} />
      {children}
    </motion.div>
  );
};

const Title = ({ children, gradient }) => {
  const { title } = useSlideVariants();
  return (
    <motion.h2 variants={title} style={{
      fontFamily: '"Space Grotesk", sans-serif',
      fontSize: 'clamp(1.85rem, 4.4vw, 3.15rem)',
      fontWeight: 300, lineHeight: 1.05,
      letterSpacing: '-0.03em', margin: 0, marginBottom: '1.15rem',
      color: '#FFFFFF',
      background: gradient || 'none',
      WebkitBackgroundClip: gradient ? 'text' : 'unset',
      WebkitTextFillColor: gradient ? 'transparent' : '#FFFFFF',
      backgroundClip: gradient ? 'text' : 'unset',
    }}>{children}</motion.h2>
  );
};

const Lead = ({ children }) => {
  const { item } = useSlideVariants();
  return (
    <motion.p variants={item} style={{
      fontSize: 'clamp(0.95rem, 1.3vw, 1.05rem)',
      lineHeight: 1.65, color: 'rgba(255,255,255,0.72)',
      fontWeight: 300, margin: 0, marginBottom: '1.6rem',
      maxWidth: 520,
    }}>{children}</motion.p>
  );
};

const CtaRow = ({ children }) => {
  const { item } = useSlideVariants();
  return (
    <motion.div variants={item} className="pc-slide-ctas" style={{ display: 'inline-flex', gap: '0.6rem', flexWrap: 'wrap', alignItems: 'center' }}>
      {children}
    </motion.div>
  );
};

const primaryBtnStyle = {
  display: 'inline-flex', alignItems: 'center', gap: '0.45rem',
  padding: '0.75rem 1.1rem', borderRadius: 100,
  background: '#FFFFFF', color: '#0B1F3A',
  fontSize: '0.82rem', fontWeight: 700, letterSpacing: '0.01em',
  textDecoration: 'none', cursor: 'pointer', border: 'none',
  boxShadow: '0 8px 24px rgba(0,0,0,0.18)',
};
const ghostBtnStyle = {
  display: 'inline-flex', alignItems: 'center', gap: '0.45rem',
  padding: '0.75rem 1.1rem', borderRadius: 100,
  background: 'transparent', color: '#FFFFFF',
  fontSize: '0.82rem', fontWeight: 600, textDecoration: 'none',
  border: '1px solid rgba(255,255,255,0.28)',
};
/* Same styles as before + class hooks for the refined hover / focus states. */
const primaryBtn = { style: primaryBtnStyle, className: 'pc-slide-cta pc-slide-cta--primary' };
const ghostBtn = { style: ghostBtnStyle, className: 'pc-slide-cta pc-slide-cta--ghost' };

/* ============================================================================
   SLIDE 1 — Community hero
   ========================================================================= */
const Slide1Community = () => (
  <SlideShell
    id="community"
    background="linear-gradient(140deg, #0B1F3A 0%, #1E1B4B 45%, #4C1D95 100%)"
    image="https://images.unsplash.com/photo-1529156069898-49953e39b3ac?w=1600&auto=format&fit=crop&q=80"
    imageOverlay="linear-gradient(105deg, rgba(11,31,58,0.78) 0%, rgba(30,27,75,0.55) 55%, rgba(76,29,149,0.4) 100%)"
  >
    {/* Decorative orbits */}
    <div style={{
      position: 'absolute', top: '-160px', right: '-160px', width: 520, height: 520,
      borderRadius: '50%', border: '1px solid rgba(139,92,246,0.25)',
    }} />
    <div style={{
      position: 'absolute', bottom: '-200px', left: '-200px', width: 620, height: 620,
      borderRadius: '50%', background: 'radial-gradient(circle, rgba(0,200,150,0.15) 0%, transparent 65%)',
      filter: 'blur(20px)',
    }} />
    <SlideGrid>
      <div>
        <Eyebrow color="#00C896">TODO EMPIEZA AQUÍ</Eyebrow>
        <Title>Una <span style={{ fontWeight: 700 }}>comunidad</span>. Un ecosistema.<br />
          <span style={{
            background: 'linear-gradient(90deg, #3B82F6, #8B5CF6, #EC4899)',
            WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text',
            fontWeight: 700,
          }}>Todo empieza aquí.</span>
        </Title>
        <Lead>
          Aquí descubres profesionales, oportunidades y contenido, y a la vez entiendes cómo acceder a
          soluciones verticales, espacios operativos y servicios del ecosistema.
        </Lead>
        <CtaRow>
          <Link to="/capital" {...primaryBtn}>Explorar soluciones <ArrowRight size={14} /></Link>
          <Link to="https://www.puntocerolegal.com" {...ghostBtn}>Conocer Punto Cero Legal</Link>
        </CtaRow>
      </div>
      <div className="pc-slide-visual" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 240 }}>
        {/* Orbital network graphic */}
        <div style={{ position: 'relative', width: 260, height: 260 }}>
          {[0, 1, 2].map((i) => (
            <motion.div
              key={i}
              animate={{ rotate: 360 }}
              transition={{ duration: 40 + i * 10, repeat: Infinity, ease: 'linear' }}
              style={{
                position: 'absolute', inset: `${i * 24}px`,
                borderRadius: '50%', border: `1px dashed rgba(255,255,255,${0.14 - i * 0.03})`,
              }}
            />
          ))}
          <div style={{
            position: 'absolute', inset: 0,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <div style={{
              width: 110, height: 110, borderRadius: '50%',
              background: 'radial-gradient(circle at 30% 30%, #8B5CF6, #0B1F3A)',
              boxShadow: '0 0 60px rgba(139,92,246,0.55)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontFamily: '"Space Grotesk", sans-serif', fontSize: '2.2rem',
              fontWeight: 700, color: '#FFFFFF',
            }}>0</div>
          </div>
          {[45, 135, 225, 315].map((deg, i) => (
            <div key={deg} style={{
              position: 'absolute', top: '50%', left: '50%',
              transform: `translate(-50%,-50%) rotate(${deg}deg) translateY(-125px)`,
              width: 12, height: 12, borderRadius: '50%',
              background: ['#3B82F6', '#8B5CF6', '#EC4899', '#00C896'][i],
              boxShadow: `0 0 20px ${['#3B82F6', '#8B5CF6', '#EC4899', '#00C896'][i]}`,
            }} />
          ))}
        </div>
      </div>
    </SlideGrid>
  </SlideShell>
);

/* ============================================================================
   SLIDE 2 — De un punto a un ecosistema
   ========================================================================= */
const Slide2Vision = () => (
  <SlideShell
    id="vision"
    background="linear-gradient(160deg, #0A0F1C 0%, #0B1F3A 100%)"
    image="https://customer-assets-m6fa6gv7.emergentagent.net/job_future-core-5/artifacts/8w3qxh3a_ChatGPT%20Image%2030%20jul%202026%2C%2010_03_46%20p.m..png"
    imageOverlay="linear-gradient(115deg, rgba(10,15,28,0.78) 0%, rgba(11,31,58,0.55) 45%, rgba(0,200,150,0.28) 100%)"
  >
    <div style={{
      position: 'absolute', top: '20%', right: '10%', width: 320, height: 320,
      borderRadius: '50%', background: 'radial-gradient(circle, rgba(0,200,150,0.18) 0%, transparent 65%)',
      filter: 'blur(30px)',
    }} />
    <SlideGrid>
      <div>
        <Eyebrow color="#00C896">FILOSOFÍA</Eyebrow>
        <Title>De un <span style={{ fontWeight: 700 }}>punto</span> a un <span style={{ color: '#00C896', fontWeight: 700 }}>ecosistema</span>.</Title>
        <Lead>
          No construimos una aplicación aislada. Construimos la infraestructura tecnológica
          que permitirá a miles de profesionales, emprendedores y empresas latinoamericanas crecer juntas.
        </Lead>
        <CtaRow>
          <Link to="/capital" {...primaryBtn}>Ver la visión completa <ArrowRight size={14} /></Link>
        </CtaRow>
      </div>
      <div className="pc-slide-visual" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
        {/* Point-to-network illustration */}
        <svg viewBox="0 0 300 240" style={{ width: '100%', maxWidth: 320, height: 'auto' }}>
          {/* connecting arcs */}
          <path d="M 40 120 C 100 40, 200 40, 260 120" stroke="rgba(0,200,150,0.4)" strokeWidth="1.5" fill="none" strokeDasharray="4 4" />
          <path d="M 40 120 C 100 200, 200 200, 260 120" stroke="rgba(139,92,246,0.35)" strokeWidth="1.5" fill="none" strokeDasharray="4 4" />
          {/* nodes */}
          <circle cx="40" cy="120" r="10" fill="#00C896" />
          <circle cx="260" cy="120" r="10" fill="#8B5CF6" />
          <circle cx="150" cy="60" r="7" fill="#3B82F6" />
          <circle cx="150" cy="180" r="7" fill="#EC4899" />
          <circle cx="95" cy="90" r="5" fill="rgba(255,255,255,0.5)" />
          <circle cx="205" cy="90" r="5" fill="rgba(255,255,255,0.5)" />
          <circle cx="95" cy="150" r="5" fill="rgba(255,255,255,0.5)" />
          <circle cx="205" cy="150" r="5" fill="rgba(255,255,255,0.5)" />
          {/* labels */}
          <text x="40" y="150" fill="#FFFFFF" fontSize="9" textAnchor="middle" fontFamily="Space Grotesk, sans-serif" fontWeight="700">CERO</text>
          <text x="260" y="150" fill="#FFFFFF" fontSize="9" textAnchor="middle" fontFamily="Space Grotesk, sans-serif" fontWeight="700">ECOSISTEMA</text>
        </svg>
      </div>
    </SlideGrid>
  </SlideShell>
);

/* ============================================================================
   SLIDE 3 — Un core, muchas verticales
   ========================================================================= */
const VERTICALS = [
  { name: 'Legal', icon: 'legal' }, { name: 'Salud', icon: 'health' },
  { name: 'IA', icon: 'ai' }, { name: 'Empleos', icon: 'jobs' },
  { name: 'Empresas', icon: 'companies' }, { name: 'Eventos', icon: 'events' },
  { name: 'Aprende', icon: 'learn' }, { name: 'Marketplace', icon: 'marketplace' },
  { name: 'Contabilidad', icon: 'accounting' }, { name: 'Videos', icon: 'video' },
  { name: 'Podcasts', icon: 'podcast' }, { name: 'Viajes', icon: 'travel' },
];

const Slide3Ecosystem = () => (
  <SlideShell
    id="ecosystem"
    background="linear-gradient(135deg, #1E1B4B 0%, #0B1F3A 60%, #0A0F1C 100%)"
    image="https://images.unsplash.com/photo-1518770660439-4636190af475?w=1600&auto=format&fit=crop&q=80"
    imageOverlay="linear-gradient(105deg, rgba(11,31,58,0.9) 0%, rgba(30,27,75,0.75) 55%, rgba(59,130,246,0.4) 100%)"
  >
    <div style={{
      position: 'absolute', top: '-100px', left: '-100px', width: 480, height: 480,
      borderRadius: '50%', background: 'radial-gradient(circle, rgba(59,130,246,0.15) 0%, transparent 65%)',
      filter: 'blur(28px)',
    }} />
    <SlideGrid>
      <div>
        <Eyebrow color="#3B82F6">ARQUITECTURA</Eyebrow>
        <Title>Un <span style={{ fontWeight: 700 }}>core</span> tecnológico compartido.<br />
          <span style={{
            background: 'linear-gradient(90deg, #3B82F6, #8B5CF6)',
            WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text',
            fontWeight: 700,
          }}>Muchas verticales.</span>
        </Title>
        <Lead>
          Autenticación, IA, CRM, seguridad, analítica, pagos — todo construido una vez y
          reutilizado por cada vertical de la plataforma.
        </Lead>
        <CtaRow>
          <a href="#feed" {...primaryBtn}>Explorar verticales <Layers size={14} /></a>
        </CtaRow>
      </div>
      <div className="pc-slide-visual pc-ix-core-wrap" style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(4, 1fr)',
        gap: '0.65rem',
        maxWidth: 400,
        margin: '0 auto',
        position: 'relative',
      }}>
        {/* Shared core behind the 12 verticals (decorative) */}
        <span className="pc-ix-core" aria-hidden="true" />
        {VERTICALS.map((v, i) => (
          <div key={v.name} className="pc-ix-vtile" data-testid={`slide-vertical-${v.icon}`} style={{
            animationDelay: `${0.45 + i * 0.05}s`,
            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.35rem',
            padding: '0.85rem 0.5rem', borderRadius: 14,
            background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)',
            backdropFilter: 'blur(6px)',
          }}>
            <AppIcon name={v.icon} size={26} variant="color" />
            <span style={{ fontSize: '0.66rem', color: 'rgba(255,255,255,0.82)', fontWeight: 600 }}>{v.name}</span>
          </div>
        ))}
      </div>
    </SlideGrid>
  </SlideShell>
);

/* ============================================================================
   SLIDE 4 — Punto Cero Legal LIVE
   ========================================================================= */
const Slide4Legal = () => (
  <SlideShell
    id="legal"
    background="linear-gradient(135deg, #052E1F 0%, #0B1F3A 55%, #052E1F 100%)"
    image="https://images.unsplash.com/photo-1589829545856-d10d557cf95f?w=1600&auto=format&fit=crop&q=80"
    imageOverlay="linear-gradient(105deg, rgba(5,46,31,0.9) 0%, rgba(11,31,58,0.7) 55%, rgba(0,200,150,0.45) 100%)"
  >
    <div style={{
      position: 'absolute', bottom: '10%', right: '5%', width: 380, height: 380,
      borderRadius: '50%', background: 'radial-gradient(circle, rgba(0,200,150,0.24) 0%, transparent 65%)',
      filter: 'blur(30px)',
    }} />
    <SlideGrid>
      <div>
        <Eyebrow color="#00C896">TU COMUNIDAD PROFESIONAL</Eyebrow>
        <Title><span style={{ fontWeight: 700 }}>La comunidad donde</span><br />
          <span style={{ color: '#00C896', fontWeight: 700 }}>los profesionales se encuentran.</span>
        </Title>
        <Lead>
          Publica, comparte, sigue a tu pares y descubre oportunidades.
          Punto Cero One es el punto de encuentro de quienes ejercen su profesion.
        </Lead>
        <CtaRow>
          <Link to="/comunidad" {...primaryBtn}>
            Explorar la comunidad <ExternalLink size={14} />
          </Link>
          <Link to="/noticias" {...ghostBtn}>Ver Noticias</Link>
        </CtaRow>
      </div>
      <div className="pc-slide-visual" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1.5rem' }}>
        {/* Big animated LIVE badge — no icon, just typography + pulse */}
        <motion.div
          animate={{ scale: [1, 1.03, 1] }}
          transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
          style={{
            position: 'relative',
            padding: '1.4rem 2rem',
            borderRadius: 22,
            background: 'linear-gradient(135deg, rgba(0,200,150,0.18), rgba(0,200,150,0.05))',
            border: '2px solid rgba(0,200,150,0.65)',
            backdropFilter: 'blur(10px)',
            boxShadow: '0 24px 60px rgba(0,200,150,0.28), inset 0 0 30px rgba(0,200,150,0.08)',
            textAlign: 'center', minWidth: 240,
          }}>
          <motion.div
            animate={{ opacity: [0.35, 1, 0.35] }}
            transition={{ duration: 1.6, repeat: Infinity }}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: '0.6rem',
              padding: '0.35rem 0.85rem', borderRadius: 100,
              background: 'rgba(0,200,150,0.22)', border: '1px solid rgba(0,200,150,0.55)',
              fontSize: '0.62rem', fontWeight: 800, letterSpacing: '0.28em', color: '#00E8AC',
              marginBottom: '0.85rem',
            }}>
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#00E8AC',
                           boxShadow: '0 0 12px #00E8AC' }} />
            LIVE EN PRODUCCIÓN
          </motion.div>
          <div style={{
            fontFamily: '"Space Grotesk", sans-serif',
            fontSize: '1.85rem', fontWeight: 700,
            color: '#FFFFFF', letterSpacing: '-0.015em', marginBottom: '0.3rem',
          }}>puntocerolegal.com</div>
          <div style={{ fontSize: '0.72rem', color: 'rgba(255,255,255,0.55)', letterSpacing: '0.14em', fontWeight: 500 }}>
            Primer vertical operativo del ecosistema
          </div>
        </motion.div>
      </div>
    </SlideGrid>
  </SlideShell>
);

/* ============================================================================
   SLIDE 5 — Latinoamérica INTERACTIVA (mapa de nombres con hover)
   ========================================================================= */
const LATAM_COUNTRIES = [
  { code: 'MX', name: 'México',        row: 0, col: 0, tone: '#3B82F6' },
  { code: 'GT', name: 'Guatemala',     row: 0, col: 1, tone: '#8B5CF6' },
  { code: 'HN', name: 'Honduras',      row: 0, col: 2, tone: '#EC4899' },
  { code: 'SV', name: 'El Salvador',   row: 0, col: 3, tone: '#F59E0B' },
  { code: 'NI', name: 'Nicaragua',     row: 1, col: 0, tone: '#EC4899' },
  { code: 'CR', name: 'Costa Rica',    row: 1, col: 1, tone: '#00C896' },
  { code: 'PA', name: 'Panamá',        row: 1, col: 2, tone: '#3B82F6' },
  { code: 'DO', name: 'Rep. Dominicana', row: 1, col: 3, tone: '#8B5CF6' },
  { code: 'CU', name: 'Cuba',          row: 2, col: 0, tone: '#F59E0B' },
  { code: 'VE', name: 'Venezuela',     row: 2, col: 1, tone: '#00C896' },
  { code: 'CO', name: 'Colombia',      row: 2, col: 2, tone: '#D4AF37' },
  { code: 'EC', name: 'Ecuador',       row: 2, col: 3, tone: '#3B82F6' },
  { code: 'PE', name: 'Perú',          row: 3, col: 0, tone: '#EC4899' },
  { code: 'BO', name: 'Bolivia',       row: 3, col: 1, tone: '#F59E0B' },
  { code: 'BR', name: 'Brasil',        row: 3, col: 2, tone: '#00C896' },
  { code: 'PY', name: 'Paraguay',      row: 3, col: 3, tone: '#8B5CF6' },
  { code: 'CL', name: 'Chile',         row: 4, col: 0, tone: '#3B82F6' },
  { code: 'AR', name: 'Argentina',     row: 4, col: 1, tone: '#D4AF37' },
  { code: 'UY', name: 'Uruguay',       row: 4, col: 2, tone: '#EC4899' },
  { code: 'PR', name: 'Puerto Rico',   row: 4, col: 3, tone: '#00C896' },
];

const InteractiveLatamMap = () => {
  const [active, setActive] = React.useState(null);
  return (
    <div style={{ maxWidth: 460, margin: '0 auto' }} data-testid="latam-map-interactive">
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(4, 1fr)',
        gap: '0.5rem',
      }}>
        {LATAM_COUNTRIES.map((c) => (
          <motion.a
            key={c.code}
            href={`/marketplace/${c.code}`}
            onMouseEnter={() => setActive(c)}
            onMouseLeave={() => setActive(null)}
            onFocus={() => setActive(c)}
            onBlur={() => setActive(null)}
            whileHover={{ y: -2, scale: 1.04 }}
            transition={{ type: 'spring', stiffness: 320, damping: 20 }}
            data-testid={`map-country-${c.code}`}
            title={`Abrir marketplace de ${c.name}`}
            style={{
              padding: '0.55rem 0.5rem', borderRadius: 12,
              background: active?.code === c.code
                ? `linear-gradient(135deg, ${c.tone}44, ${c.tone}18)`
                : 'rgba(255,255,255,0.04)',
              border: `1px solid ${active?.code === c.code ? c.tone : 'rgba(255,255,255,0.10)'}`,
              boxShadow: active?.code === c.code ? `0 0 24px ${c.tone}55` : 'none',
              color: '#FFFFFF',
              cursor: 'pointer', textDecoration: 'none',
              display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2,
              transition: 'background 0.25s ease, border-color 0.25s ease, box-shadow 0.25s ease',
            }}>
            <span style={{
              fontFamily: '"Space Grotesk", sans-serif',
              fontSize: '0.72rem', fontWeight: 800, color: active?.code === c.code ? c.tone : '#FFFFFF',
              letterSpacing: '0.06em',
            }}>{c.code}</span>
            <span style={{
              fontSize: '0.6rem', fontWeight: 500,
              color: active?.code === c.code ? '#FFFFFF' : 'rgba(255,255,255,0.55)',
            }}>{c.name}</span>
          </motion.a>
        ))}
      </div>
      <div style={{
        marginTop: '0.9rem', textAlign: 'center', fontSize: '0.65rem',
        color: active ? active.tone : 'rgba(255,255,255,0.5)', letterSpacing: '0.2em',
        fontWeight: 700, transition: 'color 0.3s ease', minHeight: 18,
      }}>
        {active ? `${active.name.toUpperCase()} · ABRIR MARKETPLACE →` : 'PASA EL MOUSE PARA EXPLORAR CADA PAÍS'}
      </div>
    </div>
  );
};

const Slide5Latam = () => (
  <SlideShell
    id="latam"
    background="linear-gradient(135deg, #0B1F3A 0%, #1E3A8A 55%, #4C1D95 100%)"
    image="https://images.unsplash.com/photo-1512453979798-5ea266f8880c?w=1600&auto=format&fit=crop&q=80"
    imageOverlay="linear-gradient(115deg, rgba(11,31,58,0.9) 0%, rgba(30,58,138,0.72) 55%, rgba(212,175,55,0.4) 100%)"
  >
    <div style={{
      position: 'absolute', top: '5%', right: '10%', width: 340, height: 340,
      borderRadius: '50%', border: '1px solid rgba(212,175,55,0.35)',
    }} />
    <SlideGrid>
      <div>
        <Eyebrow color="#D4AF37">ALCANCE REGIONAL</Eyebrow>
        <Title>Diseñado para toda <span style={{ fontWeight: 700 }}>Latinoamérica</span>.</Title>
        <Lead>
          Un ecosistema tecnológico regional — cada país iluminado, cada mercado conectado
          por la misma infraestructura. Pronto ingreso al marketplace por país.
        </Lead>
        <CtaRow>
          <Link to="/capital" {...primaryBtn}>Ver oportunidad regional <Globe size={14} /></Link>
        </CtaRow>
      </div>
      <div className="pc-slide-visual">
        <InteractiveLatamMap />
      </div>
    </SlideGrid>
  </SlideShell>
);

/* ============================================================================
   SLIDE 6 — CTA "Únete al ecosistema"
   ========================================================================= */
const Slide6Join = () => (
  <SlideShell
    id="join"
    background="linear-gradient(135deg, #0B1F3A 0%, #1E1B4B 40%, #0A0F1C 100%)"
    image="https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?w=1600&auto=format&fit=crop&q=80"
    imageOverlay="linear-gradient(115deg, rgba(11,31,58,0.85) 0%, rgba(30,27,75,0.7) 55%, rgba(0,200,150,0.35) 100%)"
  >
    {/* Ambient orbs */}
    <motion.div
      animate={{ scale: [1, 1.15, 1], opacity: [0.4, 0.7, 0.4] }}
      transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
      style={{
        position: 'absolute', top: '10%', right: '5%', width: 380, height: 380,
        borderRadius: '50%', background: 'radial-gradient(circle, rgba(0,200,150,0.24) 0%, transparent 65%)',
        filter: 'blur(30px)',
      }} />
    <motion.div
      animate={{ scale: [1.1, 1, 1.1], opacity: [0.3, 0.6, 0.3] }}
      transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut', delay: 1 }}
      style={{
        position: 'absolute', bottom: '-100px', left: '-100px', width: 480, height: 480,
        borderRadius: '50%', background: 'radial-gradient(circle, rgba(139,92,246,0.22) 0%, transparent 65%)',
        filter: 'blur(28px)',
      }} />

    <SlideGrid>
      <div>
        <Eyebrow color="#00C896">TODO EMPIEZA AQUÍ</Eyebrow>
        <Title>Únete al <span style={{
          fontWeight: 700,
          background: 'linear-gradient(90deg, #00C896, #3B82F6, #8B5CF6, #EC4899)',
          WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text',
        }}>ecosistema</span>.</Title>
        <Lead>
          Crea tu cuenta gratis en 30 segundos. Publica, conecta, sigue empresas,
          aplica a vacantes y sé parte de la primera generación del ecosistema latinoamericano.
        </Lead>
        <CtaRow>
          <Link to="/join" {...primaryBtn}>Crear mi cuenta <ArrowRight size={14} /></Link>
          <a href="#feed" {...ghostBtn}>Explorar el feed <Users size={14} /></a>
        </CtaRow>
      </div>
      <div className="pc-slide-visual" style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', maxWidth: 420, margin: '0 auto' }}>
        <BenefitPill color="#00C896" text="Publica, comenta y conecta con otros profesionales" />
        <BenefitPill color="#3B82F6" text="Sigue empresas y descubre oportunidades laborales" />
        <BenefitPill color="#8B5CF6" text="Feed personalizado 'Para Ti' basado en tus intereses" />
        <BenefitPill color="#EC4899" text="Mensajería directa y notificaciones en tiempo real" />
        <BenefitPill color="#D4AF37" text="Acceso temprano a los próximos verticales del ecosistema" />
      </div>
    </SlideGrid>
  </SlideShell>
);

const BenefitPill = ({ color, text }) => (
  <motion.div
    initial={{ opacity: 0, x: 20 }} whileInView={{ opacity: 1, x: 0 }}
    viewport={{ once: true }} transition={{ duration: 0.5 }}
    style={{
      display: 'flex', alignItems: 'center', gap: '0.85rem',
      padding: '0.75rem 1rem', borderRadius: 14,
      background: 'rgba(255,255,255,0.04)', border: `1px solid ${color}55`,
      backdropFilter: 'blur(6px)',
    }}>
    <div style={{
      width: 8, height: 8, borderRadius: '50%', background: color,
      boxShadow: `0 0 10px ${color}`, flexShrink: 0,
    }} />
    <span style={{ fontSize: '0.85rem', color: 'rgba(255,255,255,0.85)', fontWeight: 500 }}>
      {text}
    </span>
  </motion.div>
);

/* ============================================================================
   SLIDE 7 — Punto Cero Medical
   Comunica que Medical agrupa varias verticales de salud. Todo el contenido
   vive DENTRO del slide: no hay secciones, rutas ni paginas nuevas. Cada
   acceso (las 4 verticales y el boton principal) apunta al mismo destino.
   ========================================================================= */
/** Destino único: todas las verticales y el botón principal apuntan aquí. */

/** Verticales de salud que conviven dentro del espacio Medical. */
const MEDICAL_VERTICALS = [
  {
    key: 'medicina', href: 'https://medical.puntocerosystem.com',
    label: 'Medicina',
    description: 'Gestión clínica, pacientes, expedientes, agenda y atención profesional.',
    icon: Stethoscope,
    color: '#00C896',
  },
  {
    key: 'odontologia', href: 'https://medical.puntocerosystem.com',
    label: 'Odontología',
    description: 'Consultorios odontológicos, tratamientos, pacientes y gestión digital.',
    icon: Smile,
    color: '#38BDF8',
  },
  {
    key: 'psicologia', href: 'https://medical.puntocerosystem.com',
    label: 'Psicología',
    description: 'Gestión de pacientes, seguimiento terapéutico y comunicación profesional.',
    icon: Brain,
    color: '#A78BFA',
  },
  {
    key: 'enfermeria', href: 'https://medical.puntocerosystem.com',
    label: 'Enfermería',
    description: 'Coordinación asistencial, seguimiento de pacientes y servicios de salud.',
    icon: HeartPulse,
    color: '#F472B6',
  },
];

const Slide7Medical = () => (
  <SlideShell
    id="medical"
    background="linear-gradient(135deg, #062A33 0%, #0B1F3A 55%, #06304A 100%)"
    image="https://images.pexels.com/photos/11119419/pexels-photo-11119419.jpeg?auto=compress&cs=tinysrgb&w=1600"
    imageOverlay="linear-gradient(100deg, rgba(6,42,51,0.94) 0%, rgba(11,31,58,0.82) 42%, rgba(0,200,150,0.45) 100%)"
  >
    <div style={{
      position: 'absolute', bottom: '8%', right: '4%', width: 380, height: 380,
      borderRadius: '50%', background: 'radial-gradient(circle, rgba(0,200,150,0.22) 0%, transparent 65%)',
      filter: 'blur(30px)',
    }} />
    <SlideGrid>
      <div>
        <Eyebrow color="#00C896">CONOCE EL ECOSISTEMA</Eyebrow>
        <Title><span style={{ fontWeight: 700 }}>Empresas, eventos</span><br />
          <span style={{ color: '#00C896', fontWeight: 700 }}>e inteligencia artificial.</span></Title>
        <Lead>
          Conecta con las empresas, los eventos y las herramientas de IA
        del ecosistema Punto Cero desde un solo lugar.
        </Lead>
        <CtaRow>
          <Link
            to="/empresas"
            {...primaryBtn}
            data-testid="slide-medical-cta"
            >
            Explorar empresas <ExternalLink size={14} />
          </Link>
        </CtaRow>
      </div>
      <div
        className="pc-slide-visual"
        style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: '0.7rem' }}
      >
        {MEDICAL_VERTICALS.map((v, i) => {
          const Icon = v.icon;
          return (
            <motion.a
              key={v.key}
              href={v.href}
              target="_blank"
              rel="noopener noreferrer"
              data-testid={`slide-medical-vertical-${v.key}`}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.15 + i * 0.09, ease: 'easeOut' }}
              whileHover={{ y: -6, scale: 1.02 }}
              whileTap={{ scale: 0.99 }}
              style={{
                display: 'flex', flexDirection: 'column', gap: '0.5rem',
                padding: '0.95rem 1rem',
                borderRadius: 16,
                background: 'rgba(255,255,255,0.07)',
                border: `1px solid ${v.color}44`,
                backdropFilter: 'blur(10px)',
                boxShadow: '0 10px 30px rgba(0,0,0,0.22)',
                textDecoration: 'none', color: '#FFFFFF',
              }}
            >
              <div
                style={{
                  display: 'grid', placeItems: 'center',
                  width: 38, height: 38, borderRadius: 11,
                  background: `${v.color}22`, border: `1px solid ${v.color}66`,
                  color: v.color,
                }}
              >
                <Icon size={19} />
              </div>
              <span style={{ fontSize: '0.92rem', fontWeight: 700, letterSpacing: '-0.01em' }}>
                {v.label}
              </span>
              <span style={{ fontSize: '0.74rem', lineHeight: 1.5, color: 'rgba(255,255,255,0.68)' }}>
                {v.description}
              </span>
            </motion.a>
          );
        })}
      </div>
    </SlideGrid>
  </SlideShell>
);

/* ============================================================================
   EXPORT
   ========================================================================= */
const PRIMARY_SLIDES = [
  { key: 'community', node: <Slide1Community /> },
  { key: 'vision', node: <Slide2Vision /> },
  { key: 'ecosystem', node: <Slide3Ecosystem /> },
  { key: 'legal', node: <Slide4Legal /> },
  { key: 'medical', node: <Slide7Medical /> },
  { key: 'latam', node: <Slide5Latam /> },
  { key: 'join', node: <Slide6Join /> },
];

export { PRIMARY_SLIDES };

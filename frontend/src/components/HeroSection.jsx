import React, { useEffect, useRef } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { ArrowDown } from 'lucide-react';
import useOrbitalField from './hero/useOrbitalField';

/**
 * HeroSection — Punto Cero System hero (orbital technology field).
 *
 * Refinement pass (visual only — texts, CTAs, destinations, colours and
 * typography are unchanged):
 *  - Orbital canvas with depth layers (z), elliptical orbits, parallax and
 *    depth-aware connections between particles.
 *  - Pointer interaction attached to the whole section (the content layer
 *    used to cover the canvas, so the centre never reacted to the mouse).
 *  - Staggered entrance driven by Framer Motion variants.
 *  - Performance: DPR cap, particle budget per viewport, loop paused when the
 *    hero is off-screen or the tab is hidden, no pointer work on touch.
 *  - Accessibility: honours `prefers-reduced-motion` (static frame, no loops).
 */

const EASE = [0.22, 1, 0.36, 1];

/* ---------------------------------------------------------------------------
   Scoped styles (hover / focus states can't live in inline styles)
   ------------------------------------------------------------------------ */
const HERO_CSS = `
  .pc-hero { min-height: 100vh; min-height: 100svh; }
  .pc-hero-grid {
    position: absolute; inset: 0; pointer-events: none; z-index: 0;
    background-image:
      linear-gradient(rgba(0,200,150,0.045) 1px, transparent 1px),
      linear-gradient(90deg, rgba(0,200,150,0.045) 1px, transparent 1px);
    background-size: 64px 64px;
    background-position: center center;
    -webkit-mask-image: radial-gradient(ellipse 62% 58% at 50% 50%, #000 0%, transparent 78%);
            mask-image: radial-gradient(ellipse 62% 58% at 50% 50%, #000 0%, transparent 78%);
  }
  .pc-hero-cta {
    position: relative; overflow: hidden; isolation: isolate;
    transition: box-shadow .35s ease, border-color .35s ease, background-color .35s ease;
  }
  .pc-hero-cta:focus-visible { outline: 2px solid #00C896; outline-offset: 3px; }
  .pc-hero-cta--primary { box-shadow: 0 8px 26px rgba(0,200,150,0.22); }
  .pc-hero-cta--primary::after {
    content: ''; position: absolute; top: 0; left: -70%; width: 45%; height: 100%;
    background: linear-gradient(100deg, transparent, rgba(255,255,255,0.32), transparent);
    transform: skewX(-20deg); transition: left .75s ease; z-index: -1; pointer-events: none;
  }
  .pc-hero-cta--primary:hover { box-shadow: 0 14px 42px rgba(0,200,150,0.38), 0 0 0 1px rgba(0,200,150,0.45); }
  .pc-hero-cta--primary:hover::after { left: 125%; }
  .pc-hero-cta--ghost {
    background: rgba(255,255,255,0.02);
    border: 1px solid rgba(255,255,255,0.2);
    -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px);
  }
  .pc-hero-cta--ghost:hover {
    border-color: rgba(0,200,150,0.55);
    background: rgba(255,255,255,0.05);
    box-shadow: 0 12px 32px rgba(0,0,0,0.28), inset 0 0 22px rgba(0,200,150,0.08);
  }
  @media (max-width: 640px) {
    .pc-hero-ctas { flex-direction: column; align-items: center; }
    .pc-hero-ctas > * { width: 100%; max-width: 340px; }
    .pc-hero-cta { width: 100%; justify-content: center; text-align: center; box-sizing: border-box; padding: 0.95rem 1.1rem !important; font-size: 0.95rem !important; }
    .pc-hero-tag { letter-spacing: 0.12em !important; padding: 0.45rem 0.9rem !important; gap: 0.5rem !important; font-size: 0.6rem !important; }
    .pc-hero-ring { display: none; }
  }
  @media (prefers-reduced-motion: reduce) {
    .pc-hero-cta, .pc-hero-cta--primary::after { transition: none; }
    .pc-hero-cta--primary::after { display: none; }
  }
`;

/* ---------------------------------------------------------------------------
   Component
   ------------------------------------------------------------------------ */
const HeroSection = () => {
  const canvasRef = useRef(null);
  const hostRef = useRef(null);
  const reduceMotion = !!useReducedMotion();

  useOrbitalField(canvasRef, hostRef, reduceMotion);

  // Entrance choreography — one staggered sequence for the whole content.
  const container = {
    hidden: {},
    show: {
      transition: { staggerChildren: reduceMotion ? 0.04 : 0.16, delayChildren: reduceMotion ? 0 : 0.2 },
    },
  };
  const item = reduceMotion
    ? { hidden: { opacity: 0 }, show: { opacity: 1, transition: { duration: 0.4 } } }
    : {
      hidden: { opacity: 0, y: 22, filter: 'blur(6px)' },
      show: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 0.9, ease: EASE } },
    };
  const brand = {
    hidden: {},
    show: { transition: { staggerChildren: reduceMotion ? 0.04 : 0.22 } },
  };
  const title = reduceMotion
    ? item
    : {
      hidden: { opacity: 0, y: 34, letterSpacing: '-0.06em', filter: 'blur(10px)' },
      show: {
        opacity: 1, y: 0, letterSpacing: '-0.04em', filter: 'blur(0px)',
        transition: { duration: 1.3, ease: EASE },
      },
    };
  const system = reduceMotion
    ? item
    : {
      hidden: { opacity: 0, letterSpacing: '0.2em' },
      show: { opacity: 1, letterSpacing: '0.5em', transition: { duration: 1.4, ease: EASE } },
    };

  const ctaHover = reduceMotion ? undefined : { y: -2 };
  const ctaTap = reduceMotion ? undefined : { scale: 0.98 };

  return (
    <section
      ref={hostRef}
      className="pc-hero"
      data-testid="hero-section"
      style={{
        position: 'relative',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        isolation: 'isolate',
        background: 'radial-gradient(ellipse at center, #0d2543 0%, #0B1F3A 60%, #071527 100%)',
      }}
    >
      <style>{HERO_CSS}</style>

      {/* Depth layer 0 — fine technical grid, radially masked */}
      <div className="pc-hero-grid" aria-hidden="true" />

      {/* Depth layer 1 — orbital particle field */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        data-testid="hero-orbital-canvas"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          zIndex: 1,
          pointerEvents: 'none',
        }}
      />

      {/* Depth layer 2 — ambient glows that tie the field to the content */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute', top: '50%', left: '50%', zIndex: 1,
          width: 'min(820px, 120vw)', height: 'min(520px, 80vw)',
          transform: 'translate(-50%, -52%)', borderRadius: '50%',
          background: 'radial-gradient(ellipse at center, rgba(0,200,150,0.13) 0%, rgba(0,200,150,0.04) 42%, transparent 70%)',
          filter: 'blur(18px)', pointerEvents: 'none',
        }}
      />
      <div
        aria-hidden="true"
        style={{
          position: 'absolute', top: '58%', left: '58%', zIndex: 1,
          width: 'min(420px, 70vw)', height: 'min(280px, 50vw)',
          transform: 'translate(-50%, -50%)', borderRadius: '50%',
          background: 'radial-gradient(ellipse at center, rgba(212,175,55,0.08) 0%, transparent 70%)',
          filter: 'blur(24px)', pointerEvents: 'none',
        }}
      />

      {/* Ambient orbital rings */}
      <motion.div
        aria-hidden="true"
        animate={reduceMotion ? undefined : { rotate: 360 }}
        transition={{ duration: 180, repeat: Infinity, ease: 'linear' }}
        style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          x: '-50%',
          y: '-50%',
          width: 'min(900px, 150vw)',
          height: 'min(900px, 150vw)',
          borderRadius: '50%',
          border: '1px dashed rgba(0, 200, 150, 0.07)',
          pointerEvents: 'none',
          zIndex: 1,
        }}
      />
      <motion.div
        className="pc-hero-ring"
        aria-hidden="true"
        animate={reduceMotion ? undefined : { rotate: -360 }}
        transition={{ duration: 120, repeat: Infinity, ease: 'linear' }}
        style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          x: '-50%',
          y: '-50%',
          width: 640,
          height: 640,
          borderRadius: '50%',
          border: '1px solid rgba(0, 200, 150, 0.05)',
          pointerEvents: 'none',
          zIndex: 1,
        }}
      >
        <span style={{
          position: 'absolute', top: -3, left: '50%', width: 6, height: 6, marginLeft: -3,
          borderRadius: '50%', background: '#00C896', boxShadow: '0 0 14px rgba(0,200,150,0.8)',
        }} />
        <span style={{
          position: 'absolute', bottom: '14%', right: '6%', width: 4, height: 4,
          borderRadius: '50%', background: '#D4AF37', boxShadow: '0 0 12px rgba(212,175,55,0.75)',
        }} />
      </motion.div>

      {/* Vignette + bottom fade — merges field and content into one surface */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute', inset: 0, zIndex: 1, pointerEvents: 'none',
          background: 'radial-gradient(ellipse at center, transparent 55%, rgba(7,21,39,0.55) 100%), linear-gradient(180deg, transparent 72%, rgba(7,21,39,0.6) 100%)',
        }}
      />

      <motion.div
        variants={container}
        initial="hidden"
        animate="show"
        style={{
          position: 'relative',
          zIndex: 2,
          maxWidth: '1400px',
          width: '100%',
          padding: 'clamp(5rem, 10vh, 6rem) clamp(1.25rem, 4vw, 2rem)',
          boxSizing: 'border-box',
          textAlign: 'center',
        }}
      >
        {/* Small tag */}
        <motion.div
          variants={item}
          className="pc-hero-tag"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.75rem',
            padding: '0.5rem 1.25rem',
            background: 'rgba(0, 200, 150, 0.08)',
            border: '1px solid rgba(0, 200, 150, 0.25)',
            borderRadius: '100px',
            marginBottom: 'clamp(1.5rem, 5vh, 3rem)',
            fontSize: 'clamp(0.62rem, 1.6vw, 0.75rem)',
            fontWeight: 600,
            color: '#00C896',
            letterSpacing: '0.2em',
            WebkitBackdropFilter: 'blur(8px)',
            backdropFilter: 'blur(8px)',
            boxShadow: '0 0 30px rgba(0,200,150,0.08)',
          }}
        >
          <span style={{ position: 'relative', width: 6, height: 6, display: 'inline-flex' }}>
            {!reduceMotion && (
              <motion.span
                aria-hidden="true"
                animate={{ scale: [1, 2.4], opacity: [0.55, 0] }}
                transition={{ duration: 2, repeat: Infinity, ease: 'easeOut' }}
                style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: '#00C896' }}
              />
            )}
            <span style={{ position: 'relative', width: 6, height: 6, borderRadius: '50%', background: '#00C896' }} />
          </span>
          LATIN AMERICAN TECHNOLOGY PLATFORM
        </motion.div>

        {/* THE BRAND — DOMINANT DISPLAY */}
        <motion.div variants={brand} style={{ marginBottom: '2rem' }}>
          <motion.h1
            variants={title}
            style={{
              fontFamily: '"Space Grotesk", sans-serif',
              fontSize: 'clamp(3.5rem, 12vw, 10rem)',
              fontWeight: 700,
              lineHeight: 0.9,
              margin: 0,
              color: '#FFFFFF',
              letterSpacing: '-0.04em',
            }}
          >
            PUNTO
            <br />
            <span style={{
              background: 'linear-gradient(135deg, #00C896 0%, #D4AF37 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              backgroundClip: 'text',
              display: 'inline-block',
            }}>
              CERO
            </span>
          </motion.h1>

          <motion.div
            variants={system}
            style={{
              fontSize: 'clamp(0.9rem, 1.5vw, 1.2rem)',
              fontWeight: 400,
              color: 'rgba(255, 255, 255, 0.6)',
              marginTop: '1rem',
              fontFamily: '"Space Grotesk", sans-serif',
              letterSpacing: '0.5em',
            }}
          >
            S Y S T E M
          </motion.div>
        </motion.div>

        {/* Subtitle */}
        <motion.p
          variants={item}
          style={{
            fontSize: 'clamp(1.05rem, 1.8vw, 1.4rem)',
            lineHeight: 1.65,
            color: 'rgba(255, 255, 255, 0.75)',
            maxWidth: '760px',
            margin: 'clamp(2rem, 5vh, 3rem) auto 0',
            fontWeight: 300,
          }}
        >
          No es una aplicación. Es una <strong style={{ color: '#FFFFFF', fontWeight: 600 }}>plataforma</strong>.
          Construimos la infraestructura tecnológica que permitirá a miles de{' '}
          <span style={{ color: '#00C896' }}>profesionales</span>,{' '}
          <span style={{ color: '#00C896' }}>emprendedores</span> y{' '}
          <span style={{ color: '#00C896' }}>empresas</span>{' '}
          latinoamericanas crecer juntas.
        </motion.p>

        {/* CTAs */}
        <motion.div
          variants={item}
          className="pc-hero-ctas"
          style={{
            display: 'flex',
            gap: '1rem',
            justifyContent: 'center',
            flexWrap: 'wrap',
            marginTop: 'clamp(2rem, 5vh, 3rem)',
          }}
        >
          <motion.a
            href="#vision"
            whileHover={ctaHover}
            whileTap={ctaTap}
            transition={{ type: 'spring', stiffness: 380, damping: 26 }}
            className="interactive pc-hero-cta pc-hero-cta--primary"
            data-testid="hero-cta-vision"
            style={{
              padding: '1rem 2.25rem',
              background: 'linear-gradient(135deg, #00C896 0%, #00a077 100%)',
              color: '#FFFFFF',
              textDecoration: 'none',
              borderRadius: '100px',
              fontSize: '1rem',
              fontWeight: 600,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.5rem',
            }}
          >
            Explorar la Visión
          </motion.a>

          <motion.div
            whileHover={ctaHover}
            whileTap={ctaTap}
            transition={{ type: 'spring', stiffness: 380, damping: 26 }}
            style={{ display: 'inline-flex' }}
          >
            <Link
              to="/request-access"
              className="interactive pc-hero-cta pc-hero-cta--ghost"
              data-testid="hero-cta-request-access"
              style={{
                padding: '1rem 2.25rem',
                color: '#FFFFFF',
                textDecoration: 'none',
                borderRadius: '100px',
                fontSize: '1rem',
                fontWeight: 500,
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Solicitar Acceso al Investor Room
            </Link>
          </motion.div>
        </motion.div>
      </motion.div>

      {/* Scroll indicator — anchored to the section, not to the content */}
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: reduceMotion ? 0.3 : 1.9, duration: 0.8 }}
        style={{
          position: 'absolute',
          bottom: '2rem',
          left: '50%',
          x: '-50%',
          zIndex: 2,
          color: 'rgba(255, 255, 255, 0.4)',
          pointerEvents: 'none',
        }}
      >
        <motion.div
          animate={reduceMotion ? undefined : { y: [0, 8, 0] }}
          transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
          style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem' }}
        >
          <span style={{
            width: 1, height: 28,
            background: 'linear-gradient(180deg, transparent, rgba(0,200,150,0.55))',
          }} />
          <ArrowDown size={16} />
        </motion.div>
      </motion.div>
    </section>
  );
};

export default HeroSection;

import { useEffect } from 'react';

/**
 * useOrbitalField — shared orbital particle field used by the Punto Cero
 * heroes (HeroSection and the PrimarySlides slider). Single implementation,
 * no duplicated canvas logic.
 *
 *  - Depth planes (z): near particles are larger/brighter and move more.
 *  - Elliptical orbits (perspective tilt) + soft wobble + pointer parallax.
 *  - Connections only between particles on a similar depth plane.
 *  - Pointer: smoothed (lerp), gentle repulsion, glow and faint links.
 *  - Deterministic: positions derive from a seeded PRNG + global clock, so
 *    remounting (e.g. slide change) continues the same constellation.
 *  - Performance: DPR cap, particle budget per viewport, loop paused when
 *    off-screen or tab hidden, no pointer work on touch devices.
 *  - Reduced motion: one static frame, no loop, no pointer listeners.
 *
 * Colours: institutional emerald #00C896 and gold #D4AF37 only.
 */

const EMERALD_RGB = '0, 200, 150';
const GOLD_RGB = '212, 175, 55';
const TILT = 0.62;

// Small deterministic PRNG (mulberry32).
const makeRandom = (seed) => {
  let a = seed >>> 0;
  return () => {
    a += 0x6D2B79F5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

export default function useOrbitalField(canvasRef, hostRef, reduceMotion, options = {}) {
  const { density = 1, seed = 20260917 } = options;

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = hostRef.current;
    if (!canvas || !host) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const coarse = typeof window.matchMedia === 'function'
      && window.matchMedia('(pointer: coarse)').matches;

    let width = 0;
    let height = 0;
    let cx = 0;
    let cy = 0;
    let particles = [];
    let linkDist = 110;
    let rafId = null;
    let inView = true;
    let resizeRaf = null;

    const pointer = { x: 0, y: 0, tx: 0, ty: 0, active: false, strength: 0 };

    const build = () => {
      const rand = makeRandom(seed);
      const small = width < 768;
      const area = width * height;
      const count = Math.round(
        Math.min(small ? 52 : 130, Math.max(30, area / (small ? 20000 : 12500))) * density
      );
      const maxR = Math.max(width / 2, height / 2 / TILT) * 1.08;
      linkDist = small ? 104 : 142;
      particles = Array.from({ length: count }, () => {
        const z = 0.35 + rand() * 0.65;
        const dir = rand() < 0.86 ? 1 : -1;
        return {
          z,
          angle0: rand() * Math.PI * 2,
          radius: maxR * (0.1 + 0.9 * Math.sqrt(rand())),
          speed: dir * (0.000035 + rand() * 0.00006) * (0.6 + z * 0.6),
          wobble: 4 + rand() * 14,
          phase: rand() * Math.PI * 2,
          size: 0.6 + rand() * 1.1,
          gold: rand() < 0.08,
          x: 0,
          y: 0,
          ox: 0,
          oy: 0,
          glow: 0,
        };
      });
    };

    const resize = () => {
      const rect = host.getBoundingClientRect();
      width = Math.max(1, Math.round(rect.width));
      height = Math.max(1, Math.round(rect.height));
      cx = width / 2;
      cy = height / 2;
      const dpr = Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      pointer.x = pointer.tx = cx;
      pointer.y = pointer.ty = cy;
      build();
    };

    const draw = (t) => {
      ctx.clearRect(0, 0, width, height);

      pointer.x += (pointer.tx - pointer.x) * 0.07;
      pointer.y += (pointer.ty - pointer.y) * 0.07;
      pointer.strength += ((pointer.active ? 1 : 0) - pointer.strength) * 0.05;

      const px = (pointer.x - cx) / (width / 2 || 1);
      const py = (pointer.y - cy) / (height / 2 || 1);
      const influenceR = coarse ? 0 : 150;

      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        const angle = p.angle0 + p.speed * t;
        const baseX = cx + Math.cos(angle) * p.radius
          + Math.sin(t * 0.0003 + p.phase) * p.wobble
          - px * 16 * p.z;
        const baseY = cy + Math.sin(angle) * p.radius * TILT
          + Math.cos(t * 0.00025 + p.phase) * p.wobble
          - py * 10 * p.z;

        let tx = 0;
        let ty = 0;
        p.glow = 0;
        if (influenceR && pointer.strength > 0.01) {
          const dx = baseX - pointer.x;
          const dy = baseY - pointer.y;
          const d = Math.sqrt(dx * dx + dy * dy) || 1;
          if (d < influenceR) {
            const f = (1 - d / influenceR) * pointer.strength;
            tx = (dx / d) * f * 16 * p.z;
            ty = (dy / d) * f * 16 * p.z;
            p.glow = f;
          }
        }
        p.ox += (tx - p.ox) * 0.08;
        p.oy += (ty - p.oy) * 0.08;
        p.x = baseX + p.ox;
        p.y = baseY + p.oy;
      }

      // Connections — similar depth plane only.
      ctx.lineWidth = 0.6;
      for (let i = 0; i < particles.length; i += 1) {
        const a = particles[i];
        if (a.x < -40 || a.x > width + 40 || a.y < -40 || a.y > height + 40) continue;
        for (let j = i + 1; j < particles.length; j += 1) {
          const b = particles[j];
          if (Math.abs(a.z - b.z) > 0.34) continue;
          const ld = linkDist * ((a.z + b.z) / 2) * 1.15;
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const d2 = dx * dx + dy * dy;
          if (d2 > ld * ld) continue;
          const d = Math.sqrt(d2);
          const alpha = (1 - d / ld) * (0.07 + 0.17 * Math.min(a.z, b.z))
            + Math.max(a.glow, b.glow) * 0.12;
          ctx.strokeStyle = `rgba(${EMERALD_RGB}, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }

      // Faint links from the pointer to the closest particles.
      if (influenceR && pointer.strength > 0.05) {
        for (let i = 0; i < particles.length; i += 1) {
          const p = particles[i];
          if (p.glow < 0.25) continue;
          ctx.strokeStyle = `rgba(${EMERALD_RGB}, ${(p.glow * 0.16).toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(pointer.x, pointer.y);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
        }
      }

      // Particles + halos.
      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        if (p.x < -10 || p.x > width + 10 || p.y < -10 || p.y > height + 10) continue;
        const rgb = p.gold ? GOLD_RGB : EMERALD_RGB;
        const twinkle = 0.78 + 0.22 * Math.sin(t * 0.0012 + p.phase);
        const alpha = Math.min(1, (0.18 + p.z * 0.5) * twinkle + p.glow * 0.4);
        const r = p.size * (0.55 + p.z * 0.85) * (1 + p.glow * 0.5);
        if (p.z > 0.82 || p.glow > 0.2) {
          ctx.fillStyle = `rgba(${rgb}, ${(alpha * 0.12).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, r * 4.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = `rgba(${rgb}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const loop = (time) => {
      draw(time);
      rafId = requestAnimationFrame(loop);
    };

    const start = () => {
      if (reduceMotion || rafId !== null || !inView || document.hidden) return;
      rafId = requestAnimationFrame(loop);
    };
    const stop = () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = null;
    };

    const onResize = () => {
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(() => {
        resize();
        if (reduceMotion) draw(0);
      });
    };

    const onPointerMove = (e) => {
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      const rect = host.getBoundingClientRect();
      pointer.tx = e.clientX - rect.left;
      pointer.ty = e.clientY - rect.top;
      pointer.active = true;
    };
    const onPointerLeave = () => {
      pointer.active = false;
      pointer.tx = cx;
      pointer.ty = cy;
    };
    const onVisibility = () => (document.hidden ? stop() : start());

    resize();

    if (reduceMotion) {
      draw(0);
    } else if (!coarse) {
      host.addEventListener('pointermove', onPointerMove, { passive: true });
      host.addEventListener('pointerleave', onPointerLeave);
    }

    let io = null;
    if (!reduceMotion && typeof IntersectionObserver === 'function') {
      io = new IntersectionObserver(([entry]) => {
        inView = entry.isIntersecting;
        if (inView) start(); else stop();
      }, { threshold: 0 });
      io.observe(host);
    }

    let ro = null;
    if (typeof ResizeObserver === 'function') {
      ro = new ResizeObserver(onResize);
      ro.observe(host);
    } else {
      window.addEventListener('resize', onResize);
    }

    document.addEventListener('visibilitychange', onVisibility);
    start();

    return () => {
      stop();
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      host.removeEventListener('pointermove', onPointerMove);
      host.removeEventListener('pointerleave', onPointerLeave);
      document.removeEventListener('visibilitychange', onVisibility);
      if (io) io.disconnect();
      if (ro) ro.disconnect(); else window.removeEventListener('resize', onResize);
    };
  }, [canvasRef, hostRef, reduceMotion, density, seed]);
}

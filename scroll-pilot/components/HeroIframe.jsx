'use client';
import { useEffect, useRef, useState } from 'react';

const SRC = '/playground/index.html?hero=1&preset=sketch&world=flat-grid';
const LINES = ['A world of research', 'on your case.'];
const TRACK_VH = 350;   // scrollable runway: the iframe world scrubs isometric -> top-down across it
const sm = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const easeOut = (k) => 1 - Math.pow(1 - k, 3);

export default function HeroIframe() {
  const frameRef = useRef(null), hlRef = useRef(null), hintRef = useRef(null), clearRef = useRef(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true, raf = 0, lastP = -1, lastSpace = '';
    const words = [...hlRef.current.querySelectorAll('.w > span')];
    const t0 = performance.now();
    // same masked word-rise as ScrollPilot: word i starts at .12 + i*.13 s, .5 s ease-out
    const headlineAt = (t) => {
      words.forEach((w, i) => { const s = 0.12 + i * 0.13, k = easeOut(Math.min(1, Math.max(0, (t - s) / 0.5))); w.style.transform = `translateY(${(1 - k) * 108}%)`; });
    };
    const syncScroll = () => {
      if (!alive) return;
      const max = document.documentElement.scrollHeight - innerHeight;
      const p = max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0;
      const out = sm(0, 0.22, p);   // headline rises + fades out over the first ~22% of the scroll
      hlRef.current.style.opacity = 1 - out;
      hlRef.current.style.transform = `translateY(calc(-50% - ${out * 60}px))`;   // -50% keeps it dead-center while it rises out
      hintRef.current.style.opacity = 1 - sm(0, 0.12, p);
      // Measure the stable word masks, not their animated children. Reserve the
      // same centered footprint while the headline moves out during scrolling.
      const boxes = [...hlRef.current.querySelectorAll('.w')].map(el => el.getBoundingClientRect());
      const width = Math.min(innerWidth - 24, Math.max(...boxes.map(b => b.right)) - Math.min(...boxes.map(b => b.left)) + 72);
      const height = hlRef.current.offsetHeight + 64;
      const clearspace = { left: (innerWidth - width) / 2 / innerWidth, right: (innerWidth + width) / 2 / innerWidth,
        top: (innerHeight - height) / 2 / innerHeight, bottom: (innerHeight + height) / 2 / innerHeight };
      Object.assign(clearRef.current.style, { width: `${width}px`, height: `${height}px`, opacity: 1 - out });
      const spaceKey = JSON.stringify([innerWidth, innerHeight, clearspace]);
      // scrub the iframe world camera (only post when p or the viewport changes)
      if ((p !== lastP || spaceKey !== lastSpace) && frameRef.current && frameRef.current.contentWindow) {
        lastP = p; lastSpace = spaceKey;
        frameRef.current.contentWindow.postMessage({ type: 'hero-scroll', p, clearspace }, window.location.origin);
      }
    };
    const tick = () => {
      if (!alive) return;
      headlineAt((performance.now() - t0) / 1000);
      syncScroll();
      raf = requestAnimationFrame(tick);
    };
    // Send scroll changes immediately; the frame loop also handles restored
    // scroll positions and viewport/layout changes without a smoothing buffer.
    addEventListener('scroll', syncScroll, { passive: true });
    raf = requestAnimationFrame(tick);
    const onLoad = () => { lastP = -1; syncScroll(); };
    const fr = frameRef.current;
    const onReady = (event) => {
      if (event.source === fr.contentWindow && event.origin === window.location.origin && event.data?.type === 'hero-ready') setLoading(false);
    };
    addEventListener('message', onReady);
    fr.addEventListener('load', onLoad);
    return () => { alive = false; cancelAnimationFrame(raf); removeEventListener('scroll', syncScroll); removeEventListener('message', onReady); fr.removeEventListener('load', onLoad); };
  }, []);

  let n = 0;
  return (
    <main>
      <div className="stage">
        <iframe ref={frameRef} src={SRC} title="Sphero world" aria-label="Animated world of research characters" />
      </div>
      <div className="hero-clearspace" ref={clearRef} aria-hidden="true" />
      <div className="hl center" ref={hlRef}>
        <h1 aria-label={LINES.join(' ')}>
          {LINES.map((ln) => (
            <span className="ln" key={ln}>
              {ln.split(' ').map((w, i, all) => <span key={i}><span className="w"><span style={{ '--i': n++ }}>{w}</span></span>{i < all.length - 1 ? ' ' : ''}</span>)}
            </span>
          ))}
        </h1>
      </div>
      <div className="hint" ref={hintRef}>Scroll</div>
      {loading && <div className="loading">Loading world…</div>}
      <div className="track" style={{ height: `${TRACK_VH}vh` }} aria-hidden="true" />
    </main>
  );
}

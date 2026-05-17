/**
 * 800ms burst of 8-point Tunisian star particles. Used by
 * DecisionScoreCard when a composite first crosses 80.
 *
 * Renders as a fixed overlay that auto-unmounts; safe to mount multiple
 * times — each instance is independent.
 */
import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

type Particle = {
  id: number;
  x: number;
  y: number;
  angle: number;
  scale: number;
  delay: number;
};

const COUNT = 28;

export function Confetti({ trigger }: { trigger: number }) {
  const [visible, setVisible] = useState(false);
  // Build a deterministic-ish set of particles per trigger.
  const particles = useMemo<Particle[]>(() => {
    const out: Particle[] = [];
    for (let i = 0; i < COUNT; i++) {
      const a = (Math.PI * 2 * i) / COUNT + Math.random() * 0.4;
      out.push({
        id: i,
        x: Math.cos(a) * (160 + Math.random() * 80),
        y: Math.sin(a) * (160 + Math.random() * 80),
        angle: Math.random() * 360,
        scale: 0.6 + Math.random() * 0.7,
        delay: Math.random() * 0.12,
      });
    }
    return out;
  }, [trigger]);

  useEffect(() => {
    if (trigger <= 0) return;
    setVisible(true);
    const t = window.setTimeout(() => setVisible(false), 950);
    return () => window.clearTimeout(t);
  }, [trigger]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          aria-hidden
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="pointer-events-none fixed inset-0 z-[70] flex items-center justify-center"
        >
          {particles.map((p) => (
            <motion.div
              key={p.id}
              initial={{ x: 0, y: 0, opacity: 1, rotate: 0, scale: 0.4 }}
              animate={{
                x: p.x,
                y: p.y,
                opacity: 0,
                rotate: p.angle + 240,
                scale: p.scale,
              }}
              transition={{
                duration: 0.85,
                delay: p.delay,
                ease: [0.16, 1, 0.3, 1],
              }}
              className="absolute"
            >
              <Star8 />
            </motion.div>
          ))}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Star8() {
  // 8-point star (Tunisian motif).
  const points: string[] = [];
  const outer = 12;
  const inner = 5;
  for (let i = 0; i < 16; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (Math.PI * 2 * i) / 16 - Math.PI / 2;
    points.push(`${(r * Math.cos(a)).toFixed(2)},${(r * Math.sin(a)).toFixed(2)}`);
  }
  return (
    <svg width="28" height="28" viewBox="-14 -14 28 28">
      <polygon
        points={points.join(" ")}
        fill="var(--color-accent)"
        stroke="var(--color-foreground)"
        strokeWidth="1.5"
      />
    </svg>
  );
}

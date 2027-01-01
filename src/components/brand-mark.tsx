import { motion, useReducedMotion } from "framer-motion";

const AMBER = "M166 122H258A44 44 0 0 1 302 166V210H254A44 44 0 0 0 210 254V302H166A44 44 0 0 1 122 258V166A44 44 0 0 1 166 122Z";
const CREAM = "M302 210H346A44 44 0 0 1 390 254V346A44 44 0 0 1 346 390H254A44 44 0 0 1 210 346V302H258A44 44 0 0 0 302 258Z";

/** The Offset symbol. The gap is transparent, so it takes on the background. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="122 122 268 268" role="img" aria-label="Offset" className={className}>
      <path fill="#FFB020" d={AMBER} />
      <path fill="#FFF4DF" d={CREAM} />
    </svg>
  );
}

/** Launch screen: the two halves slide together, then breathe while loading. */
export function BrandLoader() {
  const still = useReducedMotion();
  const slide = { duration: 0.6, ease: [0.16, 1, 0.3, 1] as const };
  return (
    <div role="status" aria-label="Loading Offset" className="flex min-h-screen items-center justify-center bg-ink">
      <motion.svg
        viewBox="62 62 388 388"
        className="w-40"
        animate={still ? undefined : { scale: [1, 1.05, 1] }}
        transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut", delay: 0.7 }}
      >
        <motion.path fill="#FFB020" d={AMBER} initial={still ? false : { x: -56, y: -56, opacity: 0 }} animate={{ x: 0, y: 0, opacity: 1 }} transition={slide} />
        <motion.path fill="#FFF4DF" d={CREAM} initial={still ? false : { x: 56, y: 56, opacity: 0 }} animate={{ x: 0, y: 0, opacity: 1 }} transition={slide} />
      </motion.svg>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { formatMoney } from "../lib/utils";

const STORIES = [
  { what: "Dinner for four", spent: 2000, back: 1500, who: "Friends paid back" },
  { what: "Weekend hotel", spent: 12000, back: 9000, who: "Cousins paid back" },
  { what: "Home groceries", spent: 4800, back: 4000, who: "Family paid back" },
];
const BLOCK = 212;
const APART = { amber: { x: 0, y: 0 }, cream: { x: 400, y: 260 } };
const TOGETHER = { amber: { x: 0, y: 0 }, cream: { x: 136, y: 112 } };
const slide = { type: "spring" as const, stiffness: 120, damping: 19 };

/** The logo acts out the idea: what was spent, what came back, and what is left for you. */
export function LoginStory() {
  const still = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [met, setMet] = useState(false);

  useEffect(() => {
    if (still) return;
    const meet = setTimeout(() => setMet(true), 900);
    const next = setTimeout(() => {
      setMet(false);
      setIndex((current) => (current + 1) % STORIES.length);
    }, 5200);
    return () => { clearTimeout(meet); clearTimeout(next); };
  }, [index, still]);

  const story = STORIES[index];
  const together = met || Boolean(still);
  const place = together ? TOGETHER : APART;
  const rect = { width: BLOCK, height: BLOCK, rx: 52 };

  return (
    <div aria-hidden="true" className="flex min-h-0 flex-1 flex-col">
      <svg viewBox="0 0 348 324" className="min-h-40 w-full flex-1 overflow-visible">
        <defs>
          {/* Each block cuts the other out, so the overlap cancels while they move. */}
          <mask id="without-cream" maskUnits="userSpaceOnUse" x="-20" y="-20" width="800" height="700">
            <rect x="-20" y="-20" width="800" height="700" fill="#fff" />
            <motion.rect {...rect} fill="#000" initial={false} animate={place.cream} transition={slide} />
          </mask>
          <mask id="without-amber" maskUnits="userSpaceOnUse" x="-20" y="-20" width="800" height="700">
            <rect x="-20" y="-20" width="800" height="700" fill="#fff" />
            <rect {...rect} fill="#000" />
          </mask>
        </defs>
        <g mask="url(#without-cream)">
          <rect {...rect} fill="#FFB020" />
          <AnimatePresence mode="wait">
            <motion.g key={index} initial={still ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.25 }} fill="#14120F">
              <text x="26" y="48" fontSize="16" fontWeight="600">{story.what}</text>
              <text x="25" y="88" fontSize="36" className="display">{formatMoney(story.spent)}</text>
            </motion.g>
          </AnimatePresence>
        </g>
        <g mask="url(#without-amber)">
          <motion.g initial={false} animate={place.cream} transition={slide} fill="#14120F">
            <rect {...rect} fill="#FFF4DF" />
            <text x="186" y="148" fontSize="16" fontWeight="600" textAnchor="end">{story.who}</text>
            <text x="187" y="186" fontSize="36" className="display" textAnchor="end">{formatMoney(story.back)}</text>
          </motion.g>
        </g>
      </svg>

      <p className="display mt-7 text-[40px]">
        {together ? "Only " : "You paid "}
        <motion.span key={`${index}-${together}`} initial={still ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }} className="inline-block text-brand">
          {formatMoney(together ? story.spent - story.back : story.spent)}
        </motion.span>
        <br />{together ? "is really yours." : "on your card."}
      </p>
    </div>
  );
}

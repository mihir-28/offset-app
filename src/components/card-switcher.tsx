"use client";

import { useAuth } from "../context/auth-context";
import { cn } from "../lib/utils";
import { Select, SelectContent, SelectItem, SelectTrigger } from "./ui/select";

/** Current card name. With one card it is a plain label, because there is nothing to switch to. */
export function CardSwitcher({ className }: { className?: string }) {
  const { cards, activeCard, selectCard } = useAuth();
  if (!activeCard) return null;
  const shape = cn("flex h-12 max-w-[200px] min-w-0 items-center rounded-full bg-card px-[18px] text-[15px] font-semibold text-cream", className);
  if (cards.length < 2) return <span className={shape}><span className="truncate">{activeCard.name}</span></span>;

  return (
    <Select value={activeCard.id} onValueChange={(cardId) => { if (cardId) void selectCard(cardId); }}>
      <SelectTrigger aria-label={`Switch card. Current card: ${activeCard.name}`} className={cn(shape, "gap-2 border-0 data-[size=default]:h-12 dark:bg-card dark:hover:bg-raised")}>
        <span className="truncate">{activeCard.name}</span>
      </SelectTrigger>
      <SelectContent align="end" alignItemWithTrigger={false} className="w-auto min-w-56 rounded-3xl border-0 bg-raised p-2 text-cream ring-0">
        {cards.map((card) => <SelectItem key={card.id} value={card.id} className="min-h-12 rounded-2xl px-4 text-base">{card.name}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}

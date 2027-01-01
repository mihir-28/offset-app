"use client";

import { useState } from "react";
import { Archive, Check, Plus } from "lucide-react";
import { toast } from "sonner";
import { confirmAction } from "../../../components/confirm-dialog";
import { CycleDaySelect } from "../../../components/cycle-day-select";
import { BackTitle, Card, primaryButton } from "../../../components/offset-ui";
import { useAuth } from "../../../context/auth-context";
import { archiveCard } from "../../../lib/db-helpers";
import { cn } from "../../../lib/utils";

export default function CardsSettingsPage() {
  const { cards, activeCard, selectCard, refreshCards, createAndSelectCard } = useAuth();
  const [name, setName] = useState("");
  const [cycleDay, setCycleDay] = useState(17);
  const [saving, setSaving] = useState(false);

  const addCard = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await createAndSelectCard(name, cycleDay);
      setName("");
      toast.success("Card added");
    } catch (error) {
      console.error("Card creation failed:", error);
      toast.error("Could not add the card. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  };

  const archive = async (id: string) => {
    if (!await confirmAction({ title: "Archive this card?", description: "It disappears from the app and its reminders stop. Its history stays saved.", confirmLabel: "Archive", destructive: true })) return;
    try {
      await archiveCard(id);
      await refreshCards();
    } catch (error) {
      console.error("Card archive failed:", error);
      toast.error("Could not archive the card. Try again.");
    }
  };

  return (
    <div className="mx-auto w-full max-w-xl space-y-6">
      <BackTitle href="/settings" title="Cards" note="Tap a card to switch to it." />

      <ul className="space-y-3">
        {cards.map((card) => {
          const active = activeCard?.id === card.id;
          return (
            <li key={card.id} className={cn("flex items-center rounded-[28px] pr-3", active ? "bg-cream text-ink" : "bg-card")}>
              <button onClick={() => void selectCard(card.id)} aria-pressed={active} className="min-w-0 flex-1 px-[22px] py-5 text-left">
                <span className="block truncate text-lg font-bold">{card.name}</span>
                <span className={cn("block text-sm", active ? "text-ink/70" : "text-soft")}>Bills start on day {card.cycleStartDay}</span>
              </button>
              {active
                ? <span className="grid size-12 place-items-center"><Check aria-label="Selected" className="size-6" strokeWidth={2.5} /></span>
                : <button onClick={() => void archive(card.id)} aria-label={`Archive ${card.name}`} className="grid size-12 place-items-center rounded-full text-soft transition hover:text-bad"><Archive className="size-5" /></button>}
            </li>
          );
        })}
      </ul>

      <Card>
        <h2 className="display text-[21px]">Add a card</h2>
        <form onSubmit={addCard} className="mt-5 space-y-4">
          <input value={name} onChange={(event) => setName(event.target.value)} maxLength={60} aria-label="Card name" placeholder="Card name, like HDFC Regalia" className="h-14 w-full rounded-full bg-raised px-5 text-[17px] outline-none placeholder:text-soft focus:ring-2 focus:ring-brand" />
          <CycleDaySelect id="new-card-cycle-day" value={cycleDay} onChange={setCycleDay} />
          <button type="submit" disabled={saving || !name.trim()} className={primaryButton}><Plus className="size-5" strokeWidth={2.5} /> {saving ? "Adding..." : "Add card"}</button>
        </form>
      </Card>
    </div>
  );
}

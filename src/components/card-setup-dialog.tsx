"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useAuth } from "../context/auth-context";
import { BrandMark } from "./brand-mark";
import { CycleDaySelect } from "./cycle-day-select";
import { cn } from "../lib/utils";
import { primaryButton } from "./offset-ui";

/** First run: nothing works without a card, so this fills the screen until there is one. */
export function CardSetupDialog() {
  const { completeCardSetup, profile } = useAuth();
  const [name, setName] = useState("");
  const [cycleDay, setCycleDay] = useState(profile?.cycleStartDay || 17);
  const [saving, setSaving] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await completeCardSetup(name, cycleDay);
    } catch (error) {
      console.error("Card setup failed:", error);
      toast.error("Could not set up your card. Try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="card-setup-title" className="fixed inset-0 z-50 overflow-y-auto bg-ink">
      <form onSubmit={submit} className="mx-auto flex min-h-full w-full max-w-lg flex-col px-6 pt-[12vh] pb-10">
        <BrandMark className="w-20" />
        <h2 id="card-setup-title" className="display mt-8 text-[38px]">Add your first card</h2>
        <p className="mt-3 text-[17px] text-soft">Offset uses it to match your purchases to the right bill.</p>
        <div className="mt-8 space-y-5">
          <input autoFocus required maxLength={60} value={name} onChange={(event) => setName(event.target.value)} aria-label="Card name" placeholder="Card name, like HDFC Regalia" className="h-16 w-full rounded-full bg-raised px-6 text-lg outline-none placeholder:text-soft focus:ring-2 focus:ring-brand" />
          <CycleDaySelect id="first-card-cycle-day" value={cycleDay} onChange={setCycleDay} />
        </div>
        <button type="submit" disabled={saving || !name.trim()} className={cn(primaryButton, "mt-auto h-16 bg-brand")}>{saving ? "Setting up..." : "Continue"}</button>
      </form>
    </div>
  );
}

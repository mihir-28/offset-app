"use client";

import React, { useState } from "react";
import { Plus, RefreshCw, Trash2 } from "lucide-react";
import { useAuth } from "../../../context/auth-context";
import { changeCycleStartDay, DEFAULT_BUCKETS, updateCard } from "../../../lib/db-helpers";
import { BackTitle, Card } from "../../../components/offset-ui";
import { toast } from "sonner";
import { confirmAction } from "../../../components/confirm-dialog";
import { getBucketColor } from "../../../lib/bucket-colors";

export default function GeneralSettingsPage() {
  const { profile, updateBuckets, activeCard, refreshCards } = useAuth();
  const [newBucketName, setNewBucketName] = useState("");
  const [savingBuckets, setSavingBuckets] = useState(false);
  const [savingCycleDay, setSavingCycleDay] = useState(false);

  const buckets = activeCard?.buckets || profile?.buckets || DEFAULT_BUCKETS;
  const cycleStartDay = activeCard?.cycleStartDay || 17;

  const formatOrdinal = (day: number) => {
    if (day === 1 || day === 21) return `${day}st`;
    if (day === 2 || day === 22) return `${day}nd`;
    if (day === 3 || day === 23) return `${day}rd`;
    return `${day}th`;
  };

  const handleAddBucket = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newBucketName.trim();
    if (!trimmed) return;

    if (buckets.some((b) => b.toLowerCase() === trimmed.toLowerCase())) {
      toast.error("A bucket with this name already exists.");
      return;
    }

    setSavingBuckets(true);
    try {
      await updateBuckets([...buckets, trimmed]);
      setNewBucketName("");
    } catch (err) {
      console.error("Failed to add bucket:", err);
      toast.error("Failed to add bucket.");
    } finally {
      setSavingBuckets(false);
    }
  };

  const handleDeleteBucket = async (bucketToDelete: string) => {
    if (buckets.length <= 1) {
      toast.error("You must have at least one bucket.");
      return;
    }

    if (
      await confirmAction({
        title: `Delete "${bucketToDelete}"?`,
        description: "Existing purchases keep this label, but you cannot pick it for new ones.",
        confirmLabel: "Delete",
        destructive: true,
      })
    ) {
      setSavingBuckets(true);
      try {
        await updateBuckets(buckets.filter((b) => b !== bucketToDelete));
      } catch (err) {
        console.error("Failed to delete bucket:", err);
        toast.error("Failed to delete bucket.");
      } finally {
        setSavingBuckets(false);
      }
    }
  };

  const handleCycleStartDayChange = async (day: number) => {
    if (day < 1 || day > 28 || day === cycleStartDay) return;

    if (
      await confirmAction({
        title: `Start bills on the ${formatOrdinal(day)}?`,
        description: "All bills for this card, past and current, are rebuilt with the new dates. Locked and paid marks are kept.",
        confirmLabel: "Rebuild bills",
      })
    ) {
      setSavingCycleDay(true);
      try {
        if (activeCard) {
          await changeCycleStartDay({ ...activeCard, buckets }, day);
          await refreshCards();
          toast.success("Bills rebuilt");
        }
      } catch (err) {
        console.error("Failed to update cycle start day:", err);
        toast.error("Could not change the billing day. Try again.");
      } finally {
        setSavingCycleDay(false);
      }
    }
  };

  const handleDueDaysChange = async (value: string) => {
    if (!activeCard) return;
    try {
      await updateCard({ ...activeCard, buckets, dueDays: Number(value) || undefined });
      await refreshCards();
    } catch (error) {
      console.error("Failed to update due date:", error);
      toast.error("Failed to update the payment due date.");
    }
  };

  const select = "h-14 w-full rounded-full border-0 bg-raised px-5 text-[17px] font-semibold text-cream";

  return (
    <div className="mx-auto w-full max-w-xl space-y-6">
      <BackTitle href="/settings" title="Buckets and billing" note={`For ${activeCard?.name || "this card"}`} />

      <Card>
        <h2 className="display text-[21px]">Buckets</h2>
        <p className="mt-2 text-base text-soft">Who your purchases are for.</p>
        <ul className="my-3">
          {buckets.map((bucket) => (
            <li key={bucket} className="flex h-14 items-center gap-3">
              <span className="size-3 shrink-0 rounded-full" style={{ background: getBucketColor(bucket) }} />
              <span className="min-w-0 flex-1 truncate text-[17px] font-semibold">{bucket}</span>
              {buckets.length > 1 && <button onClick={() => void handleDeleteBucket(bucket)} disabled={savingBuckets} aria-label={`Delete ${bucket}`} className="-mr-2 grid size-12 place-items-center rounded-full text-soft transition hover:text-bad disabled:opacity-40"><Trash2 className="size-5" /></button>}
            </li>
          ))}
        </ul>
        <form onSubmit={handleAddBucket} className="flex gap-2.5">
          <input value={newBucketName} onChange={(event) => setNewBucketName(event.target.value)} maxLength={30} aria-label="New bucket name" placeholder="New bucket" className="h-14 min-w-0 flex-1 rounded-full bg-raised px-5 text-[17px] outline-none placeholder:text-soft focus:ring-2 focus:ring-brand" />
          <button type="submit" disabled={!newBucketName.trim() || savingBuckets} aria-label="Add bucket" className="grid size-14 shrink-0 place-items-center rounded-full bg-brand text-ink transition active:scale-95 disabled:bg-raised disabled:text-soft"><Plus className="size-6" strokeWidth={2.5} /></button>
        </form>
      </Card>

      <Card className="space-y-5">
        <h2 className="display text-[21px]">Billing</h2>
        {savingCycleDay ? (
          <p role="status" className="flex items-center justify-center gap-3 py-10 text-base text-soft"><RefreshCw className="size-5 animate-spin text-brand" /> Rebuilding your bills...</p>
        ) : (
          <>
            <label className="block text-base text-soft">
              Each bill starts on the
              <select value={cycleStartDay} onChange={(event) => void handleCycleStartDayChange(Number(event.target.value))} className={`${select} mt-2`}>
                {Array.from({ length: 28 }, (_, index) => index + 1).map((day) => <option key={day} value={day}>{formatOrdinal(day)}</option>)}
              </select>
              <span className="mt-2 block text-sm">{cycleStartDay === 1 ? "Runs to the last day of the month." : `Runs to the ${formatOrdinal(cycleStartDay - 1)} of the next month.`}</span>
            </label>
            <label className="block text-base text-soft">
              Payment is due
              <select value={activeCard?.dueDays || ""} onChange={(event) => void handleDueDaysChange(event.target.value)} className={`${select} mt-2`}>
                <option value="">Not set</option>
                {Array.from({ length: 50 }, (_, index) => index + 1).map((days) => <option key={days} value={days}>{days} {days === 1 ? "day" : "days"} after the bill closes</option>)}
              </select>
              <span className="mt-2 block text-sm">Used for due dates and reminders.</span>
            </label>
          </>
        )}
      </Card>
    </div>
  );
}

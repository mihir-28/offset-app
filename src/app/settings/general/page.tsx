"use client";

import Link from "next/link";
import React, { useState } from "react";
import { ArrowLeft, Calendar, Plus, RefreshCw, Settings, Trash2 } from "lucide-react";
import { useAuth } from "../../../context/auth-context";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../components/ui/select";
import { changeCycleStartDay, DEFAULT_BUCKETS, updateCard } from "../../../lib/db-helpers";
import { cn } from "../../../lib/utils";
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

  const getBoundaryText = (day: number) => {
    if (day === 1) return "1st of the month -> Last day of the month";
    return `${formatOrdinal(day)} of the month -> ${formatOrdinal(day - 1)} of the following month`;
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
        description: "Existing transactions keep this label, but you cannot pick it for new ones.",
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
        title: `Start cycles on the ${formatOrdinal(day)}?`,
        description: "All statements for this card, past and current, are rebuilt with the new dates. Locked and paid marks are kept.",
        confirmLabel: "Rebuild statements",
      })
    ) {
      setSavingCycleDay(true);
      try {
        if (activeCard) {
          await changeCycleStartDay({ ...activeCard, buckets }, day);
          await refreshCards();
          toast.success("Statements rebuilt");
        }
      } catch (err) {
        console.error("Failed to update cycle start day:", err);
        toast.error("Failed to update billing cycle start day.");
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

  return (
    <div className="w-full max-w-md space-y-4">
      <div className="space-y-4 border-b border-zinc-800 pb-4">
        <Link href="/settings" className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-400 hover:text-white">
          <ArrowLeft className="h-4 w-4" /> Settings
        </Link>
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-white">General</h2>
          <p className="mt-1 text-xs text-zinc-500">Buckets and billing-cycle preferences for {activeCard?.name || "this card"}.</p>
        </div>
      </div>

      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Settings className="h-4 w-4 text-blue-400" />
          <h3 className="text-sm font-bold text-white">Buckets</h3>
        </div>

        <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-[#111113]">
          {buckets.map((bucket) => {
            const colors = getBucketColor(bucket);
            return (
              <div key={bucket} className="flex items-center justify-between border-b border-zinc-800/70 px-4 py-3 last:border-b-0">
                <div className="flex min-w-0 items-center gap-3">
                  <span className={cn("h-2.5 w-2.5 shrink-0 rounded-full", colors.solid)} />
                  <span className="truncate text-sm font-semibold text-zinc-200">{bucket}</span>
                </div>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => handleDeleteBucket(bucket)}
                  disabled={buckets.length <= 1 || savingBuckets}
                  className="h-8 w-8 text-zinc-400 hover:bg-red-500/10 hover:text-red-400 disabled:opacity-35"
                  title={buckets.length <= 1 ? "Must have at least one bucket" : "Delete bucket"}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            );
          })}
        </div>

        <form onSubmit={handleAddBucket} className="flex items-center gap-2">
          <Input
            type="text"
            placeholder="New bucket name"
            value={newBucketName}
            onChange={(e) => setNewBucketName(e.target.value)}
            required
            className="h-11 min-w-0 flex-1 rounded-xl border-zinc-800 bg-zinc-900 px-4 text-sm text-zinc-100 placeholder:text-zinc-500"
          />
          <Button
            type="submit"
            disabled={!newBucketName.trim() || savingBuckets}
            aria-label="Add bucket"
            title="Add bucket"
            className="h-11 w-11 shrink-0 rounded-xl bg-blue-500 p-0 text-black hover:bg-blue-600"
          >
            <Plus className={savingBuckets ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
          </Button>
        </form>
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4 text-blue-400" />
          <h3 className="text-sm font-bold text-white">Billing Cycle</h3>
        </div>

        <div className="rounded-2xl border border-zinc-800 bg-[#111113] p-4">
          {savingCycleDay ? (
            <div className="flex flex-col items-center justify-center gap-3 py-8 text-zinc-400">
              <RefreshCw className="h-6 w-6 animate-spin text-blue-400" />
              <p className="text-center text-xs leading-normal">Rebuilding statements...</p>
            </div>
          ) : (
            <div className="space-y-3">
              <label className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Cycle Start Day
              </label>
              <div className="flex flex-col gap-3 sm:flex-row">
                <Select
                  value={String(cycleStartDay)}
                  onValueChange={(val) => handleCycleStartDayChange(Number(val))}
                >
                  <SelectTrigger className="h-10 w-full rounded-xl border-zinc-800 bg-zinc-900 px-3 text-left text-zinc-200 focus:outline-none focus:border-blue-500/30 sm:w-40">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="max-h-60 overflow-y-auto rounded-xl border border-zinc-800 bg-zinc-950 p-1 text-zinc-200 shadow-2xl">
                    {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => (
                      <SelectItem key={d} value={String(d)}>
                        {formatOrdinal(d)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <div className="flex flex-1 items-center rounded-xl border border-zinc-850 bg-zinc-900/60 px-4 py-2.5 text-xs text-zinc-300">
                  <span>Active Boundary: <strong>{getBoundaryText(cycleStartDay)}</strong></span>
                </div>
              </div>
              <label htmlFor="due-days" className="block pt-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Payment due
              </label>
              <select
                id="due-days"
                value={activeCard?.dueDays || ""}
                onChange={(event) => void handleDueDaysChange(event.target.value)}
                className="h-10 w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 text-sm text-zinc-200"
              >
                <option value="">Not set</option>
                {Array.from({ length: 50 }, (_, index) => index + 1).map((days) => (
                  <option key={days} value={days}>{days} {days === 1 ? "day" : "days"} after statement closes</option>
                ))}
              </select>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

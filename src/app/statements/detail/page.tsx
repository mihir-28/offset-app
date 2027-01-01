"use client";

import React, { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "../../../context/auth-context";
import { db } from "../../../lib/firebase";
import { updateCycle, DEFAULT_BUCKETS, StatementCycleData, TransactionData, decryptTransactionDoc, decryptStatementCycleDoc } from "../../../lib/db-helpers";
import { doc, collection, query, where, onSnapshot } from "firebase/firestore";
import { ArrowLeft, Lock, Unlock, Calendar, AlertCircle, CheckCircle2, ArrowUpRight, ArrowDownLeft, Receipt } from "lucide-react";
import { Button } from "../../../components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../../../components/ui/dialog";
import { cn, formatINR } from "../../../lib/utils";
import { toast } from "sonner";
import { getCycleRange, getDueDate } from "../../../lib/cycle-utils";
import { syncReminders } from "../../../lib/local-reminders";
import { getBucketColor } from "../../../lib/bucket-colors";

export default function StatementDetailsPage() {
  const { user, profile, activeCard } = useAuth();
  const searchParams = useSearchParams();
  const id = searchParams.get("cycleId");
  const router = useRouter();

  const [cycle, setCycle] = useState<StatementCycleData | null>(null);
  const [transactions, setTransactions] = useState<TransactionData[]>([]);
  const [loading, setLoading] = useState(true);
  const [closingLoading, setClosingLoading] = useState(false);
  const [closeDialogOpen, setCloseDialogOpen] = useState(false);

  useEffect(() => {
    if (!user || !id || !activeCard) return;

    // 1. Listen to specific statement cycle document
    const cycleDocRef = doc(db, "statementCycles", id);
    const unsubscribeCycle = onSnapshot(
      cycleDocRef,
      async (docSnap) => {
        if (docSnap.exists()) {
          const nextCycle = await decryptStatementCycleDoc(docSnap.data(), docSnap.id);
          if (nextCycle.userId !== user.uid || nextCycle.cardId !== activeCard.id) { router.push("/statements"); return; }
          setCycle(nextCycle);
        } else {
          // If not found, redirect to archive list
          router.push("/statements");
        }
      },
      (err) => {
        console.error("Statement detail cycle load error:", err);
        setLoading(false);
      }
    );

    // 2. Listen to transactions for this specific cycle
    const txQuery = query(
      collection(db, "transactions"),
      where("userId", "==", user.uid),
      where("cardId", "==", activeCard.id),
      where("cycleId", "==", id)
    );
    const unsubscribeTx = onSnapshot(
      txQuery,
      async (snap) => {
        const list = (await Promise.all(
          snap.docs.map((docSnap) => decryptTransactionDoc(docSnap.data(), docSnap.id))
        )).filter((tx) => !tx.deleted);
        // Sort desc by date
        list.sort((a, b) => b.transactionDate.getTime() - a.transactionDate.getTime());
        setTransactions(list);
        setLoading(false);
      },
      (err) => {
        console.error("Statement detail transactions load error:", err);
        setLoading(false);
      }
    );

    return () => {
      unsubscribeCycle();
      unsubscribeTx();
    };
  }, [user, id, activeCard, router]);

  // Calculations
  const buckets = activeCard?.buckets || profile?.buckets || DEFAULT_BUCKETS;

  const displayBuckets = [...buckets];
  transactions.forEach((t) => {
    if (t.owner && !displayBuckets.includes(t.owner)) {
      displayBuckets.push(t.owner);
    }
  });

  const bucketData = displayBuckets.map((bucket) => {
    let total = 0;
    let deposits = 0;
    transactions.forEach((t) => {
      if (t.owner === bucket) {
        total += t.amount;
        deposits += t.deposit;
      }
    });
    return {
      name: bucket,
      total,
      deposits,
      outstanding: total - deposits,
    };
  });

  let totalSpend = 0;
  let totalDeposits = 0;
  transactions.forEach((t) => {
    totalSpend += t.amount;
    totalDeposits += t.deposit;
  });
  const totalOutstanding = totalSpend - totalDeposits;

  // Statement Locking checks
  const isClosed = cycle?.status === "CLOSED";
  const today = new Date();
  
  // Can close only if: today is after the end date, and statement is currently OPEN
  const canClose = cycle ? (today >= cycle.endDate && !isClosed) : false;

  const hasEnded = cycle ? today >= cycle.endDate : false;
  const dueDate = cycle && activeCard?.dueDays ? getDueDate(cycle.endDate, activeCard.dueDays) : null;

  const resyncReminders = () => {
    if (user) syncReminders(user.uid).catch((error) => console.error("Reminder sync failed:", error));
  };

  const applyCycleChange = async (changes: Parameters<typeof updateCycle>[1], message: string) => {
    if (!cycle) return;
    setClosingLoading(true);
    try {
      await updateCycle(cycle.id, changes);
      toast.success(message);
      resyncReminders();
    } catch (error) {
      toast.error((error as { message?: string })?.message || "Failed to update statement.");
    } finally {
      setClosingLoading(false);
    }
  };

  const handleCloseStatement = async () => {
    if (!cycle || !canClose) return;
    setClosingLoading(true);
    try {
      await updateCycle(cycle.id, { status: "CLOSED" });
      setCloseDialogOpen(false);
      resyncReminders();
    } catch (err) {
      const errorVal = err as { message?: string };
      toast.error(errorVal?.message || "Failed to close statement.");
    } finally {
      setClosingLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col flex-1 items-center justify-center min-h-[50vh] text-zinc-400">
        <div className="relative w-12 h-12 mb-3">
          <div className="absolute inset-0 rounded-full border-2 border-blue-500/20 border-t-blue-500 animate-spin"></div>
          <div className="absolute inset-1 rounded-full border-2 border-purple-500/15 border-b-purple-400 animate-spin duration-1000"></div>
        </div>
        <p className="text-xs tracking-widest text-zinc-400 font-sans uppercase animate-pulse">Loading statement details...</p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Top navigation */}
      <div className="flex items-center gap-3">
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => router.push("/statements")}
          className="h-8 w-8 hover:bg-zinc-800 text-zinc-400 hover:text-white rounded-lg"
        >
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <span className="text-xs text-zinc-500 font-medium">Back to archive</span>
      </div>

      {/* Header section */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-zinc-800 pb-6">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="text-xs font-semibold text-blue-400 uppercase tracking-widest">
              Statement Details
            </span>
            {isClosed ? (
              <span className="flex items-center gap-1 rounded bg-red-500/10 px-2 py-0.5 text-[10px] font-semibold text-red-400 border border-red-500/20">
                <Lock className="h-3 w-3" /> Locked
              </span>
            ) : (
              <span className="flex items-center gap-1 rounded bg-green-500/10 px-2 py-0.5 text-[10px] font-semibold text-green-400 border border-green-500/20">
                <Unlock className="h-3 w-3" /> Open
              </span>
            )}
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-white">
            {cycle ? getCycleRange(cycle.startDate, cycle.endDate) : "Loading..."}
          </h2>
          <p className="text-xs text-zinc-500 mt-1 flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5" />
            {cycle?.paidAt
              ? `Paid on ${new Date(cycle.paidAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`
              : dueDate
                ? `Payment due ${dueDate.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`
                : "Set a payment due date in Settings > General"}
          </p>
        </div>

        {/* Lock Action Button */}
        <div>
          <div className="flex flex-wrap items-center gap-2">
            {hasEnded && (
              <Button
                onClick={() => void applyCycleChange(
                  { paidAt: cycle?.paidAt ? undefined : new Date().toISOString() },
                  cycle?.paidAt ? "Marked as unpaid" : "Marked as paid"
                )}
                disabled={closingLoading}
                className={cn("h-10 rounded-xl px-5 text-xs font-semibold", cycle?.paidAt ? "border border-zinc-700 bg-transparent text-zinc-200 hover:bg-zinc-800" : "bg-green-500 text-black hover:bg-green-400")}
              >
                <CheckCircle2 className="mr-1.5 h-4 w-4" /> {cycle?.paidAt ? "Mark as unpaid" : "Mark as paid"}
              </Button>
            )}
            {isClosed ? (
              <Button onClick={() => void applyCycleChange({ status: "OPEN" }, "Statement reopened")} disabled={closingLoading} className="h-10 rounded-xl border border-zinc-700 bg-transparent px-5 text-xs font-semibold text-zinc-200 hover:bg-zinc-800">
                <Unlock className="mr-1.5 h-4 w-4" /> Reopen
              </Button>
            ) : canClose ? (
              <Button onClick={() => setCloseDialogOpen(true)} disabled={closingLoading} className="h-10 rounded-xl border border-zinc-700 bg-transparent px-5 text-xs font-semibold text-zinc-200 hover:bg-zinc-800">
                <Lock className="mr-1.5 h-4 w-4" /> Lock statement
              </Button>
            ) : (
              <span className="flex items-center gap-1 text-[10px] text-zinc-500">
                <AlertCircle className="h-3 w-3" /> Payment and locking open after the cycle ends.
              </span>
            )}
          </div>
        </div>
      </div>

      <Dialog open={closeDialogOpen} onOpenChange={setCloseDialogOpen}>
        <DialogContent showCloseButton={!closingLoading} className="max-w-md gap-5 rounded-2xl border border-zinc-800 bg-[#111113] p-6 text-zinc-100 shadow-2xl">
          <DialogHeader className="gap-2">
            <DialogTitle className="text-lg font-bold text-white">Lock statement?</DialogTitle>
            <DialogDescription className="text-xs leading-relaxed text-zinc-400">Transactions in “{cycle?.title}” cannot be added, edited, or deleted while it is locked. You can reopen it later.</DialogDescription>
          </DialogHeader>
          <DialogFooter className="-mx-6 -mb-6 border-zinc-800 bg-zinc-900/50 p-4 sm:flex-row">
            <DialogClose render={<Button variant="outline" />} disabled={closingLoading} className="border-zinc-700 bg-transparent text-zinc-200 hover:bg-zinc-800">Cancel</DialogClose>
            <Button onClick={handleCloseStatement} disabled={closingLoading} className="bg-red-500 text-white hover:bg-red-600">{closingLoading ? "Locking..." : "Lock statement"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Overall Summary Cards */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
        {/* Spend Card */}
        <div className="bg-[#111113] border border-zinc-800 rounded-2xl p-3 sm:p-5 flex flex-col items-center justify-center text-center group transition-all hover:border-zinc-750" title="Total Spend">
          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-red-500/10 text-red-400 flex items-center justify-center mb-1.5 sm:mb-2.5">
            <ArrowUpRight className="h-4 w-4 sm:h-5 sm:w-5" />
          </div>
          <h3 className="text-xs sm:text-base md:text-xl font-extrabold text-white tracking-tight truncate w-full">
            ₹{formatINR(totalSpend)}
          </h3>
        </div>

        {/* Deposits Card */}
        <div className="bg-[#111113] border border-zinc-800 rounded-2xl p-3 sm:p-5 flex flex-col items-center justify-center text-center group transition-all hover:border-zinc-750" title="Total Deposits">
          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-green-500/10 text-green-500 flex items-center justify-center mb-1.5 sm:mb-2.5">
            <ArrowDownLeft className="h-4 w-4 sm:h-5 sm:w-5" />
          </div>
          <h3 className="text-xs sm:text-base md:text-xl font-extrabold text-green-500 tracking-tight truncate w-full">
            ₹{formatINR(totalDeposits)}
          </h3>
        </div>

        {/* Outstanding Card */}
        <div className="bg-[#111113] border border-zinc-800 rounded-2xl p-3 sm:p-5 flex flex-col items-center justify-center text-center group transition-all hover:border-zinc-750" title="Total Outstanding">
          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-blue-500/10 text-blue-400 flex items-center justify-center mb-1.5 sm:mb-2.5">
            <Receipt className="h-4 w-4 sm:h-5 sm:w-5" />
          </div>
          <h3 className="text-xs sm:text-base md:text-xl font-extrabold text-blue-400 tracking-tight truncate w-full">
            ₹{formatINR(totalOutstanding)}
          </h3>
        </div>
      </div>

      {/* Bucket Split Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {bucketData.map((b) => {
          const colors = getBucketColor(b.name);
          const isConfigured = buckets.includes(b.name);
          return (
            <div
              key={b.name}
              className={cn(
                "relative isolate overflow-hidden rounded-2xl border p-6",
                colors.surface,
                colors.cardBorder
              )}
            >
              <div className={cn("pointer-events-none absolute -right-16 -top-16 h-40 w-64 rotate-[-25deg] blur-3xl", colors.shine)} />
              <div className="relative z-10 flex items-center justify-between mb-4 border-b border-zinc-800/50 pb-3">
                <div className="flex items-center gap-2">
                  <span className={cn("w-2 h-2 rounded-full", colors.solid)} />
                  <span className="text-sm font-bold text-white tracking-wide truncate max-w-30" title={b.name}>
                    {b.name}
                  </span>
                </div>
                <span className="text-[10px] text-zinc-500 font-medium">
                  {isConfigured ? "Active" : "Legacy"}
                </span>
              </div>

              <div className="relative z-10 space-y-4">
                <div className="flex justify-between items-baseline">
                  <span className="text-xs text-zinc-400">Total Spend</span>
                  <span className="text-sm font-medium text-zinc-200">
                    ₹{formatINR(b.total)}
                  </span>
                </div>
                <div className="flex justify-between items-baseline">
                  <span className="text-xs text-zinc-400">Deposits Received</span>
                  <span className="text-sm font-medium text-green-500">
                    ₹{formatINR(b.deposits)}
                  </span>
                </div>
                <div className="flex justify-between items-baseline border-t border-zinc-800/30 pt-3">
                  <span className="text-xs font-semibold text-zinc-300">Outstanding</span>
                  <span className={cn("text-base font-bold", colors.text)}>
                    ₹{formatINR(b.outstanding)}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* List of statement transactions */}
      <div className="space-y-4">
        <h3 className="text-base font-bold text-white tracking-tight">Statement Transactions</h3>

        {transactions.length === 0 ? (
          <div className="bg-[#111113] border border-zinc-800 border-dashed rounded-2xl p-8 text-center text-zinc-500 text-sm">
            No transactions recorded for this statement period.
          </div>
        ) : (
          <div className="space-y-3">
            {transactions.map((tx) => {
              const outstandingAmt = Math.max(0, tx.amount - tx.deposit);
              const bucketColors = getBucketColor(tx.owner);
              return (
                <div
                  key={tx.id}
                  className={cn(
                    "relative isolate overflow-hidden rounded-xl border p-4 flex items-center justify-between gap-4 transition-all",
                    bucketColors.surface,
                    bucketColors.cardBorder,
                    bucketColors.hoverBorder
                  )}
                >
                  <div className={cn("pointer-events-none absolute -right-16 -top-16 h-32 w-52 rotate-[-25deg] blur-3xl", bucketColors.shine)} />
                  <div className="relative z-10 flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-semibold text-sm text-zinc-100 truncate">
                        {tx.transactionName}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-500 whitespace-nowrap">
                      {tx.transactionDate.toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </p>
                  </div>

                  <div className="relative z-10 text-right">
                    <p className="text-sm font-semibold text-zinc-200">
                      ₹{formatINR(tx.amount)}
                    </p>
                    {tx.deposit > 0 && (
                      <p className="text-[10px] text-zinc-500 mt-0.5">
                        Collected: ₹{formatINR(tx.deposit)} | Outstanding: ₹{formatINR(outstandingAmt)}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

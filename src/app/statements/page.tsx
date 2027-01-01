"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "../../context/auth-context";
import { db } from "../../lib/firebase";
import { getCycleBounds, getCycleId, getCycleRange, getDueDate } from "../../lib/cycle-utils";
import { StatementCycleData, TransactionData, decryptTransactionDoc, decryptStatementCycleDoc } from "../../lib/db-helpers";
import { collection, query, where, onSnapshot } from "firebase/firestore";
import { ChevronRight, Lock } from "lucide-react";
import { cn, formatINR } from "../../lib/utils";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../components/ui/select";

const ALL_YEARS = "All years";

export default function StatementsPage() {
  const { user, activeCard } = useAuth();
  const [cycles, setCycles] = useState<StatementCycleData[]>([]);
  const [transactions, setTransactions] = useState<TransactionData[]>([]);
  const [loading, setLoading] = useState(true);
  // Defaults to everything, so past bills do not seem to vanish each January.
  const [pickedYear, setPickedYear] = useState(ALL_YEARS);

  // Load database streams
  useEffect(() => {
    if (!user || !activeCard) return;

    // 1. Listen to Cycles
    const cyclesQuery = query(
      collection(db, "statementCycles"),
      where("userId", "==", user.uid),
      where("cardId", "==", activeCard.id)
    );

    const unsubscribeCycles = onSnapshot(
      cyclesQuery,
      async (snap) => {
        const list = await Promise.all(
          snap.docs.map((docSnap) => decryptStatementCycleDoc(docSnap.data(), docSnap.id))
        );
        
        // Sort desc by start date
        list.sort((a, b) => b.startDate.getTime() - a.startDate.getTime());
        setCycles(list);
      },
      (err) => {
        console.error("Statement cycles load error:", err);
        setLoading(false);
      }
    );

    // 2. Listen to Transactions to compute metrics
    const txQuery = query(
      collection(db, "transactions"),
      where("userId", "==", user.uid),
      where("cardId", "==", activeCard.id)
    );

    const unsubscribeTx = onSnapshot(
      txQuery,
      async (snap) => {
        const list = (await Promise.all(
          snap.docs.map((docSnap) => decryptTransactionDoc(docSnap.data(), docSnap.id))
        )).filter((tx) => !tx.deleted);
        setTransactions(list);
        setLoading(false);
      },
      (err) => {
        console.error("Statement transactions load error:", err);
        setLoading(false);
      }
    );

    return () => {
      unsubscribeCycles();
      unsubscribeTx();
    };
  }, [user, activeCard]);

  // Group transactions by cycleId in memory
  const txByCycle = React.useMemo(() => {
    const map: Record<string, TransactionData[]> = {};
    transactions.forEach((tx) => {
      if (!map[tx.cycleId]) {
        map[tx.cycleId] = [];
      }
      map[tx.cycleId].push(tx);
    });
    return map;
  }, [transactions]);

  // Compute metrics for each cycle
  const computedCycles = React.useMemo(() => {
    return cycles.map((cycle) => {
      const cycleTx = txByCycle[cycle.id] || [];
      const txCount = cycleTx.length;
      
      let totalSpend = 0;
      let totalDeposits = 0;
      cycleTx.forEach((tx) => {
        totalSpend += tx.amount;
        totalDeposits += tx.deposit;
      });

      const outstanding = totalSpend - totalDeposits;
      
      return {
        ...cycle,
        txCount,
        totalSpend,
        outstanding,
      };
    });
  }, [cycles, txByCycle]);

  // A statement belongs to the year it closes in, like the bank's bill.
  const years = [...new Set(computedCycles.map((c) => c.endDate.getFullYear().toString()))].sort().reverse();
  const selectedYear = years.includes(pickedYear) ? pickedYear : ALL_YEARS;
  const filteredCycles = computedCycles.filter((c) => selectedYear === ALL_YEARS || c.endDate.getFullYear().toString() === selectedYear);
  const currentCycleKey = getCycleId(getCycleBounds(new Date(), activeCard?.cycleStartDay).startDate);
  const unpaid = computedCycles.filter((c) => !c.paidAt && c.status === "OPEN" && c.totalSpend > 0 && c.endDate < new Date());
  const unpaidTotal = unpaid.reduce((sum, c) => sum + c.totalSpend, 0);

  const getStatus = (c: (typeof computedCycles)[number]) => {
    if (c.id.endsWith(currentCycleKey)) return { label: "Current", className: "bg-blue-500/10 text-blue-400" };
    if (c.endDate > new Date()) return { label: "Upcoming", className: "bg-zinc-800 text-zinc-400" };
    if (c.paidAt) return { label: "Paid", className: "bg-green-500/10 text-green-400" };
    if (c.status === "CLOSED") return { label: "Locked", className: "bg-zinc-800 text-zinc-400" };
    if (c.totalSpend === 0) return { label: "No spend", className: "bg-zinc-800 text-zinc-400" };
    if (!activeCard?.dueDays) return { label: "Unpaid", className: "bg-amber-500/10 text-amber-400" };
    const due = getDueDate(c.endDate, activeCard.dueDays);
    if (due < new Date()) return { label: "Overdue", className: "bg-red-500/10 text-red-400" };
    return { label: `Due ${due.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`, className: "bg-amber-500/10 text-amber-400" };
  };

  if (loading) {
    return (
      <div className="flex flex-col flex-1 items-center justify-center min-h-[50vh] text-zinc-400">
        <div className="relative w-12 h-12 mb-3">
          <div className="absolute inset-0 rounded-full border-2 border-blue-500/20 border-t-blue-500 animate-spin"></div>
          <div className="absolute inset-1 rounded-full border-2 border-purple-500/15 border-b-purple-400 animate-spin duration-1000"></div>
        </div>
        <p className="text-xs tracking-widest text-zinc-400 font-sans uppercase animate-pulse">Loading statement archive...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header with Year Selector */}
      <div className="flex justify-between items-center border-b border-zinc-800 pb-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-white">Statements</h2>
          <p className="text-xs text-zinc-500 mt-1">
            One bill per billing cycle. Open one to mark it as paid.
          </p>
        </div>

        {/* Year Dropdown */}
        {years.length > 1 && <div className="w-32 shrink-0">
          <Select value={selectedYear} onValueChange={(val) => val && setPickedYear(val)}>
            <SelectTrigger className="bg-zinc-900 border-zinc-800 text-zinc-100 rounded-xl h-10 font-semibold cursor-pointer">
              <SelectValue placeholder="Year" />
            </SelectTrigger>
            <SelectContent className="bg-zinc-900 border-zinc-800 text-zinc-100 rounded-lg">
              {[ALL_YEARS, ...years].map((y) => (
                <SelectItem key={y} value={y.toString()} className="hover:bg-zinc-800 text-xs">
                  {y}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>}
      </div>

      {unpaid.length > 0 && (
        <div className="flex items-center justify-between rounded-2xl border border-amber-500/20 bg-amber-500/5 p-4">
          <span className="text-xs text-amber-200">{unpaid.length} unpaid {unpaid.length === 1 ? "bill" : "bills"}</span>
          <span className="text-base font-bold text-white">₹{formatINR(unpaidTotal)}</span>
        </div>
      )}

      {/* Statement Cycles List */}
      {filteredCycles.length === 0 ? (
        <div className="bg-[#111113] border border-zinc-800 border-dashed rounded-2xl p-12 text-center text-zinc-500 text-sm">
          No statements yet. They appear as you add transactions.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filteredCycles.map((c) => {
            const isClosed = c.status === "CLOSED";
            const status = getStatus(c);

            return (
              <Link
                key={c.id}
                href={`/statements/detail?cycleId=${encodeURIComponent(c.id)}`}
                className={cn(
                  "bg-[#111113] border border-zinc-800 hover:border-zinc-700/80 p-5 rounded-2xl flex items-center justify-between gap-3 transition-all group relative overflow-hidden",
                  isClosed && "opacity-90 border-dashed"
                )}
              >
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-bold text-zinc-100 transition-colors group-hover:text-blue-400">
                    {getCycleRange(c.startDate, c.endDate)}
                  </h3>
                  <p className="mt-2 flex items-center gap-2 text-[10px] text-zinc-500">
                    <span className={cn("rounded px-2 py-1 font-semibold", status.className)}>{status.label}</span>
                    {isClosed && <Lock aria-label="Locked" className="h-3 w-3" />}
                    {c.txCount} {c.txCount === 1 ? "transaction" : "transactions"}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-3">
                  <div className="text-right">
                    <p className="text-[10px] text-zinc-500">Bill total</p>
                    <p className="text-base font-bold text-zinc-100">₹{formatINR(c.totalSpend)}</p>
                    <p className="mt-0.5 text-[10px] text-zinc-500">₹{formatINR(c.outstanding)} outstanding</p>
                  </div>
                  <ChevronRight className="h-5 w-5 shrink-0 text-zinc-600 transition-colors group-hover:text-zinc-400" />
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

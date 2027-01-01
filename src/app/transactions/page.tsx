"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../../context/auth-context";
import { db } from "../../lib/firebase";
import { formatDateKey } from "../../lib/cycle-utils";
import { DEFAULT_BUCKETS, TransactionData, StatementCycleData, decryptTransactionDoc, decryptStatementCycleDoc } from "../../lib/db-helpers";
import { collection, query, where, onSnapshot } from "firebase/firestore";
import { Search, Plus, Edit2, Trash2, Lock } from "lucide-react";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { cn, formatINR } from "../../lib/utils";
import { toast } from "sonner";
import { confirmDeleteTransaction } from "../../components/delete-transaction";
import { getBucketColor } from "../../lib/bucket-colors";

export default function TransactionsPage() {
  const { user, profile, activeCard } = useAuth();
  const router = useRouter();

  // Database State
  const [transactions, setTransactions] = useState<TransactionData[]>([]);
  const [cycles, setCycles] = useState<Record<string, StatementCycleData>>({});
  const [loading, setLoading] = useState(true);

  // Filters State
  const [searchQuery, setSearchQuery] = useState("");
  const [ownerFilter, setOwnerFilter] = useState<string>("ALL");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const buckets = activeCard?.buckets || profile?.buckets || DEFAULT_BUCKETS;

  // Fetch cycles and transactions
  useEffect(() => {
    if (!user || !activeCard) return;

    // 1. Listen to Cycles to check lock status
    const cyclesQuery = query(
      collection(db, "statementCycles"),
      where("userId", "==", user.uid),
      where("cardId", "==", activeCard.id)
    );
    
    const unsubscribeCycles = onSnapshot(
      cyclesQuery,
      async (snap) => {
        const cycleMap: Record<string, StatementCycleData> = {};
        const decryptedCycles = await Promise.all(
          snap.docs.map((docSnap) => decryptStatementCycleDoc(docSnap.data(), docSnap.id))
        );
        decryptedCycles.forEach((cycle) => {
          cycleMap[cycle.id] = cycle;
        });
        setCycles(cycleMap);
      },
      (err) => {
        console.error("Transaction cycles load error:", err);
        setLoading(false);
      }
    );

    // 2. Listen to Transactions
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
        
        // Sort desc
        list.sort((a, b) => b.transactionDate.getTime() - a.transactionDate.getTime());
        setTransactions(list);
        setLoading(false);
      },
      (err) => {
        console.error("Transactions load error:", err);
        setLoading(false);
      }
    );

    return () => {
      unsubscribeCycles();
      unsubscribeTx();
    };
  }, [user, activeCard]);

  // Apply Filters in memory
  const filteredTransactions = transactions.filter((tx) => {
    // 1. Date Filter (YYYY-MM-DD keys compare in date order)
    const dateKey = formatDateKey(tx.transactionDate);
    if ((fromDate && dateKey < fromDate) || (toDate && dateKey > toDate)) {
      return false;
    }

    // 2. Owner Filter
    if (ownerFilter !== "ALL" && tx.owner !== ownerFilter) {
      return false;
    }

    // 3. Search Filter
    if (
      searchQuery.trim() !== "" &&
      !tx.transactionName.toLowerCase().includes(searchQuery.toLowerCase())
    ) {
      return false;
    }

    return true;
  });

  // Calculate filtered totals
  let filteredTotalSpend = 0;
  let filteredTotalDeposits = 0;
  
  filteredTransactions.forEach((tx) => {
    filteredTotalSpend += tx.amount;
    filteredTotalDeposits += tx.deposit;
  });

  const filteredTotalOutstanding = filteredTotalSpend - filteredTotalDeposits;

  // Transactions are already sorted newest first, so months come out in order.
  const months = new Map<string, TransactionData[]>();
  filteredTransactions.forEach((tx) => {
    const month = tx.transactionDate.toLocaleDateString("en-US", { month: "long", year: "numeric" });
    months.set(month, [...(months.get(month) || []), tx]);
  });

  const handleEditClick = (tx: TransactionData) => {
    const isClosed = cycles[tx.cycleId]?.status === "CLOSED";
    if (isClosed) {
      toast.error("This transaction is in a closed statement cycle and is read-only.");
      return;
    }
    router.push(`/add?edit=${tx.id}`);
  };

  const handleDeleteClick = async (tx: TransactionData) => {
    const isClosed = cycles[tx.cycleId]?.status === "CLOSED";
    if (isClosed) {
      toast.error("This transaction is in a closed statement cycle and is read-only.");
      return;
    }
    await confirmDeleteTransaction(tx.id!);
  };

  const handleAddNewClick = () => {
    router.push("/add");
  };

  if (loading) {
    return (
      <div className="flex flex-col flex-1 items-center justify-center min-h-[50vh] text-zinc-400">
        <div className="relative w-12 h-12 mb-3">
          <div className="absolute inset-0 rounded-full border-2 border-blue-500/20 border-t-blue-500 animate-spin"></div>
          <div className="absolute inset-1 rounded-full border-2 border-purple-500/15 border-b-purple-400 animate-spin duration-1000"></div>
        </div>
        <p className="text-xs tracking-widest text-zinc-400 font-sans uppercase animate-pulse">Loading ledger...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center border-b border-zinc-800 pb-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-white">Transactions</h2>
          <p className="text-xs text-zinc-500 mt-1">
            Search every purchase across all statements.
          </p>
        </div>
        <Button
          onClick={handleAddNewClick}
          className="hidden md:inline-flex bg-blue-500 hover:bg-blue-600 text-black font-semibold rounded-xl h-10 px-4"
        >
          <Plus className="h-4 w-4 mr-1.5" /> Add Transaction
        </Button>
      </div>

      {/* Filters Bar */}
      <div className="bg-[#111113] border border-zinc-800 rounded-2xl p-4 md:p-5 space-y-4 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center gap-4">
          {/* Search bar */}
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
            <Input
              type="text"
              placeholder="Search transactions..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-zinc-900 border-zinc-800 text-zinc-100 placeholder:text-zinc-600 rounded-lg pl-10 h-10 text-sm"
            />
          </div>

          {/* Owner Filter */}
          <div className="flex flex-wrap items-center bg-zinc-900 p-1 rounded-xl border border-zinc-800 select-none gap-1">
            {(() => {
              const filterOptions = ["ALL", ...buckets];
              transactions.forEach((tx) => {
                if (tx.owner && !filterOptions.includes(tx.owner)) {
                  filterOptions.push(tx.owner);
                }
              });
              return filterOptions.map((opt) => {
                const isSelected = ownerFilter === opt;
                const colors = opt === "ALL" 
                  ? { solid: "bg-blue-500" } 
                  : getBucketColor(opt);
                return (
                  <button
                    key={opt}
                    onClick={() => setOwnerFilter(opt)}
                    className={cn(
                      "px-4 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer",
                      isSelected
                        ? `${colors.solid} text-black shadow`
                        : "text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/40"
                    )}
                  >
                    {opt}
                  </button>
                );
              });
            })()}
          </div>

          {/* Date Filter */}
          <div className="flex items-end gap-2">
            {([["From", fromDate, setFromDate], ["To", toDate, setToDate]] as const).map(([label, value, setValue]) => (
              <label key={label} className="min-w-0 flex-1 text-[10px] font-semibold text-zinc-500">
                {label}
                <input
                  type="date"
                  value={value}
                  onChange={(event) => setValue(event.target.value)}
                  className="mt-1 h-10 w-full min-w-0 rounded-lg border border-zinc-800 bg-zinc-900 px-2 text-xs text-zinc-100"
                />
              </label>
            ))}
            {(fromDate || toDate) && (
              <Button variant="ghost" onClick={() => { setFromDate(""); setToDate(""); }} className="h-10 text-xs text-zinc-400">
                Clear
              </Button>
            )}
          </div>
        </div>

        {/* Filter Summary Stats Banner */}
        <div className="flex flex-wrap items-center justify-between border-t border-zinc-800/50 pt-3 text-xs text-zinc-400 gap-2">
          <div>
            Showing <span className="font-semibold text-zinc-200">{filteredTransactions.length}</span> transaction(s)
          </div>
          <div className="flex items-center gap-4">
            <div>
              Total: <span className="font-semibold text-zinc-200">₹{formatINR(filteredTotalSpend)}</span>
            </div>
            <div className="w-1.5 h-1.5 rounded-full bg-zinc-800" />
            <div>
              Deposits: <span className="font-semibold text-green-500">₹{formatINR(filteredTotalDeposits)}</span>
            </div>
            <div className="w-1.5 h-1.5 rounded-full bg-zinc-800" />
            <div>
              Outstanding: <span className="font-bold text-blue-400">₹{formatINR(filteredTotalOutstanding)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Ledger Transactions list */}
      {filteredTransactions.length === 0 ? (
        <div className="bg-[#111113] border border-zinc-800 border-dashed rounded-2xl p-12 text-center text-zinc-500 text-sm">
          No transactions match the selected filters.
        </div>
      ) : (
        <div className="space-y-6">
          {[...months].map(([month, monthTransactions]) => (
          <section key={month} className="space-y-3">
            <div className="flex items-baseline justify-between">
              <h3 className="text-sm font-bold text-white">{month}</h3>
              <span className="text-xs text-zinc-500">₹{formatINR(monthTransactions.reduce((sum, tx) => sum + tx.amount, 0))} spent</span>
            </div>
          {monthTransactions.map((tx) => {
            const isClosed = cycles[tx.cycleId]?.status === "CLOSED";
            const outstandingAmt = Math.max(0, tx.amount - tx.deposit);
            const bucketColors = getBucketColor(tx.owner);

            return (
              <div
                key={tx.id}
                className={cn(
                  "relative isolate overflow-hidden rounded-xl border p-4 flex items-center justify-between gap-4 transition-all",
                  bucketColors.surface,
                  bucketColors.cardBorder,
                  bucketColors.hoverBorder,
                  isClosed && "opacity-80 border-dashed"
                )}
              >
                <div className={cn("pointer-events-none absolute -right-16 -top-16 h-32 w-52 -rotate-[25deg] blur-3xl", bucketColors.shine)} />
                <div className="relative z-10 flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-semibold text-sm text-zinc-100 truncate">
                      {tx.transactionName}
                    </span>
                    {isClosed && (
                      <span className="flex items-center gap-0.5 rounded bg-zinc-800 px-1 py-0.5 text-[9px] font-medium text-zinc-400 border border-zinc-700">
                        <Lock className="h-2.5 w-2.5" /> locked
                      </span>
                    )}
                  </div>
                  
                  <div className="mt-1 text-xs text-zinc-500">
                    <span className="whitespace-nowrap">
                      {tx.transactionDate.toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                      })}
                    </span>
                  </div>
                </div>

                <div className="relative z-10 flex items-center gap-4">
                  {/* Financial stats */}
                  <div className="text-right">
                    <p className="text-sm font-semibold text-zinc-200">
                      ₹{formatINR(tx.amount)}
                    </p>
                    {tx.deposit > 0 ? (
                      <p className="text-[10px] text-zinc-500 mt-0.5">
                        Col: ₹{formatINR(tx.deposit)} | Out: ₹{formatINR(outstandingAmt)}
                      </p>
                    ) : (
                      <p className="text-[10px] text-zinc-500 mt-0.5">No deposit</p>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1.5 border-l border-zinc-800 pl-3">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => handleEditClick(tx)}
                      disabled={isClosed}
                      className={cn(
                        "h-8 w-8 text-zinc-400 hover:text-white",
                        isClosed ? "opacity-30 cursor-not-allowed" : "hover:bg-zinc-800"
                      )}
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => handleDeleteClick(tx)}
                      disabled={isClosed}
                      className={cn(
                        "h-8 w-8 text-zinc-400 hover:text-red-400",
                        isClosed ? "opacity-30 cursor-not-allowed" : "hover:bg-red-500/10"
                      )}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
          </section>
          ))}
        </div>
      )}

    </div>
  );
}

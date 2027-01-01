"use client";

import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { collection, onSnapshot, query, where, type DocumentData, type QueryDocumentSnapshot } from "firebase/firestore";
import { useAuth } from "./auth-context";
import { db } from "../lib/firebase";
import { Bill, buildBills, needsPayment } from "../lib/bills";
import { getCycleBounds, getCycleId } from "../lib/cycle-utils";
import { DEFAULT_BUCKETS, StatementCycleData, TransactionData, decryptStatementCycleDoc, decryptTransactionDoc, getOrCreateCycle } from "../lib/db-helpers";

interface BillsContextType {
  loading: boolean;
  failed: boolean;
  now: Date;
  bills: Bill[];
  current: Bill | null;
  /** The newest finished bill that still needs paying. */
  toPay: Bill | null;
  /** Newest first. */
  transactions: TransactionData[];
  buckets: string[];
}

const BillsContext = createContext<BillsContextType | undefined>(undefined);

/** One live copy of the active card's data, shared by every screen so switching tabs is instant. */
export function BillsProvider({ children }: { children: React.ReactNode }) {
  const { user, profile, activeCard } = useAuth();
  const [cycles, setCycles] = useState<{ cardId: string; items: StatementCycleData[] } | null>(null);
  const [ledger, setLedger] = useState<{ cardId: string; items: TransactionData[] } | null>(null);
  const [failedCardId, setFailedCardId] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());

  const userId = user?.uid;
  const cardId = activeCard?.id;

  useEffect(() => {
    const refresh = () => { if (document.visibilityState === "visible") setNow(new Date()); };
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, []);

  useEffect(() => {
    if (!userId || !cardId) return;
    let alive = true;

    function listen<T>(name: string, decrypt: (data: DocumentData, id: string) => Promise<T>, apply: (items: T[]) => void) {
      let latest = 0;
      return onSnapshot(
        query(collection(db, name), where("userId", "==", userId), where("cardId", "==", cardId)),
        async (snap) => {
          // Decryption is async, so an older snapshot must not overwrite a newer one.
          const turn = ++latest;
          try {
            const items = await Promise.all(snap.docs.map((item: QueryDocumentSnapshot) => decrypt(item.data(), item.id)));
            if (alive && turn === latest) apply(items);
          } catch (error) {
            console.error(`Could not read ${name}:`, error);
            if (alive) setFailedCardId(cardId!);
          }
        },
        (error) => {
          console.error(`Could not load ${name}:`, error);
          if (alive) setFailedCardId(cardId!);
        }
      );
    }

    const stopCycles = listen("statementCycles", decryptStatementCycleDoc, (items) => setCycles({ cardId, items }));
    const stopLedger = listen("transactions", decryptTransactionDoc, (items) => setLedger({
      cardId,
      items: items.filter((tx) => !tx.deleted).sort((a, b) =>
        b.transactionDate.getTime() - a.transactionDate.getTime() ||
        (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0)),
    }));
    return () => { alive = false; stopCycles(); stopLedger(); };
  }, [userId, cardId]);

  const currentKey = activeCard ? getCycleId(getCycleBounds(now, activeCard.cycleStartDay).startDate) : null;
  const cycleStartDay = activeCard?.cycleStartDay;
  useEffect(() => {
    if (!userId || !cardId || !currentKey) return;
    getOrCreateCycle(userId, cardId, new Date(), cycleStartDay).catch((error) => console.error("Could not save the current bill:", error));
  }, [userId, cardId, currentKey, cycleStartDay]);

  const value = useMemo<BillsContextType>(() => {
    const ready = activeCard && cycles?.cardId === activeCard.id && ledger?.cardId === activeCard.id;
    const transactions = ready ? ledger.items : [];
    const bills = ready ? buildBills(activeCard, cycles.items, transactions, now) : [];
    const failed = Boolean(activeCard) && failedCardId === activeCard?.id && !ready;
    return {
      loading: !ready && !failed,
      failed,
      now,
      bills,
      current: bills.find((bill) => bill.isCurrent) || null,
      toPay: bills.find(needsPayment) || null,
      transactions,
      buckets: activeCard?.buckets || profile?.buckets || DEFAULT_BUCKETS,
    };
  }, [activeCard, cycles, ledger, failedCardId, now, profile?.buckets]);

  return <BillsContext.Provider value={value}>{children}</BillsContext.Provider>;
}

export function useBills() {
  const context = useContext(BillsContext);
  if (!context) throw new Error("useBills must be used within a BillsProvider");
  return context;
}

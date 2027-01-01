import { formatDateKey, getCycleBounds, getCycleId, getCycleRange, getDueDate } from "./cycle-utils";
import type { CardData, StatementCycleData, TransactionData } from "./db-helpers";
import { formatDay, formatMoney } from "./utils";

export interface Totals {
  spent: number;
  back: number;
  left: number;
}

export interface Bill extends Totals {
  id: string;
  startDate: Date;
  endDate: Date;
  dueDate: Date | null;
  paidAt?: string;
  locked: boolean;
  isCurrent: boolean;
  hasEnded: boolean;
  /** Paid or locked: nothing left to remind about. */
  settled: boolean;
  transactions: TransactionData[];
}

export interface BucketTotals extends Totals {
  name: string;
}

export type Tone = "brand" | "good" | "due" | "bad" | "muted";

export function sumTotals(transactions: TransactionData[]): Totals {
  let spent = 0;
  let back = 0;
  transactions.forEach((tx) => {
    spent += tx.amount;
    back += tx.deposit;
  });
  return { spent, back, left: spent - back };
}

/** Newest bill first. The current bill is always present, even before its record is saved. */
export function buildBills(card: CardData, cycles: StatementCycleData[], transactions: TransactionData[], now: Date): Bill[] {
  const prefix = `${card.userId}_${card.id}_`;
  const current = getCycleBounds(now, card.cycleStartDay);
  const currentId = prefix + getCycleId(current.startDate);

  const byCycle = new Map<string, TransactionData[]>();
  transactions.forEach((tx) => byCycle.set(tx.cycleId, [...(byCycle.get(tx.cycleId) || []), tx]));

  const periods = new Map<string, { startDate: Date; endDate: Date; status: string; paidAt?: string }>();
  cycles.forEach((cycle) => periods.set(cycle.id, cycle));
  if (!periods.has(currentId)) periods.set(currentId, { ...current, status: "OPEN" });
  byCycle.forEach((group, id) => {
    if (!periods.has(id)) periods.set(id, { ...getCycleBounds(group[0].transactionDate, card.cycleStartDay), status: "OPEN" });
  });

  return [...periods].map(([id, period]) => {
    const own = byCycle.get(id) || [];
    const locked = period.status === "CLOSED";
    return {
      id,
      startDate: period.startDate,
      endDate: period.endDate,
      dueDate: card.dueDays ? getDueDate(period.endDate, card.dueDays) : null,
      paidAt: period.paidAt,
      locked,
      isCurrent: id === currentId,
      hasEnded: period.endDate < now,
      settled: locked || Boolean(period.paidAt),
      transactions: own,
      ...sumTotals(own),
    };
  }).sort((a, b) => b.startDate.getTime() - a.startDate.getTime());
}

export const needsPayment = (bill: Bill) => bill.hasEnded && !bill.settled && bill.spent > 0;

/** Configured buckets first, then any that only live on in old transactions. */
export function groupByBucket(transactions: TransactionData[], buckets: string[]): BucketTotals[] {
  const names = [...new Set([...buckets, ...transactions.map((tx) => tx.owner).filter(Boolean)])];
  return names.map((name) => ({ name, ...sumTotals(transactions.filter((tx) => tx.owner === name)) }));
}

export function daysUntil(date: Date, now: Date): number {
  const day = (value: Date) => Date.UTC(value.getFullYear(), value.getMonth(), value.getDate());
  return Math.round((day(date) - day(now)) / 86_400_000);
}

export function getBillStatus(bill: Bill, now: Date): { label: string; tone: Tone } {
  if (bill.isCurrent) return { label: "Still open", tone: "brand" };
  if (!bill.hasEnded) return { label: "Upcoming", tone: "muted" };
  if (bill.paidAt) return { label: `Paid ${formatDay(new Date(bill.paidAt), now)}`, tone: "good" };
  if (bill.locked) return { label: "Locked", tone: "muted" };
  if (bill.spent === 0) return { label: "Nothing spent", tone: "muted" };
  if (!bill.dueDate) return { label: "Unpaid", tone: "due" };
  const days = daysUntil(bill.dueDate, now);
  if (days < 0) return { label: `Overdue since ${formatDay(bill.dueDate, now)}`, tone: "bad" };
  if (days === 0) return { label: "Due today", tone: "bad" };
  return { label: `${days} ${days === 1 ? "day" : "days"} left`, tone: "due" };
}

/** Plain text a person can paste to whoever owes them for a bucket. */
export function describeBucket(bill: Bill, bucket: string): string {
  const own = bill.transactions
    .filter((tx) => tx.owner === bucket)
    .sort((a, b) => formatDateKey(a.transactionDate).localeCompare(formatDateKey(b.transactionDate)));
  const { left } = sumTotals(own);
  return [
    `${bucket}: card bill ${getCycleRange(bill.startDate, bill.endDate)}`,
    "",
    ...own.map((tx) => `${tx.transactionName}, ${formatDay(tx.transactionDate, bill.endDate)}: ${formatMoney(tx.amount)}${tx.deposit > 0 ? ` (${formatMoney(tx.deposit)} paid back)` : ""}`),
    "",
    `Left to pay back: ${formatMoney(Math.max(0, left))}`,
  ].join("\n");
}

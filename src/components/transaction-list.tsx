"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { HandCoins, Lock, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "../context/auth-context";
import { useBills } from "../context/bills-context";
import { getBucketColor } from "../lib/bucket-colors";
import { TransactionData, updateTransaction } from "../lib/db-helpers";
import { cn, formatDay, formatMoney } from "../lib/utils";
import { confirmDeleteTransaction } from "./delete-transaction";
import { primaryButton, quietButton } from "./offset-ui";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "./ui/sheet";

/** Purchases as large tappable rows. Tapping one opens everything you can do with it. */
export function TransactionList({ transactions }: { transactions: TransactionData[] }) {
  const { user, activeCard } = useAuth();
  const { bills, now } = useBills();
  const router = useRouter();
  const [selected, setSelected] = useState<TransactionData | null>(null);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const locked = Boolean(selected && bills.find((bill) => bill.id === selected.cycleId)?.locked);
  const left = selected ? selected.amount - selected.deposit : 0;

  const setPaidBack = async (tx: TransactionData, deposit: number) => {
    if (!user || !activeCard) return;
    await updateTransaction(user.uid, activeCard.id, tx.id!, {
      transactionName: tx.transactionName,
      amount: tx.amount,
      deposit,
      owner: tx.owner,
      transactionDate: tx.transactionDate,
    }, activeCard.cycleStartDay);
  };

  const settle = async () => {
    if (!selected) return;
    const tx = selected;
    const fail = (error: unknown) => toast.error((error as Error)?.message || "Could not save. Try again.");
    setSaving(true);
    try {
      await setPaidBack(tx, tx.amount);
      setOpen(false);
      toast.success(`${tx.transactionName} fully paid back`, {
        action: { label: "Undo", onClick: () => { setPaidBack(tx, tx.deposit).catch(fail); } },
      });
    } catch (error) {
      fail(error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <ul>
        {transactions.map((tx) => {
          const color = getBucketColor(tx.owner);
          return (
            <li key={tx.id}>
              <button onClick={() => { setSelected(tx); setOpen(true); }} className="flex w-full items-center gap-3.5 rounded-2xl py-3 text-left transition active:opacity-70">
                <span aria-hidden="true" className="grid size-[46px] shrink-0 place-items-center rounded-2xl text-lg font-bold uppercase" style={{ color, background: `${color}26` }}>
                  {tx.transactionName.trim().charAt(0) || "?"}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[17px] font-semibold">{tx.transactionName}</span>
                  <span className="block truncate text-sm text-soft">{tx.owner} · {formatDay(tx.transactionDate, now)}</span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="money block text-[17px] font-bold">{formatMoney(tx.amount)}</span>
                  {tx.deposit > 0 && <span className="money block text-sm text-good">{tx.deposit >= tx.amount ? "Paid back" : `${formatMoney(tx.deposit)} back`}</span>}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" showCloseButton={false} className="mx-auto max-w-lg gap-0 rounded-t-[36px] border-0 bg-card px-6 pt-4 pb-[calc(24px+var(--safe-area-inset-bottom,env(safe-area-inset-bottom,0px)))] text-cream lg:bottom-6! lg:rounded-[36px]">
          <div aria-hidden="true" className="mx-auto mb-6 h-1.5 w-12 rounded-full bg-line" />
          {selected && (
            <>
              <SheetTitle className="text-lg font-semibold text-soft">{selected.transactionName}</SheetTitle>
              <p className="display mt-1 text-5xl">{formatMoney(selected.amount)}</p>
              <SheetDescription className="mt-3 text-base text-soft">
                {selected.owner}, {selected.transactionDate.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
              </SheetDescription>
              <dl className="my-6 grid grid-cols-2 gap-3">
                <div className="rounded-3xl bg-ink p-4"><dt className="text-sm text-soft">Paid back</dt><dd className="money mt-1 text-xl font-bold text-good">{formatMoney(selected.deposit)}</dd></div>
                <div className="rounded-3xl bg-ink p-4"><dt className="text-sm text-soft">Left</dt><dd className="money mt-1 text-xl font-bold text-brand">{formatMoney(left)}</dd></div>
              </dl>
              {locked ? (
                <p className="flex items-center justify-center gap-2 rounded-3xl bg-ink p-5 text-base text-soft"><Lock className="size-5" /> This bill is locked. Reopen it to make changes.</p>
              ) : (
                <div className="space-y-3">
                  {left > 0 && <button onClick={() => void settle()} disabled={saving} className={primaryButton}><HandCoins className="size-5" /> {saving ? "Saving..." : "Fully paid back"}</button>}
                  <div className="grid grid-cols-2 gap-3">
                    <button onClick={() => router.push(`/add?edit=${selected.id}`)} className={quietButton}><Pencil className="size-[18px]" /> Edit</button>
                    <button onClick={() => { setOpen(false); void confirmDeleteTransaction(selected.id!); }} className={cn(quietButton, "text-bad")}><Trash2 className="size-[18px]" /> Delete</button>
                  </div>
                </div>
              )}
            </>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}

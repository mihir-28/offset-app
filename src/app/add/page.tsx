"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { X } from "lucide-react";
import { toast } from "sonner";
import { AmountInput } from "../../components/amount-input";
import { BillsGate, Empty, primaryButton, roundButton } from "../../components/offset-ui";
import { useAuth } from "../../context/auth-context";
import { useBills } from "../../context/bills-context";
import { evaluateAmountExpression } from "../../lib/calculator";
import { getBucketColor } from "../../lib/bucket-colors";
import { formatDateKey, getCycleIdDate } from "../../lib/cycle-utils";
import { addTransaction, TransactionData, updateTransaction } from "../../lib/db-helpers";
import { cn, formatMoney } from "../../lib/utils";

const showAmount = (value: number) => Number.isInteger(value) ? String(value) : value.toFixed(2);

/** The value of a sum, or null while it is unfinished or invalid. */
function readAmount(text: string): number | null {
  try {
    return evaluateAmountExpression(text);
  } catch {
    return null;
  }
}

function useLeave() {
  const router = useRouter();
  return () => { if (window.history.length > 1) router.back(); else router.push("/"); };
}

function PurchaseForm({ editing }: { editing?: TransactionData }) {
  const { user, activeCard } = useAuth();
  const { buckets } = useBills();
  const router = useRouter();
  const leave = useLeave();
  const [amount, setAmount] = useState(editing ? showAmount(editing.amount) : "");
  const [back, setBack] = useState(editing?.deposit ? showAmount(editing.deposit) : "");
  const [name, setName] = useState(editing?.transactionName || "");
  const [bucket, setBucket] = useState(editing?.owner || buckets[0]);
  const [day, setDay] = useState(formatDateKey(editing?.transactionDate || new Date()));
  const [errors, setErrors] = useState<{ amount?: string; name?: string; back?: string }>({});
  const [saving, setSaving] = useState(false);

  const options = buckets.includes(bucket) ? buckets : [...buckets, bucket];
  const spent = readAmount(amount);
  const paidBack = readAmount(back);
  const tidy = (text: string, apply: (next: string) => void) => {
    const value = readAmount(text);
    if (text.trim() && value !== null) apply(showAmount(value));
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!user || !activeCard || saving) return;
    const problems = {
      amount: spent === null ? "Check the sum" : spent <= 0 ? "Enter an amount" : undefined,
      name: name.trim() ? undefined : "Say what it was",
      back: paidBack === null ? "Check the sum" : paidBack < 0 ? "Cannot be less than zero" : undefined,
    };
    setErrors(problems);
    const date = getCycleIdDate(day);
    if (problems.amount || problems.name || problems.back || !date || spent === null || paidBack === null) return;

    // Keep the original time when the day has not changed, so the order stays the same.
    const transactionDate = editing && formatDateKey(editing.transactionDate) === day ? editing.transactionDate : date;
    const data = { transactionName: name.trim(), transactionDate, amount: spent, deposit: paidBack, owner: bucket };
    setSaving(true);
    try {
      if (editing) {
        await updateTransaction(user.uid, activeCard.id, editing.id!, data, activeCard.cycleStartDay);
        leave();
      } else {
        await addTransaction(user.uid, activeCard.id, data, activeCard.cycleStartDay);
        router.push("/");
      }
      toast.success(editing ? "Changes saved" : "Purchase saved");
    } catch (error) {
      toast.error((error as Error)?.message || "Could not save. Check your connection and try again.");
      setSaving(false);
    }
  };

  const field = "rounded-3xl bg-card px-[22px] py-4 focus-within:ring-2 focus-within:ring-brand";
  const problem = (text?: string) => text && <p role="alert" className="mt-1 text-sm text-bad">{text}</p>;

  return (
    <form onSubmit={save} noValidate>
      <div className="pt-8 pb-8 text-center">
        <label htmlFor="amount" className="text-[17px] text-zinc-300">Amount</label>
        <AmountInput
          id="amount" autoFocus={!editing} value={amount} onValueChange={setAmount} onBlur={() => tidy(amount, setAmount)} placeholder="0"
          symbolClassName={cn("display mr-1", amount.length <= 6 ? "text-[46px]" : "text-[30px]")}
          className={cn("display mt-1 h-24 w-auto max-w-full [field-sizing:content] caret-brand", amount.length <= 6 ? "text-[76px]" : amount.length <= 9 ? "text-[54px]" : "text-[34px]")}
        />
        {problem(errors.amount)}
      </div>

      <div className="space-y-3">
        <div className={field}>
          <label htmlFor="name" className="text-sm text-soft">What was it?</label>
          <input id="name" value={name} onChange={(event) => setName(event.target.value)} maxLength={80} autoComplete="off" placeholder="Dinner" className="mt-0.5 block w-full bg-transparent text-xl font-semibold outline-none placeholder:font-normal placeholder:text-zinc-500" />
          {problem(errors.name)}
        </div>

        <p id="bucket-label" className="px-1.5 pt-3 text-[15px] text-soft">Who is it for?</p>
        <div role="group" aria-labelledby="bucket-label" className="flex flex-wrap gap-2.5">
          {options.map((option) => (
            <button key={option} type="button" onClick={() => setBucket(option)} aria-pressed={bucket === option} className={cn("flex h-[58px] min-w-[30%] flex-1 items-center justify-center gap-2.5 rounded-full px-5 text-[17px] font-semibold transition active:scale-95", bucket === option ? "bg-cream text-ink" : "bg-card")}>
              <span className="size-[11px] shrink-0 rounded-full" style={{ background: getBucketColor(option) }} /><span className="truncate">{option}</span>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-3 pt-3">
          <div className={field}>
            <label htmlFor="day" className="text-sm text-soft">Date</label>
            <input id="day" type="date" required value={day} onChange={(event) => event.target.value && setDay(event.target.value)} className="mt-0.5 block h-7 w-full min-w-0 bg-transparent text-[17px] font-semibold outline-none" />
          </div>
          <div className={field}>
            <label htmlFor="back" className="text-sm text-soft">Paid back so far</label>
            <AmountInput id="back" value={back} onValueChange={setBack} onBlur={() => tidy(back, setBack)} placeholder="0" symbolClassName="mr-1 text-xl font-semibold" className="mt-0.5 h-7 text-xl font-semibold" />
            {problem(errors.back)}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between px-1.5 py-7">
        <span className="text-[17px]">Yours to pay</span>
        <span className="money text-[30px] font-bold text-brand">{formatMoney((spent ?? 0) - (paidBack ?? 0))}</span>
      </div>
      <button type="submit" disabled={saving} className={cn(primaryButton, "h-16 bg-brand text-[19px]")}>{saving ? "Saving..." : editing ? "Save changes" : "Save purchase"}</button>
    </form>
  );
}

function AddPurchase() {
  const { transactions } = useBills();
  const editId = useSearchParams().get("edit");
  const editing = editId ? transactions.find((tx) => tx.id === editId) : undefined;
  if (editId && !editing) return <div className="mt-8"><Empty>This purchase is not on the selected card.</Empty></div>;
  return <PurchaseForm key={editId || "new"} editing={editing} />;
}

export default function AddPurchasePage() {
  const leave = useLeave();
  const editing = Boolean(useSearchParams().get("edit"));
  return (
    <div className="mx-auto w-full max-w-xl">
      <div className="grid grid-cols-[48px_1fr_48px] items-center">
        <button onClick={leave} aria-label="Close" className={roundButton}><X className="size-[22px]" /></button>
        <h1 className="display text-center text-[21px]">{editing ? "Edit purchase" : "New purchase"}</h1>
      </div>
      <BillsGate><AddPurchase /></BillsGate>
    </div>
  );
}

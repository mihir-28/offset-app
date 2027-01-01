"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, Lock, LockOpen, Share2, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { changeBill, markPaid } from "../../../components/bill-actions";
import { confirmAction } from "../../../components/confirm-dialog";
import { BigMoney, BillsGate, BucketRow, Card, Empty, MarkPaidButton, Ring, Tag, quietButton, roundButton } from "../../../components/offset-ui";
import { TransactionList } from "../../../components/transaction-list";
import { useAuth } from "../../../context/auth-context";
import { useBills } from "../../../context/bills-context";
import { describeBucket, getBillStatus, groupByBucket, needsPayment } from "../../../lib/bills";
import { getCycleRange } from "../../../lib/cycle-utils";
import { shareText } from "../../../lib/share";
import { formatMoney } from "../../../lib/utils";

function BillDetail() {
  const { user } = useAuth();
  const { bills, buckets, now } = useBills();
  const id = useSearchParams().get("cycleId");
  const bill = bills.find((item) => item.id === id);
  if (!user) return null;
  if (!bill) return <div className="mt-8"><Empty>This bill is not on the selected card.</Empty></div>;

  const status = getBillStatus(bill, now);
  const perBucket = groupByBucket(bill.transactions, buckets).filter((bucket) => bucket.spent > 0);

  const share = async (bucket: string) => {
    try {
      if (await shareText(`${bucket}: card bill`, describeBucket(bill, bucket)) === "copied") toast.success("Copied. Paste it into a message.");
    } catch (error) {
      console.error("Share failed:", error);
      toast.error("Could not share. Try again.");
    }
  };

  const lock = async () => {
    if (!await confirmAction({ title: "Lock this bill?", description: "Its purchases cannot be changed while it is locked. You can reopen it any time.", confirmLabel: "Lock bill" })) return;
    await changeBill(user.uid, bill, { status: "CLOSED" }, "Bill locked", { status: "OPEN" });
  };

  return (
    <>
      <section className="px-1.5 pt-7 pb-6">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[17px] text-zinc-300">Bill total</p>
            <BigMoney value={bill.spent} className="mt-1 mb-2.5" />
            <p className="text-sm text-soft">{formatMoney(bill.back)} paid back, {formatMoney(bill.left)} left</p>
          </div>
          <Ring spent={bill.spent} back={bill.back} size={96} />
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Tag tone={status.tone}>{status.label}</Tag>
          <span className="text-[15px] text-soft">{getCycleRange(bill.startDate, bill.endDate)}</span>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2 lg:gap-5">
        {needsPayment(bill) && <div className="lg:col-span-2"><MarkPaidButton bill={bill} onPaid={(item) => void markPaid(user.uid, item)} /></div>}

        {perBucket.length > 0 && (
          <Card>
            <h2 className="display text-[21px]">Who it&apos;s for</h2>
            <div className="mt-5 space-y-5">
              {perBucket.map((bucket) => (
                <BucketRow key={bucket.name} bucket={bucket} action={
                  <button onClick={() => void share(bucket.name)} aria-label={`Share ${bucket.name}`} className="-my-2 grid size-11 shrink-0 place-items-center rounded-full bg-raised text-cream transition active:scale-95"><Share2 className="size-[18px]" /></button>
                } />
              ))}
            </div>
          </Card>
        )}

        <Card>
          <h2 className="display mb-2 text-[21px]">Purchases</h2>
          {bill.transactions.length ? <TransactionList transactions={bill.transactions} /> : <Empty>Nothing on this bill.</Empty>}
        </Card>

        {bill.hasEnded && (
          <div className="grid gap-3 lg:col-span-2 lg:grid-cols-2">
            {bill.paidAt && <button onClick={() => void changeBill(user.uid, bill, { paidAt: undefined }, "Bill marked as unpaid", { paidAt: bill.paidAt })} className={quietButton}><Undo2 className="size-5" /> Mark as unpaid</button>}
            {bill.locked
              ? <button onClick={() => void changeBill(user.uid, bill, { status: "OPEN" }, "Bill reopened", { status: "CLOSED" })} className={quietButton}><LockOpen className="size-5" /> Reopen bill</button>
              : <button onClick={() => void lock()} className={quietButton}><Lock className="size-5" /> Lock bill</button>}
          </div>
        )}
      </div>
    </>
  );
}

export default function BillDetailPage() {
  return (
    <>
      <Link href="/statements" aria-label="Back to bills" className={roundButton}><ArrowLeft className="size-[22px]" /></Link>
      <BillsGate><BillDetail /></BillsGate>
    </>
  );
}

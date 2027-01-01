"use client";

import Link from "next/link";
import { ChevronRight, Plus, Settings } from "lucide-react";
import { BrandMark } from "../components/brand-mark";
import { CardSwitcher } from "../components/card-switcher";
import { markPaid } from "../components/bill-actions";
import { BigMoney, BillBars, BillsGate, BucketRow, Card, Empty, MarkPaidButton, Ring, Tag, primaryButton, roundButton } from "../components/offset-ui";
import { TransactionList } from "../components/transaction-list";
import { useAuth } from "../context/auth-context";
import { useBills } from "../context/bills-context";
import { daysUntil, getBillStatus, groupByBucket } from "../lib/bills";
import { cn, formatDay, formatMoney } from "../lib/utils";

function Home() {
  const { user, profile } = useAuth();
  const { current, toPay, bills, transactions, buckets, now } = useBills();
  if (!current || !user) return null;

  const closesIn = daysUntil(current.endDate, now);
  const closes = closesIn <= 0 ? "This bill closes today" : `This bill closes in ${closesIn} ${closesIn === 1 ? "day" : "days"}`;
  const ahead = current.left < 0;
  const label = ahead ? "Paid back extra" : "Yours to pay";
  const status = toPay && getBillStatus(toPay, now);
  const latest = transactions.slice(0, 4);

  return (
    <>
      <header className="mb-8 hidden items-center justify-between lg:flex">
        <div>
          <h1 className="display text-[46px]">Hello, {profile?.name.split(" ")[0] || "there"}</h1>
          <p className="mt-2 text-lg text-soft">{closes}.</p>
        </div>
        <Link href="/add" className={cn(primaryButton, "w-auto shrink-0 bg-brand")}><Plus className="size-5" strokeWidth={2.5} /> Add purchase</Link>
      </header>

      <div className="grid gap-4 lg:grid-cols-3 lg:gap-5">
        {/* The one number that matters */}
        <section className="px-1.5 pt-8 pb-2 lg:hidden">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[17px] text-zinc-300">{label}</p>
              <BigMoney value={Math.abs(current.left)} className="mt-1 mb-2.5" />
              <p className="text-sm text-soft">{formatMoney(current.spent)} spent, {formatMoney(current.back)} paid back</p>
            </div>
            <Ring spent={current.spent} back={current.back} size={96} />
          </div>
          <p className="mt-4 text-[15px] text-soft">{closes}</p>
        </section>
        <Card className="hidden p-7 lg:block">
          <h2 className="display text-2xl">This bill</h2>
          <div className="my-6 flex justify-center">
            <Ring spent={current.spent} back={current.back} size={232}>
              <p className="money text-[32px] leading-tight font-bold">{formatMoney(Math.abs(current.left))}</p>
              <p className="text-sm text-soft">{label.toLowerCase()}</p>
            </Ring>
          </div>
          <p className="text-center text-base text-soft">{formatMoney(current.spent)} spent, {formatMoney(current.back)} paid back</p>
        </Card>

        {toPay && status && (
          <Card className="lg:order-3 lg:flex lg:flex-col lg:bg-brand lg:p-7 lg:text-ink">
            <div className="flex items-center justify-between gap-3">
              <Link href={`/statements/detail?cycleId=${encodeURIComponent(toPay.id)}`} className="min-w-0">
                <p className="text-sm text-soft lg:text-[17px] lg:font-semibold lg:text-ink">{toPay.dueDate ? `Last bill, due ${formatDay(toPay.dueDate, now)}` : "Last bill"}</p>
                <p className="money mt-1 text-[30px] leading-tight font-bold lg:text-5xl">{formatMoney(toPay.spent)}</p>
              </Link>
              <span className="lg:hidden"><Tag tone={status.tone}>{status.label}</Tag></span>
            </div>
            <div className="mt-[18px] lg:hidden"><MarkPaidButton bill={toPay} onPaid={(bill) => void markPaid(user.uid, bill)} /></div>
            <p className="mt-3 hidden text-base font-medium lg:block">{status.label}</p>
            <div className="mt-auto hidden lg:block"><MarkPaidButton bill={toPay} onDark onPaid={(bill) => void markPaid(user.uid, bill)} /></div>
          </Card>
        )}

        <Card className="lg:order-2 lg:p-7">
          <h2 className="display text-[21px] lg:text-2xl">Who it&apos;s for</h2>
          <div className="mt-5 space-y-5">
            {groupByBucket(current.transactions, buckets).map((bucket) => (
              <Link key={bucket.name} href={`/transactions?bucket=${encodeURIComponent(bucket.name)}`} className="block transition active:opacity-70"><BucketRow bucket={bucket} /></Link>
            ))}
          </div>
        </Card>

        <Card className="lg:order-4 lg:p-7">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="display text-[21px] lg:text-2xl">Latest</h2>
            {transactions.length > latest.length && <Link href="/transactions" className="-mr-2 flex h-11 items-center gap-1 px-2 text-[15px] font-semibold text-brand">See all <ChevronRight className="size-4" /></Link>}
          </div>
          {latest.length ? <TransactionList transactions={latest} /> : (
            <div className="space-y-4 pt-2">
              <Empty>Add a purchase to see how much is really yours.</Empty>
              <Link href="/add" className={primaryButton}><Plus className="size-5" strokeWidth={2.5} /> Add your first purchase</Link>
            </div>
          )}
        </Card>

        {bills.filter((bill) => bill.spent > 0).length > 1 && (
          <Card className={toPay ? "lg:order-5 lg:col-span-2 lg:p-7" : "lg:order-3 lg:p-7"}>
            <h2 className="display mb-5 text-[21px] lg:text-2xl">Recent bills</h2>
            <BillBars bills={bills} />
          </Card>
        )}
      </div>
    </>
  );
}

export default function HomePage() {
  return (
    <>
      <div className="flex items-center gap-2.5 lg:hidden">
        <BrandMark className="size-9" />
        <CardSwitcher className="ml-auto" />
        <Link href="/settings" aria-label="Settings" className={roundButton}><Settings className="size-[22px]" /></Link>
      </div>
      <BillsGate><Home /></BillsGate>
    </>
  );
}

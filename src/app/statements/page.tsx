"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { markPaid } from "../../components/bill-actions";
import { BigMoney, BillBars, BillsGate, Card, Empty, MarkPaidButton, PageTitle, TONE_TEXT } from "../../components/offset-ui";
import { useAuth } from "../../context/auth-context";
import { useBills } from "../../context/bills-context";
import { Bill, getBillStatus } from "../../lib/bills";
import { getCycleRange, getCycleTitle } from "../../lib/cycle-utils";
import { cn, formatMoney } from "../../lib/utils";

const billLink = (bill: Bill) => `/statements/detail?cycleId=${encodeURIComponent(bill.id)}`;

function Bills() {
  const { user } = useAuth();
  const { bills, toPay, current, now } = useBills();
  if (!user) return null;

  // Cycles with no purchases are noise here; the current one has its own card.
  const rest = bills.filter((bill) => bill !== toPay && !bill.isCurrent && bill.spent > 0);
  const years = [...new Set(rest.map((bill) => bill.endDate.getFullYear()))];

  return (
    <>
      <PageTitle title="Bills" />
      <div className="mt-6 grid gap-4 lg:grid-cols-2 lg:gap-5">
        {toPay && (
          <section className="rounded-[32px] bg-brand p-[26px] text-ink">
            <Link href={billLink(toPay)} className="block">
              <p className="text-[17px] font-semibold">{toPay.dueDate ? `To pay by ${toPay.dueDate.toLocaleDateString("en-GB", { day: "numeric", month: "long" })}` : "To pay"}</p>
              <BigMoney value={toPay.spent} className="mt-1.5 mb-2" />
              <p className="text-[15px]">{getCycleRange(toPay.startDate, toPay.endDate)}</p>
            </Link>
            <div className="mt-[22px]"><MarkPaidButton bill={toPay} onDark onPaid={(bill) => void markPaid(user.uid, bill)} /></div>
          </section>
        )}
        {current && (
          <Link href={billLink(current)} className="flex items-center justify-between gap-3 rounded-[28px] bg-card p-[22px] transition active:opacity-70">
            <span><span className="block text-sm text-soft">Still open</span><span className="mt-0.5 block text-[17px] font-semibold">{getCycleTitle(current.startDate, current.endDate)}</span></span>
            <span className="money text-xl font-bold">{formatMoney(current.spent)}</span>
          </Link>
        )}
        {rest.length > 0 && (
          <Card className="lg:col-span-2">
            <h2 className="display mb-5 text-[21px]">Recent bills</h2>
            <BillBars bills={bills} />
          </Card>
        )}
      </div>

      {years.map((year) => (
        <section key={year} className="mt-7">
          <h2 className="display mb-3.5 px-1.5 text-[21px]">{year === now.getFullYear() && years.length === 1 ? "Past bills" : year}</h2>
          <Card className="px-5 py-2">
            {rest.filter((bill) => bill.endDate.getFullYear() === year).map((bill) => {
              const status = getBillStatus(bill, now);
              return (
                <Link key={bill.id} href={billLink(bill)} className="flex items-center gap-3 py-4 transition active:opacity-70">
                  <span className="min-w-0 flex-1"><span className="block text-[17px] font-semibold">{getCycleTitle(bill.startDate, bill.endDate)}</span><span className={cn("block text-sm", TONE_TEXT[status.tone])}>{status.label}</span></span>
                  <span className="money text-xl font-bold">{formatMoney(bill.spent)}</span>
                  <ChevronRight className="size-5 shrink-0 text-zinc-500" />
                </Link>
              );
            })}
          </Card>
        </section>
      ))}
      {!toPay && rest.length === 0 && <div className="mt-6"><Empty>Finished bills will show up here.</Empty></div>}
    </>
  );
}

export default function BillsPage() {
  return <BillsGate><Bills /></BillsGate>;
}
